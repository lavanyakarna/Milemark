from django.test import SimpleTestCase

from .segments import extract_route_segments


class RouteSegmentTests(SimpleTestCase):
    def setUp(self):
        self.route = {
            "geometry": {
                "coordinates": [[0, 0], [1, 0], [2, 0]],
            },
            "legs": [{
                "annotation": {
                    "distance": [100, 200],
                    "duration": [10, 30],
                },
            }],
            "distance": 330,
            "duration": 40,
        }

    def test_extracts_segments_and_matches_summary(self):
        segments = extract_route_segments(self.route)

        self.assertEqual(len(segments), 2)
        self.assertEqual(segments[0]["start"], [0, 0])
        self.assertEqual(segments[1]["end"], [2, 0])

        self.assertAlmostEqual(
            sum(segment["distance_meters"] for segment in segments),
            330,
        )
        self.assertAlmostEqual(
            sum(segment["duration_seconds"] for segment in segments),
            40,
        )

    def test_mismatched_geometry_is_rejected(self):
        self.route["geometry"]["coordinates"] = [[0, 0], [1, 0]]

        with self.assertRaises(ValueError):
            extract_route_segments(self.route)

    def test_negative_distance_is_rejected(self):
        self.route["legs"][0]["annotation"]["distance"] = [-1, 200]

        with self.assertRaises(ValueError):
            extract_route_segments(self.route)

    def test_missing_annotations_are_rejected(self):
        self.route["legs"][0] = {}

        with self.assertRaises(ValueError):
            extract_route_segments(self.route)