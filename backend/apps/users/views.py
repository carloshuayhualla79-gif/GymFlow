import logging

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.throttling import ScopedRateThrottle

from django.db import transaction

from apps.gyms.models import Gym
from apps.gyms.serializers import GymSignupSerializer
from apps.notifications.services import send_password_reset_email, send_admin_welcome_email
from core.mixins import resolve_gym_id
from core.permissions import IsGymAdmin, IsSuperAdmin, HasActiveSubscription
from .models import User
from .serializers import (
    CustomTokenObtainPairSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    StaffSerializer,
)

logger = logging.getLogger(__name__)


class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


def _auth_payload(user):
    """Tokens + datos del usuario, con el mismo formato que el login."""
    token = CustomTokenObtainPairSerializer.get_token(user)
    return {
        "access": str(token.access_token),
        "refresh": str(token),
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.get_full_name(),
            "role": user.role,
            "gym_id": str(user.gym_id) if user.gym_id else None,
            "gym_name": user.gym.name if user.gym_id else None,
        },
    }


class SignupView(APIView):
    """
    Auto-registro público de un gimnasio. Crea el gimnasio + su administrador +
    el periodo de prueba, y devuelve tokens para entrar de inmediato.
    Limitado por IP para evitar abuso.
    """
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "signup"

    def post(self, request):
        serializer = GymSignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            gym = Gym.objects.create(name=data["gym_name"], phone=data.get("phone", ""))
            admin = User.objects.create_user(
                email=data["admin_email"],
                password=data["admin_password"],
                first_name=data["admin_first_name"],
                last_name=data["admin_last_name"],
                role=User.Role.ADMIN,
                gym=gym,
                is_active=True,
            )
            from apps.billing.services import start_trial_for_gym
            start_trial_for_gym(gym)

        # Correo de bienvenida (best-effort, no debe romper el alta).
        try:
            send_admin_welcome_email(admin, gym)
        except Exception:
            logger.exception("No se pudo enviar el correo de bienvenida a %s", admin.email)

        return Response(_auth_payload(admin), status=status.HTTP_201_CREATED)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response(
                {"detail": "Se requiere el refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            RefreshToken(refresh_token).blacklist()
        except Exception:
            return Response(
                {"detail": "Token inválido o ya revocado."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({
            "id": str(user.id),
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "full_name": user.get_full_name(),
            "role": user.role,
            "gym_id": str(user.gym_id) if user.gym_id else None,
            "phone": user.phone,
            "is_active": user.is_active,
        })


class StaffViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = StaffSerializer
    permission_classes = [IsAuthenticated, IsGymAdmin, HasActiveSubscription]
    queryset = User.objects.all()

    def get_queryset(self):
        user = self.request.user
        base = User.objects.filter(deleted_at__isnull=True)
        if user.is_superadmin:
            qs = base.exclude(role="client")
            # Si el superadmin "entró" a un gym, limita a ese gym (aislamiento);
            # sin gym (vista de plataforma) ve todo el staff.
            gym_id = resolve_gym_id(self.request)
            if gym_id:
                qs = qs.filter(gym_id=gym_id)
            return qs.order_by("first_name", "last_name")
        # admin: solo ve staff de su gym
        return (
            base.filter(gym_id=user.gym_id)
            .exclude(role="superadmin")
            .order_by("first_name", "last_name")
        )

    def perform_create(self, serializer):
        user = self.request.user
        if user.is_superadmin:
            # Toma el gym del body o, si no, del contexto activo (query param).
            gym_id = serializer.validated_data.get("gym_id") or resolve_gym_id(self.request)
        else:
            gym_id = user.gym_id
        serializer.save(gym_id=gym_id)

    @action(detail=True, methods=["delete"])
    def deactivate(self, request, pk=None):
        staff = self.get_object()
        if staff == request.user:
            return Response(
                {"detail": "No puedes desactivarte a ti mismo."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        staff.deleted_at = timezone.now()
        staff.is_active = False
        staff.save(update_fields=["deleted_at", "is_active"])
        return Response(status=status.HTTP_204_NO_CONTENT)


# ── Recuperación de contraseña ────────────────────────────────────────────────

GENERIC_RESET_MSG = "Si el correo existe, te enviamos las instrucciones para restablecerla."


class PasswordResetRequestView(APIView):
    """Paso 1: el usuario pide el enlace. Siempre responde igual (no revela si
    el correo existe, para no filtrar qué cuentas hay registradas)."""
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()

        user = User.objects.filter(
            email=email, is_active=True, deleted_at__isnull=True
        ).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = (
                f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?uid={uid}&token={token}"
            )
            try:
                send_password_reset_email(user, reset_url)
            except Exception:
                logger.exception("No se pudo enviar el correo de reset a %s", email)

        return Response({"detail": GENERIC_RESET_MSG}, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    """Paso 2: con el uid + token del enlace, fija la nueva contraseña."""
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        invalid = Response(
            {"detail": "El enlace es inválido o ya expiró. Solicita uno nuevo."},
            status=status.HTTP_400_BAD_REQUEST,
        )

        try:
            pk = urlsafe_base64_decode(data["uid"]).decode()
            user = User.objects.get(pk=pk, is_active=True, deleted_at__isnull=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist, ValidationError):
            return invalid

        if not default_token_generator.check_token(user, data["token"]):
            return invalid

        user.set_password(data["new_password"])
        user.save(update_fields=["password"])
        return Response(
            {"detail": "Contraseña actualizada. Ya puedes iniciar sesión."},
            status=status.HTTP_200_OK,
        )
