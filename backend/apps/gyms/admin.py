from django.contrib import admin
from .models import Gym


@admin.register(Gym)
class GymAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "status", "phone", "created_at"]
    search_fields = ["name", "slug"]
    list_filter = ["status"]
