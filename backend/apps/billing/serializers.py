from rest_framework import serializers

from .models import Subscription, SubscriptionPlan


class SubscriptionPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPlan
        fields = ["id", "code", "name", "price", "currency", "interval"]


class SubscriptionSerializer(serializers.ModelSerializer):
    # Estado calculado (un trial vencido se ve como past_due aunque el cron no
    # haya corrido). El frontend usa este, no el campo crudo.
    status = serializers.CharField(source="effective_status", read_only=True)
    is_usable = serializers.BooleanField(read_only=True)
    days_remaining = serializers.IntegerField(read_only=True)
    plan = SubscriptionPlanSerializer(read_only=True)
    gym_name = serializers.CharField(source="gym.name", read_only=True)

    class Meta:
        model = Subscription
        fields = [
            "id",
            "gym",
            "gym_name",
            "plan",
            "status",
            "is_usable",
            "days_remaining",
            "trial_ends_at",
            "current_period_end",
            "card_brand",
            "card_last4",
        ]
        read_only_fields = fields
