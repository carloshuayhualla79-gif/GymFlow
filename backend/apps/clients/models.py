from django.db import models
import uuid


class Client(models.Model):
    class DocumentType(models.TextChoices):
        DNI = "dni", "DNI"
        CE = "ce", "Carné de Extranjería"
        PASSPORT = "passport", "Pasaporte"
        RUC = "ruc", "RUC"
        OTHER = "other", "Otro"

    class Status(models.TextChoices):
        ACTIVE = "active", "Activo"
        INACTIVE = "inactive", "Inactivo"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    gym = models.ForeignKey("gyms.Gym", on_delete=models.CASCADE, related_name="clients")
    client_code = models.CharField(max_length=20)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    document_type = models.CharField(max_length=20, choices=DocumentType.choices, default=DocumentType.DNI)
    document_number = models.CharField(max_length=20)
    birth_date = models.DateField(null=True, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    notes = models.TextField(blank=True)
    photo_url = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "clients"
        constraints = [
            models.UniqueConstraint(
                fields=["gym", "document_number"],
                condition=models.Q(deleted_at__isnull=True),
                name="unique_gym_document_active",
            ),
            models.UniqueConstraint(
                fields=["gym", "client_code"],
                name="unique_gym_client_code",
            ),
        ]

    def __str__(self):
        return f"{self.client_code} — {self.first_name} {self.last_name}"
