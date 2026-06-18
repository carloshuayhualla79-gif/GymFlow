from django.core.management.base import BaseCommand

from apps.billing.models import Subscription
from apps.billing.services import sync_status


class Command(BaseCommand):
    help = "Persiste el estado calculado de las suscripciones (trial/periodo vencido → past_due)."

    def handle(self, *args, **options):
        changed = 0
        for sub in Subscription.objects.all():
            before = sub.status
            sync_status(sub)
            if sub.status != before:
                changed += 1
        self.stdout.write(self.style.SUCCESS(f"Suscripciones actualizadas: {changed}"))
