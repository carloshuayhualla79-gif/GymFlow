from django.utils import timezone
from rest_framework import serializers

from .models import MembershipPlan, Membership


class MembershipPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = MembershipPlan
        fields = [
            "id", "gym", "name", "description", "price", "currency",
            "duration_days", "is_active", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "gym", "created_at", "updated_at"]

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("El precio debe ser mayor a 0.")
        return value

    def validate_duration_days(self, value):
        if value <= 0:
            raise serializers.ValidationError("La duración debe ser al menos 1 día.")
        return value


class MembershipSerializer(serializers.ModelSerializer):
    # Write
    client_id = serializers.UUIDField(write_only=True)
    plan_id = serializers.UUIDField(write_only=True)
    start_date = serializers.DateField(required=False)

    # Read
    client_name = serializers.SerializerMethodField()
    client_code = serializers.SerializerMethodField()
    plan_name = serializers.SerializerMethodField()
    plan_price = serializers.SerializerMethodField()
    days_remaining = serializers.SerializerMethodField()

    class Meta:
        model = Membership
        fields = [
            "id", "gym",
            "client", "client_id", "client_name", "client_code",
            "plan", "plan_id", "plan_name", "plan_price",
            "start_date", "end_date", "status",
            "frozen_at", "frozen_days",
            "days_remaining", "notes",
            "created_at", "updated_at",
        ]
        read_only_fields = [
            "id", "gym", "client", "plan", "end_date", "status",
            "frozen_at", "frozen_days", "created_at", "updated_at",
        ]

    def get_client_name(self, obj):
        return f"{obj.client.first_name} {obj.client.last_name}"

    def get_client_code(self, obj):
        return obj.client.client_code

    def get_plan_name(self, obj):
        return obj.plan.name if obj.plan else None

    def get_plan_price(self, obj):
        return str(obj.plan.price) if obj.plan else None

    def get_days_remaining(self, obj):
        if obj.status != Membership.Status.ACTIVE:
            return None
        delta = (obj.end_date - timezone.localdate()).days
        return max(delta, 0)
