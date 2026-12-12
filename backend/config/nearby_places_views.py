import json

from django.core.exceptions import RequestDataTooBig
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from .nearby_places import (
    DEFAULT_RADIUS_METERS,
    NearbyPlacesError,
    get_nearby_places,
)


MAX_BODY_BYTES = 128 * 1024


@csrf_exempt
@require_POST
def nearby_places(request):
    try:
        body = request.body
    except RequestDataTooBig:
        return JsonResponse(
            {"error": "Request body is too large."},
            status=413,
        )

    if len(body) > MAX_BODY_BYTES:
        return JsonResponse(
            {"error": "Request body is too large."},
            status=413,
        )

    try:
        data = json.loads(body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {"error": "Invalid JSON body."},
            status=400,
        )

    if not isinstance(data, dict):
        return JsonResponse(
            {"error": "Expected a JSON object."},
            status=400,
        )

    if "coordinates" not in data:
        return JsonResponse(
            {"error": "Missing coordinates."},
            status=400,
        )

    radius_meters = data.get(
        "radius_meters",
        DEFAULT_RADIUS_METERS,
    )

    try:
        result = get_nearby_places(
            coordinates=data["coordinates"],
            radius_meters=radius_meters,
        )
    except ValueError as error:
        return JsonResponse(
            {"error": str(error)},
            status=400,
        )
    except NearbyPlacesError as error:
        return JsonResponse(
            {"error": str(error)},
            status=502,
        )

    return JsonResponse(result)