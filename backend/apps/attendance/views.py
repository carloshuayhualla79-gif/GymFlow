from datetime import date

from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from core.dates import local_day_end, local_day_start
from core.mixins import GymScopedMixin, resolve_gym_id
from core.permissions import IsGymAdmin, IsTrainer, HasActiveSubscription
from .models import Attendance
from .serializers import AttendanceSerializer, CheckInSerializer, AtRiskClientSerializer
from .services import AttendanceService, DuplicateCheckInError


def _parse_date_param(value: str) -> date:
    try:
        parsed = date.fromisoformat(value)
        local_day_end(parsed)  # 9999-12-31 no tiene día siguiente representable.
    except (ValueError, OverflowError):
        raise ValidationError({value: f"Formato de fecha inválido: '{value}'. Use YYYY-MM-DD."})
    return parsed


class AttendanceViewSet(
    GymScopedMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    queryset = Attendance.objects.select_related("client", "registered_by").all()
    serializer_class = AttendanceSerializer

    def get_permissions(self):
        if self.action == "check_in":
            return [IsAuthenticated(), IsTrainer(), HasActiveSubscription()]
        return [IsAuthenticated(), IsGymAdmin(), HasActiveSubscription()]

    def get_throttles(self):
        # Tope dedicado más ajustado que el genérico de usuario (1000/h): una
        # recepción real no hace más de un puñado de check-ins por minuto.
        if self.action == "check_in":
            self.throttle_scope = "checkin"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_queryset(self):
        qs = super().get_queryset()
        client_id = self.request.query_params.get("client_id", "").strip()
        date_from = self.request.query_params.get("date_from", "").strip()
        date_to = self.request.query_params.get("date_to", "").strip()

        if client_id:
            qs = qs.filter(client_id=client_id)
        if date_from:
            qs = qs.filter(check_in_time__gte=local_day_start(_parse_date_param(date_from)))
        if date_to:
            qs = qs.filter(check_in_time__lt=local_day_end(_parse_date_param(date_to)))
        # Explícito (no fiarse solo del Meta.ordering del modelo): el check-in
        # recién registrado debe aparecer primero en el historial del día, no
        # en una página siguiente.
        return qs.order_by("-check_in_time")

    @action(detail=False, methods=["post"], url_path="check-in")
    def check_in(self, request):
        serializer = CheckInSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        gym_id = resolve_gym_id(request)
        if not gym_id:
            raise ValidationError({"gym_id": "Se requiere gym_id."})

        try:
            record, result = AttendanceService.check_in(
                gym_id=gym_id,
                client_id=data["client_id"],
                method=data.get("check_in_method", Attendance.Method.MANUAL),
                registered_by=request.user,
                notes=data.get("notes", ""),
            )
        except DuplicateCheckInError:
            return Response(
                {"access_granted": False, "message": "El cliente ya registró entrada hoy."},
                status=status.HTTP_409_CONFLICT,
            )

        if result["access_granted"]:
            out = AttendanceSerializer(record, context={"request": request})
            return Response(
                {"access_granted": True, "message": result["message"], "attendance": out.data},
                status=status.HTTP_201_CREATED,
            )

        return Response(result, status=status.HTTP_200_OK)

    @action(detail=False, methods=["get"], url_path="at-risk")
    def at_risk(self, request):
        gym_id = resolve_gym_id(request)
        if not gym_id:
            raise ValidationError({"gym_id": "Se requiere gym_id."})

        clients = AttendanceService.get_at_risk(gym_id)
        serializer = AtRiskClientSerializer(clients, many=True)
        data = serializer.data
        return Response({"count": len(data), "results": data})
