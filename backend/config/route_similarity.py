from math import cos, floor, hypot, radians


# These are approximate thresholds, which we can tune after testing.
SAMPLE_SPACING_KM = 3.0
CLOSENESS_KM = 3.0
DUPLICATE_OVERLAP = 0.90


def _project(coordinate, reference):
    """
    Approximate a longitude/latitude point as kilometres relative to
    a reference point. Suitable for a lightweight route comparison.
    """
    longitude, latitude = coordinate
    reference_lon, reference_lat = reference

    lon_difference = (longitude - reference_lon + 180) % 360 - 180

    x = lon_difference * 111.32 * cos(radians(reference_lat))
    y = (latitude - reference_lat) * 111.32
    return x, y


def _sample_route(coordinates, reference):
    """Sample points at roughly regular distances along a route."""
    if len(coordinates) < 2:
        raise ValueError("A route must have at least two coordinates.")

    projected = [_project(point, reference) for point in coordinates]
    samples = [projected[0]]
    remaining = SAMPLE_SPACING_KM
    total_length = 0.0

    for start, end in zip(projected, projected[1:]):
        dx = end[0] - start[0]
        dy = end[1] - start[1]
        length = hypot(dx, dy)
        total_length += length

        if length == 0:
            continue

        while remaining <= length:
            fraction = remaining / length
            samples.append((
                start[0] + fraction * dx,
                start[1] + fraction * dy,
            ))
            remaining += SAMPLE_SPACING_KM

        remaining -= length

    if total_length == 0:
        raise ValueError("A route must have a non-zero length.")

    if samples[-1] != projected[-1]:
        samples.append(projected[-1])

    return samples


def route_overlap_fraction(candidate, existing):
    """
    Estimate the fraction of the candidate close to an existing route.

    Both arguments are Mapbox route objects with GeoJSON geometry.
    """
    candidate_coordinates = candidate["geometry"]["coordinates"]
    existing_coordinates = existing["geometry"]["coordinates"]

    if not existing_coordinates:
        raise ValueError("Existing route has no coordinates.")

    reference = existing_coordinates[0]

    candidate_points = _sample_route(candidate_coordinates, reference)
    existing_points = _sample_route(existing_coordinates, reference)

    # A spatial grid avoids comparing every point with every other point.
    grid = {}
    for x, y in existing_points:
        cell = (floor(x / CLOSENESS_KM), floor(y / CLOSENESS_KM))
        grid.setdefault(cell, []).append((x, y))

    matched = 0

    for x, y in candidate_points:
        cell_x = floor(x / CLOSENESS_KM)
        cell_y = floor(y / CLOSENESS_KM)

        nearby = (
            point
            for dx in (-1, 0, 1)
            for dy in (-1, 0, 1)
            for point in grid.get((cell_x + dx, cell_y + dy), [])
        )

        if any(hypot(x - px, y - py) <= CLOSENESS_KM for px, py in nearby):
            matched += 1

    return matched / len(candidate_points)


def route_is_distinct(candidate, existing_routes):
    """Check that a candidate differs from every accepted route."""
    return all(
        route_overlap_fraction(candidate, existing) < DUPLICATE_OVERLAP
        for existing in existing_routes
    )