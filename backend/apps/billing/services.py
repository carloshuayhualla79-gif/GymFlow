from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .models import Subscription, SubscriptionPlan


def get_default_plan():
    """Plan SaaS por defecto (MVP: tarifa plana). El primero activo."""
    return SubscriptionPlan.objects.filter(is_active=True).order_by("created_at").first()


def start_trial_for_gym(gym, days=None):
    """
    Crea la suscripción en prueba para un gimnasio (idempotente).
    Se llama al dar de alta un gym nuevo.
    """
    existing = Subscription.objects.filter(gym=gym).first()
    if existing:
        return existing
    days = days if days is not None else getattr(settings, "BILLING_TRIAL_DAYS", 14)
    return Subscription.objects.create(
        gym=gym,
        plan=get_default_plan(),
        status=Subscription.Status.TRIALING,
        trial_ends_at=timezone.now() + timedelta(days=days),
    )


def activate_subscription(subscription, *, period_days=30, gateway_result=None):
    """Marca la suscripción como activa por un periodo y guarda datos de la tarjeta."""
    subscription.status = Subscription.Status.ACTIVE
    subscription.current_period_end = timezone.now() + timedelta(days=period_days)
    subscription.canceled_at = None
    if gateway_result:
        subscription.culqi_customer_id = gateway_result.get("customer_id", subscription.culqi_customer_id)
        subscription.culqi_subscription_id = gateway_result.get("subscription_id", subscription.culqi_subscription_id)
        subscription.card_brand = gateway_result.get("card_brand", subscription.card_brand)
        subscription.card_last4 = gateway_result.get("card_last4", subscription.card_last4)
    subscription.save()
    return subscription


def cancel_subscription(subscription):
    subscription.status = Subscription.Status.CANCELED
    subscription.canceled_at = timezone.now()
    subscription.save(update_fields=["status", "canceled_at", "updated_at"])
    return subscription


def sync_status(subscription):
    """Persiste el estado calculado (trial/periodo vencido → past_due)."""
    eff = subscription.effective_status
    if eff != subscription.status:
        subscription.status = eff
        subscription.save(update_fields=["status", "updated_at"])
    return subscription
