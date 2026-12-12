import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from .heatmap import build_corridor_heatmap
from .weather import WeatherServiceError


@csrf_exempt
@require_POST
def corridor_heatmap(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON body."}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "Expected a JSON object."}, status=400)

    if "coordinates" not in data or "load_lb" not in data:
        return JsonResponse(
            {"error": "Corridor coordinates and load weight are required."},
            status=400,
        )

    try:
        heatmap = build_corridor_heatmap(
            coordinates=data["coordinates"],
            load_lb=data["load_lb"],
        )
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)
    except WeatherServiceError as error:
        return JsonResponse({"error": str(error)}, status=502)

    return JsonResponse(heatmap)