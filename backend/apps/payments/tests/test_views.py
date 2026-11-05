"""Tests de la API de pagos: creación (admin), filtros, permisos."""
import csv
import io
from datetime import datetime, timezone as dt_timezone

import pytest

from apps.payments.models import Payment
from apps.memberships.models import Membership

pytestmark = pytest.mark.django_db

PAYMENTS_URL = "/api/v1/payments/"


def test_admin_creates_payment_and_membership(auth, admin_a, gym_a, make_client, make_plan):
    client = make_client(gym_a)
    plan = make_plan(gym_a, price="100.00")
    payload = {
        "client_id": str(client.id),
        "plan_id": str(plan.id),
        "amount": "100.00",
        "method": "cash",
    }
    resp = auth(admin_a).post(PAYMENTS_URL, payload, format="json")
    assert resp.status_code == 201
    assert Payment.objects.filter(client=client).count() == 1
    assert Membership.objects.filter(client=client, status="active").count() == 1


def test_trainer_cannot_create_payment(auth, trainer_a, gym_a, make_client, make_plan):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    payload = {
        "client_id": str(client.id), "plan_id": str(plan.id),
        "amount": "80.00", "method": "cash",
    }
    resp = auth(trainer_a).post(PAYMENTS_URL, payload, format="json")
    assert resp.status_code == 403


def test_payment_requires_auth(api_client):
    assert api_client.get(PAYMENTS_URL).status_code == 401


def test_list_only_own_gym_payments(auth, admin_a, gym_a, gym_b, make_client, make_plan):
    from apps.payments.services import PaymentService
    ca = make_client(gym_a); pa = make_plan(gym_a)
    cb = make_client(gym_b); pb = make_plan(gym_b)
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=ca.id, plan_id=pa.id, amount="80", method="cash")
    PaymentService.create_with_membership(gym_id=gym_b.id, client_id=cb.id, plan_id=pb.id, amount="80", method="cash")

    resp = auth(admin_a).get(PAYMENTS_URL)
    assert resp.status_code == 200
    assert resp.data["count"] == 1


def test_filter_by_method(auth, admin_a, gym_a, make_client, make_plan):
    from apps.payments.services import PaymentService
    c = make_client(gym_a); p = make_plan(gym_a)
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="cash")
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="yape")

    resp = auth(admin_a).get(PAYMENTS_URL, {"method": "yape"})
    assert resp.status_code == 200
    assert resp.data["count"] == 1


def test_invalid_date_filter_returns_400_not_500(auth, admin_a):
    """Antes, un date_from/date_to mal formado tumbaba la query con un 500
    (string sin validar pasado directo al ORM)."""
    resp = auth(admin_a).get(PAYMENTS_URL, {"date_from": "no-es-una-fecha"})
    assert resp.status_code == 400

    resp = auth(admin_a).get(PAYMENTS_URL, {"date_to": "31-12-2026"})  # formato incorrecto
    assert resp.status_code == 400


# ── summary y export ──────────────────────────────────────────────────────────

def test_summary_totals_and_by_method(auth, admin_a, gym_a, make_client, make_plan):
    from apps.payments.services import PaymentService
    c = make_client(gym_a); p = make_plan(gym_a)
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="cash")
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="20", method="yape")

    resp = auth(admin_a).get(PAYMENTS_URL + "summary/")
    assert resp.status_code == 200
    assert resp.data["count"] == 2
    assert float(resp.data["total"]) == 100.0
    methods = {row["method"]: row for row in resp.data["by_method"]}
    assert float(methods["cash"]["total"]) == 80.0
    assert float(methods["yape"]["total"]) == 20.0


def test_summary_respects_filters(auth, admin_a, gym_a, make_client, make_plan):
    from apps.payments.services import PaymentService
    c = make_client(gym_a); p = make_plan(gym_a)
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="cash")
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="20", method="yape")

    resp = auth(admin_a).get(PAYMENTS_URL + "summary/", {"method": "cash"})
    assert resp.status_code == 200
    assert resp.data["count"] == 1
    assert float(resp.data["total"]) == 80.0


def test_summary_is_gym_scoped(auth, admin_a, gym_a, gym_b, make_client, make_plan):
    from apps.payments.services import PaymentService
    cb = make_client(gym_b); pb = make_plan(gym_b)
    PaymentService.create_with_membership(gym_id=gym_b.id, client_id=cb.id, plan_id=pb.id, amount="500", method="cash")

    resp = auth(admin_a).get(PAYMENTS_URL + "summary/")
    assert resp.status_code == 200
    assert resp.data["count"] == 0


def test_trainer_cannot_see_summary_or_export(auth, trainer_a):
    assert auth(trainer_a).get(PAYMENTS_URL + "summary/").status_code == 403
    assert auth(trainer_a).get(PAYMENTS_URL + "export/").status_code == 403


def test_export_returns_csv_with_rows(auth, admin_a, gym_a, make_client, make_plan):
    from apps.payments.services import PaymentService
    c = make_client(gym_a); p = make_plan(gym_a)
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="cash")

    resp = auth(admin_a).get(PAYMENTS_URL + "export/")
    assert resp.status_code == 200
    assert resp["Content-Type"].startswith("text/csv")
    assert "attachment" in resp["Content-Disposition"]
    body = resp.content.decode("utf-8-sig")
    lines = [l for l in body.splitlines() if l.strip()]
    assert lines[0].startswith("Fecha;Hora;Cliente")
    assert len(lines) == 2  # cabecera + 1 pago


def test_date_filters_use_local_day_boundaries(auth, admin_a, gym_a, make_client, make_plan):
    """Un pago a las 23:30 de Lima ya es el día siguiente en UTC: cuenta para su día local."""
    from apps.payments.services import PaymentService
    c = make_client(gym_a); p = make_plan(gym_a)
    late = PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="cash")
    next_day = PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="cash")
    Payment.objects.filter(pk=late.pk).update(created_at=datetime(2026, 3, 16, 4, 30, tzinfo=dt_timezone.utc))
    Payment.objects.filter(pk=next_day.pk).update(created_at=datetime(2026, 3, 16, 5, 0, tzinfo=dt_timezone.utc))

    day_15 = {"date_from": "2026-03-15", "date_to": "2026-03-15"}
    assert [r["id"] for r in auth(admin_a).get(PAYMENTS_URL, day_15).data["results"]] == [str(late.pk)]
    day_16 = {"date_from": "2026-03-16", "date_to": "2026-03-16"}
    assert [r["id"] for r in auth(admin_a).get(PAYMENTS_URL, day_16).data["results"]] == [str(next_day.pk)]


def test_extreme_dates_do_not_crash(auth, admin_a):
    assert auth(admin_a).get(PAYMENTS_URL, {"date_to": "9999-12-31"}).status_code == 400
    assert auth(admin_a).get(PAYMENTS_URL, {"date_from": "0001-01-01"}).status_code == 200


def test_export_neutralizes_formulas(auth, admin_a, gym_a, make_client, make_plan):
    """Referencia, notas y nombre son texto libre: no deben ejecutarse en Excel."""
    from apps.payments.services import PaymentService
    c = make_client(gym_a, first_name="=1+1", last_name="Pérez"); p = make_plan(gym_a)
    PaymentService.create_with_membership(gym_id=gym_a.id, client_id=c.id, plan_id=p.id, amount="80", method="cash")
    Payment.objects.filter(client=c).update(reference="@SUM(A1)", notes="+1+1")

    resp = auth(admin_a).get(PAYMENTS_URL + "export/")
    rows = list(csv.reader(io.StringIO(resp.content.decode("utf-8-sig")), delimiter=";"))
    header, row = rows[0], rows[1]
    assert row[header.index("Cliente")] == "'=1+1 Pérez"
    assert row[header.index("Referencia")] == "'@SUM(A1)"
    assert row[header.index("Notas")] == "'+1+1"
    assert float(row[header.index("Monto")]) == 80.0
