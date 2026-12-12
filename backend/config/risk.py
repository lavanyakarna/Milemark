from math import isfinite


RISK_LEVELS = ("Low", "Moderate", "High", "Severe", "No Travel")


def calculate_checkpoint_risk(wind_mph, rain_in_per_hour, snow_in_per_hour, load_lb):
    """Classify checkpoint weather and apply the assessment's load rules."""

    values = {
        "wind_mph": wind_mph,
        "rain_in_per_hour": rain_in_per_hour,
        "snow_in_per_hour": snow_in_per_hour,
        "load_lb": load_lb,
    }

    for name, value in values.items():
        if (
            isinstance(value, bool)
            or not isinstance(value, (int, float))
            or not isfinite(value)
            or value < 0
        ):
            raise ValueError(f"{name} must be a finite, non-negative number")

    # Classify wind, including the load-specific rules.
    if wind_mph >= 55 or (wind_mph >= 45 and load_lb > 30_000):
        wind_risk = "No Travel"
    elif wind_mph >= 45 or (wind_mph >= 35 and load_lb > 40_000):
        wind_risk = "Severe"
    elif wind_mph >= 35:
        wind_risk = "High"
    elif wind_mph >= 25:
        wind_risk = "Moderate"
    else:
        wind_risk = "Low"

    if rain_in_per_hour > 1.0:
        rain_risk = "No Travel"
    elif rain_in_per_hour >= 0.50:
        rain_risk = "Severe"
    elif rain_in_per_hour >= 0.25:
        rain_risk = "High"
    elif rain_in_per_hour >= 0.10:
        rain_risk = "Moderate"
    else:
        rain_risk = "Low"

    if snow_in_per_hour > 3.0:
        snow_risk = "No Travel"
    elif snow_in_per_hour >= 2.0:
        snow_risk = "Severe"
    elif snow_in_per_hour >= 1.0:
        snow_risk = "High"
    elif snow_in_per_hour >= 0.5:
        snow_risk = "Moderate"
    else:
        snow_risk = "Low"

    overall_risk = max(
        (wind_risk, rain_risk, snow_risk),
        key=RISK_LEVELS.index,
    )

    return {
        "wind": wind_risk,
        "rain": rain_risk,
        "snow": snow_risk,
        "overall": overall_risk,
    }