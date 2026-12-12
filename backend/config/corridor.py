from math import cos, hypot, radians

from .checkpoints import sample_checkpoints


CORRIDOR_SPACING_MILES = 25
SIDE_OFFSET_KM = 25
MAX_CORRIDOR_POINTS = 180


def generate_corridor_points(routes, departure):
    """
    Generate sample points along and beside the supplied routes.

    The point limit keeps forecast requests manageable for long trips.
    """
    points = []
    seen = set()

    for route in routes:
        checkpoints = sample_checkpoints(
            route,
            departure,
            CORRIDOR_SPACING_MILES,
        )

        centers = [
            [checkpoint["longitude"], checkpoint["latitude"]]
            for checkpoint in checkpoints
        ]

        for index, center in enumerate(centers):
            longitude, latitude = center

            previous = centers[max(0, index - 1)]
            following = centers[min(len(centers) - 1, index + 1)]

            longitude_scale = 111.32 * cos(radians(latitude))

            # Avoid unstable longitude calculations very close to a pole.
            if abs(longitude_scale) < 1:
                offsets = [(0, 0)]
            else:
                lon_difference = (
                    (following[0] - previous[0] + 180) % 360 - 180
                )

                east = lon_difference * longitude_scale
                north = (following[1] - previous[1]) * 111.32
                length = hypot(east, north)

                if length == 0:
                    perpendicular_east = 0
                    perpendicular_north = 1
                else:
                    perpendicular_east = -north / length
                    perpendicular_north = east / length

                offsets = [
                    (0, 0),
                    (
                        SIDE_OFFSET_KM * perpendicular_east,
                        SIDE_OFFSET_KM * perpendicular_north,
                    ),
                    (
                        -SIDE_OFFSET_KM * perpendicular_east,
                        -SIDE_OFFSET_KM * perpendicular_north,
                    ),
                ]

            for east_offset, north_offset in offsets:
                if abs(longitude_scale) < 1:
                    point_lon = longitude
                else:
                    point_lon = longitude + east_offset / longitude_scale

                point_lat = latitude + north_offset / 111.32
                point_lon = (point_lon + 180) % 360 - 180

                if not -90 <= point_lat <= 90:
                    continue

                # Avoid requesting nearly identical locations repeatedly.
                key = (round(point_lon, 2), round(point_lat, 2))

                if key not in seen:
                    seen.add(key)
                    points.append([point_lon, point_lat])

    if len(points) > MAX_CORRIDOR_POINTS:
        # Retain points from across the complete set rather than only
        # keeping the beginning of a long journey.
        last_index = len(points) - 1
        points = [
            points[round(index * last_index / (MAX_CORRIDOR_POINTS - 1))]
            for index in range(MAX_CORRIDOR_POINTS)
        ]

    return points