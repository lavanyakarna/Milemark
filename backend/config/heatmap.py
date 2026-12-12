from datetime import datetime, timedelta, timezone

from .corridor import MAX_CORRIDOR_POINTS
from .risk import calculate_checkpoint_risk
from .routing import validate_coordinate_pair
from .weather import WeatherServiceError, get_hourly_forecasts
from .weather_selection import forecast_at_time


HEATMAP_HOURS = 48


def build_corridor_heatmap(coordinates, load_lb, as_of=None):
    """
    Calculate hourly weather risk for corridor points.

    Hour 0 is based on as_of; hour 48 is 48 hours later.
    """
    if (
        not isinstance(coordinates, list)
        or not 1 <= len(coordinates) <= MAX_CORRIDOR_POINTS
    ):
        raise ValueError(
            f"Provide between 1 and {MAX_CORRIDOR_POINTS} corridor points."
        )

    for coordinate in coordinates:
        validate_coordinate_pair(coordinate)

    # Validate the load before making a weather request.
    calculate_checkpoint_risk(0, 0, 0, load_lb)

    if as_of is None:
        as_of = datetime.now(timezone.utc)

    if (
        not isinstance(as_of, datetime)
        or as_of.tzinfo is None
        or as_of.utcoffset() is None
    ):
        raise ValueError("Heatmap time must include a timezone.")

    as_of = as_of.astimezone(timezone.utc)

    times = [
        as_of + timedelta(hours=hour)
        for hour in range(HEATMAP_HOURS + 1)
    ]

    # Add an hour so the last requested time can select the next
    # forecast hour when it falls between hourly timestamps.
    latest_needed = times[-1] + timedelta(hours=1)
    days_needed = (latest_needed.date() - as_of.date()).days + 1
    forecast_days = min(16, max(1, days_needed))

    forecasts = get_hourly_forecasts(
        coordinates,
        forecast_days=forecast_days,
    )

    if len(forecasts) != len(coordinates):
        raise WeatherServiceError("Heatmap forecast count does not match.")

    points = []

    for coordinate, forecast in zip(coordinates, forecasts):
        levels = []

        for time in times:
            weather = forecast_at_time(forecast, time)

            if not weather["available"]:
                levels.append(None)
                continue

            risk = calculate_checkpoint_risk(
                wind_mph=weather["wind_mph"],
                rain_in_per_hour=weather["rain_in_per_hour"],
                snow_in_per_hour=weather["snow_in_per_hour"],
                load_lb=load_lb,
            )

            levels.append(risk["overall"])

        points.append({
            "longitude": coordinate[0],
            "latitude": coordinate[1],
            "levels": levels,
        })

    return {
        "times": [time.isoformat() for time in times],
        "points": points,
    }