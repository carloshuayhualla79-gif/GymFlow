"""Tests de la API de gimnasios: listado y onboarding (alta gym + admin)."""
import pytest
from django.core import mail

from apps.users.models import User
from apps.gyms.models import Gym

pytestmark = pytest.mark.django_db

GYMS_URL = "/api/v1/gyms/"
ONBOARD_URL = "/api/v1/gyms/onboard/"

VALID_PAYLOAD = {
    "gym_name": "PowerGym Surco",
    "phone": "987654321",
    "admin_first_name": "Jorge",
    "admin_last_name": "Diaz",
    "admin_email": "jorge@powergym.pe",
    "admin_password": "PowerGym123",
}


def test_superadmin_onboards_gym_and_admin(auth, superadmin):
    resp = auth(superadmin).post(ONBOARD_URL, VALID_PAYLOAD, format="json")
    assert resp.status_code == 201
    assert resp.data["gym"]["name"] == "PowerGym Surco"
    assert resp.data["gym"]["slug"] == "powergym-surco"
    assert resp.data["admin"]["email"] == "jorge@powergym.pe"

    gym = Gym.objects.get(name="PowerGym Surco")
    admin = User.objects.get(email="jorge@powergym.pe")
    assert admin.role == "admin"
    assert admin.gym_id == gym.id
    assert admin.check_password("PowerGym123")  # contraseña hasheada y válida


def test_onboard_sends_welcome_email(auth, superadmin):
    mail.outbox.clear()
    resp = auth(superadmin).post(ONBOARD_URL, VALID_PAYLOAD, format="json")
    assert resp.status_code == 201
    assert resp.data["admin"]["email_sent"] is True

    assert len(mail.outbox) == 1
    msg = mail.outbox[0]
    assert msg.to == ["jorge@powergym.pe"]
    assert "PowerGym Surco" in msg.subject
    # La contraseña NUNCA debe viajar en el correo.
    assert "PowerGym123" not in msg.body
    assert "/login" in msg.body


def test_onboard_duplicate_admin_email_rejected(auth, superadmin, admin_a):
    payload = {**VALID_PAYLOAD, "admin_email": "admin_a@gym.test"}
    resp = auth(superadmin).post(ONBOARD_URL, payload, format="json")
    assert resp.status_code == 400


def test_onboard_short_password_rejected(auth, superadmin):
    payload = {**VALID_PAYLOAD, "admin_password": "123"}
    resp = auth(superadmin).post(ONBOARD_URL, payload, format="json")
    assert resp.status_code == 400


def test_gym_admin_cannot_onboard(auth, admin_a):
    resp = auth(admin_a).post(ONBOARD_URL, VALID_PAYLOAD, format="json")
    assert resp.status_code == 403


def test_onboard_requires_auth(api_client):
    assert api_client.post(ONBOARD_URL, VALID_PAYLOAD, format="json").status_code == 401


def test_superadmin_lists_all_gyms_with_counts(auth, superadmin, gym_a, gym_b, make_client):
    make_client(gym_a)
    make_client(gym_a)
    resp = auth(superadmin).get(GYMS_URL)
    assert resp.status_code == 200
    results = resp.data["results"] if "results" in resp.data else resp.data
    by_name = {g["name"]: g for g in results}
    assert by_name["Gym A"]["client_count"] == 2
    assert by_name["Gym B"]["client_count"] == 0
