"""Auto-registro público de gimnasios (Fase 2)."""
import pytest

from apps.billing.models import Subscription
from apps.gyms.models import Gym
from apps.users.models import User

pytestmark = pytest.mark.django_db

SIGNUP_URL = "/api/v1/auth/signup/"


def _payload(**over):
    data = {
        "gym_name": "Nuevo Gym",
        "admin_first_name": "Ana",
        "admin_last_name": "Pérez",
        "admin_email": "ana@nuevogym.pe",
        "admin_password": "claveSegura123",
        "accept_terms": True,
    }
    data.update(over)
    return data


def test_signup_creates_gym_admin_trial_and_returns_tokens(api_client):
    resp = api_client.post(SIGNUP_URL, _payload(), format="json")
    assert resp.status_code == 201
    assert "access" in resp.data and "refresh" in resp.data
    assert resp.data["user"]["role"] == "admin"
    assert resp.data["user"]["gym_name"] == "Nuevo Gym"

    gym = Gym.objects.get(name="Nuevo Gym")
    admin = User.objects.get(email="ana@nuevogym.pe")
    assert admin.gym_id == gym.id and admin.role == "admin"

    sub = Subscription.objects.get(gym=gym)
    assert sub.status == Subscription.Status.TRIALING
    assert sub.is_usable


def test_signup_requires_accepting_terms(api_client):
    resp = api_client.post(SIGNUP_URL, _payload(accept_terms=False), format="json")
    assert resp.status_code == 400
    # El handler de errores envuelve los campos bajo "detail".
    assert "accept_terms" in resp.data["detail"]


def test_signup_rejects_duplicate_email(api_client, admin_a):
    resp = api_client.post(SIGNUP_URL, _payload(admin_email=admin_a.email), format="json")
    assert resp.status_code == 400
    assert "admin_email" in resp.data["detail"]


def test_signup_token_grants_access(api_client):
    resp = api_client.post(SIGNUP_URL, _payload(), format="json")
    token = resp.data["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    # El admin recién creado puede operar (su trial está vigente).
    assert api_client.get("/api/v1/clients/").status_code == 200
