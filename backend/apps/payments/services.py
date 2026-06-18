from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.clients.models import Client
from apps.memberships.models import Membership, MembershipPlan
from apps.memberships.services import MembershipService
from .models import Payment


class PaymentService:

    @staticmethod
    @transaction.atomic
    def create_with_membership(
        gym_id,
        client_id,
        plan_id,
        amount,
        method,
        currency="PEN",
        start_date=None,
        reference="",
        notes="",
    ):
        try:
            client = Client.objects.get(pk=client_id, gym_id=gym_id, deleted_at__isnull=True)
        except Client.DoesNotExist:
            raise ValidationError({"client_id": "Cliente no encontrado en este gimnasio."})

        try:
            plan = MembershipPlan.objects.get(pk=plan_id, gym_id=gym_id, is_active=True)
        except MembershipPlan.DoesNotExist:
            raise ValidationError({"plan_id": "Plan no encontrado o inactivo."})

        if start_date is None:
            start_date = timezone.localdate()

        membership = MembershipService.create_from_plan(client, plan, start_date=start_date)

        # Renovación: la membresía nueva reemplaza cualquier membresía activa o
        # congelada previa del cliente. Así no quedan dos membresías activas a la
        # vez ni la anterior (por vencer) sigue apareciendo en alertas.
        Membership.objects.filter(
            client=client,
            status__in=[Membership.Status.ACTIVE, Membership.Status.FROZEN],
        ).exclude(pk=membership.pk).update(status=Membership.Status.EXPIRED)

        payment = Payment.objects.create(
            gym_id=gym_id,
            client=client,
            membership=membership,
            amount=amount,
            currency=currency,
            method=method,
            reference=reference,
            notes=notes,
        )

        # Refresca el dashboard de inmediato (stats y alertas están cacheados 60s).
        cache.delete(f"dashboard_stats_{gym_id}")
        cache.delete(f"dashboard_alerts_{gym_id}")
        return payment
