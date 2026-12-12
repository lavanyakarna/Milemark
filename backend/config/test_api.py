import json

from django.test import SimpleTestCase


class RiskApiTests(SimpleTestCase):
    def test_valid_request_returns_risk(self):
        response = self.client.post(
            "/api/risk/",
            data=json.dumps({
                "wind_mph": 40,
                "rain_in_per_hour": 0.1,
                "snow_in_per_hour": 0,
                "load_lb": 45_000,
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["overall"], "Severe")

    def test_invalid_json_returns_400(self):
        response = self.client.post(
            "/api/risk/",
            data="{invalid",
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)

    def test_missing_fields_return_400(self):
        response = self.client.post(
            "/api/risk/",
            data=json.dumps({"wind_mph": 40}),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("load_lb", response.json()["fields"])

    def test_invalid_weather_value_returns_400(self):
        response = self.client.post(
            "/api/risk/",
            data=json.dumps({
                "wind_mph": -1,
                "rain_in_per_hour": 0,
                "snow_in_per_hour": 0,
                "load_lb": 0,
            }),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)

    def test_get_request_is_not_allowed(self):
        response = self.client.get("/api/risk/")
        self.assertEqual(response.status_code, 405)