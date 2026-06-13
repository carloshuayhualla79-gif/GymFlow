from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ClientViewSet, ClientImportView

router = DefaultRouter()
router.register("", ClientViewSet, basename="client")

urlpatterns = [
    path("import/", ClientImportView.as_view(), name="client-import"),
    path("", include(router.urls)),
]
