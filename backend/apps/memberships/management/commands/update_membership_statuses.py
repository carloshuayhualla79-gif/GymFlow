from django.core.management.base import BaseCommand
from django.utils import timezone
from apps.memberships.models import Membership


class Command(BaseCommand):
    help = "Marca como vencidas las membresías activas cuya fecha de fin ya pasó."

    def handle(self, *args, **options):
        today = timezone.localdate()
        expired_qs = Membership.objects.filter(
            status=Membership.Status.ACTIVE,
            end_date__lt=today,
        )
        count = expired_qs.count()
        # Guardar una por una para que dispare el signal sync_client_status
        for membership in expired_qs:
            membership.status = Membership.Status.EXPIRED
            membership.save(update_fields=["status", "updated_at"])

        self.stdout.write(self.style.SUCCESS(f"{count} membresía(s) marcadas como vencidas."))
