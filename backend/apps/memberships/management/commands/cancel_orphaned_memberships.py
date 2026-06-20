from django.core.management.base import BaseCommand

from apps.memberships.models import Membership


class Command(BaseCommand):
    help = (
        "Cancela membresías activas/congeladas de clientes ya eliminados "
        "(soft delete). Corrige datos antiguos creados antes de que borrar "
        "un cliente cancelara automáticamente su membresía vigente."
    )

    def handle(self, *args, **options):
        qs = Membership.objects.filter(
            status__in=[Membership.Status.ACTIVE, Membership.Status.FROZEN],
            client__deleted_at__isnull=False,
        )
        count = qs.update(status=Membership.Status.CANCELLED, frozen_at=None)
        self.stdout.write(
            self.style.SUCCESS(f"{count} membresía(s) de clientes eliminados, canceladas.")
        )
