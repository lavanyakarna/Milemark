from datetime import datetime, timedelta, timezone

from .segments import extract_route_segments


METERS_PER_MILE = 1609.344
ALLOWED_INTERVALS = (10, 25, 50)


def _interpolate_coordinate(start, end, fraction):
    """Interpolate between two [longitude, latitude] points."""
    longitude_difference = (end[0] - start[0] + 180) % 360 - 180

    longitude = start[0] + longitude_difference * fraction
    longitude = (longitude + 180) % 360 - 180

    latitude = start[1] + (end[1] - start[1]) * fraction

    return longitude, latitude


def sample_checkpoints(route, departure, interval_miles):
    """
    Return checkpoints with distance, location, ETA and following miles.

    Departure must include a timezone. Returned ETAs are in UTC.
    """
    if (
        isinstance(interval_miles, bool)
        or interval_miles not in ALLOWED_INTERVALS
    ):
        raise ValueError("Checkpoint interval must be 10, 25 or 50 miles.")

    if (
        not isinstance(departure, datetime)
        or departure.tzinfo is None
        or departure.utcoffset() is None
    ):
        raise ValueError("Departure must be a timezone-aware datetime.")

    departure_utc = departure.astimezone(timezone.utc)
    segments = extract_route_segments(route)
    total_distance = route["distance"]
    spacing = interval_miles * METERS_PER_MILE

    targets = [0.0]
    next_distance = spacing

    while next_distance < total_distance - 0.000001:
        targets.append(next_distance)
        next_distance += spacing

    targets.append(total_distance)

    checkpoints = []

    def add_checkpoint(distance_meters, longitude, latitude, elapsed_seconds):
        checkpoints.append({
            "distance_miles": distance_meters / METERS_PER_MILE,
            "longitude": longitude,
            "latitude": latitude,
            "eta": (
                departure_utc + timedelta(seconds=elapsed_seconds)
            ).isoformat(),
        })

    start = segments[0]["start"]
    add_checkpoint(0, start[0], start[1], 0)

    segment_index = 0
    segment_start_distance = 0.0
    elapsed_before_segment = 0.0

    for target in targets[1:-1]:
        while segment_index < len(segments):
            segment = segments[segment_index]
            segment_distance = segment["distance_meters"]

            if (
                segment_distance > 0
                and segment_start_distance + segment_distance >= target
            ):
                break

            segment_start_distance += segment_distance
            elapsed_before_segment += segment["duration_seconds"]
            segment_index += 1

        if segment_index == len(segments):
            raise ValueError("Checkpoint distance exceeds route data.")

        fraction = (target - segment_start_distance) / segment_distance

        longitude, latitude = _interpolate_coordinate(
            segment["start"],
            segment["end"],
            fraction,
        )

        elapsed = (
            elapsed_before_segment
            + fraction * segment["duration_seconds"]
        )

        add_checkpoint(target, longitude, latitude, elapsed)

    end = segments[-1]["end"]
    add_checkpoint(total_distance, end[0], end[1], route["duration"])

    for index, checkpoint in enumerate(checkpoints):
        if index + 1 < len(checkpoints):
            checkpoint["following_miles"] = (
                checkpoints[index + 1]["distance_miles"]
                - checkpoint["distance_miles"]
            )
        else:
            checkpoint["following_miles"] = 0.0

    return checkpoints