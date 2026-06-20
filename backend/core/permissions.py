from rest_framework.permissions import BasePermission
from rest_framework.exceptions import APIException


class SubscriptionInactive(APIException):
    """402: la suscripción del gimnasio no permite operar. El frontend lo usa
    para mostrar el muro de pago (paywall)."""
    status_code = 402
    default_detail = "La suscripción de tu gimnasio no está activa. Renueva para continuar."
    default_code = "subscription_inactive"


class HasActiveSubscription(BasePermission):
    """
    Gating de suscripción DESACTIVADO por ahora: el cobro a los gimnasios se
    hace de forma manual (fuera de la app), así que ningún gimnasio se bloquea.

    Se mantiene la clase (y el módulo `apps.billing`) para poder reactivar el
    muro de pago en el futuro sin tocar los viewsets: bastaría con restaurar la
    lógica que valida `Subscription.is_usable` y lanzar `SubscriptionInactive`.
    """
    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        return True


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
