from .route_similarity import route_is_distinct
from .routing import RoutingServiceError, get_routes
from .waypoints import generate_waypoints


MAX_ROUTES = 3

# Avoid presenting an extremely long detour as a practical alternative.
MAX_DETOUR_FACTOR = 1.8


def plan_routes(origin, destination):
    """Find up to three distinct routes, including waypoint detours."""
    direct_routes = get_routes(origin, destination)
    accepted = []

    # First, keep distinct direct alternatives from Mapbox.
    for route in direct_routes:
        if route_is_distinct(route, accepted):
            accepted.append({**route, "route_source": "direct"})

        if len(accepted) == MAX_ROUTES:
            return accepted

    shortest_direct_distance = min(route["distance"] for route in direct_routes)

    # If needed, ask Mapbox for routes through intermediate points.
    for waypoint in generate_waypoints(origin, destination):
        try:
            detour_routes = get_routes(origin, destination, via=waypoint)
        except RoutingServiceError:
            # A waypoint can be unreachable; try the next candidate.
            continue

        for route in detour_routes:
            if route["distance"] > shortest_direct_distance * MAX_DETOUR_FACTOR:
                continue

            if route_is_distinct(route, accepted):
                accepted.append({**route, "route_source": "waypoint"})

            if len(accepted) == MAX_ROUTES:
                return accepted

    return accepted