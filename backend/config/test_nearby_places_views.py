import json
from unittest.mock import patch

from django.test import RequestFactory, SimpleTestCase

from .nearby_places import DEFAULT_RADIUS_METERS, NearbyPlacesError
from .nearby_places_views import MAX_BODY_BYTES, nearby_places


class NearbyPlacesViewTests(SimpleTestCase):
    def setUp(self):
        self.factory = RequestFactory()

        patcher = patch(
            "config.nearby_places_views.get_nearby_places"
        )
        self.mock_service = patcher.start()
        self.addCleanup(patcher.stop)

        self.mock_service.return_value = {
            "places": [],
            "radius_meters": DEFAULT_RADIUS_METERS,
            "sampled_point_count": 1,
        }

    def post_json(self, value):
        return self.factory.post(
            "/api/nearby-places/",
            data=json.dumps(value),
            content_type="application/json",
        )

    def response_data(self, response):
        return json.loads(response.content)

    def test_valid_request_calls_service(self):
        request = self.post_json({
            "coordinates": [[77.4, 23.2]],
            "radius_meters": 2000,
        })

        response = nearby_places(request)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.response_data(response)["places"], [])

        self.mock_service.assert_called_once_with(
            coordinates=[[77.4, 23.2]],
            radius_meters=2000,
        )

    def test_default_radius_is_used(self):
        request = self.post_json({
            "coordinates": [[77.4, 23.2]],
        })

        response = nearby_places(request)

        self.assertEqual(response.status_code, 200)

        self.mock_service.assert_called_once_with(
            coordinates=[[77.4, 23.2]],
            radius_meters=DEFAULT_RADIUS_METERS,
        )

    def test_get_is_not_allowed(self):
        request = self.factory.get("/api/nearby-places/")

        response = nearby_places(request)

        self.assertEqual(response.status_code, 405)
        self.mock_service.assert_not_called()

    def test_invalid_json_is_rejected(self):
        request = self.factory.post(
            "/api/nearby-places/",
            data="{invalid",
            content_type="application/json",
        )

        response = nearby_places(request)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            self.response_data(response)["error"],
            "Invalid JSON body.",
        )
        self.mock_service.assert_not_called()

    def test_non_object_body_is_rejected(self):
        request = self.post_json([])

        response = nearby_places(request)

        self.assertEqual(response.status_code, 400)
        self.mock_service.assert_not_called()

    def test_missing_coordinates_are_rejected(self):
        request = self.post_json({})

        response = nearby_places(request)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            self.response_data(response)["error"],
            "Missing coordinates.",
        )
        self.mock_service.assert_not_called()

    def test_invalid_input_from_service_returns_400(self):
        self.mock_service.side_effect = ValueError(
            "Invalid coordinates."
        )

        request = self.post_json({
            "coordinates": [[999, 999]],
        })

        response = nearby_places(request)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            self.response_data(response)["error"],
            "Invalid coordinates.",
        )

    def test_provider_failure_returns_502(self):
        self.mock_service.side_effect = NearbyPlacesError(
            "Could not retrieve nearby places."
        )

        request = self.post_json({
            "coordinates": [[77.4, 23.2]],
        })

        response = nearby_places(request)

        self.assertEqual(response.status_code, 502)
        self.assertEqual(
            self.response_data(response)["error"],
            "Could not retrieve nearby places.",
        )

    def test_large_body_is_rejected(self):
        request = self.factory.post(
            "/api/nearby-places/",
            data="x" * (MAX_BODY_BYTES + 1),
            content_type="application/json",
        )

        response = nearby_places(request)

        self.assertEqual(response.status_code, 413)
        self.mock_service.assert_not_called()