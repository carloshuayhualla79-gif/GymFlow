"""Tests de la API de clientes: CRUD, aislamiento multi-tenant, validaciones."""
import csv
import io
from datetime import date, timedelta
from decimal import Decimal

import openpyxl
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.payments.models import Payment

pytestmark = pytest.mark.django_db

CLIENTS_URL = "/api/v1/clients/"
IMPORT_URL = "/api/v1/clients/import/"


def _xlsx(headers, rows):
    """Construye un .xlsx en memoria listo para subir."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(headers)
    for r in rows:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return SimpleUploadedFile(
        "clientes.xlsx",
        buf.read(),
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


def _png_upload(name="foto.png", size=(120, 120)):
    """Construye una imagen PNG en memoria lista para subir."""
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", size, (90, 120, 200)).save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/png")


def detail_url(client_id):
    return f"{CLIENTS_URL}{client_id}/"


UPLOAD_PHOTO_URL = "/api/v1/clients/upload-photo/"


def test_upload_photo_returns_url(auth, admin_a, settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    resp = auth(admin_a).post(UPLOAD_PHOTO_URL, {"file": _png_upload()}, format="multipart")
    assert resp.status_code == 201
    url = resp.data["photo_url"]
    assert "clients/photos/" in url
    assert url.endswith(".jpg")  # toda foto se normaliza a JPEG optimizado


def test_trainer_can_upload_photo(auth, trainer_a, settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    resp = auth(trainer_a).post(UPLOAD_PHOTO_URL, {"file": _png_upload()}, format="multipart")
    assert resp.status_code == 201


def test_upload_photo_requires_authentication(api_client):
    resp = api_client.post(UPLOAD_PHOTO_URL, {"file": _png_upload()}, format="multipart")
    assert resp.status_code == 401


def test_upload_photo_rejects_non_image(auth, admin_a, settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    bad = SimpleUploadedFile("no.jpg", b"esto no es una imagen", content_type="image/jpeg")
    resp = auth(admin_a).post(UPLOAD_PHOTO_URL, {"file": bad}, format="multipart")
    assert resp.status_code == 400


def test_upload_photo_rejects_oversized(auth, admin_a):
    big = SimpleUploadedFile("big.jpg", b"x" * (5 * 1024 * 1024 + 1), content_type="image/jpeg")
    resp = auth(admin_a).post(UPLOAD_PHOTO_URL, {"file": big}, format="multipart")
    assert resp.status_code == 400


# ── Autenticación ─────────────────────────────────────────────────────────────
def test_list_requires_authentication(api_client):
    resp = api_client.get(CLIENTS_URL)
    assert resp.status_code == 401


def test_trainer_can_list_clients(auth, trainer_a, gym_a, make_client):
    make_client(gym_a)
    resp = auth(trainer_a).get(CLIENTS_URL)
    assert resp.status_code == 200
    assert resp.data["count"] == 1


# ── Creación ──────────────────────────────────────────────────────────────────
def test_admin_creates_client_and_code_is_generated(auth, admin_a):
    payload = {
        "first_name": "Nuevo", "last_name": "Cliente",
        "document_type": "dni", "document_number": "55554444",
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 201
    assert resp.data["client_code"]  # generado por la vista
    assert resp.data["full_name"] == "Nuevo Cliente"


def test_duplicate_document_rejected(auth, admin_a, gym_a, make_client):
    make_client(gym_a, document_number="99998888")
    payload = {
        "first_name": "Otro", "last_name": "Igual",
        "document_type": "dni", "document_number": "99998888",
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 400
    # El exception handler envuelve los errores en "detail".
    assert "document_number" in resp.data["detail"]


@pytest.mark.parametrize("document_number", ["1234567", "123456789", "1234567a"])
def test_dni_must_be_exactly_8_digits(auth, admin_a, document_number):
    payload = {
        "first_name": "Mal", "last_name": "Dni",
        "document_type": "dni", "document_number": document_number,
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 400
    assert "document_number" in resp.data["detail"]


@pytest.mark.parametrize("document_number", ["1234567890", "123456789012", "1234567890a"])
def test_ruc_must_be_exactly_11_digits(auth, admin_a, document_number):
    payload = {
        "first_name": "Mal", "last_name": "Ruc",
        "document_type": "ruc", "document_number": document_number,
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 400
    assert "document_number" in resp.data["detail"]


def test_ce_only_requires_digits_no_fixed_length(auth, admin_a):
    # CE no tiene largo fijo validado (a propósito), solo debe ser numérico.
    payload = {
        "first_name": "Carne", "last_name": "Extranjeria",
        "document_type": "ce", "document_number": "12345",
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 201


def test_ce_rejects_non_digits(auth, admin_a):
    payload = {
        "first_name": "Carne", "last_name": "Malo",
        "document_type": "ce", "document_number": "ABC123",
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 400
    assert "document_number" in resp.data["detail"]


def test_passport_has_no_format_restriction(auth, admin_a):
    # Pasaporte varía por país: alfanumérico y sin largo fijo, a propósito.
    payload = {
        "first_name": "Pasa", "last_name": "Porte",
        "document_type": "passport", "document_number": "AB1234567",
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 201


@pytest.mark.parametrize("phone", ["12345678", "1234567890", "98765432a"])
def test_phone_must_be_exactly_9_digits(auth, admin_a, phone):
    payload = {
        "first_name": "Mal", "last_name": "Telefono",
        "document_type": "dni", "document_number": "44556677",
        "phone": phone,
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 400
    assert "phone" in resp.data["detail"]


def test_phone_is_optional(auth, admin_a):
    payload = {
        "first_name": "Sin", "last_name": "Telefono",
        "document_type": "dni", "document_number": "44556688",
    }
    resp = auth(admin_a).post(CLIENTS_URL, payload, format="json")
    assert resp.status_code == 201


# ── Aislamiento multi-tenant (cross-tenant) ───────────────────────────────────
def test_user_only_sees_own_gym_clients(auth, admin_a, gym_a, gym_b, make_client):
    make_client(gym_a)
    make_client(gym_a)
    make_client(gym_b)  # de otro gym, no debe verse
    resp = auth(admin_a).get(CLIENTS_URL)
    assert resp.status_code == 200
    assert resp.data["count"] == 2


def test_cannot_retrieve_other_gym_client(auth, admin_a, gym_b, make_client):
    foreign = make_client(gym_b)
    resp = auth(admin_a).get(detail_url(foreign.id))
    assert resp.status_code == 404  # invisible, no 403


def test_cannot_update_other_gym_client(auth, admin_a, gym_b, make_client):
    foreign = make_client(gym_b)
    resp = auth(admin_a).patch(detail_url(foreign.id), {"phone": "999"}, format="json")
    assert resp.status_code == 404


def test_superadmin_cannot_delete_client_outside_active_gym(auth, superadmin, gym_a, gym_b, make_client):
    foreign = make_client(gym_b)
    # El superadmin "dentro" de gym_a no puede borrar un cliente de gym_b:
    # queda fuera de su scope (404), no se mezcla entre gimnasios.
    resp = auth(superadmin).delete(f"{detail_url(foreign.id)}?gym_id={gym_a.id}")
    assert resp.status_code == 404
    foreign.refresh_from_db()
    assert foreign.deleted_at is None


# ── Eliminar cliente: solo superadmin ─────────────────────────────────────────
def test_superadmin_delete_is_soft(auth, superadmin, admin_a, gym_a, make_client):
    c = make_client(gym_a)
    # gym_id como query param (igual que lo inyecta el frontend para el superadmin).
    resp = auth(superadmin).delete(f"{detail_url(c.id)}?gym_id={gym_a.id}")
    assert resp.status_code == 204
    c.refresh_from_db()
    assert c.deleted_at is not None
    assert c.status == "inactive"
    # Ya no aparece en el listado
    assert auth(admin_a).get(CLIENTS_URL).data["count"] == 0


def test_delete_client_cancels_active_membership(auth, superadmin, gym_a, make_client, make_plan, make_membership):
    """Borrar un cliente no debe dejar su membresía 'activa' para siempre:
    si no se cancela, sigue apareciendo en alertas y 'por vencer'."""
    from apps.memberships.models import Membership
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    membership = make_membership(client, plan)
    resp = auth(superadmin).delete(f"{detail_url(client.id)}?gym_id={gym_a.id}")
    assert resp.status_code == 204
    membership.refresh_from_db()
    assert membership.status == Membership.Status.CANCELLED


def test_delete_all_cancels_active_memberships(auth, superadmin, gym_a, make_client, make_plan, make_membership):
    from apps.memberships.models import Membership
    client = make_client(gym_a)
    plan = make_plan(gym_a)
    membership = make_membership(client, plan)
    resp = auth(superadmin).delete(f"{CLIENTS_URL}delete-all/?gym_id={gym_a.id}")
    assert resp.status_code == 200
    membership.refresh_from_db()
    assert membership.status == Membership.Status.CANCELLED


def test_gym_admin_cannot_delete_client(auth, admin_a, gym_a, make_client):
    c = make_client(gym_a)
    resp = auth(admin_a).delete(detail_url(c.id))
    assert resp.status_code == 403
    c.refresh_from_db()
    assert c.deleted_at is None  # sigue intacto


def test_trainer_cannot_delete_client(auth, trainer_a, gym_a, make_client):
    c = make_client(gym_a)
    resp = auth(trainer_a).delete(detail_url(c.id))
    assert resp.status_code == 403


# ── Búsqueda ──────────────────────────────────────────────────────────────────
def test_search_by_name(auth, admin_a, gym_a, make_client):
    make_client(gym_a, first_name="Mariana")
    make_client(gym_a, first_name="Roberto")
    resp = auth(admin_a).get(CLIENTS_URL, {"search": "Maria"})
    assert resp.status_code == 200
    assert resp.data["count"] == 1


# ── Aislamiento del superadmin (no debe mezclar gimnasios) ────────────────────
def test_superadmin_without_gym_sees_no_clients(auth, superadmin, gym_a, make_client):
    make_client(gym_a, status="active")
    resp = auth(superadmin).get(CLIENTS_URL, {"status": "active"})
    assert resp.status_code == 200
    assert resp.data["count"] == 0  # sin gym seleccionado -> vacío, no fuga


def test_superadmin_with_gym_id_only_sees_that_gym(auth, superadmin, gym_a, gym_b, make_client):
    make_client(gym_a, status="active")
    make_client(gym_b, status="active")
    resp = auth(superadmin).get(CLIENTS_URL, {"status": "active", "gym_id": str(gym_a.id)})
    assert resp.status_code == 200
    assert resp.data["count"] == 1  # solo el gym A, aunque filtre por estado


# ── Eliminar todos los clientes: solo superadmin, con gym en contexto ─────────
DELETE_ALL_URL = "/api/v1/clients/delete-all/"


def test_gym_admin_cannot_delete_all(auth, admin_a, gym_a, make_client):
    make_client(gym_a)
    resp = auth(admin_a).delete(DELETE_ALL_URL)
    assert resp.status_code == 403  # el staff del gimnasio no puede vaciar la lista
    from apps.clients.models import Client
    assert Client.objects.filter(deleted_at__isnull=True).count() == 1


def test_superadmin_without_gym_cannot_delete_all(auth, superadmin, gym_a, gym_b, make_client):
    make_client(gym_a)
    make_client(gym_b)
    resp = auth(superadmin).delete(DELETE_ALL_URL)
    assert resp.status_code == 400  # exige seleccionar un gym, no borra nada masivo
    # Ningún cliente fue tocado.
    from apps.clients.models import Client
    assert Client.objects.filter(deleted_at__isnull=True).count() == 2


def test_superadmin_with_gym_only_deletes_that_gym(auth, superadmin, gym_a, gym_b, make_client):
    make_client(gym_a)
    make_client(gym_b)
    # gym_id como query param, igual que lo inyecta el frontend (axios).
    resp = auth(superadmin).delete(f"{DELETE_ALL_URL}?gym_id={gym_a.id}")
    assert resp.status_code == 200
    assert resp.data["deleted"] == 1  # solo el gym A
    from apps.clients.models import Client
    assert Client.objects.filter(gym=gym_b, deleted_at__isnull=True).count() == 1


# ── Importación desde Excel ───────────────────────────────────────────────────
def test_import_creates_payment_dated_at_start(auth, admin_a):
    # Fecha PASADA (3 meses atrás): el pago debe quedar fechado ahí, no hoy,
    # para que la gráfica de ingresos reparta por meses.
    start = (date.today().replace(day=10) - timedelta(days=90))
    headers = [
        "nombres", "apellidos", "tipo_documento", "numero_documento",
        "plan", "precio_plan", "duracion_dias", "fecha_inicio", "fecha_fin",
        "monto_pagado", "metodo_pago",
    ]
    rows = [[
        "Ana", "Torres", "dni", "45120011",
        "Mensual", "80", "30",
        start.isoformat(), (start + timedelta(days=30)).isoformat(),
        "80", "yape",
    ]]
    resp = auth(admin_a).post(IMPORT_URL, {"file": _xlsx(headers, rows)}, format="multipart")
    assert resp.status_code == 200
    assert resp.data["created"] == 1
    assert resp.data["memberships_created"] == 1
    assert resp.data["payments_created"] == 1

    p = Payment.objects.get()
    assert p.amount == Decimal("80")
    assert p.method == "yape"
    # El pago se fecha en la fecha de inicio (no en "hoy"), para la gráfica.
    assert p.created_at.date() == start
    assert p.created_at.date() != date.today()


def test_import_without_amount_creates_no_payment(auth, admin_a):
    headers = ["nombres", "apellidos", "tipo_documento", "numero_documento", "plan", "precio_plan", "duracion_dias"]
    rows = [["Luis", "Gomez", "dni", "45120012", "Mensual", "80", "30"]]
    resp = auth(admin_a).post(IMPORT_URL, {"file": _xlsx(headers, rows)}, format="multipart")
    assert resp.status_code == 200
    assert resp.data["payments_created"] == 0
    assert Payment.objects.count() == 0


def test_import_rejects_oversized_file(auth, admin_a):
    # Un archivo .xlsx por encima del tope (5 MB) se rechaza antes de procesarlo
    # (protección anti-DoS), sin crear ningún cliente.
    big = SimpleUploadedFile(
        "grande.xlsx",
        b"x" * (5 * 1024 * 1024 + 1),
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
    resp = auth(admin_a).post(IMPORT_URL, {"file": big}, format="multipart")
    assert resp.status_code == 400
    assert "grande" in resp.data["error"].lower()


# ── export CSV ────────────────────────────────────────────────────────────────

def test_export_clients_csv(auth, admin_a, gym_a, make_client):
    make_client(gym_a, first_name="María", last_name="García")
    resp = auth(admin_a).get("/api/v1/clients/export/")
    assert resp.status_code == 200
    assert resp["Content-Type"].startswith("text/csv")
    body = resp.content.decode("utf-8-sig")
    assert "María" in body
    lines = [l for l in body.splitlines() if l.strip()]
    assert lines[0].startswith("Código;Nombres;Apellidos")
    assert len(lines) == 2


def test_export_clients_neutralizes_formulas(auth, admin_a, gym_a, make_client):
    """Un nombre malicioso no debe ejecutarse como fórmula al abrir el CSV en Excel."""
    make_client(gym_a, first_name='=HYPERLINK("http://evil","x")', last_name="@SUM(A1)")
    resp = auth(admin_a).get("/api/v1/clients/export/")
    rows = list(csv.reader(io.StringIO(resp.content.decode("utf-8-sig")), delimiter=";"))
    assert rows[1][1] == "'=HYPERLINK(\"http://evil\",\"x\")"
    assert rows[1][2] == "'@SUM(A1)"


def test_trainer_cannot_export_clients(auth, trainer_a):
    resp = auth(trainer_a).get("/api/v1/clients/export/")
    assert resp.status_code == 403


def test_export_clients_is_gym_scoped(auth, admin_a, gym_a, gym_b, make_client):
    make_client(gym_a, first_name="Ana", last_name="DelGymA")
    make_client(gym_b, first_name="Beto", last_name="DelGymB")
    resp = auth(admin_a).get("/api/v1/clients/export/")
    body = resp.content.decode("utf-8-sig")
    assert "DelGymA" in body
    assert "DelGymB" not in body
