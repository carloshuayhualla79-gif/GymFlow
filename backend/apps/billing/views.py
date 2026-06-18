import logging

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.mixins import resolve_gym_id
from core.permissions import IsGymAdmin, IsSuperAdmin, IsTrainer
from .gateways import CulqiGateway, CulqiError
from .models import Subscription, SubscriptionPlan
from .serializers import SubscriptionSerializer, SubscriptionPlanSerializer
from .services import activate_subscription, get_default_plan, start_trial_for_gym

logger = logging.getLogger(__name__)


def _get_gym_subscription(request):
    """Suscripción del gym en contexto (la del admin, o la del gym activo del superadmin)."""
    gym_id = resolve_gym_id(request)
    if not gym_id:
        return None
    sub = Subscription.objects.filter(gym_id=gym_id).select_related("plan", "gym").first()
    if not sub:
        # Gyms creados antes de billing: arranca su prueba al primer acceso.
        from apps.gyms.models import Gym
        gym = Gym.objects.filter(pk=gym_id).first()
        if gym:
            sub = start_trial_for_gym(gym)
    return sub


class MySubscriptionView(APIView):
    """Estado de la suscripción del gimnasio en contexto (lo ve también el
    entrenador, para entender por qué está bloqueado; pagar es solo del admin)."""
    permission_classes = [IsAuthenticated, IsTrainer]

    def get(self, request):
        sub = _get_gym_subscription(request)
        if not sub:
            return Response(
                {"detail": "No hay un gimnasio en contexto."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(SubscriptionSerializer(sub).data)


class PlansView(APIView):
    """Planes SaaS disponibles (MVP: tarifa plana)."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        plans = SubscriptionPlan.objects.filter(is_active=True)
        return Response(SubscriptionPlanSerializer(plans, many=True).data)


class CheckoutView(APIView):
    """
    Activa la suscripción cobrando el primer periodo con Culqi.
    Body: { token: <culqi_token>, email?: <correo de facturación> }
    En modo prueba (sin llaves Culqi) simula un cobro exitoso.
    """
    permission_classes = [IsAuthenticated, IsGymAdmin]

    def post(self, request):
        sub = _get_gym_subscription(request)
        if not sub:
            return Response(
                {"detail": "No hay un gimnasio en contexto."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        plan = sub.plan or get_default_plan()
        if not plan:
            return Response(
                {"detail": "No hay un plan de suscripción configurado."},
                status=status.HTTP_409_CONFLICT,
            )

        token = (request.data.get("token") or "").strip()
        gateway = CulqiGateway()
        if not token and not gateway.test_mode:
            return Response(
                {"detail": "Falta el token de la tarjeta."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = (request.data.get("email") or request.user.email or "").strip()
        try:
            result = gateway.charge_first_period(token=token, email=email, plan=plan)
        except CulqiError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_402_PAYMENT_REQUIRED)

        if not sub.plan_id:
            sub.plan = plan
        activate_subscription(sub, period_days=30, gateway_result=result)
        logger.info("Suscripción activada para gym %s (test=%s)", sub.gym_id, result.get("test_mode"))

        data = SubscriptionSerializer(sub).data
        data["test_mode"] = result.get("test_mode", False)
        return Response(data, status=status.HTTP_200_OK)


class CulqiWebhookView(APIView):
    """
    Recibe eventos de Culqi (cobros recurrentes, fallos). MVP: registra el evento.
    La verificación de firma y la extensión automática del periodo se completan
    cuando se active la suscripción recurrente nativa.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        event = request.data.get("type") or request.data.get("object") or "unknown"
        logger.info("Webhook Culqi recibido: %s", event)
        return Response(status=status.HTTP_200_OK)


# ── Superadmin: vista de facturación de toda la plataforma ────────────────────

class PlatformSubscriptionsView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):
        subs = Subscription.objects.select_related("plan", "gym").order_by("gym__name")
        return Response(SubscriptionSerializer(subs, many=True).data)


class AdminActivateSubscriptionView(APIView):
    """Activación manual por el superadmin (cobro fuera de línea / cortesía)."""
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, gym_id):
        sub = Subscription.objects.filter(gym_id=gym_id).first()
        if not sub:
            return Response({"detail": "Suscripción no encontrada."}, status=status.HTTP_404_NOT_FOUND)
        activate_subscription(sub, period_days=30)
        return Response(SubscriptionSerializer(sub).data, status=status.HTTP_200_OK)
