from math import cos, hypot, radians

from .routing import validate_coordinate_pair


def generate_waypoints(origin, destination):
    """
    Generate possible detour points on both sides of a trip.

    These are candidates only: the routing API must still find roads,
    and the resulting routes must be checked for duplicates.
    """
    validate_coordinate_pair(origin)
    validate_coordinate_pair(destination)

    origin_lon, origin_lat = origin
    destination_lon, destination_lat = destination

    # Use the shorter longitude difference when crossing the date line.
    longitude_difference = (destination_lon - origin_lon + 180) % 360 - 180
    latitude_difference = destination_lat - origin_lat

    midpoint_lat = (origin_lat + destination_lat) / 2
    midpoint_lon = origin_lon + longitude_difference / 2

    # Approximate east/north distances in kilometres around the midpoint.
    longitude_scale = 111.32 * cos(radians(midpoint_lat))
    if abs(longitude_scale) < 1:
        return []

    east_km = longitude_difference * longitude_scale
    north_km = latitude_difference * 111.32
    straight_line_km = hypot(east_km, north_km)

    if straight_line_km == 0:
        return []

    # A perpendicular unit vector gives points on either side of the trip.
    perpendicular_east = -north_km / straight_line_km
    perpendicular_north = east_km / straight_line_km

    candidates = []

    for fraction in (0.12, 0.25):
        offset_km = min(straight_line_km * fraction, 80)

        for side in (1, -1):
            longitude = midpoint_lon + (
                side * offset_km * perpendicular_east / longitude_scale
            )
            latitude = midpoint_lat + (
                side * offset_km * perpendicular_north / 111.32
            )

            # Normalize longitude and discard invalid latitudes.
            longitude = (longitude + 180) % 360 - 180

            if -90 <= latitude <= 90:
                candidates.append([longitude, latitude])

    return candidates