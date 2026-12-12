from bisect import bisect_left
from datetime import datetime, timezone
from math import isfinite


def _valid_weather_value(value):
    return (
        not isinstance(value, bool)
        and isinstance(value, (int, float))
        and isfinite(value)
        and value >= 0
    )


def forecast_at_time(forecast, arrival):
    """Select an hourly forecast for a timezone-aware arrival time."""
    if (
        not isinstance(arrival, datetime)
        or arrival.tzinfo is None
        or arrival.utcoffset() is None
    ):
        raise ValueError("Arrival must be a timezone-aware datetime.")

    hourly = forecast.get("hourly")
    if not isinstance(hourly, dict):
        return {"available": False, "reason": "invalid_forecast"}

    times = hourly.get("time")

    if (
        not isinstance(times, list)
        or not times
        or not all(_valid_weather_value(value) for value in times)
        or any(later <= earlier for earlier, later in zip(times, times[1:]))
    ):
        return {"available": False, "reason": "invalid_forecast"}

    arrival_timestamp = arrival.timestamp()

    if arrival_timestamp < times[0] or arrival_timestamp > times[-1]:
        return {"available": False, "reason": "outside_forecast"}

    index = bisect_left(times, arrival_timestamp)

    try:
        wind = hourly["wind_speed_10m"][index]
        rain = hourly["rain"][index]
        showers = hourly["showers"][index]
        snow = hourly["snowfall"][index]
    except (KeyError, IndexError, TypeError):
        return {"available": False, "reason": "invalid_forecast"}

    if not all(_valid_weather_value(value) for value in (wind, rain, showers, snow)):
        return {"available": False, "reason": "missing_weather_values"}

    return {
        "available": True,
        "forecast_time": datetime.fromtimestamp(
            times[index], timezone.utc
        ).isoformat(),
        "wind_mph": wind,
        "rain_in_per_hour": rain + showers,
        "snow_in_per_hour": snow,
    }