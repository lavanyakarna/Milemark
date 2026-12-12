from collections import OrderedDict
from copy import deepcopy
from datetime import datetime, timezone
from threading import Lock
from time import monotonic

import requests

from .routing import validate_coordinate_pair


WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
BATCH_SIZE = 40

# Forecasts are cached in this backend process for up to 15 minutes.
CACHE_TTL_SECONDS = 15 * 60
MAX_CACHE_ENTRIES = 4000

HOURLY_FIELDS = (
    "wind_speed_10m",
    "rain",
    "showers",
    "snowfall",
)

EXPECTED_UNITS = {
    "wind_speed_10m": "mp/h",
    "rain": "inch",
    "showers": "inch",
    "snowfall": "inch",
}

# Key: (longitude, latitude, UTC date)
# Value: (expiry time, number of forecast days, forecast data)
_forecast_cache = OrderedDict()
_cache_lock = Lock()


class WeatherServiceError(Exception):
    """Weather data could not be retrieved or was invalid."""


def _get_cached_forecast(key, forecast_days):
    """Return a cached forecast if it is fresh and covers enough days."""
    with _cache_lock:
        entry = _forecast_cache.get(key)

        if entry is None:
            return None

        expires_at, cached_days, forecast = entry

        if monotonic() >= expires_at:
            del _forecast_cache[key]
            return None

        if cached_days < forecast_days:
            return None

        _forecast_cache.move_to_end(key)
        return forecast


def _store_cached_forecast(key, forecast_days, forecast):
    """Store a validated forecast, keeping the cache bounded."""
    with _cache_lock:
        existing = _forecast_cache.get(key)

        # Do not replace a fresh, longer forecast with a shorter one.
        if existing is not None:
            expires_at, cached_days, _ = existing

            if monotonic() < expires_at and cached_days > forecast_days:
                _forecast_cache.move_to_end(key)
                return

        _forecast_cache[key] = (
            monotonic() + CACHE_TTL_SECONDS,
            forecast_days,
            forecast,
        )
        _forecast_cache.move_to_end(key)

        while len(_forecast_cache) > MAX_CACHE_ENTRIES:
            _forecast_cache.popitem(last=False)


def _validate_forecast(forecast):
    """Check the fields and units needed by our weather selector."""
    if not isinstance(forecast, dict):
        raise WeatherServiceError("Invalid weather forecast response.")

    units = forecast.get("hourly_units", {})
    hourly = forecast.get("hourly", {})

    if not isinstance(units, dict) or not isinstance(hourly, dict):
        raise WeatherServiceError("Invalid weather forecast response.")

    for field, expected_unit in EXPECTED_UNITS.items():
        if units.get(field) != expected_unit:
            raise WeatherServiceError(
                "Weather service returned unexpected units."
            )

    times = hourly.get("time")

    if not isinstance(times, list) or not times:
        raise WeatherServiceError("Weather forecast times are missing.")

    for field in HOURLY_FIELDS:
        values = hourly.get(field)

        if not isinstance(values, list) or len(values) != len(times):
            raise WeatherServiceError(
                "Weather forecast values are incomplete."
            )


def _fetch_batch(batch, forecast_days):
    """Fetch and validate forecasts for a batch of coordinate pairs."""
    try:
        response = requests.get(
            WEATHER_URL,
            params={
                "latitude": ",".join(str(point[1]) for point in batch),
                "longitude": ",".join(str(point[0]) for point in batch),
                "hourly": ",".join(HOURLY_FIELDS),
                "wind_speed_unit": "mph",
                "precipitation_unit": "inch",
                "timeformat": "unixtime",
                "timezone": "GMT",
                "forecast_days": forecast_days,
            },
            timeout=20,
        )
        response.raise_for_status()
        data = response.json()

    except requests.HTTPError as error:
        if error.response is not None and error.response.status_code == 429:
            raise WeatherServiceError(
                "Weather provider request limit reached. "
                "Please try again later."
            ) from None

        raise WeatherServiceError(
            "Could not retrieve weather forecasts."
        ) from None

    except (requests.RequestException, ValueError):
        raise WeatherServiceError(
            "Could not retrieve weather forecasts."
        ) from None

    batch_forecasts = data if isinstance(data, list) else [data]

    if len(batch_forecasts) != len(batch):
        raise WeatherServiceError(
            "Weather service returned an unexpected number of forecasts."
        )

    for forecast in batch_forecasts:
        _validate_forecast(forecast)

    return batch_forecasts


def get_hourly_forecasts(coordinates, forecast_days=3):
    """
    Fetch hourly forecasts for [longitude, latitude] coordinate pairs.

    Fresh forecasts for exact matching coordinates are reused. Other
    coordinates are requested in batches. Results remain in input order.
    """
    if (
        isinstance(forecast_days, bool)
        or not isinstance(forecast_days, int)
        or not 1 <= forecast_days <= 16
    ):
        raise ValueError("Forecast days must be an integer from 1 to 16.")

    for coordinate in coordinates:
        validate_coordinate_pair(coordinate)

    # Including the UTC date avoids reusing a previous day's forecast
    # as if it started on the current day.
    today_utc = datetime.now(timezone.utc).date()

    coordinate_keys = [
        (point[0], point[1], today_utc)
        for point in coordinates
    ]

    # Remove exact duplicates while preserving their original order.
    unique_keys = list(dict.fromkeys(coordinate_keys))

    forecasts_by_key = {}
    missing_keys = []

    for key in unique_keys:
        cached = _get_cached_forecast(key, forecast_days)

        if cached is None:
            missing_keys.append(key)
        else:
            forecasts_by_key[key] = cached

    for start in range(0, len(missing_keys), BATCH_SIZE):
        batch_keys = missing_keys[start:start + BATCH_SIZE]

        batch_coordinates = [
            [key[0], key[1]]
            for key in batch_keys
        ]

        batch_forecasts = _fetch_batch(
            batch_coordinates,
            forecast_days,
        )

        for key, forecast in zip(batch_keys, batch_forecasts):
            forecasts_by_key[key] = forecast
            _store_cached_forecast(key, forecast_days, forecast)

    # Give each caller its own copy so changing a result cannot alter
    # the cached forecast or another result.
    return [
        deepcopy(forecasts_by_key[key])
        for key in coordinate_keys
    ]