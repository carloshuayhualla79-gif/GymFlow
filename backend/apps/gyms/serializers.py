from rest_framework import serializers

from apps.users.models import User
from .models import Gym


class GymSerializer(serializers.ModelSerializer):
    client_count = serializers.SerializerMethodField()
    admin_email = serializers.SerializerMethodField()

    class Meta:
        model = Gym
        fields = [
            "id", "name", "slug", "status", "phone", "address", "logo_url",
            "client_count", "admin_email",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "slug", "created_at", "updated_at"]

    def get_client_count(self, obj):
        # Anotado en el queryset cuando está disponible; si no, cuenta directa.
        count = getattr(obj, "client_count_annotated", None)
        if count is not None:
            return count
        return obj.clients.filter(deleted_at__isnull=True).count()

    def get_admin_email(self, obj):
        # Anotado en el queryset cuando está disponible (evita N+1); si no, query directa.
        if hasattr(obj, "admin_email_annotated"):
            return obj.admin_email_annotated
        admin = (
            User.objects.filter(gym_id=obj.id, role="admin", deleted_at__isnull=True)
            .order_by("date_joined")
            .first()
        )
        return admin.email if admin else None


class GymOnboardSerializer(serializers.Serializer):
    """Da de alta un gimnasio nuevo junto con su primer administrador."""
    gym_name = serializers.CharField(max_length=200)
    phone = serializers.CharField(max_length=20, allow_blank=True, required=False, default="")
    address = serializers.CharField(allow_blank=True, required=False, default="")

    admin_first_name = serializers.CharField(max_length=100)
    admin_last_name = serializers.CharField(max_length=100)
    admin_email = serializers.EmailField()
    admin_password = serializers.CharField(min_length=8, write_only=True)

    def validate_gym_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("El nombre del gimnasio es obligatorio.")
        return value

    def validate_admin_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("Ya existe un usuario con este email.")
        return value


class GymSignupSerializer(GymOnboardSerializer):
    """Auto-registro público: igual que el onboarding, pero exige aceptar los
    términos. Lo usa el dueño del gimnasio para darse de alta él mismo."""
    accept_terms = serializers.BooleanField(write_only=True)

    def validate_accept_terms(self, value):
        if not value:
            raise serializers.ValidationError("Debes aceptar los términos y la política de privacidad.")
        return value
