from django.utils import timezone
from rest_framework import serializers
from .models import Client


class ClientSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    active_membership = serializers.SerializerMethodField()

    class Meta:
        model = Client
        fields = [
            "id", "client_code", "full_name", "first_name", "last_name",
            "document_type", "document_number", "birth_date", "phone", "email",
            "status", "notes", "photo_url", "active_membership",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "client_code", "created_at", "updated_at"]

    def get_full_name(self, obj):
        return f"{obj.first_name} {obj.last_name}".strip()

    def get_active_membership(self, obj):
        # Usa las membresías prefetcheadas; elige la de mayor end_date.
        memberships = list(obj.memberships.all())
        if not memberships:
            return None
        latest = max(memberships, key=lambda m: m.end_date)
        days_remaining = (latest.end_date - timezone.localdate()).days
        return {
            "id": str(latest.id),
            "status": latest.status,
            "plan_id": str(latest.plan.id) if latest.plan else None,
            "plan_name": latest.plan.name if latest.plan else None,
            "start_date": latest.start_date,
            "end_date": latest.end_date,
            "days_remaining": days_remaining,
        }

    def validate_document_number(self, value):
        return value.strip()

    def validate(self, attrs):
        # Documento único por gym entre clientes no eliminados (constraint condicional,
        # DRF no genera el validador automáticamente).
        document_number = attrs.get("document_number")
        if document_number is None and self.instance is not None:
            document_number = self.instance.document_number

        gym_id = None
        if self.instance is not None:
            gym_id = self.instance.gym_id
        else:
            request = self.context.get("request")
            if request is not None:
                from core.mixins import resolve_gym_id
                gym_id = resolve_gym_id(request)

        if document_number and gym_id:
            qs = Client.objects.filter(
                gym_id=gym_id,
                document_number=document_number,
                deleted_at__isnull=True,
            )
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError(
                    {"document_number": "Ya existe un cliente con este documento."}
                )

        return attrs
