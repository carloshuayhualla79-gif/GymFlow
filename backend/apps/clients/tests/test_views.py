"""Tests de la API de clientes: CRUD, aislamiento multi-tenant, validaciones."""
import pytest

pytestmark = pytest.mark.django_db

CLIENTS_URL = "/api/v1/clients/"


def detail_url(client_id):
    return f"{CLIENTS_URL}{client_id}/"


# ── Autenticación ─────────────────────────────────────────────────────────────
def test_list_requires_authentication(api_client):
    resp = api_client.get(CLIENTS_URL)
    assert resp.status_code == 401


def test_trainer_can_list_clients(auth, trainer_a, gym_a, make_client):
    make_client(gym_a)
    resp = auth(trainer_a).get(CLIENTS_URL)
    assert resp.status_code == 200
    assert resp.data["count"] == 1


# ── Creación ──────────────────────────────────────────────────────────────────
def test_admin_creates_client_and_code_is_generated(auth, admin_a):
    payload = {
        "first_name": "Nuevo", "last_name": "Cliente",
        "document_type": "dni", "document_number": "55554444",
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 201
    assert resp.data["client_code"]  # generado por la vista
    assert resp.data["full_name"] == "Nuevo Cliente"


def test_duplicate_document_rejected(auth, admin_a, gym_a, make_client):
    make_client(gym_a, document_number="99998888")
    payload = {
        "first_name": "Otro", "last_name": "Igual",
        "document_type": "dni", "document_number": "99998888",
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 400
    # El exception handler envuelve los errores en "detail".
    assert "document_number" in resp.data["detail"]


# ── Aislamiento multi-tenant (cross-tenant) ───────────────────────────────────
def test_user_only_sees_own_gym_clients(auth, admin_a, gym_a, gym_b, make_client):
    make_client(gym_a)
    make_client(gym_a)
    make_client(gym_b)  # de otro gym, no debe verse
    resp = auth(admin_a).get(CLIENTS_URL)
    assert resp.status_code == 200
    assert resp.data["count"] == 2


def test_cannot_retrieve_other_gym_client(auth, admin_a, gym_b, make_client):
    foreign = make_client(gym_b)
    resp = auth(admin_a).get(detail_url(foreign.id))
    assert resp.status_code == 404  # invisible, no 403


def test_cannot_update_other_gym_client(auth, admin_a, gym_b, make_client):
    foreign = make_client(gym_b)
    resp = auth(admin_a).patch(detail_url(foreign.id), {"phone": "999"}, format="json")
    assert resp.status_code == 404


def test_cannot_delete_other_gym_client(auth, admin_a, gym_b, make_client):
    foreign = make_client(gym_b)
    resp = auth(admin_a).delete(detail_url(foreign.id))
    assert resp.status_code == 404


# ── Soft delete ───────────────────────────────────────────────────────────────
def test_delete_is_soft(auth, admin_a, gym_a, make_client):
    c = make_client(gym_a)
    resp = auth(admin_a).delete(detail_url(c.id))
    assert resp.status_code == 204
    c.refresh_from_db()
    assert c.deleted_at is not None
    assert c.status == "inactive"
    # Ya no aparece en el listado
    assert auth(admin_a).get(CLIENTS_URL).data["count"] == 0


# ── Búsqueda ──────────────────────────────────────────────────────────────────
def test_search_by_name(auth, admin_a, gym_a, make_client):
    make_client(gym_a, first_name="Mariana")
    make_client(gym_a, first_name="Roberto")
    resp = auth(admin_a).get(CLIENTS_URL, {"search": "Maria"})
    assert resp.status_code == 200
    assert resp.data["count"] == 1
