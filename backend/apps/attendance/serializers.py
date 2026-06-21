from rest_framework import serializers
from .models import Attendance


class CheckInSerializer(serializers.Serializer):
    client_id = serializers.UUIDField()
    check_in_method = serializers.ChoiceField(
        choices=Attendance.Method.choices, default=Attendance.Method.MANUAL
    )
    notes = serializers.CharField(allow_blank=True, required=False, default="")


class AttendanceSerializer(serializers.ModelSerializer):
    client_name = serializers.SerializerMethodField()
    client_code = serializers.SerializerMethodField()
    client_photo_url = serializers.SerializerMethodField()
    registered_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Attendance
        fields = [
            "id", "gym", "client", "client_name", "client_code", "client_photo_url",
            "registered_by", "registered_by_name",
            "check_in_time", "check_in_method", "notes",
        ]
        read_only_fields = fields

    def get_client_name(self, obj):
        return f"{obj.client.first_name} {obj.client.last_name}"

    def get_client_code(self, obj):
        return obj.client.client_code

    def get_client_photo_url(self, obj):
        return obj.client.photo_url or None

    def get_registered_by_name(self, obj):
        if obj.registered_by:
            return f"{obj.registered_by.first_name} {obj.registered_by.last_name}"
        return None


class AtRiskClientSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    client_code = serializers.CharField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()
    phone = serializers.CharField()
    status = serializers.CharField()
