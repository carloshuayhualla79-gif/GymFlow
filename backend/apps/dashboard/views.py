from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.mixins import resolve_gym_id
from core.permissions import IsGymAdmin
from .serializers import DashboardStatsSerializer, DashboardAlertSerializer
from .services import DashboardService


class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated, IsGymAdmin]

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
    permission_classes = [IsAuthenticated, IsGymAdmin]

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
