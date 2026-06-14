from django.urls import path
from .views import (
    DashboardStatsView,
    DashboardAlertsView,
    CashReportView,
    PlatformStatsView,
)

urlpatterns = [
    path("stats/", DashboardStatsView.as_view(), name="dashboard-stats"),
    path("alerts/", DashboardAlertsView.as_view(), name="dashboard-alerts"),
    path("cash-report/", CashReportView.as_view(), name="dashboard-cash-report"),
    path("platform/", PlatformStatsView.as_view(), name="dashboard-platform"),
]
