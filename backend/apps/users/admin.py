from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ["email", "first_name", "last_name", "role", "gym", "is_active"]
    search_fields = ["email", "first_name", "last_name"]
    list_filter = ["role", "is_active", "gym"]
    ordering = ["email"]
    readonly_fields = ["id", "date_joined", "last_login"]

    # AbstractUser usa estos fieldsets; los adaptamos a nuestros campos (email, role, gym).
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Información personal", {"fields": ("first_name", "last_name", "phone")}),
        ("Rol y gimnasio", {"fields": ("role", "gym")}),
        ("Permisos", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Fechas", {"fields": ("last_login", "date_joined")}),
        ("Soft delete", {"fields": ("deleted_at",)}),
    )
    add_fieldsets = (
        (None, {
            "classes": ("wide",),
            "fields": ("email", "first_name", "last_name", "role", "gym", "password1", "password2"),
        }),
    )
