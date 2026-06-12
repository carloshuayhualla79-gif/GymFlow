from django.contrib import admin
from .models import MembershipPlan, Membership


@admin.register(MembershipPlan)
class MembershipPlanAdmin(admin.ModelAdmin):
    list_display = ["name", "gym", "price", "currency", "duration_days", "is_active"]
    search_fields = ["name"]
    list_filter = ["is_active", "gym", "currency"]


@admin.register(Membership)
class MembershipAdmin(admin.ModelAdmin):
    list_display = ["client", "plan", "gym", "start_date", "end_date", "status"]
    search_fields = ["client__first_name", "client__last_name"]
    list_filter = ["status", "gym"]
    readonly_fields = ["created_at", "updated_at"]
