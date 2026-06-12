from rest_framework import serializers
from .models import Payment


class PaymentCreateSerializer(serializers.Serializer):
    client_id = serializers.UUIDField()
    plan_id = serializers.UUIDField()
    amount = serializers.DecimalField(max_digits=10, decimal_places=2)
    currency = serializers.CharField(max_length=3, default="PEN")
    method = serializers.ChoiceField(choices=Payment.Method.choices)
    start_date = serializers.DateField(required=False)
    reference = serializers.CharField(
        max_length=100, allow_blank=True, required=False, default=""
    )
    notes = serializers.CharField(allow_blank=True, required=False, default="")

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("El monto debe ser mayor a 0.")
        return value


class PaymentSerializer(serializers.ModelSerializer):
    client_name = serializers.SerializerMethodField()
    plan_name = serializers.SerializerMethodField()
    membership_id = serializers.SerializerMethodField()
    membership_end_date = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = [
            "id", "gym", "client", "client_name",
            "membership_id", "membership_end_date",
            "plan_name", "amount", "currency", "method",
            "status", "reference", "notes", "created_at", "updated_at",
        ]
        read_only_fields = fields

    def get_client_name(self, obj):
        return f"{obj.client.first_name} {obj.client.last_name}"

    def get_plan_name(self, obj):
        return obj.membership.plan.name if obj.membership and obj.membership.plan else None

    def get_membership_id(self, obj):
        return str(obj.membership.id) if obj.membership else None

    def get_membership_end_date(self, obj):
        return obj.membership.end_date if obj.membership else None
