"""
Test de integración del loop de valor completo:
crear cliente -> asignar membresía/pago -> check-in -> verificar estados.
"""
import pytest

pytestmark = pytest.mark.django_db


def test_full_value_loop(auth, admin_a, trainer_a, gym_a, make_plan):
    plan = make_plan(gym_a, price="100.00", duration_days=30)

    # 1) Admin crea un cliente
    create = auth(admin_a).post(
        "/api/v1/clients/",
        {"first_name": "Loop", "last_name": "Test", "document_type": "dni", "document_number": "70707070"},
        format="json",
    )
    assert create.status_code == 201
    client_id = create.data["id"]

    # 2) Admin registra el pago (que crea la membresía atómicamente)
    pay = auth(admin_a).post(
        "/api/v1/payments/",
        {"client_id": client_id, "plan_id": str(plan.id), "amount": "100.00", "method": "cash"},
        format="json",
    )
    assert pay.status_code == 201

    # 3) El perfil del cliente ya refleja la membresía activa
    profile = auth(admin_a).get(f"/api/v1/clients/{client_id}/")
    assert profile.status_code == 200
    assert profile.data["active_membership"] is not None
    assert profile.data["active_membership"]["status"] == "active"

    # 4) Trainer hace el check-in -> acceso concedido
    checkin = auth(trainer_a).post(
        "/api/v1/attendance/check-in/", {"client_id": client_id}, format="json"
    )
    assert checkin.status_code == 201
    assert checkin.data["access_granted"] is True

    # 5) El check-in duplicado el mismo día es rechazado (409)
    dup = auth(trainer_a).post(
        "/api/v1/attendance/check-in/", {"client_id": client_id}, format="json"
    )
    assert dup.status_code == 409
