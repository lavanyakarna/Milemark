import requests
from django.conf import settings

from .routing import validate_coordinate_pair


GEOCODING_URL = "https://api.mapbox.com/search/geocode/v6/forward"


class GeocodingServiceError(Exception):
    """Place search could not be completed."""


def search_places(query):
    """Search for places and return names with [longitude, latitude]."""
    if not isinstance(query, str):
        raise ValueError("Place search must be text.")

    query = query.strip()

    if not 2 <= len(query) <= 120:
        raise ValueError("Enter a place name between 2 and 120 characters.")

    if not settings.MAPBOX_ACCESS_TOKEN:
        raise GeocodingServiceError("Mapbox token is not configured.")

    try:
        response = requests.get(
            GEOCODING_URL,
            params={
                "q": query,
                "access_token": settings.MAPBOX_ACCESS_TOKEN,
                "autocomplete": "true",
                "limit": 5,
            },
            timeout=15,
        )
        response.raise_for_status()
        data = response.json()
    except (requests.RequestException, ValueError):
        # The request URL contains the token, so don't expose it.
        raise GeocodingServiceError("Could not search for places.") from None

    if not isinstance(data, dict) or not isinstance(data.get("features"), list):
        raise GeocodingServiceError("Place search returned an invalid response.")

    places = []

    for feature in data["features"]:
        if not isinstance(feature, dict):
            continue

        properties = feature.get("properties") or {}
        geometry = feature.get("geometry") or {}

        if not isinstance(properties, dict) or not isinstance(geometry, dict):
            continue

        coordinates = geometry.get("coordinates")
        name = properties.get("full_address") or properties.get("name")

        if not isinstance(name, str) or not name:
            continue

        try:
            validate_coordinate_pair(coordinates)
        except ValueError:
            continue

        places.append({
            "name": name,
            "coordinates": coordinates,
        })

    return places