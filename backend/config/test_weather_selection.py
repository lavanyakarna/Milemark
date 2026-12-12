from datetime import datetime, timezone

from django.test import SimpleTestCase

from .weather_selection import forecast_at_time


class WeatherSelectionTests(SimpleTestCase):
    def setUp(self):
        self.forecast = {
            "hourly": {
                "time": [0, 3600, 7200],
                "wind_speed_10m": [10, 20, 30],
                "rain": [0, 0.2, 0.4],
                "showers": [0, 0.1, 0],
                "snowfall": [0, 0.5, 1.0],
            },
        }

    def test_selects_hour_containing_arrival(self):
        arrival = datetime.fromtimestamp(1800, timezone.utc)

        weather = forecast_at_time(self.forecast, arrival)

        self.assertTrue(weather["available"])
        self.assertEqual(weather["wind_mph"], 20)
        self.assertAlmostEqual(weather["rain_in_per_hour"], 0.3)
        self.assertEqual(weather["snow_in_per_hour"], 0.5)

    def test_exact_hour_uses_that_hour(self):
        arrival = datetime.fromtimestamp(3600, timezone.utc)

        weather = forecast_at_time(self.forecast, arrival)

        self.assertEqual(weather["wind_mph"], 20)

    def test_arrival_outside_forecast_is_unavailable(self):
        arrival = datetime.fromtimestamp(9000, timezone.utc)

        weather = forecast_at_time(self.forecast, arrival)

        self.assertFalse(weather["available"])
        self.assertEqual(weather["reason"], "outside_forecast")

    def test_missing_value_is_not_treated_as_safe(self):
        self.forecast["hourly"]["wind_speed_10m"][1] = None
        arrival = datetime.fromtimestamp(1800, timezone.utc)

        weather = forecast_at_time(self.forecast, arrival)

        self.assertFalse(weather["available"])
        self.assertEqual(weather["reason"], "missing_weather_values")

    def test_arrival_requires_timezone(self):
        with self.assertRaises(ValueError):
            forecast_at_time(self.forecast, datetime(2026, 1, 1))