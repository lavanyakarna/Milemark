from unittest.mock import patch

from django.test import SimpleTestCase

from .route_planner import plan_routes
from .routing import RoutingServiceError


def make_route(coordinates, distance=23_000):
    return {
        "geometry": {"coordinates": coordinates},
        "distance": distance,
    }


class RoutePlannerTests(SimpleTestCase):
    def setUp(self):
        self.origin = [0, 0]
        self.destination = [0.2, 0]
        self.waypoint = [0.1, -0.1]

        self.direct = make_route([
            [0, 0], [0.1, 0], [0.2, 0],
        ])

        self.alternative = make_route([
            [0, 0], [0.1, 0.1], [0.2, 0],
        ])

        self.detour = make_route([
            [0, 0], [0.1, -0.1], [0.2, 0],
        ], distance=30_000)

    def test_waypoint_route_fills_third_option(self):
        with (
            patch(
                "config.route_planner.get_routes",
                side_effect=[
                    [self.direct, self.alternative],
                    [self.detour],
                ],
            ),
            patch(
                "config.route_planner.generate_waypoints",
                return_value=[self.waypoint],
            ),
        ):
            routes = plan_routes(self.origin, self.destination)

        self.assertEqual(len(routes), 3)
        self.assertEqual(routes[2]["route_source"], "waypoint")

    def test_duplicate_detour_is_not_added(self):
        with (
            patch(
                "config.route_planner.get_routes",
                side_effect=[
                    [self.direct, self.alternative],
                    [self.direct],
                ],
            ),
            patch(
                "config.route_planner.generate_waypoints",
                return_value=[self.waypoint],
            ),
        ):
            routes = plan_routes(self.origin, self.destination)

        self.assertEqual(len(routes), 2)

    def test_unreachable_waypoint_keeps_existing_routes(self):
        with (
            patch(
                "config.route_planner.get_routes",
                side_effect=[
                    [self.direct, self.alternative],
                    RoutingServiceError("Waypoint unavailable"),
                ],
            ),
            patch(
                "config.route_planner.generate_waypoints",
                return_value=[self.waypoint],
            ),
        ):
            routes = plan_routes(self.origin, self.destination)

        self.assertEqual(len(routes), 2)

    def test_excessively_long_detour_is_not_added(self):
        long_detour = {**self.detour, "distance": 50_000}

        with (
            patch(
                "config.route_planner.get_routes",
                side_effect=[
                    [self.direct, self.alternative],
                    [long_detour],
                ],
            ),
            patch(
                "config.route_planner.generate_waypoints",
                return_value=[self.waypoint],
            ),
        ):
            routes = plan_routes(self.origin, self.destination)

        self.assertEqual(len(routes), 2)