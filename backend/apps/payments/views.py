from datetime import date

from rest_framework import viewsets, mixins, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import GymScopedMixin, resolve_gym_id
from core.permissions import IsGymAdmin, IsTrainer, HasActiveSubscription
from .models import Payment
from .serializers import PaymentSerializer, PaymentCreateSerializer
from .services import PaymentService


def _parse_date_param(value: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValidationError({value: f"Formato de fecha inválido: '{value}'. Use YYYY-MM-DD."})


class PaymentViewSet(
    GymScopedMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    queryset = Payment.objects.select_related("client", "membership__plan").all()

    def get_serializer_class(self):
        if self.action == "create":
            return PaymentCreateSerializer
        return PaymentSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated(), IsTrainer(), HasActiveSubscription()]
        return [IsAuthenticated(), IsGymAdmin(), HasActiveSubscription()]

    def get_queryset(self):
        qs = super().get_queryset().order_by("-created_at")
        p = self.request.query_params
        if v := p.get("client_id", "").strip():
            qs = qs.filter(client_id=v)
        if v := p.get("method", "").strip():
            qs = qs.filter(method=v)
        if v := p.get("date_from", "").strip():
            qs = qs.filter(created_at__date__gte=_parse_date_param(v))
        if v := p.get("date_to", "").strip():
            qs = qs.filter(created_at__date__lte=_parse_date_param(v))
        return qs

    def create(self, request, *args, **kwargs):
        serializer = PaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        gym_id = resolve_gym_id(request)

        data = serializer.validated_data
        payment = PaymentService.create_with_membership(
            gym_id=gym_id,
            client_id=data["client_id"],
            plan_id=data["plan_id"],
            amount=data["amount"],
            method=data["method"],
            currency=data.get("currency", "PEN"),
            start_date=data.get("start_date"),
            reference=data.get("reference", ""),
            notes=data.get("notes", ""),
        )
        out = PaymentSerializer(payment, context={"request": request})
        return Response(out.data, status=status.HTTP_201_CREATED)
