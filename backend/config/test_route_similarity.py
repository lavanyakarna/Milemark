from django.test import SimpleTestCase

from .route_similarity import route_is_distinct, route_overlap_fraction


def make_route(coordinates):
    return {"geometry": {"coordinates": coordinates}}


class RouteSimilarityTests(SimpleTestCase):
    def test_identical_route_is_not_distinct(self):
        route = make_route([[0, 0], [0.1, 0], [0.2, 0]])

        self.assertAlmostEqual(route_overlap_fraction(route, route), 1.0)
        self.assertFalse(route_is_distinct(route, [route]))

    def test_large_detour_is_distinct(self):
        direct = make_route([[0, 0], [0.1, 0], [0.2, 0]])
        detour = make_route([[0, 0], [0.1, 0.1], [0.2, 0]])

        self.assertTrue(route_is_distinct(detour, [direct]))

    def test_small_shift_is_not_distinct(self):
        direct = make_route([[0, 0], [0.1, 0], [0.2, 0]])
        shifted = make_route([[0, 0.001], [0.1, 0.001], [0.2, 0.001]])

        self.assertFalse(route_is_distinct(shifted, [direct]))

    def test_zero_length_route_is_rejected(self):
        route = make_route([[0, 0], [0, 0]])

        with self.assertRaises(ValueError):
            route_overlap_fraction(route, route)