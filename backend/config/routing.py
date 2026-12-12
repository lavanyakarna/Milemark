from math import isfinite

import requests
from django.conf import settings


class RoutingServiceError(Exception):
    """A routing request could not be completed."""


def validate_coordinate_pair(coordinates):
    """Validate a coordinate pair in [longitude, latitude] order."""
    if not isinstance(coordinates, (list, tuple)) or len(coordinates) != 2:
        raise ValueError("Coordinates must contain longitude and latitude.")

    longitude, latitude = coordinates

    for value in (longitude, latitude):
        if (
            isinstance(value, bool)
            or not isinstance(value, (int, float))
            or not isfinite(value)
        ):
            raise ValueError("Coordinates must be finite numbers.")

    if not -180 <= longitude <= 180 or not -90 <= latitude <= 90:
        raise ValueError("Coordinates are outside the valid range.")


def get_routes(origin, destination, via=None):
    """Fetch up to three driving routes from Mapbox."""
    validate_coordinate_pair(origin)
    validate_coordinate_pair(destination)

    if not settings.MAPBOX_ACCESS_TOKEN:
        raise RoutingServiceError("Mapbox token is not configured.")

    points = [origin]

    if via is not None:
        validate_coordinate_pair(via)
        points.append(via)

    points.append(destination)
    coordinates = ";".join(f"{point[0]},{point[1]}" for point in points)

    url = (
        "https://api.mapbox.com/directions/v5/mapbox/driving/"
        f"{coordinates}"
    )

    try:
        response = requests.get(
            url,
            params={
                "access_token": settings.MAPBOX_ACCESS_TOKEN,
                "alternatives": "true",
                "geometries": "geojson",
                "overview": "full",
                "steps": "false",
                "annotations": "distance,duration",
            },
            timeout=15,
        )
        response.raise_for_status()
        data = response.json()
    except (requests.RequestException, ValueError):
        # Avoid exposing the request URL, which contains the access token.
        raise RoutingServiceError("Could not retrieve routes from Mapbox.") from None

    routes = data.get("routes", [])
    if not routes:
        raise RoutingServiceError("No routes were found for these locations.")

    return routes