"""Tests de autenticación y gestión de staff."""
import pytest
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

pytestmark = pytest.mark.django_db

LOGIN_URL = "/api/v1/auth/login/"
ME_URL = "/api/v1/auth/me/"
STAFF_URL = "/api/v1/users/"
RESET_URL = "/api/v1/auth/password-reset/"
RESET_CONFIRM_URL = "/api/v1/auth/password-reset/confirm/"


# ── Recuperación de contraseña ────────────────────────────────────────────────
def test_password_reset_request_sends_email(api_client, admin_a):
    mail.outbox.clear()
    resp = api_client.post(RESET_URL, {"email": admin_a.email}, format="json")
    assert resp.status_code == 200
    assert len(mail.outbox) == 1
    assert admin_a.email in mail.outbox[0].to


def test_password_reset_request_unknown_email_does_not_leak(api_client):
    mail.outbox.clear()
    resp = api_client.post(RESET_URL, {"email": "nadie@ejemplo.com"}, format="json")
    assert resp.status_code == 200  # mismo mensaje genérico, no revela nada
    assert len(mail.outbox) == 0


def test_password_reset_confirm_changes_password(api_client, admin_a):
    uid = urlsafe_base64_encode(force_bytes(admin_a.pk))
    token = default_token_generator.make_token(admin_a)
    resp = api_client.post(
        RESET_CONFIRM_URL,
        {"uid": uid, "token": token, "new_password": "NuevaClave123"},
        format="json",
    )
    assert resp.status_code == 200
    admin_a.refresh_from_db()
    assert admin_a.check_password("NuevaClave123")


def test_password_reset_confirm_bad_token_rejected(api_client, admin_a):
    uid = urlsafe_base64_encode(force_bytes(admin_a.pk))
    resp = api_client.post(
        RESET_CONFIRM_URL,
        {"uid": uid, "token": "token-invalido", "new_password": "NuevaClave123"},
        format="json",
    )
    assert resp.status_code == 400
    admin_a.refresh_from_db()
    assert not admin_a.check_password("NuevaClave123")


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
