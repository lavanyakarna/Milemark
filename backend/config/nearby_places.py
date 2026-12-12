import math
import os

import requests

from .routing import validate_coordinate_pair


GEOAPIFY_PLACES_URL = "https://api.geoapify.com/v2/places"

MAX_INPUT_POINTS = 600
MAX_RESULTS = 200

DEFAULT_RADIUS_METERS = 3000
MIN_RADIUS_METERS = 500
MAX_RADIUS_METERS = 5000

# Parking is not necessarily a rest stop or suitable for a truck.
GEOAPIFY_CATEGORIES = [
    "catering.restaurant",
    "catering.fast_food",
    "amenity.toilet",
    "parking.cars",
]


class NearbyPlacesError(Exception):
    """Nearby place data could not be retrieved or was invalid."""


def _valid_number(value):
    return (
        not isinstance(value, bool)
        and isinstance(value, (int, float))
        and math.isfinite(value)
    )


def _optional_text(mapping, *keys):
    if not isinstance(mapping, dict):
        return None

    for key in keys:
        value = mapping.get(key)

        if isinstance(value, str) and value.strip():
            return value.strip()

    return None


def _geometry_coordinates(coordinates):
    """
    Remove consecutive duplicate positions while preserving route order.

    A single position is searched as a circle; two or more positions
    are searched as a line.
    """
    result = []

    for coordinate in coordinates:
        position = [coordinate[0], coordinate[1]]

        if not result or position != result[-1]:
            result.append(position)

    return result


def _build_filter(coordinates, radius_meters):
    if len(coordinates) == 1:
        longitude, latitude = coordinates[0]

        return {
            "type": "circle",
            "lon": longitude,
            "lat": latitude,
            "radius": radius_meters,
        }

    return {
        "type": "polyline",
        "geometry": {
            "type": "LineString",
            "coordinates": coordinates,
        },
        "buffer": radius_meters,
    }


def _parse_place(feature):
    if not isinstance(feature, dict):
        return None

    properties = feature.get("properties")
    geometry = feature.get("geometry")

    if not isinstance(properties, dict) or not isinstance(geometry, dict):
        return None

    if geometry.get("type") != "Point":
        return None

    coordinates = geometry.get("coordinates")

    if not isinstance(coordinates, (list, tuple)) or len(coordinates) < 2:
        return None

    longitude, latitude = coordinates[0], coordinates[1]

    if (
        not _valid_number(latitude)
        or not _valid_number(longitude)
        or not -90 <= latitude <= 90
        or not -180 <= longitude <= 180
    ):
        return None

    place_id = _optional_text(properties, "place_id")
    categories = properties.get("categories")

    if not place_id or not isinstance(categories, list):
        return None

    categories = {
        category
        for category in categories
        if isinstance(category, str)
    }

    datasource = properties.get("datasource")
    raw = datasource.get("raw", {}) if isinstance(datasource, dict) else {}

    if not isinstance(raw, dict):
        raw = {}

    # Only label a result as a rest stop if its raw OSM data
    # explicitly identifies it as one.
    if raw.get("highway") in ("rest_area", "services"):
        category = "rest_stop"
    elif "amenity.toilet" in categories:
        category = "toilets"
    elif (
        "catering.restaurant" in categories
        or "catering.fast_food" in categories
    ):
        category = "food"
    elif "parking.cars" in categories:
        category = "parking"
    else:
        return None

    contact = properties.get("contact")

    if not isinstance(contact, dict):
        contact = {}

    return {
        "id": place_id,
        "category": category,
        "name": (
            _optional_text(properties, "name")
            or _optional_text(raw, "name")
        ),
        "latitude": latitude,
        "longitude": longitude,
        "opening_hours": (
            _optional_text(properties, "opening_hours")
            or _optional_text(raw, "opening_hours")
        ),
        "phone": (
            _optional_text(contact, "phone")
            or _optional_text(properties, "phone")
            or _optional_text(raw, "contact:phone", "phone")
        ),
        "access": (
            _optional_text(properties, "access")
            or _optional_text(raw, "access")
        ),
    }


def get_nearby_places(coordinates, radius_meters=DEFAULT_RADIUS_METERS):
    """
    Search near a point or along a route.

    Coordinates use [longitude, latitude] order. Results depend on the
    provided geometry and may be incomplete or limited by the provider.
    """
    if (
        not isinstance(coordinates, list)
        or not 1 <= len(coordinates) <= MAX_INPUT_POINTS
    ):
        raise ValueError(
            f"Provide between 1 and {MAX_INPUT_POINTS} coordinates."
        )

    if (
        isinstance(radius_meters, bool)
        or not isinstance(radius_meters, int)
        or not MIN_RADIUS_METERS <= radius_meters <= MAX_RADIUS_METERS
    ):
        raise ValueError(
            f"Search radius must be between {MIN_RADIUS_METERS} "
            f"and {MAX_RADIUS_METERS} meters."
        )

    for coordinate in coordinates:
        validate_coordinate_pair(coordinate)

    search_coordinates = _geometry_coordinates(coordinates)

    api_key = os.getenv("GEOAPIFY_API_KEY", "").strip()

    if not api_key:
        raise NearbyPlacesError(
            "The places service is not configured."
        )

    request_body = {
        "categories": GEOAPIFY_CATEGORIES,
        "filter": _build_filter(search_coordinates, radius_meters),
        "limit": MAX_RESULTS,
    }

    try:
        response = requests.post(
            GEOAPIFY_PLACES_URL,
            json=request_body,
            headers={"x-api-key": api_key},
            timeout=(5, 25),
        )
        response.raise_for_status()
        data = response.json()

    except requests.HTTPError as error:
        if error.response is not None and error.response.status_code == 429:
            raise NearbyPlacesError(
                "The places service is busy. Please try again later."
            ) from None

        raise NearbyPlacesError(
            "Could not retrieve nearby places."
        ) from None

    except (requests.RequestException, ValueError):
        raise NearbyPlacesError(
            "Could not retrieve nearby places."
        ) from None

    if (
        not isinstance(data, dict)
        or data.get("type") != "FeatureCollection"
        or not isinstance(data.get("features"), list)
    ):
        raise NearbyPlacesError(
            "The places service returned an invalid response."
        )

    features = data["features"]

    # Reaching the limit means there may be more results. We do not
    # make another provider request to check.
    truncated = len(features) >= MAX_RESULTS

    places = []
    seen_ids = set()

    for feature in features[:MAX_RESULTS]:
        place = _parse_place(feature)

        if place is None or place["id"] in seen_ids:
            continue

        seen_ids.add(place["id"])
        places.append(place)

    return {
        "places": places,
        "radius_meters": radius_meters,
        "input_point_count": len(coordinates),

        # These existing names are retained for compatibility. They now
        # describe the coordinates sent as the search geometry.
        "sampled_point_count": len(search_coordinates),
        "sampled_coordinates": search_coordinates,

        "truncated": truncated,
        "source": "Geoapify; OpenStreetMap contributors",
        "notice": (
            "Results may be incomplete or limited and depend on the "
            "provided route geometry. Parking is not necessarily a rest "
            "stop or suitable for trucks. Verify access, opening hours, "
            "and truck suitability before stopping. "
            "Place data: Geoapify and OpenStreetMap contributors."
        ),
    }