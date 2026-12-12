from datetime import datetime, timedelta, timezone

from .checkpoint_weather import enrich_checkpoints
from .checkpoints import ALLOWED_INTERVALS, sample_checkpoints
from .corridor import generate_corridor_points
from .recommendation import RouteRiskSummary, recommend_route
from .risk import calculate_checkpoint_risk
from .route_planner import plan_routes
from .route_summary import summarize_route
from .weather import get_hourly_forecasts


MAX_CHECKPOINTS = 600


def build_trip(origin, destination, departure, load_lb, interval_miles):
    """Build route options with checkpoint weather and a recommendation."""
    if (
        not isinstance(departure, datetime)
        or departure.tzinfo is None
        or departure.utcoffset() is None
    ):
        raise ValueError("Departure must be a timezone-aware datetime.")

    if (
        isinstance(interval_miles, bool)
        or interval_miles not in ALLOWED_INTERVALS
    ):
        raise ValueError("Checkpoint interval must be 10, 25 or 50 miles.")

    # Validate the load before making any external requests.
    calculate_checkpoint_risk(0, 0, 0, load_lb)

    routes = plan_routes(origin, destination)
    departure_utc = departure.astimezone(timezone.utc)

    checkpoint_groups = [
        sample_checkpoints(route, departure_utc, interval_miles)
        for route in routes
    ]

    all_checkpoints = [
        checkpoint
        for group in checkpoint_groups
        for checkpoint in group
    ]

    if len(all_checkpoints) > MAX_CHECKPOINTS:
        raise ValueError(
            "This trip has too many checkpoints. "
            "Please choose a larger checkpoint interval."
        )

    coordinates = [
        [checkpoint["longitude"], checkpoint["latitude"]]
        for checkpoint in all_checkpoints
    ]

    now = datetime.now(timezone.utc)
    latest_arrival = max(
        datetime.fromisoformat(checkpoint["eta"])
        for checkpoint in all_checkpoints
    )

    latest_needed = max(latest_arrival, now + timedelta(hours=48))
    latest_needed += timedelta(hours=1)

    days_needed = (latest_needed.date() - now.date()).days + 1
    forecast_days = min(16, max(1, days_needed))

    forecasts = get_hourly_forecasts(
        coordinates,
        forecast_days=forecast_days,
    )

    results = []
    recommendation_candidates = []
    forecast_index = 0

    for index, (route, checkpoints) in enumerate(
        zip(routes, checkpoint_groups),
        start=1,
    ):
        count = len(checkpoints)
        route_forecasts = forecasts[forecast_index:forecast_index + count]
        forecast_index += count

        enriched = enrich_checkpoints(checkpoints, route_forecasts, load_lb)

        route_id = f"route-{index}"
        summary = summarize_route(route_id, enriched, route["duration"])

        results.append({
            "id": route_id,
            "source": route.get("route_source", "direct"),
            "geometry": route["geometry"],
            "distance_miles": route["distance"] / 1609.344,
            "duration_minutes": route["duration"] / 60,
            "checkpoints": enriched,
            "summary": summary,
        })

        if summary["average_risk"] is not None:
            recommendation_candidates.append(
                RouteRiskSummary(
                    route_id=route_id,
                    no_travel_miles=summary["no_travel_miles"],
                    severe_miles=summary["severe_miles"],
                    high_miles=summary["high_miles"],
                    average_risk=summary["average_risk"],
                    duration_minutes=summary["duration_minutes"],
                    has_no_travel=summary["has_no_travel"],
                    unknown_miles=summary["unknown_miles"],
                    has_unknown_weather=summary["has_unknown_weather"],
                )
            )

    recommendation = recommend_route(recommendation_candidates)

    return {
        "routes": results,
        "recommended_route_id": (
            recommendation.route_id if recommendation is not None else None
        ),
        "corridor_points": generate_corridor_points(routes, departure_utc),
        "notice": (
            None if len(results) == 3
            else f"Only {len(results)} distinct route(s) could be found."
        ),
    }