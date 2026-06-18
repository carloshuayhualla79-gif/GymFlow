from django.conf import settings
from django.core.management.base import BaseCommand

from apps.billing.models import SubscriptionPlan
from apps.billing.services import start_trial_for_gym
from apps.gyms.models import Gym


class Command(BaseCommand):
    help = "Crea el plan SaaS por defecto y asegura una suscripción (prueba) para cada gimnasio."

    def handle(self, *args, **options):
        plan, created = SubscriptionPlan.objects.get_or_create(
            code=settings.BILLING_PLAN_CODE,
            defaults={
                "name": settings.BILLING_PLAN_NAME,
                "price": settings.BILLING_PLAN_PRICE,
                "currency": settings.BILLING_PLAN_CURRENCY,
                "interval": "month",
            },
        )
        self.stdout.write(self.style.SUCCESS(
            f"{'Creado' if created else 'Ya existe'} el plan: {plan}"
        ))

        backfilled = 0
        for gym in Gym.objects.all():
            sub = start_trial_for_gym(gym)
            if sub.created_at == sub.updated_at:
                backfilled += 1
        self.stdout.write(self.style.SUCCESS(
            f"Suscripciones aseguradas para {Gym.objects.count()} gimnasios."
        ))
