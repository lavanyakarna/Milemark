from datetime import datetime, timezone

from django.test import SimpleTestCase

from .checkpoints import METERS_PER_MILE
from .corridor import MAX_CORRIDOR_POINTS, generate_corridor_points


class CorridorTests(SimpleTestCase):
    def setUp(self):
        self.departure = datetime(2026, 1, 1, tzinfo=timezone.utc)
        self.route = {
            "geometry": {
                "coordinates": [[-74, 41], [-73.5, 41]],
            },
            "legs": [{
                "annotation": {
                    "distance": [50 * METERS_PER_MILE],
                    "duration": [3600],
                },
            }],
            "distance": 50 * METERS_PER_MILE,
            "duration": 3600,
        }

    def test_generates_points_on_both_sides_of_route(self):
        points = generate_corridor_points([self.route], self.departure)

        self.assertEqual(len(points), 9)
        self.assertTrue(any(latitude > 41 for _, latitude in points))
        self.assertTrue(any(latitude < 41 for _, latitude in points))

    def test_duplicate_routes_do_not_duplicate_points(self):
        single = generate_corridor_points([self.route], self.departure)
        repeated = generate_corridor_points(
            [self.route, self.route],
            self.departure,
        )

        self.assertEqual(single, repeated)

    def test_point_count_is_bounded(self):
        long_route = {
            **self.route,
            "distance": 5000 * METERS_PER_MILE,
        }

        points = generate_corridor_points([long_route], self.departure)

        self.assertLessEqual(len(points), MAX_CORRIDOR_POINTS)