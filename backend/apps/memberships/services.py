from datetime import timedelta
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Membership


class MembershipService:

    @staticmethod
    def create_from_plan(client, plan, start_date=None, notes=""):
        if not plan.is_active:
            raise ValidationError({"plan": "El plan seleccionado no está activo."})
        if start_date is None:
            start_date = timezone.localdate()
        end_date = start_date + timedelta(days=plan.duration_days)
        # Un cliente solo puede tener UNA membresía vigente a la vez. Al asignar/
        # renovar, la anterior activa o congelada se da por vencida (sustituida),
        # para no acumular membresías duplicadas en alertas y "por vencer".
        Membership.objects.filter(
            client=client,
            status__in=[Membership.Status.ACTIVE, Membership.Status.FROZEN],
        ).update(status=Membership.Status.EXPIRED, frozen_at=None)
        return Membership.objects.create(
            gym=client.gym,
            client=client,
            plan=plan,
            start_date=start_date,
            end_date=end_date,
            status=Membership.Status.ACTIVE,
            notes=notes,
        )

    @staticmethod
    def freeze(membership):
        if membership.status != Membership.Status.ACTIVE:
            raise ValidationError({"detail": "Solo se puede congelar una membresía activa."})
        membership.status = Membership.Status.FROZEN
        membership.frozen_at = timezone.now()
        membership.save(update_fields=["status", "frozen_at", "updated_at"])

    @staticmethod
    def unfreeze(membership):
        if membership.status != Membership.Status.FROZEN:
            raise ValidationError({"detail": "La membresía no está congelada."})
        frozen_date = timezone.localtime(membership.frozen_at).date()
        days_frozen = (timezone.localdate() - frozen_date).days
        membership.frozen_days += days_frozen
        membership.end_date += timedelta(days=days_frozen)
        membership.status = Membership.Status.ACTIVE
        membership.frozen_at = None
        membership.save(update_fields=["status", "frozen_at", "frozen_days", "end_date", "updated_at"])

    @staticmethod
    def cancel(membership):
        if membership.status in (Membership.Status.EXPIRED, Membership.Status.CANCELLED):
            raise ValidationError({"detail": "La membresía ya está vencida o cancelada."})
        membership.status = Membership.Status.CANCELLED
        membership.save(update_fields=["status", "updated_at"])
