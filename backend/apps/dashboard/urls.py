from django.urls import path
from .views import DashboardStatsView, DashboardAlertsView

urlpatterns = [
    path("stats/", DashboardStatsView.as_view(), name="dashboard-stats"),
    path("alerts/", DashboardAlertsView.as_view(), name="dashboard-alerts"),
]
