from django.utils import timezone
from django.db.models import Q, Prefetch
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import GymScopedMixin, resolve_gym_id
from core.permissions import IsGymAdmin, IsTrainer
from apps.memberships.models import Membership
from .models import Client
from .serializers import ClientSerializer
from .services import generate_client_code


class ClientViewSet(GymScopedMixin, viewsets.ModelViewSet):
    serializer_class = ClientSerializer
    permission_classes = [IsAuthenticated, IsTrainer]
    queryset = Client.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()  # GymScopedMixin filtra por gym + deleted_at
        qs = qs.prefetch_related(
            Prefetch("memberships", queryset=Membership.objects.select_related("plan"))
        )
        search = self.request.query_params.get("search", "").strip()
        status_filter = self.request.query_params.get("status", "").strip()

        if search:
            qs = qs.filter(
                Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(document_number__icontains=search)
                | Q(client_code__icontains=search)
                | Q(phone__icontains=search)
            )
        if status_filter:
            qs = qs.filter(status=status_filter)

        return qs.order_by("-created_at")

    def perform_create(self, serializer):
        from apps.gyms.models import Gym
        from rest_framework.exceptions import ValidationError
        gym_id = resolve_gym_id(self.request)
        if not gym_id:
            raise ValidationError({"gym_id": "Se requiere gym_id."})
        try:
            gym = Gym.objects.get(pk=gym_id)
        except Gym.DoesNotExist:
            raise ValidationError({"gym_id": "Gimnasio no encontrado."})
        code = generate_client_code(gym)
        serializer.save(gym=gym, client_code=code)

    def destroy(self, request, *args, **kwargs):
        client = self.get_object()
        client.deleted_at = timezone.now()
        client.status = Client.Status.INACTIVE
        client.save(update_fields=["deleted_at", "status"])
        return Response(status=status.HTTP_204_NO_CONTENT)
