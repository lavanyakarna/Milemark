from datetime import datetime, timedelta, timezone

from django.test import SimpleTestCase

from .checkpoints import METERS_PER_MILE, sample_checkpoints


class CheckpointTests(SimpleTestCase):
    def setUp(self):
        self.departure = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
        self.route = {
            "geometry": {
                "coordinates": [[0, 0], [0.3, 0], [0.6, 0]],
            },
            "legs": [{
                "annotation": {
                    "distance": [
                        30 * METERS_PER_MILE,
                        30 * METERS_PER_MILE,
                    ],
                    "duration": [3600, 10800],
                },
            }],
            "distance": 60 * METERS_PER_MILE,
            "duration": 14400,
        }

    def test_checkpoints_use_segment_distances_and_times(self):
        checkpoints = sample_checkpoints(self.route, self.departure, 25)

        self.assertEqual(len(checkpoints), 4)

        for checkpoint, expected in zip(checkpoints, [0, 25, 50, 60]):
            self.assertAlmostEqual(checkpoint["distance_miles"], expected)

        self.assertAlmostEqual(checkpoints[1]["longitude"], 0.25)
        self.assertAlmostEqual(checkpoints[2]["longitude"], 0.5)

        self.assertEqual(
            datetime.fromisoformat(checkpoints[1]["eta"]),
            self.departure + timedelta(minutes=50),
        )
        self.assertEqual(
            datetime.fromisoformat(checkpoints[2]["eta"]),
            self.departure + timedelta(hours=3),
        )
        self.assertEqual(
            datetime.fromisoformat(checkpoints[-1]["eta"]),
            self.departure + timedelta(hours=4),
        )

        for checkpoint, expected in zip(checkpoints, [25, 25, 10, 0]):
            self.assertAlmostEqual(checkpoint["following_miles"], expected)

    def test_all_three_intervals_are_supported(self):
        for interval in (10, 25, 50):
            with self.subTest(interval=interval):
                checkpoints = sample_checkpoints(
                    self.route, self.departure, interval
                )
                self.assertAlmostEqual(
                    checkpoints[-1]["distance_miles"], 60
                )

    def test_invalid_interval_is_rejected(self):
        with self.assertRaises(ValueError):
            sample_checkpoints(self.route, self.departure, 15)

    def test_departure_requires_timezone(self):
        naive_departure = datetime(2026, 1, 1, 12)

        with self.assertRaises(ValueError):
            sample_checkpoints(self.route, naive_departure, 25)