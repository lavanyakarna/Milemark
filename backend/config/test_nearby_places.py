from unittest.mock import Mock, patch

import requests
from django.test import SimpleTestCase

from .nearby_places import (
    GEOAPIFY_CATEGORIES,
    GEOAPIFY_PLACES_URL,
    MAX_INPUT_POINTS,
    MAX_RESULTS,
    NearbyPlacesError,
    get_nearby_places,
)


def make_feature(
    place_id="place-1",
    categories=None,
    longitude=77.4,
    latitude=23.2,
    name="Example Place",
    raw=None,
):
    return {
        "type": "Feature",
        "geometry": {
            "type": "Point",
            "coordinates": [longitude, latitude],
        },
        "properties": {
            "place_id": place_id,
            "name": name,
            "categories": categories or ["catering.restaurant"],
            "datasource": {
                "raw": raw or {},
            },
        },
    }


class NearbyPlacesTests(SimpleTestCase):
    def setUp(self):
        key_patcher = patch.dict(
            "os.environ",
            {"GEOAPIFY_API_KEY": "fake-test-key"},
        )
        key_patcher.start()
        self.addCleanup(key_patcher.stop)

        post_patcher = patch("config.nearby_places.requests.post")
        self.mock_post = post_patcher.start()
        self.addCleanup(post_patcher.stop)

        self.response = Mock()
        self.response.raise_for_status.return_value = None
        self.response.json.return_value = {
            "type": "FeatureCollection",
            "features": [],
        }

        self.mock_post.return_value = self.response

    def set_features(self, features):
        self.response.json.return_value = {
            "type": "FeatureCollection",
            "features": features,
        }

    def test_single_point_uses_circle_search(self):
        result = get_nearby_places(
            [[77.4, 23.2]],
            radius_meters=2000,
        )

        self.mock_post.assert_called_once()

        args, kwargs = self.mock_post.call_args

        self.assertEqual(args[0], GEOAPIFY_PLACES_URL)
        self.assertEqual(
            kwargs["headers"]["x-api-key"],
            "fake-test-key",
        )
        self.assertEqual(
            kwargs["json"]["categories"],
            GEOAPIFY_CATEGORIES,
        )
        self.assertEqual(kwargs["json"]["limit"], MAX_RESULTS)
        self.assertEqual(
            kwargs["json"]["filter"],
            {
                "type": "circle",
                "lon": 77.4,
                "lat": 23.2,
                "radius": 2000,
            },
        )

        self.assertEqual(result["places"], [])
        self.assertEqual(result["sampled_point_count"], 1)

    def test_route_uses_all_coordinates_in_order(self):
        coordinates = [
            [77.0 + index * 0.01, 23.0]
            for index in range(30)
        ]

        result = get_nearby_places(coordinates)

        request_filter = self.mock_post.call_args.kwargs["json"]["filter"]

        self.assertEqual(request_filter["type"], "polyline")
        self.assertEqual(request_filter["buffer"], 3000)
        self.assertEqual(
            request_filter["geometry"]["coordinates"],
            coordinates,
        )

        self.assertEqual(result["input_point_count"], 30)
        self.assertEqual(result["sampled_point_count"], 30)
        self.assertEqual(result["sampled_coordinates"], coordinates)
        self.mock_post.assert_called_once()

    def test_consecutive_duplicates_are_removed(self):
        result = get_nearby_places([
            [77.4, 23.2],
            [77.4, 23.2],
            [77.5, 23.3],
        ])

        self.assertEqual(result["input_point_count"], 3)
        self.assertEqual(result["sampled_point_count"], 2)
        self.assertEqual(
            result["sampled_coordinates"],
            [[77.4, 23.2], [77.5, 23.3]],
        )

    def test_duplicate_only_route_uses_circle(self):
        get_nearby_places([
            [77.4, 23.2],
            [77.4, 23.2],
        ])

        request_filter = self.mock_post.call_args.kwargs["json"]["filter"]

        self.assertEqual(request_filter["type"], "circle")

    def test_parses_food_toilets_and_parking(self):
        restaurant = make_feature(
            place_id="restaurant-1",
            categories=["catering", "catering.restaurant"],
            name="Example Restaurant",
            raw={
                "opening_hours": "Mo-Su 09:00-21:00",
                "phone": "12345",
            },
        )

        toilet = make_feature(
            place_id="toilet-1",
            categories=["amenity", "amenity.toilet"],
            name=None,
        )

        parking = make_feature(
            place_id="parking-1",
            categories=["parking", "parking.cars"],
            name="Example Parking",
        )

        self.set_features([restaurant, toilet, parking])

        result = get_nearby_places([[77.4, 23.2]])

        self.assertEqual(len(result["places"]), 3)

        food = result["places"][0]
        self.assertEqual(food["id"], "restaurant-1")
        self.assertEqual(food["category"], "food")
        self.assertEqual(food["name"], "Example Restaurant")
        self.assertEqual(food["latitude"], 23.2)
        self.assertEqual(food["longitude"], 77.4)
        self.assertEqual(food["opening_hours"], "Mo-Su 09:00-21:00")
        self.assertEqual(food["phone"], "12345")

        self.assertEqual(result["places"][1]["category"], "toilets")
        self.assertEqual(result["places"][2]["category"], "parking")

        self.assertFalse(result["truncated"])
        self.assertIn("Geoapify", result["source"])

    def test_explicit_raw_rest_area_can_be_labelled_rest_stop(self):
        self.set_features([
            make_feature(
                place_id="rest-1",
                categories=["parking", "parking.cars"],
                raw={"highway": "rest_area"},
            ),
        ])

        result = get_nearby_places([[77.4, 23.2]])

        self.assertEqual(result["places"][0]["category"], "rest_stop")

    def test_invalid_features_and_duplicate_ids_are_skipped(self):
        valid = make_feature(place_id="restaurant-1")

        invalid_location = make_feature(
            place_id="invalid-1",
            latitude=None,
        )

        unknown_category = make_feature(
            place_id="unknown-1",
            categories=["unknown.category"],
        )

        self.set_features([
            valid,
            valid,
            invalid_location,
            unknown_category,
            None,
        ])

        result = get_nearby_places([[77.4, 23.2]])

        self.assertEqual(len(result["places"]), 1)
        self.assertEqual(result["places"][0]["id"], "restaurant-1")

    def test_reaching_result_limit_is_reported(self):
        self.set_features([
            make_feature(place_id=f"place-{index}")
            for index in range(MAX_RESULTS)
        ])

        result = get_nearby_places([[77.4, 23.2]])

        self.assertTrue(result["truncated"])
        self.assertEqual(len(result["places"]), MAX_RESULTS)

    def test_provider_rate_limit_has_clear_error(self):
        error_response = Mock()
        error_response.status_code = 429

        self.response.raise_for_status.side_effect = requests.HTTPError(
            response=error_response,
        )

        with self.assertRaisesMessage(
            NearbyPlacesError,
            "The places service is busy",
        ):
            get_nearby_places([[77.4, 23.2]])

    def test_timeout_has_clear_error(self):
        self.mock_post.side_effect = requests.Timeout()

        with self.assertRaisesMessage(
            NearbyPlacesError,
            "Could not retrieve nearby places",
        ):
            get_nearby_places([[77.4, 23.2]])

    def test_invalid_provider_response_is_rejected(self):
        self.response.json.return_value = {
            "unexpected": "response",
        }

        with self.assertRaisesMessage(
            NearbyPlacesError,
            "invalid response",
        ):
            get_nearby_places([[77.4, 23.2]])

    def test_invalid_provider_json_is_rejected(self):
        self.response.json.side_effect = ValueError("Invalid JSON")

        with self.assertRaises(NearbyPlacesError):
            get_nearby_places([[77.4, 23.2]])

    def test_missing_key_is_reported_without_request(self):
        with patch.dict("os.environ", {"GEOAPIFY_API_KEY": ""}):
            with self.assertRaisesMessage(
                NearbyPlacesError,
                "not configured",
            ):
                get_nearby_places([[77.4, 23.2]])

        self.mock_post.assert_not_called()

    def test_empty_coordinates_are_rejected_before_request(self):
        with self.assertRaises(ValueError):
            get_nearby_places([])

        self.mock_post.assert_not_called()

    def test_too_many_coordinates_are_rejected_before_request(self):
        coordinates = [[77.4, 23.2]] * (MAX_INPUT_POINTS + 1)

        with self.assertRaises(ValueError):
            get_nearby_places(coordinates)

        self.mock_post.assert_not_called()

    def test_invalid_coordinate_is_rejected_before_request(self):
        with self.assertRaises(ValueError):
            get_nearby_places([[999, 999]])

        self.mock_post.assert_not_called()

    def test_invalid_radius_is_rejected_before_request(self):
        with self.assertRaises(ValueError):
            get_nearby_places(
                [[77.4, 23.2]],
                radius_meters=100000,
            )

        self.mock_post.assert_not_called()