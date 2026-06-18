import uuid
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

import openpyxl
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.clients.models import Client
from apps.clients.services import generate_client_code
from apps.gyms.models import Gym
from apps.memberships.models import MembershipPlan
from apps.memberships.services import MembershipService
from apps.payments.models import Payment

BATCH_SIZE = 50

REQUIRED_COLUMNS = {"nombre", "apellido", "documento"}
ALL_COLUMNS = {"nombre", "apellido", "documento", "telefono", "email", "plan", "fecha_inicio", "monto_pagado"}


class Command(BaseCommand):
    help = "Importa clientes desde un archivo Excel (.xlsx)"

    def add_arguments(self, parser):
        parser.add_argument("--gym-id", required=True, help="UUID del gimnasio destino")
        parser.add_argument("--file", required=True, help="Ruta al archivo .xlsx")

    def handle(self, *args, **options):
        gym_id = options["gym_id"]
        file_path = options["file"]

        # ── Validar gimnasio ──────────────────────────────────────────────────
        try:
            gym = Gym.objects.get(pk=gym_id)
        except (Gym.DoesNotExist, Exception):
            raise CommandError(f"Gimnasio con id '{gym_id}' no encontrado.")

        self.stdout.write(f"Gimnasio: {gym.name}")

        # ── Leer Excel ────────────────────────────────────────────────────────
        try:
            wb = openpyxl.load_workbook(file_path, data_only=True)
        except FileNotFoundError:
            raise CommandError(f"Archivo no encontrado: {file_path}")
        except Exception as e:
            raise CommandError(f"Error al abrir el archivo: {e}")

        ws = wb.active
        headers = [str(cell.value).strip().lower() if cell.value else "" for cell in ws[1]]

        missing = REQUIRED_COLUMNS - set(headers)
        if missing:
            raise CommandError(f"Faltan columnas requeridas: {', '.join(missing)}")

        col_idx = {name: headers.index(name) for name in headers if name in ALL_COLUMNS}

        # ── Pre-cargar datos para validación ─────────────────────────────────
        existing_docs = set(
            Client.objects.filter(gym=gym, deleted_at__isnull=True)
            .values_list("document_number", flat=True)
        )
        plans_by_name = {
            p.name.strip().lower(): p
            for p in MembershipPlan.objects.filter(gym=gym, is_active=True)
        }

        # ── Primer pase: validar filas ─────────────────────────────────────
        valid_rows = []
        errors = []
        seen_docs_this_import = set()

        for row_num, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if all(cell is None for cell in row):
                continue  # fila vacía

            row_data = {col: _get_cell(row, idx) for col, idx in col_idx.items()}
            row_errors = _validate_row(row_data, row_num, existing_docs, seen_docs_this_import, plans_by_name)

            if row_errors:
                errors.append({"row": row_num, "reason": row_errors})
            else:
                valid_rows.append(row_data)
                seen_docs_this_import.add(row_data["documento"].strip())

        # ── Calcular secuencia inicial para client_code ───────────────────
        prefix = gym.slug.upper()[:6].replace("-", "")
        current_n = _get_max_sequence(gym)

        # ── Segundo pase: importar en lotes de 50 ────────────────────────
        imported_clients = 0
        imported_memberships = 0
        imported_payments = 0

        for batch_start in range(0, len(valid_rows), BATCH_SIZE):
            batch = valid_rows[batch_start : batch_start + BATCH_SIZE]

            # Construir objetos Client sin guardar
            client_objs = []
            for row_data in batch:
                current_n += 1
                client_objs.append(
                    Client(
                        id=uuid.uuid4(),
                        gym=gym,
                        client_code=f"{prefix}-{current_n:04d}",
                        first_name=row_data["nombre"].strip().title(),
                        last_name=row_data["apellido"].strip().title(),
                        document_type=Client.DocumentType.DNI,
                        document_number=row_data["documento"].strip(),
                        phone=str(row_data.get("telefono") or "").strip(),
                        email=str(row_data.get("email") or "").strip().lower(),
                        status=Client.Status.INACTIVE,
                    )
                )

            # bulk_create — retorna los objetos con IDs en Django 4.1+/PostgreSQL
            with transaction.atomic():
                created_clients = Client.objects.bulk_create(client_objs)
            imported_clients += len(created_clients)

            # Crear membresía + pago por cada cliente con plan
            for client, row_data in zip(created_clients, batch):
                plan_name = str(row_data.get("plan") or "").strip().lower()
                if not plan_name or plan_name not in plans_by_name:
                    continue

                plan = plans_by_name[plan_name]
                start_date = _parse_date(row_data.get("fecha_inicio")) or timezone.localdate()
                amount = _parse_decimal(row_data.get("monto_pagado")) or plan.price

                try:
                    with transaction.atomic():
                        membership = MembershipService.create_from_plan(
                            client, plan, start_date=start_date
                        )
                        Payment.objects.create(
                            gym=gym,
                            client=client,
                            membership=membership,
                            amount=amount,
                            currency=plan.currency,
                            method=Payment.Method.CASH,
                            notes="Importado desde Excel",
                        )
                    imported_memberships += 1
                    imported_payments += 1
                except Exception as e:
                    errors.append({
                        "row": f"cliente {client.document_number}",
                        "reason": f"Error al crear membresía/pago: {e}",
                    })

        # ── Reporte final ─────────────────────────────────────────────────
        self.stdout.write("")
        self.stdout.write("-" * 50)
        self.stdout.write(self.style.SUCCESS(f"Clientes importados : {imported_clients}"))
        self.stdout.write(self.style.SUCCESS(f"Membresias creadas  : {imported_memberships}"))
        self.stdout.write(self.style.SUCCESS(f"Pagos registrados   : {imported_payments}"))

        if errors:
            self.stdout.write(self.style.WARNING(f"Filas con error     : {len(errors)}"))
            self.stdout.write("")
            self.stdout.write("Detalle de errores:")
            for err in errors:
                self.stdout.write(self.style.WARNING(f"  Fila {err['row']}: {err['reason']}"))
        else:
            self.stdout.write(self.style.SUCCESS("Sin errores."))

        self.stdout.write("-" * 50)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _get_cell(row, idx):
    if idx >= len(row):
        return None
    val = row[idx]
    if val is None:
        return None
    if isinstance(val, (datetime, date)):
        return val
    return str(val).strip()


def _validate_row(row_data, row_num, existing_docs, seen_this_import, plans_by_name):
    errors = []

    nombre = str(row_data.get("nombre") or "").strip()
    apellido = str(row_data.get("apellido") or "").strip()
    documento = str(row_data.get("documento") or "").strip()

    if not nombre:
        errors.append("'nombre' requerido")
    if not apellido:
        errors.append("'apellido' requerido")
    if not documento:
        errors.append("'documento' requerido")
    else:
        if documento in existing_docs:
            errors.append(f"documento '{documento}' ya existe en este gimnasio (skip)")
        elif documento in seen_this_import:
            errors.append(f"documento '{documento}' duplicado en el archivo (skip)")

    plan_name = str(row_data.get("plan") or "").strip().lower()
    if plan_name and plan_name not in plans_by_name:
        errors.append(f"plan '{plan_name}' no encontrado o inactivo")

    monto = row_data.get("monto_pagado")
    if monto is not None and str(monto).strip():
        if _parse_decimal(monto) is None:
            errors.append(f"'monto_pagado' inválido: '{monto}'")

    return "; ".join(errors) if errors else None


def _parse_date(value):
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(str(value).strip(), fmt).date()
        except ValueError:
            continue
    return None


def _parse_decimal(value):
    if value is None:
        return None
    try:
        d = Decimal(str(value).replace(",", ".").strip())
        return d if d > 0 else None
    except InvalidOperation:
        return None


def _get_max_sequence(gym):
    codes = Client.objects.filter(gym=gym).values_list("client_code", flat=True)
    max_n = 0
    for code in codes:
        try:
            n = int(str(code).split("-")[-1])
            max_n = max(max_n, n)
        except (ValueError, IndexError):
            pass
    return max_n
