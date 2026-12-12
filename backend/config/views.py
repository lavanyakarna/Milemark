import json
from .route_planner import plan_routes
from .routing import RoutingServiceError

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from .risk import calculate_checkpoint_risk


def health_check(request):
    return JsonResponse({
        "status": "ok",
        "message": "Weather-Aware Truck Routing API is running",
    })


@csrf_exempt
@require_POST
def checkpoint_risk(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON body."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "Expected a JSON object."}, status=400)

    required_fields = (
        "wind_mph",
        "rain_in_per_hour",
        "snow_in_per_hour",
        "load_lb",
    )

    missing_fields = [field for field in required_fields if field not in data]
    if missing_fields:
        return JsonResponse(
            {"error": "Missing required fields.", "fields": missing_fields},
            status=400,
        )

    try:
        result = calculate_checkpoint_risk(
            **{field: data[field] for field in required_fields}
        )
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)

    return JsonResponse(result)

@csrf_exempt
@require_POST
def route_options(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON body."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "Expected a JSON object."}, status=400)

    if "origin" not in data or "destination" not in data:
        return JsonResponse(
            {"error": "Origin and destination coordinates are required."},
            status=400,
        )

    try:
        routes = plan_routes(data["origin"], data["destination"])
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)
    except RoutingServiceError as error:
        return JsonResponse({"error": str(error)}, status=502)

    notice = None
    if len(routes) < 3:
        notice = f"Only {len(routes)} distinct route(s) could be found."

    return JsonResponse({
        "routes": routes,
        "notice": notice,
    })