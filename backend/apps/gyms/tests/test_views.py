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


def test_superadmin_deletes_gym_and_frees_admin_email(auth, superadmin):
    # Alta de un gimnasio con su admin.
    resp = auth(superadmin).post(ONBOARD_URL, VALID_PAYLOAD, format="json")
    gym_id = resp.data["gym"]["id"]
    assert User.objects.filter(email="jorge@powergym.pe").exists()

    # Eliminar el gimnasio.
    del_resp = auth(superadmin).delete(f"{GYMS_URL}{gym_id}/")
    assert del_resp.status_code == 204
    assert not Gym.objects.filter(id=gym_id).exists()
    # El email del admin queda libre (su usuario fue eliminado).
    assert not User.objects.filter(email="jorge@powergym.pe").exists()

    # Y se puede volver a registrar con el mismo email y nombre.
    again = auth(superadmin).post(ONBOARD_URL, VALID_PAYLOAD, format="json")
    assert again.status_code == 201


def test_deleting_gym_purges_clients_and_staff(auth, superadmin, gym_a, admin_a, make_client):
    from apps.clients.models import Client

    c = make_client(gym_a)
    del_resp = auth(superadmin).delete(f"{GYMS_URL}{gym_a.id}/")
    assert del_resp.status_code == 204
    assert not Client.objects.filter(id=c.id).exists()      # cliente purgado (cascada)
    assert not User.objects.filter(id=admin_a.id).exists()  # staff purgado (email libre)


def test_superadmin_not_deleted_when_deleting_gym(auth, superadmin, gym_a):
    auth(superadmin).delete(f"{GYMS_URL}{gym_a.id}/")
    assert User.objects.filter(id=superadmin.id).exists()


def test_gym_admin_cannot_delete_gym(auth, admin_a, gym_a):
    resp = auth(admin_a).delete(f"{GYMS_URL}{gym_a.id}/")
    assert resp.status_code == 403
    assert Gym.objects.filter(id=gym_a.id).exists()


def test_delete_gym_requires_auth(api_client, gym_a):
    assert api_client.delete(f"{GYMS_URL}{gym_a.id}/").status_code == 401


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


# ── Restablecer contraseña del admin (superadmin, sin correo) ─────────────────

def _reset_url(gym_id):
    return f"{GYMS_URL}{gym_id}/reset-admin-password/"


def test_superadmin_resets_gym_admin_password(auth, superadmin, gym_a, admin_a):
    resp = auth(superadmin).post(_reset_url(gym_a.id))
    assert resp.status_code == 200
    new_password = resp.data["new_password"]
    assert new_password and len(new_password) >= 8
    assert resp.data["admin"]["email"] == admin_a.email

    admin_a.refresh_from_db()
    assert admin_a.check_password(new_password)
    assert not admin_a.check_password("pass1234")  # la anterior ya no sirve


def test_superadmin_sets_custom_admin_password(auth, superadmin, gym_a, admin_a):
    resp = auth(superadmin).post(_reset_url(gym_a.id), {"new_password": "miClaveElegida1"}, format="json")
    assert resp.status_code == 200
    assert resp.data["new_password"] == "miClaveElegida1"

    admin_a.refresh_from_db()
    assert admin_a.check_password("miClaveElegida1")


def test_custom_admin_password_too_short_rejected(auth, superadmin, gym_a, admin_a):
    resp = auth(superadmin).post(_reset_url(gym_a.id), {"new_password": "corta"}, format="json")
    assert resp.status_code == 400

    admin_a.refresh_from_db()
    assert admin_a.check_password("pass1234")  # no se tocó


def test_reset_password_404_when_gym_has_no_admin(auth, superadmin, gym_b):
    resp = auth(superadmin).post(_reset_url(gym_b.id))
    assert resp.status_code == 404


def test_gym_admin_cannot_reset_password(auth, admin_a, gym_a):
    resp = auth(admin_a).post(_reset_url(gym_a.id))
    assert resp.status_code == 403


def test_reset_password_requires_auth(api_client, gym_a):
    assert api_client.post(_reset_url(gym_a.id)).status_code == 401
