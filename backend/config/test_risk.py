from django.test import SimpleTestCase

from .risk import calculate_checkpoint_risk


class CheckpointRiskTests(SimpleTestCase):
    def test_wind_and_load_boundaries(self):
        cases = [
            # wind mph, load lb, expected wind risk
            (24.9, 0, "Low"),
            (25, 0, "Moderate"),
            (35, 40_000, "High"),
            (35, 40_001, "Severe"),
            (45, 30_000, "Severe"),
            (45, 30_001, "No Travel"),
            (55, 0, "No Travel"),
        ]

        for wind, load, expected in cases:
            with self.subTest(wind=wind, load=load):
                result = calculate_checkpoint_risk(wind, 0, 0, load)
                self.assertEqual(result["wind"], expected)

    def test_rain_boundaries(self):
        cases = [
            (0.09, "Low"),
            (0.10, "Moderate"),
            (0.25, "High"),
            (0.50, "Severe"),
            (1.00, "Severe"),
            (1.01, "No Travel"),
        ]

        for rain, expected in cases:
            with self.subTest(rain=rain):
                result = calculate_checkpoint_risk(0, rain, 0, 0)
                self.assertEqual(result["rain"], expected)

    def test_snow_boundaries(self):
        cases = [
            (0.4, "Low"),
            (0.5, "Moderate"),
            (1.0, "High"),
            (2.0, "Severe"),
            (3.0, "Severe"),
            (3.1, "No Travel"),
        ]

        for snow, expected in cases:
            with self.subTest(snow=snow):
                result = calculate_checkpoint_risk(0, 0, snow, 0)
                self.assertEqual(result["snow"], expected)

    def test_overall_risk_uses_highest_condition(self):
        result = calculate_checkpoint_risk(25, 0.50, 0, 0)
        self.assertEqual(result["overall"], "Severe")

    def test_invalid_values_are_rejected(self):
        for value in (-1, float("nan"), float("inf"), "25", True):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    calculate_checkpoint_risk(value, 0, 0, 0)