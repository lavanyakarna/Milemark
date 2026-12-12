from math import isfinite

from .risk import RISK_LEVELS


RISK_SCORES = {
    "Low": 0,
    "Moderate": 1,
    "High": 2,
    "Severe": 3,
    "No Travel": 4,
}


def summarize_route(route_id, checkpoints, duration_seconds):
    """Summarize checkpoint risk across the miles that follow them."""
    if (
        isinstance(duration_seconds, bool)
        or not isinstance(duration_seconds, (int, float))
        or not isfinite(duration_seconds)
        or duration_seconds < 0
    ):
        raise ValueError("Route duration must be a non-negative number.")

    if not checkpoints:
        raise ValueError("A route must have checkpoints.")

    miles_by_risk = {level: 0.0 for level in RISK_LEVELS}
    miles_by_risk["Unknown"] = 0.0

    has_no_travel = False
    has_unknown_weather = False
    weighted_risk = 0.0
    known_miles = 0.0

    for checkpoint in checkpoints:
        miles = checkpoint.get("following_miles")

        if (
            isinstance(miles, bool)
            or not isinstance(miles, (int, float))
            or not isfinite(miles)
            or miles < 0
        ):
            raise ValueError("Checkpoint following miles must be valid.")

        risk = checkpoint.get("risk")

        if risk is None:
            level = "Unknown"
            has_unknown_weather = True
        else:
            if not isinstance(risk, dict) or risk.get("overall") not in RISK_SCORES:
                raise ValueError("Checkpoint has an invalid risk level.")

            level = risk["overall"]

            if level == "No Travel":
                has_no_travel = True

            weighted_risk += RISK_SCORES[level] * miles
            known_miles += miles

        miles_by_risk[level] += miles

    average_risk = weighted_risk / known_miles if known_miles > 0 else None

    return {
        "route_id": route_id,
        "miles_by_risk": miles_by_risk,
        "no_travel_miles": miles_by_risk["No Travel"],
        "severe_miles": miles_by_risk["Severe"],
        "high_miles": miles_by_risk["High"],
        "unknown_miles": miles_by_risk["Unknown"],
        "average_risk": average_risk,
        "duration_minutes": duration_seconds / 60,
        "has_no_travel": has_no_travel,
        "has_unknown_weather": has_unknown_weather,
    }