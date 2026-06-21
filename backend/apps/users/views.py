from django.utils import timezone
from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken

from core.mixins import resolve_gym_id
from core.permissions import IsGymAdmin, HasActiveSubscription
from .models import User
from .serializers import CustomTokenObtainPairSerializer, StaffSerializer


class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    # Throttle dedicado anti fuerza-bruta (10/min por IP, ver scope "login").
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"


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
