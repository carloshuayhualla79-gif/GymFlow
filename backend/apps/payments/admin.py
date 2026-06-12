from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["client", "gym", "amount", "currency", "method", "status", "created_at"]
    search_fields = ["client__first_name", "client__last_name"]
    list_filter = ["status", "method", "gym"]
    readonly_fields = ["created_at", "updated_at"]
