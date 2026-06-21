"""Tests de autenticación y gestión de staff."""
import pytest

pytestmark = pytest.mark.django_db

LOGIN_URL = "/api/v1/auth/login/"
ME_URL = "/api/v1/auth/me/"
STAFF_URL = "/api/v1/users/"


# ── Autenticación ─────────────────────────────────────────────────────────────
def test_login_success_returns_tokens(api_client, admin_a):
    resp = api_client.post(LOGIN_URL, {"email": "admin_a@gym.test", "password": "pass1234"}, format="json")
    assert resp.status_code == 200
    assert "access" in resp.data
    assert "refresh" in resp.data
    assert resp.data["user"]["role"] == "admin"


def test_login_invalid_credentials_returns_401(api_client, admin_a):
    resp = api_client.post(LOGIN_URL, {"email": "admin_a@gym.test", "password": "wrong"}, format="json")
    assert resp.status_code == 401


def test_token_refresh_rotates_refresh_token(api_client, admin_a):
    """ROTATE_REFRESH_TOKENS=True: cada refresh debe devolver un refresh
    token NUEVO (el viejo queda en blacklist). El frontend depende de
    guardar este nuevo valor, o el siguiente refresh fallaría."""
    login = api_client.post(LOGIN_URL, {"email": "admin_a@gym.test", "password": "pass1234"}, format="json")
    old_refresh = login.data["refresh"]

    resp = api_client.post("/api/v1/auth/token/refresh/", {"refresh": old_refresh}, format="json")
    assert resp.status_code == 200
    assert "refresh" in resp.data
    assert resp.data["refresh"] != old_refresh

    # El refresh token viejo ya no sirve (blacklisteado tras rotar).
    reuse = api_client.post("/api/v1/auth/token/refresh/", {"refresh": old_refresh}, format="json")
    assert reuse.status_code == 401


def test_me_requires_auth(api_client):
    assert api_client.get(ME_URL).status_code == 401


def test_me_returns_current_user(auth, admin_a):
    resp = auth(admin_a).get(ME_URL)
    assert resp.status_code == 200
    assert resp.data["email"] == "admin_a@gym.test"
    assert resp.data["role"] == "admin"


# ── Staff: aislamiento y permisos ─────────────────────────────────────────────
def test_admin_lists_only_own_gym_staff(auth, admin_a, trainer_a, admin_b):
    resp = auth(admin_a).get(STAFF_URL)
    assert resp.status_code == 200
    results = resp.data["results"] if "results" in resp.data else resp.data
    emails = {u["email"] for u in results}
    assert "admin_a@gym.test" in emails
    assert "trainer_a@gym.test" in emails
    assert "admin_b@gym.test" not in emails  # otro gym


def test_admin_creates_trainer(auth, admin_a):
    payload = {
        "first_name": "Nuevo", "last_name": "Entrenador",
        "email": "nuevo@gym.test", "role": "trainer", "password": "secret123",
    }
    resp = auth(admin_a).post(STAFF_URL, payload, format="json")
    assert resp.status_code == 201
    assert resp.data["role"] == "trainer"


def test_admin_cannot_create_superadmin(auth, admin_a):
    payload = {
        "first_name": "Hacker", "last_name": "X",
        "email": "hacker@gym.test", "role": "superadmin", "password": "secret123",
    }
    resp = auth(admin_a).post(STAFF_URL, payload, format="json")
    assert resp.status_code == 400


def test_trainer_cannot_access_staff(auth, trainer_a):
    resp = auth(trainer_a).get(STAFF_URL)
    assert resp.status_code == 403


def test_staff_requires_auth(api_client):
    assert api_client.get(STAFF_URL).status_code == 401
