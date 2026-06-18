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
    Bloquea los endpoints operativos si la suscripción del gimnasio no está
    vigente (trial vencido / impago tras la gracia). El superadmin (dueño de la
    plataforma) nunca se bloquea. Gyms sin suscripción registrada tampoco se
    bloquean (compatibilidad), pero el acceso les crea una en `_get_gym_subscription`.
    """
    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return False
        if user.role == "superadmin":
            return True
        gym_id = getattr(user, "gym_id", None)
        if not gym_id:
            return True  # no hay gym que cobrar
        from apps.billing.models import Subscription
        sub = Subscription.objects.filter(gym_id=gym_id).only(
            "status", "trial_ends_at", "current_period_end"
        ).first()
        if sub is None or sub.is_usable:
            return True
        raise SubscriptionInactive()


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
