import logging
import secrets

from django.db import transaction
from django.db.models import Count, OuterRef, Q, Subquery
from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.notifications.services import send_admin_welcome_email
from apps.users.models import User
from core.permissions import IsSuperAdmin
from .models import Gym
from .serializers import GymSerializer, GymOnboardSerializer

logger = logging.getLogger(__name__)

# Alfabeto sin caracteres ambiguos (0/O, 1/l/I) para que la contraseña generada
# sea fácil de dictar/copiar al entregarla al admin del gimnasio.
_PWD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"


def generate_password(length: int = 10) -> str:
    return "".join(secrets.choice(_PWD_ALPHABET) for _ in range(length))


class GymViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = GymSerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    queryset = Gym.objects.all()

    def get_queryset(self):
        user = self.request.user
        # admin_email_annotated evita un query por gym en el serializer
        # (N+1): se resuelve en una sola sentencia con subquery correlacionada.
        admin_email_subquery = (
            User.objects.filter(
                gym_id=OuterRef("pk"), role=User.Role.ADMIN, deleted_at__isnull=True
            )
            .order_by("date_joined")
            .values("email")[:1]
        )
        qs = Gym.objects.annotate(
            client_count_annotated=Count(
                "clients", filter=Q(clients__deleted_at__isnull=True)
            ),
            admin_email_annotated=Subquery(admin_email_subquery),
        )
        if user.role == "superadmin":
            return qs.order_by("-created_at")
        # admin/trainer solo ven su propio gym
        if user.gym_id:
            return qs.filter(pk=user.gym_id)
        return qs.none()

    def get_permissions(self):
        # superadmin: CRUD + onboard; admin/trainer: solo lectura de su gym
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsSuperAdmin()]

    def destroy(self, request, *args, **kwargs):
        """
        Elimina un gimnasio y TODOS sus datos de forma permanente. Solo superadmin.

        El borrado en cascada arrastra clientes, pagos, asistencias, planes y
        membresías. Además se elimina el staff del gimnasio (admin/entrenadores)
        para liberar sus emails y que el gimnasio (nombre/slug) y esos correos
        puedan volver a registrarse desde cero.
        """
        gym = self.get_object()
        with transaction.atomic():
            # Primero el staff: libera sus emails. Nunca borrar al propio usuario.
            User.objects.filter(gym=gym).exclude(pk=request.user.pk).delete()
            # El resto (clientes, pagos, asistencias, planes, membresías) cae
            # por on_delete=CASCADE al eliminar el gimnasio.
            gym.delete()
        logger.info("Gimnasio %s eliminado por %s", gym.name, request.user.email)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["post"])
    def onboard(self, request):
        """
        Da de alta un gimnasio nuevo + su primer administrador en una sola
        transacción. Solo superadmin. Devuelve las credenciales para entregar.
        """
        serializer = GymOnboardSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            gym = Gym.objects.create(
                name=data["gym_name"],
                phone=data.get("phone", ""),
                address=data.get("address", ""),
            )
            admin = User.objects.create_user(
                email=data["admin_email"],
                password=data["admin_password"],
                first_name=data["admin_first_name"],
                last_name=data["admin_last_name"],
                role=User.Role.ADMIN,
                gym=gym,
                is_active=True,
            )
            # Arranca el periodo de prueba del gimnasio (14 días por defecto).
            from apps.billing.services import start_trial_for_gym
            start_trial_for_gym(gym)

        # Correo de confirmación al admin. Va fuera de la transacción y se
        # blinda con try/except: un fallo de email no debe deshacer el alta.
        email_sent = False
        try:
            email_sent = send_admin_welcome_email(admin, gym)
        except Exception:
            logger.exception(
                "No se pudo enviar el correo de bienvenida al admin %s", admin.email
            )

        return Response(
            {
                "gym": GymSerializer(gym, context={"request": request}).data,
                "admin": {
                    "id": str(admin.id),
                    "full_name": admin.get_full_name(),
                    "email": admin.email,
                    "email_sent": email_sent,
                },
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="reset-admin-password")
    def reset_admin_password(self, request, pk=None):
        """
        Restablece la contraseña del administrador del gimnasio y devuelve la
        nueva clave para entregarla a mano (no se envía por correo). Solo
        superadmin. Si hay varios admins, actúa sobre el más antiguo (el dueño
        creado en el alta).
        """
        gym = self.get_object()
        admin = (
            User.objects.filter(
                gym=gym,
                role=User.Role.ADMIN,
                is_active=True,
                deleted_at__isnull=True,
            )
            .order_by("date_joined")
            .first()
        )
        if not admin:
            return Response(
                {"detail": "Este gimnasio no tiene un administrador activo."},
                status=status.HTTP_404_NOT_FOUND,
            )

        custom_password = (request.data.get("new_password") or "").strip()
        if custom_password and len(custom_password) < 8:
            return Response(
                {"detail": "La contraseña debe tener al menos 8 caracteres."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        new_password = custom_password or generate_password()
        admin.set_password(new_password)
        admin.save(update_fields=["password"])
        logger.info(
            "Contraseña del admin %s restablecida por %s", admin.email, request.user.email
        )
        return Response(
            {
                "admin": {"full_name": admin.get_full_name(), "email": admin.email},
                "new_password": new_password,
            },
            status=status.HTTP_200_OK,
        )
