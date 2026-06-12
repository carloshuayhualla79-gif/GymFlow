"""
Fixtures compartidas para toda la suite de tests.

Incluye dos gimnasios (A y B) con sus usuarios para validar el aislamiento
multi-tenant, un helper de autenticación con JWT real (incluye el claim
gym_id, del que depende GymScopedMixin) y factories simples.
"""
import os
from datetime import date, timedelta

import pytest


def pytest_configure(config):
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.testing")


# ── Cliente API ───────────────────────────────────────────────────────────────
@pytest.fixture
def api_client():
    from rest_framework.test import APIClient
    return APIClient()


def _token_for(user):
    """Genera un access token JWT con los claims reales (role, gym_id)."""
    from apps.users.serializers import CustomTokenObtainPairSerializer
    token = CustomTokenObtainPairSerializer.get_token(user)
    return str(token.access_token)


@pytest.fixture
def auth(api_client):
    """Devuelve una función que autentica el api_client como el usuario dado."""
    def _auth(user):
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {_token_for(user)}")
        return api_client
    return _auth


# ── Gimnasios ─────────────────────────────────────────────────────────────────
@pytest.fixture
def gym_a(db):
    from apps.gyms.models import Gym
    return Gym.objects.create(name="Gym A")


@pytest.fixture
def gym_b(db):
    from apps.gyms.models import Gym
    return Gym.objects.create(name="Gym B")


# ── Usuarios ──────────────────────────────────────────────────────────────────
@pytest.fixture
def superadmin(db):
    from apps.users.models import User
    return User.objects.create_user(
        email="super@gymflow.app", password="pass1234",
        first_name="Super", last_name="Admin", role="superadmin",
    )


@pytest.fixture
def admin_a(db, gym_a):
    from apps.users.models import User
    return User.objects.create_user(
        email="admin_a@gym.test", password="pass1234",
        first_name="Admin", last_name="A", role="admin", gym=gym_a,
    )


@pytest.fixture
def trainer_a(db, gym_a):
    from apps.users.models import User
    return User.objects.create_user(
        email="trainer_a@gym.test", password="pass1234",
        first_name="Trainer", last_name="A", role="trainer", gym=gym_a,
    )


@pytest.fixture
def admin_b(db, gym_b):
    from apps.users.models import User
    return User.objects.create_user(
        email="admin_b@gym.test", password="pass1234",
        first_name="Admin", last_name="B", role="admin", gym=gym_b,
    )


# ── Factories ─────────────────────────────────────────────────────────────────
@pytest.fixture
def make_client(db):
    from apps.clients.models import Client
    counter = {"n": 0}

    def _make(gym, **kwargs):
        counter["n"] += 1
        n = counter["n"]
        defaults = dict(
            gym=gym,
            client_code=f"{gym.name[:6].upper()}-{n:04d}",
            first_name="Cliente",
            last_name=f"Test{n}",
            document_type="dni",
            document_number=f"1000000{n}",
            status="active",
        )
        defaults.update(kwargs)
        return Client.objects.create(**defaults)
    return _make


@pytest.fixture
def make_plan(db):
    from apps.memberships.models import MembershipPlan

    def _make(gym, **kwargs):
        defaults = dict(
            gym=gym, name="Mensual", price="80.00",
            currency="PEN", duration_days=30, is_active=True,
        )
        defaults.update(kwargs)
        return MembershipPlan.objects.create(**defaults)
    return _make


@pytest.fixture
def make_membership(db):
    from apps.memberships.models import Membership

    def _make(client, plan, start=None, days=None, status="active", **kwargs):
        start = start or date.today()
        duration = days if days is not None else plan.duration_days
        defaults = dict(
            gym=client.gym, client=client, plan=plan,
            start_date=start, end_date=start + timedelta(days=duration),
            status=status,
        )
        defaults.update(kwargs)
        return Membership.objects.create(**defaults)
    return _make
