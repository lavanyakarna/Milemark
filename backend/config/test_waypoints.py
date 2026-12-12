from django.test import SimpleTestCase

from .waypoints import generate_waypoints


class WaypointTests(SimpleTestCase):
    def test_generates_candidates_on_both_sides(self):
        candidates = generate_waypoints(
            [-74.006, 40.7128],
            [-71.0589, 42.3601],
        )

        self.assertEqual(len(candidates), 4)

        for longitude, latitude in candidates:
            self.assertTrue(-180 <= longitude <= 180)
            self.assertTrue(-90 <= latitude <= 90)

        self.assertNotEqual(candidates[0], candidates[1])

    def test_same_location_has_no_candidates(self):
        self.assertEqual(generate_waypoints([0, 0], [0, 0]), [])

    def test_date_line_candidates_have_valid_longitudes(self):
        candidates = generate_waypoints([179, 10], [-179, 11])

        self.assertTrue(candidates)
        for longitude, _ in candidates:
            self.assertTrue(-180 <= longitude <= 180)