import json
from datetime import datetime

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from .routing import RoutingServiceError
from .trip_planner import build_trip
from .weather import WeatherServiceError


@csrf_exempt
@require_POST
def plan_trip(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON body."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "Expected a JSON object."}, status=400)

    required_fields = (
        "origin",
        "destination",
        "departure",
        "load_lb",
        "interval_miles",
    )

    missing_fields = [field for field in required_fields if field not in data]
    if missing_fields:
        return JsonResponse(
            {"error": "Missing required fields.", "fields": missing_fields},
            status=400,
        )

    if not isinstance(data["departure"], str):
        return JsonResponse(
            {"error": "Departure must be an ISO datetime with a timezone."},
            status=400,
        )

    try:
        departure = datetime.fromisoformat(data["departure"])
    except ValueError:
        return JsonResponse(
            {"error": "Departure must be an ISO datetime with a timezone."},
            status=400,
        )

    try:
        trip = build_trip(
            origin=data["origin"],
            destination=data["destination"],
            departure=departure,
            load_lb=data["load_lb"],
            interval_miles=data["interval_miles"],
        )
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)
    except (RoutingServiceError, WeatherServiceError) as error:
        return JsonResponse({"error": str(error)}, status=502)

    return JsonResponse(trip)