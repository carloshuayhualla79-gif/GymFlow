from django.contrib import admin
from .models import Attendance


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ["client", "gym", "check_in_time", "check_in_method", "registered_by"]
    search_fields = ["client__first_name", "client__last_name"]
    list_filter = ["check_in_method", "gym"]
    readonly_fields = ["check_in_time"]
