import uuid
from django.db import models
from django.db.models import F, UniqueConstraint
from django.db.models.functions import TruncDate


class Attendance(models.Model):
    class Method(models.TextChoices):
        MANUAL = "manual", "Manual"
        QR = "qr", "QR"
        CARD = "card", "Tarjeta"
        APP = "app", "App"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="attendances")
    client = models.ForeignKey("clients.Client", on_delete=models.CASCADE, related_name="attendances")
    registered_by = models.ForeignKey(
        "users.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="registered_attendances",
    )
    check_in_time = models.DateTimeField(auto_now_add=True)
    check_in_method = models.CharField(max_length=10, choices=Method.choices, default=Method.MANUAL)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "attendance"
        ordering = ["-check_in_time"]
        indexes = [
            # Historial y asistencia por período de cada gimnasio.
            models.Index(fields=["gym", "-check_in_time"], name="attendance_gym_time_idx"),
        ]
        constraints = [
            UniqueConstraint(
                TruncDate("check_in_time"),
                F("gym"),
                F("client"),
                name="attendance_unique_per_day",
            )
        ]

    def __str__(self):
        return f"{self.client} — {self.check_in_time.date()}"
