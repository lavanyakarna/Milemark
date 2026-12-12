from django.test import SimpleTestCase

from .checkpoint_weather import enrich_checkpoints


class CheckpointWeatherTests(SimpleTestCase):
    def setUp(self):
        self.checkpoint = {
            "distance_miles": 25,
            "longitude": -74,
            "latitude": 40,
            "eta": "1970-01-01T00:30:00+00:00",
            "following_miles": 25,
        }

        self.forecast = {
            "hourly": {
                "time": [0, 3600, 7200],
                "wind_speed_10m": [10, 40, 20],
                "rain": [0, 0.1, 0],
                "showers": [0, 0, 0],
                "snowfall": [0, 0, 0],
            },
        }

    def test_applies_load_rule_at_checkpoint(self):
        result = enrich_checkpoints(
            [self.checkpoint],
            [self.forecast],
            load_lb=45_000,
        )

        self.assertTrue(result[0]["weather"]["available"])
        self.assertEqual(result[0]["risk"]["wind"], "Severe")
        self.assertEqual(result[0]["risk"]["overall"], "Severe")

    def test_missing_weather_has_no_risk_classification(self):
        self.forecast["hourly"]["wind_speed_10m"][1] = None

        result = enrich_checkpoints(
            [self.checkpoint],
            [self.forecast],
            load_lb=45_000,
        )

        self.assertFalse(result[0]["weather"]["available"])
        self.assertIsNone(result[0]["risk"])

    def test_forecast_count_must_match_checkpoint_count(self):
        with self.assertRaises(ValueError):
            enrich_checkpoints([self.checkpoint], [], load_lb=0)

    def test_invalid_load_is_rejected(self):
        with self.assertRaises(ValueError):
            enrich_checkpoints(
                [self.checkpoint],
                [self.forecast],
                load_lb=-1,
            )