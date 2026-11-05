"""Tests del endpoint de check-in: 201 / 200 denegado / 409 duplicado."""
from datetime import datetime, timezone as dt_timezone

import pytest

pytestmark = pytest.mark.django_db

CHECKIN_URL = "/api/v1/attendance/check-in/"
ATTENDANCE_URL = "/api/v1/attendance/"


def test_date_filters_use_local_day_boundaries(auth, admin_a, gym_a, make_client):
    """Una entrada a las 23:30 de Lima ya es el día siguiente en UTC: cuenta para su día local."""
    from apps.attendance.models import Attendance
    attendance = Attendance.objects.create(gym=gym_a, client=make_client(gym_a))
    Attendance.objects.filter(pk=attendance.pk).update(
        check_in_time=datetime(2026, 3, 16, 4, 30, tzinfo=dt_timezone.utc)
    )

    day_15 = {"date_from": "2026-03-15", "date_to": "2026-03-15"}
    assert auth(admin_a).get(ATTENDANCE_URL, day_15).data["count"] == 1
    day_16 = {"date_from": "2026-03-16", "date_to": "2026-03-16"}
    assert auth(admin_a).get(ATTENDANCE_URL, day_16).data["count"] == 0


def test_extreme_date_filter_returns_400(auth, admin_a):
    assert auth(admin_a).get(ATTENDANCE_URL, {"date_to": "9999-12-31"}).status_code == 400


def test_checkin_active_returns_201(auth, trainer_a, gym_a, make_client, make_plan, make_membership):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    make_membership(client, plan)
    resp = auth(trainer_a).post(CHECKIN_URL, {"client_id": str(client.id)}, format="json")
    assert resp.status_code == 201
    assert resp.data["access_granted"] is True


def test_checkin_no_membership_returns_200_denied(auth, trainer_a, gym_a, make_client):
    client = make_client(gym_a)
    resp = auth(trainer_a).post(CHECKIN_URL, {"client_id": str(client.id)}, format="json")
    assert resp.status_code == 200
    assert resp.data["access_granted"] is False


def test_duplicate_checkin_returns_409(auth, trainer_a, gym_a, make_client, make_plan, make_membership):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    make_membership(client, plan)
    first = auth(trainer_a).post(CHECKIN_URL, {"client_id": str(client.id)}, format="json")
    assert first.status_code == 201
    second = auth(trainer_a).post(CHECKIN_URL, {"client_id": str(client.id)}, format="json")
    assert second.status_code == 409


def test_checkin_requires_auth(api_client, gym_a, make_client):
    client = make_client(gym_a)
    resp = api_client.post(CHECKIN_URL, {"client_id": str(client.id)}, format="json")
    assert resp.status_code == 401


def test_checkin_cross_gym_client_fails(auth, admin_a, gym_b, make_client, make_plan, make_membership):
    """Admin del gym A no puede hacer check-in a un cliente del gym B."""
    foreign = make_client(gym_b)
    plan = make_plan(gym_b)
    make_membership(foreign, plan)
    resp = auth(admin_a).post(CHECKIN_URL, {"client_id": str(foreign.id)}, format="json")
    assert resp.status_code == 400  # cliente no encontrado en este gym
