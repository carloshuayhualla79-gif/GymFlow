from datetime import timedelta

from django.utils import timezone
from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import GymScopedMixin, resolve_gym_id
from core.permissions import IsGymAdmin, IsTrainer, HasActiveSubscription
from apps.clients.models import Client
from apps.dashboard.services import DashboardService
from .models import MembershipPlan, Membership
from .serializers import MembershipPlanSerializer, MembershipSerializer
from .services import MembershipService


class MembershipPlanViewSet(GymScopedMixin, viewsets.ModelViewSet):
    serializer_class = MembershipPlanSerializer
    queryset = MembershipPlan.objects.all()

    def get_permissions(self):
        if self.action in ("list", "retrieve", "active"):
            return [IsAuthenticated(), IsTrainer(), HasActiveSubscription()]
        return [IsAuthenticated(), IsGymAdmin(), HasActiveSubscription()]

    def get_queryset(self):
        return super().get_queryset().order_by("name")

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=["is_active"])

    @action(detail=False, methods=["get"], url_path="active")
    def active(self, request):
        """Planes activos para el selector de asignación."""
        qs = self.get_queryset().filter(is_active=True)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)


class MembershipViewSet(GymScopedMixin, viewsets.ModelViewSet):
    serializer_class = MembershipSerializer
    queryset = Membership.objects.select_related("client", "plan").all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve", "expiring"):
            return [IsAuthenticated(), IsTrainer(), HasActiveSubscription()]
        return [IsAuthenticated(), IsGymAdmin(), HasActiveSubscription()]

    def get_queryset(self):
        qs = super().get_queryset()
        status_filter = self.request.query_params.get("status", "").strip()
        client_id = self.request.query_params.get("client_id", "").strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        if client_id:
            qs = qs.filter(client_id=client_id)
        return qs

    def perform_create(self, serializer):
        data = self.request.data
        gym_id = resolve_gym_id(self.request)
        if not gym_id:
            raise ValidationError({"gym_id": "Se requiere gym_id."})

        try:
            client = Client.objects.get(
                pk=data.get("client_id"), gym_id=gym_id, deleted_at__isnull=True
            )
        except Client.DoesNotExist:
            raise ValidationError({"client_id": "Cliente no encontrado en este gimnasio."})

        try:
            plan = MembershipPlan.objects.get(pk=data.get("plan_id"), gym_id=gym_id, is_active=True)
        except MembershipPlan.DoesNotExist:
            raise ValidationError({"plan_id": "Plan no encontrado o inactivo."})

        start_date = serializer.validated_data.get("start_date")
        notes = serializer.validated_data.get("notes", "")
        MembershipService.create_from_plan(client, plan, start_date=start_date, notes=notes)
        # Sin esto, la alerta de "por vencer"/"vencida" sigue mostrándose hasta
        # 60s (el TTL del caché) después de renovar — confunde y puede llevar
        # a asignarle otra membresía sin querer, creyendo que no se guardó.
        DashboardService.invalidate_cache(gym_id)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response({"detail": "Membresía creada correctamente."}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def freeze(self, request, pk=None):
        membership = self.get_object()
        MembershipService.freeze(membership)
        DashboardService.invalidate_cache(membership.gym_id)
        return Response({"detail": "Membresía congelada."})

    @action(detail=True, methods=["post"])
    def unfreeze(self, request, pk=None):
        membership = self.get_object()
        MembershipService.unfreeze(membership)
        DashboardService.invalidate_cache(membership.gym_id)
        return Response({"detail": "Membresía reactivada."})

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        membership = self.get_object()
        MembershipService.cancel(membership)
        DashboardService.invalidate_cache(membership.gym_id)
        return Response({"detail": "Membresía cancelada."})

    @action(detail=False, methods=["get"])
    def expiring(self, request):
        """Membresías activas que vencen en los próximos N días (?days=, default 7)."""
        raw_days = request.query_params.get("days", "7").strip()
        try:
            days = int(raw_days)
        except ValueError:
            raise ValidationError({"days": "Debe ser un número entero."})
        if days < 1 or days > 90:
            raise ValidationError({"days": "Debe estar entre 1 y 90."})

        today = timezone.localdate()
        cutoff = today + timedelta(days=days)
        qs = self.get_queryset().filter(
            status=Membership.Status.ACTIVE,
            end_date__range=(today, cutoff),
            client__deleted_at__isnull=True,
        ).order_by("end_date")  # los que vencen primero, arriba

        # Un cliente solo aparece una vez (su membresía más próxima a vencer),
        # aunque tenga varias activas por datos antiguos.
        seen, unique = set(), []
        for m in qs:
            if m.client_id in seen:
                continue
            seen.add(m.client_id)
            unique.append(m)

        serializer = self.get_serializer(unique, many=True)
        return Response(serializer.data)
