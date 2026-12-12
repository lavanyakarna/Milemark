from django.conf import settings
from django.contrib import admin
from django.urls import path

from .geocoding_views import place_search
from .heatmap_views import corridor_heatmap
from .nearby_places_views import nearby_places
from .trip_views import plan_trip
from .views import checkpoint_risk, health_check, route_options


urlpatterns = [
    path("api/health/", health_check, name="health-check"),
    path("api/risk/", checkpoint_risk, name="checkpoint-risk"),
    path("api/routes/", route_options, name="route-options"),
    path("api/places/", place_search, name="place-search"),
    path("api/trips/plan/", plan_trip, name="plan-trip"),
    path("api/heatmap/", corridor_heatmap, name="corridor-heatmap"),
    path("api/nearby-places/", nearby_places, name="nearby-places"),
]

# The demo doesn't use admin or persistent user accounts.
# Keep the admin page available only for local development.
if settings.DEBUG:
    urlpatterns.append(path("admin/", admin.site.urls))