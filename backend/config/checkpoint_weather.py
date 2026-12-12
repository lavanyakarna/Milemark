from datetime import datetime

from .risk import calculate_checkpoint_risk
from .weather_selection import forecast_at_time


def enrich_checkpoints(checkpoints, forecasts, load_lb):
    """Attach weather and risk to each checkpoint."""
    if len(checkpoints) != len(forecasts):
        raise ValueError("Each checkpoint must have one forecast.")

    # Validate the load even if all weather forecasts are unavailable.
    calculate_checkpoint_risk(0, 0, 0, load_lb)

    enriched = []

    for checkpoint, forecast in zip(checkpoints, forecasts):
        try:
            arrival = datetime.fromisoformat(checkpoint["eta"])
        except (KeyError, TypeError, ValueError):
            raise ValueError("Checkpoint has an invalid ETA.") from None

        weather = forecast_at_time(forecast, arrival)
        risk = None

        if weather["available"]:
            risk = calculate_checkpoint_risk(
                wind_mph=weather["wind_mph"],
                rain_in_per_hour=weather["rain_in_per_hour"],
                snow_in_per_hour=weather["snow_in_per_hour"],
                load_lb=load_lb,
            )

        enriched.append({
            **checkpoint,
            "weather": weather,
            "risk": risk,
        })

    return enriched