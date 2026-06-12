from django.contrib import admin
from .models import Client


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ["client_code", "first_name", "last_name", "document_number", "phone", "status", "gym"]
    search_fields = ["first_name", "last_name", "document_number", "client_code"]
    list_filter = ["status", "gym"]
    readonly_fields = ["client_code", "created_at", "updated_at"]
