from django.contrib import admin
from django.conf import settings
from django.urls import path, include
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

api_v1_patterns = [
    path("auth/", include("apps.users.auth_urls")),
    path("users/", include("apps.users.staff_urls")),
    path("gyms/", include("apps.gyms.urls")),
    path("clients/", include("apps.clients.urls")),
    path("memberships/", include("apps.memberships.urls")),
    path("payments/", include("apps.payments.urls")),
    path("attendance/", include("apps.attendance.urls")),
    path("dashboard/", include("apps.dashboard.urls")),
    path("billing/", include("apps.billing.urls")),
]

urlpatterns = [
    # La ruta del admin es configurable (DJANGO_ADMIN_PATH): en producción se
    # usa un valor secreto para que no sea fácil de encontrar/atacar.
    path(settings.ADMIN_PATH, admin.site.urls),
    path("api/v1/", include(api_v1_patterns)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("health/", include("core.urls")),
]

if settings.DEBUG:
    import debug_toolbar
    from django.conf.urls.static import static
    urlpatterns = [
        path("__debug__/", include(debug_toolbar.urls)),
    ] + urlpatterns
    # Servir archivos subidos (fotos de clientes) en desarrollo. En producción
    # los sirve Cloudflare R2 directamente, no Django.
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
