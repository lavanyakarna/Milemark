from dataclasses import dataclass


@dataclass(frozen=True)
class RouteRiskSummary:
    route_id: str
    no_travel_miles: float
    severe_miles: float
    high_miles: float
    average_risk: float
    duration_minutes: float
    has_no_travel: bool = False
    unknown_miles: float = 0.0
    has_unknown_weather: bool = False


def recommend_route(routes):
    """
    Return the best eligible route, or None if none are eligible.

    Routes with No Travel conditions or incomplete weather are excluded.
    """
    eligible_routes = [
        route for route in routes
        if (
            route.no_travel_miles == 0
            and not route.has_no_travel
            and route.unknown_miles == 0
            and not route.has_unknown_weather
        )
    ]

    if not eligible_routes:
        return None

    return min(
        eligible_routes,
        key=lambda route: (
            route.severe_miles,
            route.high_miles,
            route.average_risk,
            route.duration_minutes,
        ),
    )