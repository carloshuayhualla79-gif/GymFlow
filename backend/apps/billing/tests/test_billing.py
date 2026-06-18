"""
Tests de la Fase 1 (monetización): periodo de prueba, estados de la suscripción,
gating de acceso (402) y checkout en modo prueba.
"""
from datetime import timedelta

import pytest
from django.utils import timezone

from apps.billing.models import Subscription, SubscriptionPlan
from apps.billing.services import start_trial_for_gym

pytestmark = pytest.mark.django_db


@pytest.fixture
def plan(db):
    return SubscriptionPlan.objects.create(
        code="estandar", name="Plan Estándar", price="99.00", currency="PEN"
    )


def _sub(gym, **kwargs):
    defaults = dict(status=Subscription.Status.TRIALING, trial_ends_at=timezone.now() + timedelta(days=14))
    defaults.update(kwargs)
    return Subscription.objects.create(gym=gym, **defaults)


# ── Trial / estados ───────────────────────────────────────────────────────────

def test_start_trial_creates_trialing_subscription(gym_a):
    sub = start_trial_for_gym(gym_a, days=14)
    assert sub.status == Subscription.Status.TRIALING
    assert sub.is_usable
    assert 12 <= (sub.days_remaining or 0) <= 14


def test_start_trial_is_idempotent(gym_a):
    a = start_trial_for_gym(gym_a)
    b = start_trial_for_gym(gym_a)
    assert a.id == b.id
    assert Subscription.objects.filter(gym=gym_a).count() == 1


def test_expired_trial_becomes_past_due_and_unusable(gym_a):
    sub = _sub(gym_a, trial_ends_at=timezone.now() - timedelta(days=10))
    assert sub.effective_status == Subscription.Status.PAST_DUE
    assert sub.is_usable is False  # fuera del periodo de gracia


def test_past_due_within_grace_is_usable(gym_a):
    sub = _sub(gym_a, trial_ends_at=timezone.now() - timedelta(days=1))
    assert sub.is_usable is True  # 1 día vencido, dentro de la gracia (3 días)


def test_canceled_is_unusable(gym_a):
    sub = _sub(gym_a, status=Subscription.Status.CANCELED)
    assert sub.is_usable is False


# ── Gating de acceso (402) ──────────────────────────────────────────────────────

def test_active_subscription_allows_operations(auth, admin_a, gym_a):
    _sub(gym_a)  # trial vigente
    resp = auth(admin_a).get("/api/v1/clients/")
    assert resp.status_code == 200


def test_expired_subscription_blocks_operations_with_402(auth, admin_a, gym_a):
    _sub(gym_a, status=Subscription.Status.CANCELED)
    resp = auth(admin_a).get("/api/v1/clients/")
    assert resp.status_code == 402


def test_dashboard_blocked_when_expired(auth, admin_a, gym_a):
    _sub(gym_a, trial_ends_at=timezone.now() - timedelta(days=30))
    resp = auth(admin_a).get("/api/v1/dashboard/stats/")
    assert resp.status_code == 402


def test_superadmin_never_blocked(auth, superadmin):
    # El dueño de la plataforma no tiene gym ni suscripción; nunca se bloquea.
    resp = auth(superadmin).get("/api/v1/dashboard/stats/")
    assert resp.status_code == 200


def test_billing_endpoint_reachable_even_if_expired(auth, admin_a, gym_a):
    _sub(gym_a, status=Subscription.Status.CANCELED)
    # Aunque esté bloqueado para operar, debe poder ver/pagar su suscripción.
    resp = auth(admin_a).get("/api/v1/billing/subscription/")
    assert resp.status_code == 200
    assert resp.data["status"] == "canceled"


# ── Checkout (modo prueba) ──────────────────────────────────────────────────────

def test_checkout_activates_subscription_in_test_mode(auth, admin_a, gym_a, plan):
    _sub(gym_a, plan=plan, status=Subscription.Status.CANCELED)
    resp = auth(admin_a).post("/api/v1/billing/checkout/", {"token": "tkn_test"}, format="json")
    assert resp.status_code == 200
    assert resp.data["status"] == "active"
    assert resp.data["test_mode"] is True
    sub = Subscription.objects.get(gym=gym_a)
    assert sub.status == Subscription.Status.ACTIVE
    assert sub.current_period_end is not None
    # Tras activar, ya puede operar de nuevo.
    assert auth(admin_a).get("/api/v1/clients/").status_code == 200


# ── Aislamiento ─────────────────────────────────────────────────────────────────

def test_admin_cannot_access_platform_subscriptions(auth, admin_a, gym_a):
    _sub(gym_a)
    resp = auth(admin_a).get("/api/v1/billing/subscriptions/")
    assert resp.status_code == 403  # solo superadmin
