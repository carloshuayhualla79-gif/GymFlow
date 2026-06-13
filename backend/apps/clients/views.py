from django.utils import timezone
from django.db.models import Q, Prefetch
from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser

from core.mixins import GymScopedMixin, resolve_gym_id
from core.permissions import IsGymAdmin, IsTrainer
from apps.memberships.models import Membership
from apps.gyms.models import Gym
from .models import Client
from .serializers import ClientSerializer
from .services import generate_client_code


class ClientViewSet(GymScopedMixin, viewsets.ModelViewSet):
    serializer_class = ClientSerializer
    permission_classes = [IsAuthenticated, IsTrainer]
    queryset = Client.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()  # GymScopedMixin filtra por gym + deleted_at
        qs = qs.prefetch_related(
            Prefetch("memberships", queryset=Membership.objects.select_related("plan"))
        )
        search = self.request.query_params.get("search", "").strip()
        status_filter = self.request.query_params.get("status", "").strip()

        if search:
            qs = qs.filter(
                Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(document_number__icontains=search)
                | Q(client_code__icontains=search)
                | Q(phone__icontains=search)
            )
        if status_filter:
            qs = qs.filter(status=status_filter)

        return qs.order_by("-created_at")

    def perform_create(self, serializer):
        from apps.gyms.models import Gym
        from rest_framework.exceptions import ValidationError
        gym_id = resolve_gym_id(self.request)
        if not gym_id:
            raise ValidationError({"gym_id": "Se requiere gym_id."})
        try:
            gym = Gym.objects.get(pk=gym_id)
        except Gym.DoesNotExist:
            raise ValidationError({"gym_id": "Gimnasio no encontrado."})
        code = generate_client_code(gym)
        serializer.save(gym=gym, client_code=code)

    def destroy(self, request, *args, **kwargs):
        client = self.get_object()
        client.deleted_at = timezone.now()
        client.status = Client.Status.INACTIVE
        client.save(update_fields=["deleted_at", "status"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class ClientDeleteAllView(APIView):
    permission_classes = [IsAuthenticated, IsGymAdmin]

    def delete(self, request):
        user = request.user
        gym_id = resolve_gym_id(request)

        qs = Client.objects.filter(deleted_at__isnull=True)
        if user.role == "superadmin" and not gym_id:
            # Superadmin sin gym_id → elimina todos los clientes de todos los gyms
            pass
        elif gym_id:
            qs = qs.filter(gym_id=gym_id)
        else:
            return Response({"error": "Se requiere gym_id."}, status=status.HTTP_400_BAD_REQUEST)

        updated = qs.update(deleted_at=timezone.now(), status=Client.Status.INACTIVE)
        return Response({"deleted": updated}, status=status.HTTP_200_OK)


class ClientImportView(APIView):
    permission_classes = [IsAuthenticated, IsGymAdmin]
    parser_classes = [MultiPartParser]

    REQUIRED_COLUMNS = {"nombres", "apellidos", "tipo_documento", "numero_documento"}
    VALID_DOC_TYPES = {"dni", "ce", "passport", "ruc", "other"}

    def post(self, request):
        import openpyxl

        file = request.FILES.get("file")
        if not file:
            return Response({"error": "Se requiere un archivo."}, status=status.HTTP_400_BAD_REQUEST)
        if not file.name.endswith((".xlsx", ".xls")):
            return Response({"error": "El archivo debe ser .xlsx o .xls."}, status=status.HTTP_400_BAD_REQUEST)

        gym_id = resolve_gym_id(request)
        if not gym_id:
            return Response({"error": "Se requiere gym_id."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            gym = Gym.objects.get(pk=gym_id)
        except Gym.DoesNotExist:
            return Response({"error": "Gimnasio no encontrado."}, status=status.HTTP_404_NOT_FOUND)

        try:
            wb = openpyxl.load_workbook(file, read_only=True, data_only=True)
            ws = wb.active
        except Exception:
            return Response({"error": "No se pudo leer el archivo Excel."}, status=status.HTTP_400_BAD_REQUEST)

        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            return Response({"error": "El archivo está vacío."}, status=status.HTTP_400_BAD_REQUEST)

        headers = [str(h).strip().lower() if h else "" for h in rows[0]]
        missing = self.REQUIRED_COLUMNS - set(headers)
        if missing:
            return Response(
                {"error": f"Columnas requeridas faltantes: {', '.join(missing)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        col = {name: idx for idx, name in enumerate(headers)}

        created, skipped, errors = 0, 0, []

        for row_num, row in enumerate(rows[1:], start=2):
            def get(field):
                return str(row[col[field]]).strip() if col.get(field) is not None and row[col[field]] is not None else ""

            first_name = get("nombres")
            last_name = get("apellidos")
            doc_type = get("tipo_documento").lower() or "dni"
            doc_number = get("numero_documento")

            if not first_name or not last_name or not doc_number:
                errors.append({"fila": row_num, "error": "Faltan campos obligatorios (nombres, apellidos, numero_documento)."})
                continue

            if doc_type not in self.VALID_DOC_TYPES:
                doc_type = "dni"

            if Client.objects.filter(gym=gym, document_number=doc_number, deleted_at__isnull=True).exists():
                skipped += 1
                continue

            birth_date = None
            if col.get("fecha_nacimiento") is not None and row[col["fecha_nacimiento"]]:
                try:
                    val = row[col["fecha_nacimiento"]]
                    if hasattr(val, "date"):
                        birth_date = val.date()
                    else:
                        from datetime import date
                        parts = str(val).split("-")
                        birth_date = date(int(parts[0]), int(parts[1]), int(parts[2]))
                except Exception:
                    pass

            client_code = generate_client_code(gym)
            Client.objects.create(
                gym=gym,
                client_code=client_code,
                first_name=first_name,
                last_name=last_name,
                document_type=doc_type,
                document_number=doc_number,
                birth_date=birth_date,
                phone=get("telefono"),
                email=get("email"),
                notes=get("notas"),
            )
            created += 1

        return Response({
            "created": created,
            "skipped": skipped,
            "errors": errors,
            "total_rows": len(rows) - 1,
        }, status=status.HTTP_200_OK)
