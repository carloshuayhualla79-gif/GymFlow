"""Tests de la API de membresías y planes: asignar, expiring, freeze, permisos."""
from datetime import date, timedelta

import pytest

pytestmark = pytest.mark.django_db

MEMBERSHIPS_URL = "/api/v1/memberships/"
PLANS_URL = "/api/v1/memberships/plans/"
ACTIVE_PLANS_URL = "/api/v1/memberships/plans/active/"
EXPIRING_URL = "/api/v1/memberships/expiring/"


# ── Planes ────────────────────────────────────────────────────────────────────
def test_admin_creates_plan(auth, admin_a):
    payload = {"name": "Trimestral", "price": "200.00", "duration_days": 90, "currency": "PEN"}
    resp = auth(admin_a).post(PLANS_URL, payload, format="json")
    assert resp.status_code == 201


def test_plan_negative_price_rejected(auth, admin_a):
    payload = {"name": "Malo", "price": "-10.00", "duration_days": 30, "currency": "PEN"}
    resp = auth(admin_a).post(PLANS_URL, payload, format="json")
    assert resp.status_code == 400


def test_active_plans_excludes_inactive(auth, admin_a, gym_a, make_plan):
    make_plan(gym_a, name="Activo", is_active=True)
    make_plan(gym_a, name="Inactivo", is_active=False)
    resp = auth(admin_a).get(ACTIVE_PLANS_URL)
    assert resp.status_code == 200
    names = {p["name"] for p in resp.data}
    assert "Activo" in names
    assert "Inactivo" not in names


def test_plans_isolated_by_gym(auth, admin_a, gym_a, gym_b, make_plan):
    make_plan(gym_a, name="DelA")
    make_plan(gym_b, name="DelB")
    resp = auth(admin_a).get(PLANS_URL)
    results = resp.data["results"] if "results" in resp.data else resp.data
    names = {p["name"] for p in results}
    assert "DelA" in names
    assert "DelB" not in names


# ── Asignar membresía ─────────────────────────────────────────────────────────
def test_admin_assigns_membership(auth, admin_a, gym_a, make_client, make_plan):
    client = make_client(gym_a)
    plan = make_plan(gym_a, duration_days=30)
    payload = {"client_id": str(client.id), "plan_id": str(plan.id), "start_date": str(date.today())}
    resp = auth(admin_a).post(MEMBERSHIPS_URL, payload, format="json")
    assert resp.status_code == 201
    from apps.memberships.models import Membership
    assert Membership.objects.filter(client=client, status="active").count() == 1


def test_assigning_membership_supersedes_previous_active(auth, admin_a, gym_a, make_client, make_plan):
    """Renovar/reasignar deja al cliente con UNA sola membresía activa."""
    from apps.memberships.models import Membership
    client = make_client(gym_a)
    plan = make_plan(gym_a, duration_days=30)
    # Primera asignación
    auth(admin_a).post(
        MEMBERSHIPS_URL,
        {"client_id": str(client.id), "plan_id": str(plan.id), "start_date": str(date.today())},
        format="json",
    )
    # Segunda asignación (renovación): la anterior debe quedar vencida
    auth(admin_a).post(
        MEMBERSHIPS_URL,
        {"client_id": str(client.id), "plan_id": str(plan.id), "start_date": str(date.today())},
        format="json",
    )
    assert Membership.objects.filter(client=client, status="active").count() == 1
    assert Membership.objects.filter(client=client, status="expired").count() == 1


def test_expiring_dedupes_by_client(auth, admin_a, gym_a, make_client, make_plan, make_membership):
    """Un cliente con varias membresías vigentes aparece una sola vez."""
    plan = make_plan(gym_a)
    client = make_client(gym_a, document_number="9")
    make_membership(client, plan, start=date.today() - timedelta(days=27), days=30)  # vence en 3
    make_membership(client, plan, start=date.today() - timedelta(days=28), days=30)  # vence en 2
    resp = auth(admin_a).get(EXPIRING_URL)
    assert resp.status_code == 200
    assert len(resp.data) == 1  # no duplicado


def test_expiring_excludes_deleted_client(auth, admin_a, gym_a, make_client, make_plan, make_membership):
    """Una membresía con status='active' que quedó huérfana (cliente borrado
    sin que la membresía se cancelara) no debe aparecer en 'por vencer'."""
    from django.utils import timezone
    plan = make_plan(gym_a)
    client = make_client(gym_a, document_number="77")
    make_membership(client, plan, start=date.today() - timedelta(days=27), days=30)  # vence en 3
    client.deleted_at = timezone.now()
    client.save(update_fields=["deleted_at"])

    resp = auth(admin_a).get(EXPIRING_URL)
    assert resp.status_code == 200
    assert len(resp.data) == 0


def test_trainer_cannot_assign_membership(auth, trainer_a, gym_a, make_client, make_plan):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    payload = {"client_id": str(client.id), "plan_id": str(plan.id)}
    resp = auth(trainer_a).post(MEMBERSHIPS_URL, payload, format="json")
    assert resp.status_code == 403


# ── Expiring ──────────────────────────────────────────────────────────────────
def test_expiring_lists_only_next_7_days(auth, admin_a, gym_a, make_client, make_plan, make_membership):
    plan = make_plan(gym_a)
    soon = make_client(gym_a, document_number="1")
    make_membership(soon, plan, start=date.today() - timedelta(days=27), days=30)  # vence en 3
    far = make_client(gym_a, document_number="2")
    make_membership(far, plan, start=date.today(), days=30)  # vence en 30

    resp = auth(admin_a).get(EXPIRING_URL)
    assert resp.status_code == 200
    assert len(resp.data) == 1


def test_expiring_includes_membership_due_tomorrow(auth, admin_a, gym_a, make_client, make_plan, make_membership):
    plan = make_plan(gym_a)
    client = make_client(gym_a, document_number="3")
    make_membership(client, plan, start=date.today() - timedelta(days=29), days=30)  # vence mañana

    resp = auth(admin_a).get(EXPIRING_URL)
    assert resp.status_code == 200
    assert len(resp.data) == 1
    assert resp.data[0]["days_remaining"] == 1


def test_expiring_days_param_widens_window(auth, admin_a, gym_a, make_client, make_plan, make_membership):
    """?days=30 debe incluir vencimientos que el default de 7 días no trae."""
    plan = make_plan(gym_a)
    client = make_client(gym_a, document_number="4")
    make_membership(client, plan, start=date.today(), days=30)  # vence en 30

    resp_default = auth(admin_a).get(EXPIRING_URL)
    assert len(resp_default.data) == 0

    resp_30 = auth(admin_a).get(EXPIRING_URL, {"days": 30})
    assert resp_30.status_code == 200
    assert len(resp_30.data) == 1


def test_expiring_invalid_days_param_rejected(auth, admin_a):
    resp = auth(admin_a).get(EXPIRING_URL, {"days": "no-es-numero"})
    assert resp.status_code == 400

    resp = auth(admin_a).get(EXPIRING_URL, {"days": 200})
    assert resp.status_code == 400


# ── Freeze / unfreeze ─────────────────────────────────────────────────────────
def test_freeze_and_unfreeze_endpoints(auth, admin_a, gym_a, make_client, make_plan, make_membership):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    m = make_membership(client, plan)

    fr = auth(admin_a).post(f"{MEMBERSHIPS_URL}{m.id}/freeze/")
    assert fr.status_code == 200
    m.refresh_from_db()
    assert m.status == "frozen"

    un = auth(admin_a).post(f"{MEMBERSHIPS_URL}{m.id}/unfreeze/")
    assert un.status_code == 200
    m.refresh_from_db()
    assert m.status == "active"
