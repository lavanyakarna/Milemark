from math import isfinite

from .routing import validate_coordinate_pair


def _valid_non_negative_number(value):
    return (
        not isinstance(value, bool)
        and isinstance(value, (int, float))
        and isfinite(value)
        and value >= 0
    )


def extract_route_segments(route):
    """
    Extract segments from a Mapbox route.

    Segment distances and durations are adjusted proportionally so their
    totals match the route summary returned by Mapbox.
    """
    try:
        coordinates = route["geometry"]["coordinates"]
        legs = route["legs"]
        route_distance = route["distance"]
        route_duration = route["duration"]

        distances = []
        durations = []

        for leg in legs:
            annotation = leg["annotation"]
            leg_distances = annotation["distance"]
            leg_durations = annotation["duration"]

            if len(leg_distances) != len(leg_durations):
                raise ValueError("Segment distance and duration counts differ.")

            distances.extend(leg_distances)
            durations.extend(leg_durations)

    except (KeyError, TypeError):
        raise ValueError("Route data is missing required fields.") from None

    if len(coordinates) < 2 or len(distances) != len(coordinates) - 1:
        raise ValueError("Route geometry and segment counts do not match.")

    for coordinate in coordinates:
        validate_coordinate_pair(coordinate)

    all_numbers = [route_distance, route_duration, *distances, *durations]
    if not all(_valid_non_negative_number(value) for value in all_numbers):
        raise ValueError("Route distances and durations must be valid numbers.")

    total_distance = sum(distances)
    total_duration = sum(durations)

    if total_distance <= 0 or total_duration <= 0:
        raise ValueError("Route distance and duration must be greater than zero.")

    if route_distance <= 0 or route_duration <= 0:
        raise ValueError("Route summary distance and duration must be positive.")

    distance_scale = route_distance / total_distance
    duration_scale = route_duration / total_duration

    segments = []

    for index, (distance, duration) in enumerate(zip(distances, durations)):
        segments.append({
            "start": coordinates[index],
            "end": coordinates[index + 1],
            "distance_meters": distance * distance_scale,
            "duration_seconds": duration * duration_scale,
        })

    return segments