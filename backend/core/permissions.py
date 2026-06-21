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


# getattr defensivo: un usuario anónimo (AnonymousUser) es "truthy" pero no
# tiene atributo .role; sin esto, usar una de estas clases sin IsAuthenticated
# delante provocaría un AttributeError (HTTP 500) en vez de un 403 limpio.
class IsSuperAdmin(BasePermission):
    def has_permission(self, request, view):
        return getattr(request.user, "role", None) == "superadmin"


class IsGymAdmin(BasePermission):
    def has_permission(self, request, view):
        return getattr(request.user, "role", None) in ("superadmin", "admin")


class IsTrainer(BasePermission):
    def has_permission(self, request, view):
        return getattr(request.user, "role", None) in ("superadmin", "admin", "trainer")


class IsClient(BasePermission):
    def has_permission(self, request, view):
        return getattr(request.user, "role", None) == "client"


class IsGymAdminOrTrainer(BasePermission):
    def has_permission(self, request, view):
        return getattr(request.user, "role", None) in ("superadmin", "admin", "trainer")
