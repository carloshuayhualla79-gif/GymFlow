from rest_framework import serializers


class MonthlyRevenueSerializer(serializers.Serializer):
    month = serializers.CharField()
    label = serializers.CharField()
    amount = serializers.CharField()


class DashboardStatsSerializer(serializers.Serializer):
    active_clients = serializers.IntegerField()
    revenue_this_month = serializers.CharField()
    revenue_last_month = serializers.CharField()
    checkins_today = serializers.IntegerField()
    expiring_soon_count = serializers.IntegerField()
    payments_today = serializers.CharField()
    monthly_revenue = MonthlyRevenueSerializer(many=True)


class DashboardAlertSerializer(serializers.Serializer):
    type = serializers.CharField()
    message = serializers.CharField()
    client_id = serializers.UUIDField()
    priority = serializers.ChoiceField(choices=["high", "medium", "low"])
