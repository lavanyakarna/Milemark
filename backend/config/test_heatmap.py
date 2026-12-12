from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from django.test import SimpleTestCase

from .heatmap import build_corridor_heatmap


class HeatmapTests(SimpleTestCase):
    def setUp(self):
        self.start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        self.as_of = self.start + timedelta(minutes=30)

        self.forecast = {
            "hourly": {
                "time": [
                    int((self.start + timedelta(hours=hour)).timestamp())
                    for hour in range(96)
                ],
                "wind_speed_10m": [40] * 96,
                "rain": [0] * 96,
                "showers": [0] * 96,
                "snowfall": [0] * 96,
            },
        }

    @patch("config.heatmap.get_hourly_forecasts")
    def test_returns_49_load_aware_risk_levels(self, mock_forecasts):
        mock_forecasts.return_value = [self.forecast]

        result = build_corridor_heatmap(
            [[-74, 40]],
            load_lb=45_000,
            as_of=self.as_of,
        )

        self.assertEqual(len(result["times"]), 49)
        self.assertEqual(len(result["points"]), 1)
        self.assertEqual(len(result["points"][0]["levels"]), 49)
        self.assertEqual(result["points"][0]["levels"][0], "Severe")

    @patch("config.heatmap.get_hourly_forecasts")
    def test_missing_weather_is_not_treated_as_safe(self, mock_forecasts):
        self.forecast["hourly"]["wind_speed_10m"][1] = None
        mock_forecasts.return_value = [self.forecast]

        result = build_corridor_heatmap(
            [[-74, 40]],
            load_lb=0,
            as_of=self.as_of,
        )

        self.assertIsNone(result["points"][0]["levels"][0])

    def test_empty_corridor_is_rejected(self):
        with self.assertRaises(ValueError):
            build_corridor_heatmap([], load_lb=0, as_of=self.as_of)