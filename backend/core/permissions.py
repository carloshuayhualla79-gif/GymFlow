from rest_framework.permissions import BasePermission


class IsSuperAdmin(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.role == "superadmin")


class IsGymAdmin(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.role in ("superadmin", "admin"))


class IsTrainer(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.role in ("superadmin", "admin", "trainer"))


class IsClient(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.role == "client")


class IsGymAdminOrTrainer(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.role in ("superadmin", "admin", "trainer"))
