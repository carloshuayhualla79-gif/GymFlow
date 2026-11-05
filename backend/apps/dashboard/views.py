from datetime import date

from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.dates import local_day_end
from core.mixins import resolve_gym_id
from core.permissions import IsGymAdmin, HasActiveSubscription
from core.permissions import IsSuperAdmin
from .serializers import (
    DashboardStatsSerializer,
    DashboardAlertSerializer,
    CashReportSerializer,
    PlatformStatsSerializer,
)
from .services import DashboardService


class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated, IsGymAdmin, HasActiveSubscription]

    def get(self, request):
        gym_id = resolve_gym_id(request)
        if not gym_id:
            # El superadmin (dueño de plataforma) no tiene gym propio: devuelve
            # stats vacías en vez de 400 para no romper su dashboard. Un admin
            # de gym siempre trae gym_id en el token.
            if request.user.role == "superadmin":
                return Response(DashboardStatsSerializer(DashboardService.empty_stats()).data)
            raise ValidationError({"gym_id": "Se requiere gym_id."})
        stats = DashboardService.get_stats(gym_id)
        return Response(DashboardStatsSerializer(stats).data)


class DashboardAlertsView(APIView):
    permission_classes = [IsAuthenticated, IsGymAdmin, HasActiveSubscription]

    def get(self, request):
        gym_id = resolve_gym_id(request)
        if not gym_id:
            if request.user.role == "superadmin":
                return Response({"count": 0, "results": []})
            raise ValidationError({"gym_id": "Se requiere gym_id."})
        alerts = DashboardService.get_alerts(gym_id)
        serializer = DashboardAlertSerializer(alerts, many=True)
        data = serializer.data
        return Response({"count": len(data), "results": data})


class CashReportView(APIView):
    """Corte de caja: ingresos de un día agrupados por método de pago."""
    permission_classes = [IsAuthenticated, IsGymAdmin, HasActiveSubscription]

    def get(self, request):
        gym_id = resolve_gym_id(request)

        day_str = request.query_params.get("date", "").strip()
        if day_str:
            try:
                day = date.fromisoformat(day_str)
                local_day_end(day)  # 9999-12-31 no tiene día siguiente representable.
            except (ValueError, OverflowError):
                raise ValidationError({"date": "Formato inválido. Usa YYYY-MM-DD."})
        else:
            day = timezone.localdate()

        if not gym_id:
            if request.user.role == "superadmin":
                return Response(
                    CashReportSerializer(
                        {"date": day.isoformat(), "total": "0.00", "count": 0, "by_method": []}
                    ).data
                )
            raise ValidationError({"gym_id": "Se requiere gym_id."})

        report = DashboardService.get_cash_report(gym_id, day)
        return Response(CashReportSerializer(report).data)


class PlatformStatsView(APIView):
    """Totales de toda la plataforma. Solo superadmin (dueño de la plataforma)."""
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):
        stats = DashboardService.get_platform_stats()
        return Response(PlatformStatsSerializer(stats).data)
