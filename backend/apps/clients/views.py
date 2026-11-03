import csv
import io
import unicodedata
import uuid

from django.utils import timezone
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import connection, transaction
from django.db.models import Q, Prefetch
from django.http import HttpResponse
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser

from core.csv_export import safe_row
from core.mixins import GymScopedMixin, resolve_gym_id
from core.permissions import IsGymAdmin, IsTrainer, IsSuperAdmin, HasActiveSubscription
from apps.attendance.models import Attendance
from apps.dashboard.services import DashboardService
from apps.memberships.models import Membership, MembershipPlan
from apps.payments.models import Payment
from apps.gyms.models import Gym
from .models import Client
from .serializers import ClientSerializer
from .services import generate_client_code


def _strip_accents(text: str) -> str:
    """'García' -> 'Garcia'. Para que la búsqueda no dependa de tildes."""
    normalized = unicodedata.normalize("NFKD", text)
    return "".join(c for c in normalized if not unicodedata.combining(c))


class ClientViewSet(GymScopedMixin, viewsets.ModelViewSet):
    serializer_class = ClientSerializer
    permission_classes = [IsAuthenticated, IsTrainer, HasActiveSubscription]
    queryset = Client.objects.all()

    def get_permissions(self):
        # Eliminar clientes queda reservado al superadmin (dueño de la
        # plataforma). El staff del gimnasio puede crear y editar, pero no borrar.
        if self.action == "destroy":
            return [IsAuthenticated(), IsSuperAdmin()]
        return super().get_permissions()

    def get_queryset(self):
        qs = super().get_queryset()  # GymScopedMixin filtra por gym + deleted_at
        qs = qs.prefetch_related(
            Prefetch("memberships", queryset=Membership.objects.select_related("plan"))
        )
        search = self.request.query_params.get("search", "").strip()
        status_filter = self.request.query_params.get("status", "").strip()

        if search:
            # unaccent (solo Postgres) ignora tildes: "Garcia" encuentra a
            # "García" y viceversa. SQLite (tests) no tiene esa función SQL,
            # así que ahí se degrada a icontains normal.
            if connection.vendor == "postgresql":
                name_lookup = "unaccent__icontains"
                search_name = _strip_accents(search)
            else:
                name_lookup = "icontains"
                search_name = search
            qs = qs.filter(
                Q(**{f"first_name__{name_lookup}": search_name})
                | Q(**{f"last_name__{name_lookup}": search_name})
                # startswith (no icontains): evita que un fragmento de 4 dígitos
                # en medio de un teléfono o documento de OTRO cliente aparezca
                # como falso positivo al buscar un código/teléfono específico.
                | Q(document_number__startswith=search)
                | Q(client_code__icontains=search)
                | Q(phone__startswith=search)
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
        with transaction.atomic():
            code = generate_client_code(gym)
            serializer.save(gym=gym, client_code=code)

    @action(detail=False, methods=["get"],
            permission_classes=[IsAuthenticated, IsGymAdmin, HasActiveSubscription])
    def export(self, request):
        """Exporta los clientes (con los filtros activos) a CSV para Excel.

        Solo admin: es la base de datos completa de socios del gimnasio, un
        trainer no debería poder llevársela. Mismo formato que el export de
        pagos (UTF-8 con BOM + ';').
        """
        qs = self.get_queryset()
        today = timezone.localdate()

        response = HttpResponse(content_type="text/csv; charset=utf-8")
        filename = f"clientes_{today.isoformat()}.csv"
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        response.write("﻿")  # BOM: Excel detecta UTF-8

        writer = csv.writer(response, delimiter=";")
        writer.writerow([
            "Código", "Nombres", "Apellidos", "Tipo doc.", "Nº documento",
            "Teléfono", "Email", "Nacimiento", "Estado", "Plan actual",
            "Vence", "Registrado",
        ])
        for c in qs:
            memberships = list(c.memberships.all())
            latest = max(memberships, key=lambda m: m.end_date) if memberships else None
            vigente = latest and latest.end_date >= today and latest.status == Membership.Status.ACTIVE
            writer.writerow(safe_row([
                c.client_code,
                c.first_name,
                c.last_name,
                c.document_type.upper(),
                c.document_number,
                c.phone,
                c.email,
                c.birth_date.strftime("%d/%m/%Y") if c.birth_date else "",
                "Activo" if c.status == Client.Status.ACTIVE else "Inactivo",
                latest.plan.name if vigente and latest.plan else "",
                latest.end_date.strftime("%d/%m/%Y") if latest else "",
                timezone.localtime(c.created_at).strftime("%d/%m/%Y"),
            ]))
        return response

    def destroy(self, request, *args, **kwargs):
        client = self.get_object()
        client.deleted_at = timezone.now()
        client.status = Client.Status.INACTIVE
        client.save(update_fields=["deleted_at", "status"])
        # Sin esto, la membresía del cliente borrado queda "activa" en la BD
        # para siempre y sigue apareciendo en alertas y "por vencer".
        Membership.objects.filter(
            client=client,
            status__in=[Membership.Status.ACTIVE, Membership.Status.FROZEN],
        ).update(status=Membership.Status.CANCELLED, frozen_at=None)
        DashboardService.invalidate_cache(client.gym_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ClientDeleteAllView(APIView):
    # Solo el superadmin puede vaciar la lista de clientes de un gimnasio.
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def delete(self, request):
        # Siempre se exige un gimnasio en contexto: ni siquiera el superadmin
        # puede borrar clientes de TODOS los gimnasios de un solo golpe. Debe
        # "entrar" a un gym (gym_id en el token o en la query) para vaciarlo.
        gym_id = resolve_gym_id(request)
        if not gym_id:
            return Response(
                {"error": "Selecciona un gimnasio antes de eliminar sus clientes."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        qs = Client.objects.filter(deleted_at__isnull=True, gym_id=gym_id)
        client_ids = list(qs.values_list("id", flat=True))
        updated = qs.update(deleted_at=timezone.now(), status=Client.Status.INACTIVE)
        Membership.objects.filter(
            client_id__in=client_ids,
            status__in=[Membership.Status.ACTIVE, Membership.Status.FROZEN],
        ).update(status=Membership.Status.CANCELLED, frozen_at=None)
        DashboardService.invalidate_cache(gym_id)
        return Response({"deleted": updated}, status=status.HTTP_200_OK)


class ClientPhotoUploadView(APIView):
    """
    Sube la foto de un cliente, la optimiza (corrige orientación, redimensiona
    y comprime) y devuelve su URL pública. NO modifica al cliente: el frontend
    guarda la URL devuelta en el campo photo_url al crear/editar. Así funciona
    igual en el alta (aún sin id) y en la edición.

    El archivo se guarda con el almacenamiento por defecto: en producción es
    Cloudflare R2 (URLs públicas persistentes); en desarrollo, disco local.
    """
    permission_classes = [IsAuthenticated, IsTrainer, HasActiveSubscription]
    parser_classes = [MultiPartParser]

    MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
    MAX_DIM = 600  # lado máximo en píxeles (es un avatar, no necesita más)

    def post(self, request):
        from PIL import Image, ImageOps, UnidentifiedImageError

        gym_id = resolve_gym_id(request)
        if not gym_id:
            return Response({"error": "Se requiere gym_id."}, status=status.HTTP_400_BAD_REQUEST)

        file = request.FILES.get("file")
        if not file:
            return Response({"error": "Se requiere un archivo de imagen."}, status=status.HTTP_400_BAD_REQUEST)
        if file.size > self.MAX_FILE_SIZE:
            return Response(
                {"error": "La imagen es demasiado grande (máximo 5 MB)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            img = Image.open(file)
            img = ImageOps.exif_transpose(img)  # corrige orientación de fotos de celular
            img = img.convert("RGB")
        except (UnidentifiedImageError, OSError):
            return Response(
                {"error": "El archivo no es una imagen válida."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Redimensiona manteniendo proporción: menos almacenamiento y carga.
        img.thumbnail((self.MAX_DIM, self.MAX_DIM), Image.LANCZOS)

        buffer = io.BytesIO()
        img.save(buffer, format="JPEG", quality=85, optimize=True)
        buffer.seek(0)

        name = f"clients/photos/{gym_id}/{uuid.uuid4().hex}.jpg"
        saved_name = default_storage.save(name, ContentFile(buffer.read()))
        url = default_storage.url(saved_name)
        # En disco local la URL es relativa (/media/...); el frontend la necesita
        # absoluta. En R2 ya viene absoluta, así que no se toca.
        if url.startswith("/"):
            url = request.build_absolute_uri(url)

        return Response({"photo_url": url}, status=status.HTTP_201_CREATED)


class ClientImportView(APIView):
    permission_classes = [IsAuthenticated, IsGymAdmin, HasActiveSubscription]
    parser_classes = [MultiPartParser]

    REQUIRED_COLUMNS = {"nombres", "apellidos", "tipo_documento", "numero_documento"}
    VALID_DOC_TYPES = {"dni", "ce", "passport", "ruc", "other"}
    # Topes para que un archivo malicioso/enorme no agote memoria ni CPU (DoS).
    MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
    MAX_ROWS = 5000

    def post(self, request):
        import openpyxl

        file = request.FILES.get("file")
        if not file:
            return Response({"error": "Se requiere un archivo."}, status=status.HTTP_400_BAD_REQUEST)
        if not file.name.endswith((".xlsx", ".xls")):
            return Response({"error": "El archivo debe ser .xlsx o .xls."}, status=status.HTTP_400_BAD_REQUEST)
        if file.size > self.MAX_FILE_SIZE:
            return Response(
                {"error": "El archivo es demasiado grande (máximo 5 MB)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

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
        if len(rows) - 1 > self.MAX_ROWS:
            return Response(
                {"error": f"Demasiadas filas (máximo {self.MAX_ROWS}). Divide el archivo."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        headers = [str(h).strip().lower() if h else "" for h in rows[0]]
        missing = self.REQUIRED_COLUMNS - set(headers)
        if missing:
            return Response(
                {"error": f"Columnas requeridas faltantes: {', '.join(missing)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        col = {name: idx for idx, name in enumerate(headers)}

        created, skipped, memberships_created, payments_created, errors = 0, 0, 0, 0, []
        checkins_created = 0
        VALID_METHODS = {"cash", "card", "transfer", "yape", "plin", "other"}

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

            existing = Client.objects.filter(
                gym=gym, document_number=doc_number, deleted_at__isnull=True
            ).first()

            if existing:
                # El cliente ya existe: no lo recreamos, pero sí le añadimos la
                # membresía si la fila trae un plan y el cliente no tiene ninguna.
                skipped += 1
                client = existing
            else:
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

                with transaction.atomic():
                    client_code = generate_client_code(gym)
                    client = Client.objects.create(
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

                # Fecha de inscripción (columna opcional). created_at es
                # auto_now_add, así que para respetar la fecha del Excel hay que
                # sobrescribirla con un UPDATE (que sí ignora auto_now_add).
                fecha_registro = self._parse_date(row, col, "fecha_registro")
                if fecha_registro:
                    from datetime import datetime, time
                    dt = timezone.make_aware(datetime.combine(fecha_registro, time(12, 0)))
                    Client.objects.filter(pk=client.pk).update(created_at=dt)

            # ── Membresía opcional ────────────────────────────────────────────
            plan_name = get("plan")
            if plan_name and not client.memberships.exists():
                start_date = self._parse_date(row, col, "fecha_inicio")
                end_date = self._parse_date(row, col, "fecha_fin")

                # Precio / duración para crear el plan si no existe
                try:
                    price = float(get("precio_plan")) if get("precio_plan") else 0
                except ValueError:
                    price = 0
                try:
                    duration_days = int(float(get("duracion_dias"))) if get("duracion_dias") else 30
                except ValueError:
                    duration_days = 30

                plan, _ = MembershipPlan.objects.get_or_create(
                    gym=gym,
                    name=plan_name,
                    defaults={"price": price, "duration_days": duration_days},
                )

                if not start_date:
                    start_date = timezone.localdate()
                if not end_date:
                    from datetime import timedelta
                    end_date = start_date + timedelta(days=plan.duration_days)

                mem_status = (
                    Membership.Status.EXPIRED
                    if end_date < timezone.localdate()
                    else Membership.Status.ACTIVE
                )
                membership = Membership.objects.create(
                    gym=gym,
                    client=client,
                    plan=plan,
                    start_date=start_date,
                    end_date=end_date,
                    status=mem_status,
                )
                memberships_created += 1

                # ── Pago opcional ──────────────────────────────────────────────
                # Si la fila trae 'monto_pagado', registramos el ingreso. La fecha
                # del pago se fija en la fecha de inicio (created_at es auto_now_add,
                # así que se sobrescribe con UPDATE) para que la gráfica de ingresos
                # de los últimos 6 meses refleje el mes real del cobro.
                try:
                    amount = float(get("monto_pagado").replace(",", ".")) if get("monto_pagado") else 0
                except ValueError:
                    amount = 0
                if amount > 0:
                    metodo = get("metodo_pago").lower()
                    if metodo not in VALID_METHODS:
                        metodo = "cash"
                    payment = Payment.objects.create(
                        gym=gym,
                        client=client,
                        membership=membership,
                        amount=amount,
                        currency=plan.currency,
                        method=metodo,
                        notes="Importado desde Excel",
                    )
                    from datetime import datetime, time
                    pay_dt = timezone.make_aware(datetime.combine(start_date, time(12, 0)))
                    Payment.objects.filter(pk=payment.pk).update(created_at=pay_dt)
                    payments_created += 1

            # ── Check-ins históricos (opcional) ─────────────────────────────────
            # Columna "checkins": fechas separadas por coma (ej. "2026-06-10,2026-06-14").
            # check_in_time es auto_now_add, así que se sobrescribe con UPDATE.
            checkins_raw = get("checkins")
            if checkins_raw:
                from datetime import date, datetime, time
                for fecha_str in checkins_raw.split(","):
                    fecha_str = fecha_str.strip()
                    if not fecha_str:
                        continue
                    try:
                        fecha = date.fromisoformat(fecha_str)
                    except ValueError:
                        continue
                    if fecha > timezone.localdate():
                        continue
                    if Attendance.objects.filter(
                        gym=gym, client=client, check_in_time__date=fecha
                    ).exists():
                        continue
                    attendance = Attendance.objects.create(
                        gym=gym, client=client, check_in_method=Attendance.Method.MANUAL
                    )
                    check_in_dt = timezone.make_aware(datetime.combine(fecha, time(9, 0)))
                    Attendance.objects.filter(pk=attendance.pk).update(check_in_time=check_in_dt)
                    checkins_created += 1

        DashboardService.invalidate_cache(gym.id)

        return Response({
            "created": created,
            "skipped": skipped,
            "memberships_created": memberships_created,
            "payments_created": payments_created,
            "checkins_created": checkins_created,
            "errors": errors,
            "total_rows": len(rows) - 1,
        }, status=status.HTTP_200_OK)

    @staticmethod
    def _parse_date(row, col, field):
        if col.get(field) is None or not row[col[field]]:
            return None
        val = row[col[field]]
        try:
            if hasattr(val, "date"):
                return val.date()
            from datetime import date
            parts = str(val).split("-")
            return date(int(parts[0]), int(parts[1]), int(parts[2]))
        except Exception:
            return None
