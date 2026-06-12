"""Tests del MembershipService: cálculo de fechas, freeze/unfreeze, cancel."""
from datetime import date, timedelta

import pytest
from rest_framework.exceptions import ValidationError

from apps.memberships.models import Membership
from apps.memberships.services import MembershipService

pytestmark = pytest.mark.django_db


def test_create_from_plan_calculates_end_date(make_client, make_plan, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a, duration_days=30)
    start = date(2026, 1, 1)
    m = MembershipService.create_from_plan(client, plan, start_date=start)
    assert m.start_date == start
    assert m.end_date == start + timedelta(days=30)
    assert m.status == Membership.Status.ACTIVE


def test_create_from_plan_defaults_to_today(make_client, make_plan, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a, duration_days=15)
    m = MembershipService.create_from_plan(client, plan)
    assert m.start_date == date.today()
    assert m.end_date == date.today() + timedelta(days=15)


def test_create_from_inactive_plan_raises(make_client, make_plan, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a, is_active=False)
    with pytest.raises(ValidationError):
        MembershipService.create_from_plan(client, plan)


def test_freeze_then_unfreeze_extends_end_date(make_client, make_plan, make_membership, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    m = make_membership(client, plan, start=date.today() - timedelta(days=10), days=30)
    original_end = m.end_date

    MembershipService.freeze(m)
    assert m.status == Membership.Status.FROZEN
    assert m.frozen_at is not None

    MembershipService.unfreeze(m)
    assert m.status == Membership.Status.ACTIVE
    assert m.frozen_at is None
    # El end_date no se acorta al descongelar (se extiende por días congelados).
    assert m.end_date >= original_end


def test_freeze_non_active_raises(make_client, make_plan, make_membership, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    m = make_membership(client, plan, status="expired")
    with pytest.raises(ValidationError):
        MembershipService.freeze(m)


def test_cancel_active_membership(make_client, make_plan, make_membership, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    m = make_membership(client, plan)
    MembershipService.cancel(m)
    assert m.status == Membership.Status.CANCELLED


def test_cancel_already_expired_raises(make_client, make_plan, make_membership, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    m = make_membership(client, plan, status="expired")
    with pytest.raises(ValidationError):
        MembershipService.cancel(m)


def test_signal_syncs_client_status(make_client, make_plan, make_membership, gym_a):
    """Al expirar la última membresía activa, el cliente pasa a inactivo."""
    from apps.clients.models import Client
    client = make_client(gym_a, status="active")
    plan = make_plan(gym_a)
    m = make_membership(client, plan)  # post_save => cliente activo
    client.refresh_from_db()
    assert client.status == Client.Status.ACTIVE

    m.status = Membership.Status.EXPIRED
    m.save()
    client.refresh_from_db()
    assert client.status == Client.Status.INACTIVE
