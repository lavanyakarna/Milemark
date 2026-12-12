from unittest.mock import Mock, patch

import requests
from django.test import SimpleTestCase

from .weather import (
    CACHE_TTL_SECONDS,
    WeatherServiceError,
    _cache_lock,
    _forecast_cache,
    get_hourly_forecasts,
)


def clear_weather_cache():
    with _cache_lock:
        _forecast_cache.clear()


def make_forecast(longitude):
    return {
        "hourly_units": {
            "wind_speed_10m": "mp/h",
            "rain": "inch",
            "showers": "inch",
            "snowfall": "inch",
        },
        "hourly": {
            "time": [1700000000],
            "wind_speed_10m": [float(longitude)],
            "rain": [0.0],
            "showers": [0.0],
            "snowfall": [0.0],
        },
    }


class WeatherCacheTests(SimpleTestCase):
    def setUp(self):
        clear_weather_cache()
        self.addCleanup(clear_weather_cache)

        patcher = patch("config.weather.requests.get")
        self.mock_get = patcher.start()
        self.addCleanup(patcher.stop)

        self.mock_get.side_effect = self.fake_weather_response

    def fake_weather_response(self, url, params, timeout):
        longitudes = params["longitude"].split(",")

        forecasts = [
            make_forecast(longitude)
            for longitude in longitudes
        ]

        response = Mock()
        response.raise_for_status.return_value = None
        response.json.return_value = (
            forecasts[0] if len(forecasts) == 1 else forecasts
        )
        return response

    def test_repeated_coordinates_are_requested_once(self):
        coordinates = [
            [10.0, 20.0],
            [11.0, 20.0],
            [10.0, 20.0],
        ]

        forecasts = get_hourly_forecasts(coordinates)

        self.assertEqual(self.mock_get.call_count, 1)
        self.assertEqual(
            self.mock_get.call_args.kwargs["params"]["longitude"],
            "10.0,11.0",
        )
        self.assertEqual(
            [item["hourly"]["wind_speed_10m"][0] for item in forecasts],
            [10.0, 11.0, 10.0],
        )

    def test_repeated_request_uses_cache(self):
        coordinates = [[10.0, 20.0]]

        get_hourly_forecasts(coordinates)
        get_hourly_forecasts(coordinates)

        self.assertEqual(self.mock_get.call_count, 1)

    def test_longer_cached_forecast_can_serve_shorter_request(self):
        coordinates = [[10.0, 20.0]]

        get_hourly_forecasts(coordinates, forecast_days=5)
        get_hourly_forecasts(coordinates, forecast_days=3)

        self.assertEqual(self.mock_get.call_count, 1)

    def test_shorter_cached_forecast_cannot_serve_longer_request(self):
        coordinates = [[10.0, 20.0]]

        get_hourly_forecasts(coordinates, forecast_days=3)
        get_hourly_forecasts(coordinates, forecast_days=5)

        self.assertEqual(self.mock_get.call_count, 2)

    def test_caller_cannot_modify_cached_forecast(self):
        coordinates = [[10.0, 20.0]]

        first = get_hourly_forecasts(coordinates)
        first[0]["hourly"]["wind_speed_10m"][0] = 999

        second = get_hourly_forecasts(coordinates)

        self.assertEqual(
            second[0]["hourly"]["wind_speed_10m"][0],
            10.0,
        )
        self.assertEqual(self.mock_get.call_count, 1)

    def test_expired_forecast_is_requested_again(self):
        coordinates = [[10.0, 20.0]]

        with patch("config.weather.monotonic") as clock:
            clock.return_value = 100.0
            get_hourly_forecasts(coordinates)

            clock.return_value = 100.0 + CACHE_TTL_SECONDS + 1
            get_hourly_forecasts(coordinates)

        self.assertEqual(self.mock_get.call_count, 2)

    def test_missing_coordinates_are_still_batched(self):
        coordinates = [
            [float(longitude), 20.0]
            for longitude in range(41)
        ]

        forecasts = get_hourly_forecasts(coordinates)

        self.assertEqual(self.mock_get.call_count, 2)
        self.assertEqual(len(forecasts), 41)
        self.assertEqual(
            forecasts[-1]["hourly"]["wind_speed_10m"][0],
            40.0,
        )

    def test_rate_limit_has_a_clear_error(self):
        response = Mock()
        response.status_code = 429

        self.mock_get.side_effect = requests.HTTPError(
            response=response
        )

        with self.assertRaisesMessage(
            WeatherServiceError,
            "Weather provider request limit reached",
        ):
            get_hourly_forecasts([[10.0, 20.0]])