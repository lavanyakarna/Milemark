from django.http import JsonResponse
from django.views.decorators.http import require_GET

from .geocoding import GeocodingServiceError, search_places


@require_GET
def place_search(request):
    query = request.GET.get("q", "")

    try:
        places = search_places(query)
    except ValueError as error:
        return JsonResponse({"error": str(error)}, status=400)
    except GeocodingServiceError as error:
        return JsonResponse({"error": str(error)}, status=502)

    return JsonResponse({"places": places})