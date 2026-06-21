"""Tests del AttendanceService: check-in con membresía activa/vencida/duplicado."""
from datetime import date, timedelta

import pytest
from rest_framework.exceptions import ValidationError

from apps.attendance.models import Attendance
from apps.attendance.services import AttendanceService, DuplicateCheckInError

pytestmark = pytest.mark.django_db


def test_checkin_with_active_membership_grants_access(make_client, make_plan, make_membership, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    make_membership(client, plan)  # activa
    record, result = AttendanceService.check_in(gym_id=gym_a.id, client_id=client.id)
    assert result["access_granted"] is True
    assert record is not None
    assert Attendance.objects.filter(client=client).count() == 1


def test_checkin_without_active_membership_denied(make_client, gym_a):
    client = make_client(gym_a)  # sin membresía
    record, result = AttendanceService.check_in(gym_id=gym_a.id, client_id=client.id)
    assert result["access_granted"] is False
    assert record is None
    assert Attendance.objects.filter(client=client).count() == 0


def test_checkin_with_expired_membership_denied(make_client, make_plan, make_membership, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    make_membership(client, plan, start=date.today() - timedelta(days=40), days=30, status="expired")
    record, result = AttendanceService.check_in(gym_id=gym_a.id, client_id=client.id)
    assert result["access_granted"] is False


def test_duplicate_checkin_raises(make_client, make_plan, make_membership, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    make_membership(client, plan)
    AttendanceService.check_in(gym_id=gym_a.id, client_id=client.id)
    with pytest.raises(DuplicateCheckInError):
        AttendanceService.check_in(gym_id=gym_a.id, client_id=client.id)


def test_checkin_unknown_client_raises(gym_a):
    import uuid
    with pytest.raises(ValidationError):
        AttendanceService.check_in(gym_id=gym_a.id, client_id=uuid.uuid4())


def test_checkin_cross_gym_client_raises(make_client, gym_a, gym_b):
    """El cliente del gym B no es válido para un check-in en gym A."""
    foreign = make_client(gym_b)
    with pytest.raises(ValidationError):
        AttendanceService.check_in(gym_id=gym_a.id, client_id=foreign.id)


def test_at_risk_excludes_recent_checkins(make_client, make_plan, make_membership, gym_a):
    recent = make_client(gym_a)
    plan = make_plan(gym_a)
    make_membership(recent, plan)
    AttendanceService.check_in(gym_id=gym_a.id, client_id=recent.id)

    # Asistió hace 20 días y no volvió: sí está en riesgo.
    stale = make_client(gym_a)
    make_membership(stale, plan)
    _, _ = AttendanceService.check_in(gym_id=gym_a.id, client_id=stale.id)
    Attendance.objects.filter(client=stale).update(
        check_in_time=date.today() - timedelta(days=20)
    )

    # Nunca asistió: NO está en riesgo (no hay "abandono" sin haber venido antes).
    never_came = make_client(gym_a)

    at_risk_ids = {c.id for c in AttendanceService.get_at_risk(gym_a.id)}
    assert stale.id in at_risk_ids
    assert recent.id not in at_risk_ids
    assert never_came.id not in at_risk_ids
