"""
Auditoría de aislamiento multi-tenant.

Garantía central del negocio: un admin del Gym A NUNCA puede acceder a un
recurso del Gym B en ningún endpoint (ni leerlo, ni editarlo, ni ejecutarle
acciones). Si alguno de estos tests falla, hay una fuga entre clientes.
"""
import pytest

from apps.attendance.models import Attendance
from apps.payments.models import Payment

pytestmark = pytest.mark.django_db


# ── Planes ────────────────────────────────────────────────────────────────────
def test_cannot_retrieve_other_gym_plan(auth, admin_a, gym_b, make_plan):
    plan = make_plan(gym_b)
    assert auth(admin_a).get(f"/api/v1/memberships/plans/{plan.id}/").status_code == 404


def test_cannot_update_other_gym_plan(auth, admin_a, gym_b, make_plan):
    plan = make_plan(gym_b)
    resp = auth(admin_a).patch(
        f"/api/v1/memberships/plans/{plan.id}/", {"price": "1.00"}, format="json"
    )
    assert resp.status_code == 404


# ── Membresías ────────────────────────────────────────────────────────────────
def test_cannot_retrieve_other_gym_membership(auth, admin_a, gym_b, make_client, make_plan, make_membership):
    mem = make_membership(make_client(gym_b), make_plan(gym_b))
    assert auth(admin_a).get(f"/api/v1/memberships/{mem.id}/").status_code == 404


def test_cannot_freeze_other_gym_membership(auth, admin_a, gym_b, make_client, make_plan, make_membership):
    mem = make_membership(make_client(gym_b), make_plan(gym_b), status="active")
    assert auth(admin_a).post(f"/api/v1/memberships/{mem.id}/freeze/").status_code == 404
    mem.refresh_from_db()
    assert mem.status == "active"  # no se modificó


# ── Pagos ─────────────────────────────────────────────────────────────────────
def test_cannot_retrieve_other_gym_payment(auth, admin_a, gym_b, make_client):
    pay = Payment.objects.create(gym=gym_b, client=make_client(gym_b), amount="50.00", method="cash")
    assert auth(admin_a).get(f"/api/v1/payments/{pay.id}/").status_code == 404


def test_payments_list_excludes_other_gym(auth, admin_a, gym_a, gym_b, make_client):
    Payment.objects.create(gym=gym_b, client=make_client(gym_b), amount="50.00", method="cash")
    resp = auth(admin_a).get("/api/v1/payments/")
    assert resp.status_code == 200
    assert resp.data["count"] == 0


# ── Asistencias ───────────────────────────────────────────────────────────────
def test_cannot_retrieve_other_gym_attendance(auth, admin_a, gym_b, make_client):
    att = Attendance.objects.create(gym=gym_b, client=make_client(gym_b), check_in_method="manual")
    assert auth(admin_a).get(f"/api/v1/attendance/{att.id}/").status_code == 404


# ── Staff ─────────────────────────────────────────────────────────────────────
def test_cannot_retrieve_other_gym_staff(auth, admin_a, admin_b):
    assert auth(admin_a).get(f"/api/v1/users/{admin_b.id}/").status_code == 404


def test_cannot_deactivate_other_gym_staff(auth, admin_a, admin_b):
    resp = auth(admin_a).delete(f"/api/v1/users/{admin_b.id}/deactivate/")
    assert resp.status_code == 404
    admin_b.refresh_from_db()
    assert admin_b.is_active is True


def test_superadmin_in_gym_a_sees_only_gym_a_staff(auth, superadmin, gym_a, admin_a, admin_b):
    """El superadmin 'dentro' del Gym A no debe ver el staff del Gym B."""
    resp = auth(superadmin).get("/api/v1/users/", {"gym_id": str(gym_a.id)})
    assert resp.status_code == 200
    results = resp.data["results"] if "results" in resp.data else resp.data
    ids = {u["id"] for u in results}
    assert str(admin_a.id) in ids
    assert str(admin_b.id) not in ids
