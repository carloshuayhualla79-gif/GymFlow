"""Tests del dashboard: stats/alerts por rol y aislamiento."""
from datetime import datetime, timezone as dt_timezone

import pytest

pytestmark = pytest.mark.django_db

STATS_URL = "/api/v1/dashboard/stats/"
ALERTS_URL = "/api/v1/dashboard/alerts/"
CASH_URL = "/api/v1/dashboard/cash-report/"


def test_cash_report_uses_local_day_boundaries(auth, admin_a, gym_a, make_client, make_plan):
    """Un pago a las 23:30 de Lima ya es el día siguiente en UTC: cuenta para su día local."""
    from apps.payments.models import Payment
    from apps.payments.services import PaymentService
    c = make_client(gym_a); p = make_plan(gym_a)
    payment = PaymentService.create_with_membership(
        gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="cash"
    )
    Payment.objects.filter(pk=payment.pk).update(created_at=datetime(2026, 3, 16, 4, 30, tzinfo=dt_timezone.utc))

    assert auth(admin_a).get(CASH_URL, {"date": "2026-03-15"}).data["count"] == 1
    assert auth(admin_a).get(CASH_URL, {"date": "2026-03-16"}).data["count"] == 0


def test_cash_report_extreme_date_returns_400(auth, admin_a):
    assert auth(admin_a).get(CASH_URL, {"date": "9999-12-31"}).status_code == 400


def test_gym_admin_gets_stats(auth, admin_a):
    resp = auth(admin_a).get(STATS_URL)
    assert resp.status_code == 200
    assert "active_clients" in resp.data
    assert len(resp.data["monthly_revenue"]) == 6


def test_superadmin_without_gym_gets_empty_stats(auth, superadmin):
    """El superadmin (sin gym) recibe stats en cero, no un 400."""
    resp = auth(superadmin).get(STATS_URL)
    assert resp.status_code == 200
    assert resp.data["active_clients"] == 0
    assert len(resp.data["monthly_revenue"]) == 6


def test_superadmin_without_gym_gets_empty_alerts(auth, superadmin):
    resp = auth(superadmin).get(ALERTS_URL)
    assert resp.status_code == 200
    assert resp.data["count"] == 0


def test_stats_requires_auth(api_client):
    assert api_client.get(STATS_URL).status_code == 401


def test_trainer_cannot_access_stats(auth, trainer_a):
    resp = auth(trainer_a).get(STATS_URL)
    assert resp.status_code == 403


def test_stats_count_reflects_own_gym(auth, admin_a, gym_a, gym_b, make_client):
    make_client(gym_a, status="active")
    make_client(gym_a, status="active")
    make_client(gym_b, status="active")  # otro gym, no cuenta
    resp = auth(admin_a).get(STATS_URL)
    assert resp.status_code == 200
    assert resp.data["active_clients"] == 2


def test_stats_include_growth_attendance_and_plan_breakdown(auth, admin_a, gym_a, make_client, make_plan):
    from apps.payments.services import PaymentService
    c = make_client(gym_a)
    p = make_plan(gym_a, price="100.00")
    PaymentService.create_with_membership(
        gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="100", method="cash"
    )

    resp = auth(admin_a).get("/api/v1/dashboard/stats/")
    assert resp.status_code == 200
    data = resp.data
    assert data["new_clients_this_month"] >= 1
    assert len(data["attendance_week"]) == 7
    assert all({"date", "label", "count"} <= set(d.keys()) for d in data["attendance_week"])
    assert len(data["revenue_by_plan"]) == 1
    assert data["revenue_by_plan"][0]["plan"] == p.name
    assert float(data["revenue_by_plan"][0]["total"]) == 100.0
