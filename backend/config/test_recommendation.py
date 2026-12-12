from django.test import SimpleTestCase

from .recommendation import RouteRiskSummary, recommend_route


class RecommendationTests(SimpleTestCase):
    def test_fewer_severe_miles_beats_shorter_time(self):
        faster = RouteRiskSummary("fast", 0, 20, 0, 1.0, 60)
        safer = RouteRiskSummary("safe", 0, 5, 10, 1.5, 90)

        self.assertEqual(recommend_route([faster, safer]), safer)

    def test_high_miles_breaks_a_severe_miles_tie(self):
        more_high = RouteRiskSummary("a", 0, 5, 10, 1.0, 60)
        less_high = RouteRiskSummary("b", 0, 5, 2, 1.5, 90)

        self.assertEqual(recommend_route([more_high, less_high]), less_high)

    def test_average_risk_then_duration_break_ties(self):
        higher_average = RouteRiskSummary("a", 0, 0, 0, 1.0, 50)
        slower = RouteRiskSummary("b", 0, 0, 0, 0.5, 90)
        faster = RouteRiskSummary("c", 0, 0, 0, 0.5, 70)

        self.assertEqual(
            recommend_route([higher_average, slower, faster]),
            faster,
        )

    def test_no_travel_route_is_not_recommended(self):
        unsafe = RouteRiskSummary("unsafe", 1, 0, 0, 0.1, 30)
        eligible = RouteRiskSummary("eligible", 0, 10, 5, 2.0, 90)

        self.assertEqual(recommend_route([unsafe, eligible]), eligible)

    def test_returns_none_when_no_route_is_eligible(self):
        unsafe = RouteRiskSummary("unsafe", 1, 0, 0, 0.1, 30)

        self.assertIsNone(recommend_route([unsafe]))
        self.assertIsNone(recommend_route([]))

    def test_no_travel_at_destination_is_not_eligible(self):
        route = RouteRiskSummary(
            "destination-risk",
            0,
            0,
            0,
            0.0,
            60,
            has_no_travel=True,
        )

        self.assertIsNone(recommend_route([route]))

    def test_unknown_weather_is_not_recommended(self):
        unknown_miles = RouteRiskSummary(
            "unknown-miles",
            0,
            0,
            0,
            0.0,
            60,
            unknown_miles=10,
        )
        unknown_destination = RouteRiskSummary(
            "unknown-destination",
            0,
            0,
            0,
            0.0,
            60,
            has_unknown_weather=True,
        )

        self.assertIsNone(recommend_route([unknown_miles]))
        self.assertIsNone(recommend_route([unknown_destination]))