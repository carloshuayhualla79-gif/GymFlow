from django.contrib import admin

from .models import Subscription, SubscriptionPlan


@admin.register(SubscriptionPlan)
class SubscriptionPlanAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "price", "currency", "interval", "is_active")
    list_filter = ("is_active", "currency")


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ("gym", "status", "plan", "trial_ends_at", "current_period_end", "card_last4")
    list_filter = ("status",)
    search_fields = ("gym__name", "culqi_customer_id")
    raw_id_fields = ("gym",)
