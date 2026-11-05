import uuid
from django.db import models


class MembershipPlan(models.Model):
    class Currency(models.TextChoices):
        PEN = "PEN", "Soles (PEN)"
        USD = "USD", "Dólares (USD)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="membership_plans")
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.PEN)
    duration_days = models.PositiveIntegerField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "membership_plans"
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.gym})"


class Membership(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Activa"
        FROZEN = "frozen", "Congelada"
        EXPIRED = "expired", "Vencida"
        CANCELLED = "cancelled", "Cancelada"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="memberships")
    client = models.ForeignKey("clients.Client", on_delete=models.CASCADE, related_name="memberships")
    plan = models.ForeignKey(
        MembershipPlan,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="memberships",
    )
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    frozen_at = models.DateTimeField(null=True, blank=True)
    frozen_days = models.PositiveIntegerField(default=0)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "memberships"
        ordering = ["-created_at"]
        indexes = [
            # Membresías por vencer y alertas de cada gimnasio.
            models.Index(fields=["gym", "status", "end_date"], name="memberships_gym_status_end_idx"),
        ]

    def __str__(self):
        return f"{self.client} — {self.plan} ({self.status})"
