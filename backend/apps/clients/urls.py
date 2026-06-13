from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ClientViewSet, ClientImportView, ClientDeleteAllView

router = DefaultRouter()
router.register("", ClientViewSet, basename="client")

urlpatterns = [
    path("import/", ClientImportView.as_view(), name="client-import"),
    path("delete-all/", ClientDeleteAllView.as_view(), name="client-delete-all"),
    path("", include(router.urls)),
]
