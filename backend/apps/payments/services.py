from datetime import date
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.clients.models import Client
from apps.memberships.models import MembershipPlan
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
            start_date = date.today()

        membership = MembershipService.create_from_plan(client, plan, start_date=start_date)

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
        return payment
