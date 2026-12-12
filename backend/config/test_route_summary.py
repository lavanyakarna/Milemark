from django.test import SimpleTestCase

from .route_summary import summarize_route


def checkpoint(miles, level):
    return {
        "following_miles": miles,
        "risk": None if level is None else {"overall": level},
    }


class RouteSummaryTests(SimpleTestCase):
    def test_calculates_miles_and_weighted_average(self):
        checkpoints = [
            checkpoint(10, "Low"),
            checkpoint(20, "High"),
            checkpoint(5, "Severe"),
            checkpoint(5, None),
            checkpoint(0, "Low"),
        ]

        summary = summarize_route("route-1", checkpoints, 3600)

        self.assertEqual(summary["miles_by_risk"]["Low"], 10)
        self.assertEqual(summary["high_miles"], 20)
        self.assertEqual(summary["severe_miles"], 5)
        self.assertEqual(summary["unknown_miles"], 5)
        self.assertAlmostEqual(summary["average_risk"], 55 / 35)
        self.assertEqual(summary["duration_minutes"], 60)
        self.assertTrue(summary["has_unknown_weather"])

    def test_no_travel_at_destination_is_recorded(self):
        checkpoints = [
            checkpoint(10, "Low"),
            checkpoint(0, "No Travel"),
        ]

        summary = summarize_route("route-1", checkpoints, 600)

        self.assertEqual(summary["no_travel_miles"], 0)
        self.assertTrue(summary["has_no_travel"])

    def test_unknown_destination_is_recorded(self):
        checkpoints = [
            checkpoint(10, "Low"),
            checkpoint(0, None),
        ]

        summary = summarize_route("route-1", checkpoints, 600)

        self.assertEqual(summary["unknown_miles"], 0)
        self.assertTrue(summary["has_unknown_weather"])

    def test_invalid_risk_level_is_rejected(self):
        with self.assertRaises(ValueError):
            summarize_route("route-1", [checkpoint(10, "Extreme")], 600)

    def test_negative_miles_are_rejected(self):
        with self.assertRaises(ValueError):
            summarize_route("route-1", [checkpoint(-10, "Low")], 600)