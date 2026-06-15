"""Tests del PaymentService: creación atómica de pago + membresía."""
from datetime import date

import pytest
from rest_framework.exceptions import ValidationError

from apps.payments.models import Payment
from apps.payments.services import PaymentService
from apps.memberships.models import Membership

pytestmark = pytest.mark.django_db


def test_create_with_membership_creates_both(make_client, make_plan, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a, price="120.00", duration_days=30)

    payment = PaymentService.create_with_membership(
        gym_id=gym_a.id,
        client_id=client.id,
        plan_id=plan.id,
        amount="120.00",
        method="cash",
    )

    assert payment.pk is not None
    assert payment.status == Payment.Status.COMPLETED
    assert payment.membership is not None
    assert payment.membership.status == Membership.Status.ACTIVE
    # Exactamente 1 pago y 1 membresía creados.
    assert Payment.objects.filter(client=client).count() == 1
    assert Membership.objects.filter(client=client).count() == 1


def test_renewal_supersedes_previous_active_membership(make_client, make_plan, make_membership, gym_a):
    """Al renovar, la membresía anterior (por vencer) deja de estar activa."""
    client = make_client(gym_a)
    plan = make_plan(gym_a, duration_days=30)
    old = make_membership(client, plan, days=1, status="active")  # vence mañana

    PaymentService.create_with_membership(
        gym_id=gym_a.id, client_id=client.id, plan_id=plan.id,
        amount="80.00", method="cash",
    )

    old.refresh_from_db()
    assert old.status == Membership.Status.EXPIRED
    # Solo queda UNA membresía activa (la nueva).
    assert Membership.objects.filter(client=client, status=Membership.Status.ACTIVE).count() == 1


def test_create_with_membership_passes_reference(make_client, make_plan, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    payment = PaymentService.create_with_membership(
        gym_id=gym_a.id, client_id=client.id, plan_id=plan.id,
        amount="80.00", method="transfer", reference="OP-12345",
    )
    assert payment.reference == "OP-12345"


def test_unknown_client_rolls_back(make_plan, gym_a):
    import uuid
    plan = make_plan(gym_a)
    before = Membership.objects.count()
    with pytest.raises(ValidationError):
        PaymentService.create_with_membership(
            gym_id=gym_a.id, client_id=uuid.uuid4(), plan_id=plan.id,
            amount="80.00", method="cash",
        )
    # Rollback: no se creó ninguna membresía.
    assert Membership.objects.count() == before


def test_inactive_plan_rejected(make_client, make_plan, gym_a):
    client = make_client(gym_a)
    plan = make_plan(gym_a, is_active=False)
    with pytest.raises(ValidationError):
        PaymentService.create_with_membership(
            gym_id=gym_a.id, client_id=client.id, plan_id=plan.id,
            amount="80.00", method="cash",
        )


def test_cross_gym_plan_rejected(make_client, make_plan, gym_a, gym_b):
    """Un cliente del gym A no puede usar un plan del gym B."""
    client = make_client(gym_a)
    foreign_plan = make_plan(gym_b)
    with pytest.raises(ValidationError):
        PaymentService.create_with_membership(
            gym_id=gym_a.id, client_id=client.id, plan_id=foreign_plan.id,
            amount="80.00", method="cash",
        )
