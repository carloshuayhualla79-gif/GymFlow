from datetime import timedelta

from django.db import IntegrityError
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.clients.models import Client
from apps.memberships.models import Membership
from core.dates import local_day_start
from .models import Attendance


class DuplicateCheckInError(Exception):
    pass


class AttendanceService:

    @staticmethod
    def check_in(gym_id, client_id, method=Attendance.Method.MANUAL, registered_by=None, notes=""):
        try:
            client = Client.objects.get(pk=client_id, gym_id=gym_id, deleted_at__isnull=True)
        except Client.DoesNotExist:
            raise ValidationError({"client_id": "Cliente no encontrado en este gimnasio."})

        today = timezone.localdate()
        if Attendance.objects.filter(gym_id=gym_id, client=client, check_in_time__date=today).exists():
            raise DuplicateCheckInError()

        # Vigente = activa Y aún no vencida por fecha (cubre el caso de que el
        # cron de expiración no haya corrido, p. ej. en plan free).
        has_active = Membership.objects.filter(
            client=client, gym_id=gym_id,
            status=Membership.Status.ACTIVE,
            end_date__gte=today,
        ).exists()

        if not has_active:
            # Distinguir entre "tiene una membresía vencida" y "nunca tuvo".
            latest = (
                Membership.objects.filter(client=client, gym_id=gym_id)
                .order_by("-end_date")
                .first()
            )
            if latest and latest.end_date < today:
                message = f"Membresía vencida el {latest.end_date.strftime('%d/%m/%Y')}. Acceso denegado."
            elif latest:
                message = "Membresía no vigente. Acceso denegado."
            else:
                message = "Sin membresía. Acceso denegado."
            return None, {"access_granted": False, "message": message}

        try:
            record = Attendance.objects.create(
                gym_id=gym_id,
                client=client,
                check_in_method=method,
                registered_by=registered_by,
                notes=notes,
            )
        except IntegrityError:
            raise DuplicateCheckInError()

        return record, {"access_granted": True, "message": f"Bienvenido/a, {client.first_name}!"}

    @staticmethod
    def get_at_risk(gym_id):
        cutoff = timezone.localdate() - timedelta(days=14)
        # "No ha venido en 14 días" solo aplica a quien alguna vez vino. Un
        # cliente recién creado sin ningún check-in todavía no está "en riesgo".
        ever_checked_in_ids = (
            Attendance.objects.filter(gym_id=gym_id)
            .values_list("client_id", flat=True)
            .distinct()
        )
        checked_in_recently_ids = (
            Attendance.objects.filter(gym_id=gym_id, check_in_time__gte=local_day_start(cutoff))
            .values_list("client_id", flat=True)
            .distinct()
        )
        return (
            Client.objects.filter(
                gym_id=gym_id,
                status=Client.Status.ACTIVE,
                deleted_at__isnull=True,
                id__in=ever_checked_in_ids,
            )
            .exclude(id__in=checked_in_recently_ids)
            .order_by("first_name", "last_name")
        )
