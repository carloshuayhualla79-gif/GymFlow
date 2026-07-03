from rest_framework import serializers


class MonthlyRevenueSerializer(serializers.Serializer):
    month = serializers.CharField()
    label = serializers.CharField()
    amount = serializers.CharField()


class AttendanceDaySerializer(serializers.Serializer):
    date = serializers.CharField()
    label = serializers.CharField()
    count = serializers.IntegerField()


class RevenueByPlanSerializer(serializers.Serializer):
    plan = serializers.CharField()
    total = serializers.CharField()
    count = serializers.IntegerField()


class DashboardStatsSerializer(serializers.Serializer):
    active_clients = serializers.IntegerField()
    revenue_this_month = serializers.CharField()
    revenue_last_month = serializers.CharField()
    checkins_today = serializers.IntegerField()
    expiring_soon_count = serializers.IntegerField()
    payments_today = serializers.CharField()
    new_clients_this_month = serializers.IntegerField()
    monthly_revenue = MonthlyRevenueSerializer(many=True)
    attendance_week = AttendanceDaySerializer(many=True)
    revenue_by_plan = RevenueByPlanSerializer(many=True)


class DashboardAlertSerializer(serializers.Serializer):
    type = serializers.CharField()
    message = serializers.CharField()
    client_id = serializers.UUIDField()
    priority = serializers.ChoiceField(choices=["high", "medium", "low"])


class CashByMethodSerializer(serializers.Serializer):
    method = serializers.CharField()
    label = serializers.CharField()
    total = serializers.CharField()
    count = serializers.IntegerField()


class CashReportSerializer(serializers.Serializer):
    date = serializers.CharField()
    total = serializers.CharField()
    count = serializers.IntegerField()
    by_method = CashByMethodSerializer(many=True)


class PlatformStatsSerializer(serializers.Serializer):
    total_gyms = serializers.IntegerField()
    active_gyms = serializers.IntegerField()
    total_clients = serializers.IntegerField()
    revenue_this_month = serializers.CharField()
    checkins_today = serializers.IntegerField()
