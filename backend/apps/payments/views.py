import csv
from datetime import date

from django.db.models import Count, Sum
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.csv_export import safe_row
from core.dates import local_day_end, local_day_start
from core.mixins import GymScopedMixin, resolve_gym_id
from core.permissions import IsGymAdmin, IsTrainer, HasActiveSubscription
from .models import Payment
from .serializers import PaymentSerializer, PaymentCreateSerializer
from .services import PaymentService


def _parse_date_param(value: str) -> date:
    try:
        parsed = date.fromisoformat(value)
        local_day_end(parsed)  # 9999-12-31 no tiene día siguiente representable.
    except (ValueError, OverflowError):
        raise ValidationError({value: f"Formato de fecha inválido: '{value}'. Use YYYY-MM-DD."})
    return parsed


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
            qs = qs.filter(created_at__gte=local_day_start(_parse_date_param(v)))
        if v := p.get("date_to", "").strip():
            qs = qs.filter(created_at__lt=local_day_end(_parse_date_param(v)))
        return qs

    @action(detail=False, methods=["get"],
            permission_classes=[IsAuthenticated, IsGymAdmin, HasActiveSubscription])
    def summary(self, request):
        """Total, nº de pagos y desglose por método del período filtrado.

        Respeta los mismos filtros que el listado (client_id, method,
        date_from, date_to): la pantalla de Pagos muestra cuánto sumó
        exactamente lo que el usuario está viendo.
        """
        qs = self.get_queryset()
        totals = qs.aggregate(total=Sum("amount"), count=Count("id"))
        method_labels = dict(Payment.Method.choices)
        by_method = [
            {
                "method": row["method"],
                "label": method_labels.get(row["method"], row["method"]),
                "total": str(row["total"] or 0),
                "count": row["count"],
            }
            for row in qs.values("method")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("-total")
        ]
        return Response({
            "total": str(totals["total"] or 0),
            "count": totals["count"] or 0,
            "by_method": by_method,
        })

    @action(detail=False, methods=["get"],
            permission_classes=[IsAuthenticated, IsGymAdmin, HasActiveSubscription])
    def export(self, request):
        """Exporta el período filtrado a CSV compatible con Excel.

        UTF-8 con BOM y separador ';' — sin ambos, el Excel configurado en
        español (es-PE) muestra tildes rotas o mete toda la fila en una celda.
        """
        qs = self.get_queryset()
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        filename = f"pagos_{timezone.localdate().isoformat()}.csv"
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        response.write("﻿")  # BOM: Excel detecta UTF-8

        writer = csv.writer(response, delimiter=";")
        method_labels = dict(Payment.Method.choices)
        writer.writerow([
            "Fecha", "Hora", "Cliente", "Plan", "Monto", "Moneda",
            "Método", "Referencia", "Vence membresía", "Notas",
        ])
        for p in qs.iterator():
            local_dt = timezone.localtime(p.created_at)
            writer.writerow(safe_row([
                local_dt.strftime("%d/%m/%Y"),
                local_dt.strftime("%H:%M"),
                f"{p.client.first_name} {p.client.last_name}",
                p.membership.plan.name if p.membership and p.membership.plan else "",
                p.amount,
                p.currency,
                method_labels.get(p.method, p.method),
                p.reference,
                p.membership.end_date.strftime("%d/%m/%Y") if p.membership else "",
                p.notes,
            ]))
        return response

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
