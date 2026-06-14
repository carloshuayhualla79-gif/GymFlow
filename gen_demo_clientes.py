"""
Genera 'clientes_demo.xlsx' con datos variados y realistas para importar en
GymFlow desde la web. Anclado a TODAY (fecha de referencia) para que el dashboard
muestre ingresos en los últimos 6 meses, clientes activos, vencidos y por vencer.

Uso:  python gen_demo_clientes.py
"""
from datetime import date, timedelta
import openpyxl

TODAY = date(2026, 6, 14)  # alinear con la fecha del servidor al importar

PLANS = {
    "Mensual": (80, 30),
    "Estudiante": (60, 30),
    "Premium": (120, 30),
    "Pareja": (140, 30),
    "Trimestral": (210, 90),
    "Semestral": (390, 180),
    "Anual": (700, 365),
}

FIRST = ["Lucía", "Mateo", "Valentina", "Santiago", "Camila", "Sebastián", "Ariana",
         "Diego", "Fernanda", "Joaquín", "Daniela", "Gabriel", "Micaela", "Rodrigo",
         "Antonella", "Adrián", "Renata", "Bruno", "Alejandra", "Nicolás", "Paula",
         "Marcelo", "Andrea", "Iván", "Carla", "Álvaro", "Rosa", "Kevin", "Melissa",
         "Jorge", "Patricia", "Luis", "Gianella", "Christian", "Sofía", "Manuel",
         "Brenda", "Óscar", "Yahaira", "Walter", "Pamela", "Elmer", "Milagros",
         "Raúl", "Karina", "Hugo"]
LAST = ["Quispe", "Huamán", "Flores", "Mamani", "Rojas", "Vargas", "Chávez", "Ramos",
        "Torres", "Espinoza", "Castro", "Ríos", "Cárdenas", "Salazar", "Paredes",
        "Cabrera", "Ventura", "Ñahui", "Gutiérrez", "Palomino", "Ccama", "Aguilar",
        "Ticona", "Bautista", "Sánchez", "Reyes", "Córdova", "Lozano", "Meza",
        "Pacheco", "Inga", "Cueva", "Núñez", "Valdez", "Zegarra", "Apaza", "León",
        "Bravo", "Carrión", "Salcedo", "Loayza", "Maldonado", "Soto", "Tello",
        "Vilca", "Yupanqui"]
METHODS = ["cash", "yape", "cash", "plin", "yape", "card", "cash", "transfer", "yape", "cash"]
DOC_TYPES = ["dni"] * 10 + ["ce", "passport"]

# (plan, fecha_inicio) — el estado (activa/vencida) lo calcula GymFlow con fecha_fin.
COHORTS = [
    # ── Enero (vencidos: ingresos históricos) ──
    *[("Mensual", date(2026, 1, d)) for d in (5, 8, 12, 16, 22, 27)],
    ("Estudiante", date(2026, 1, 10)),
    # ── Febrero ──
    *[("Mensual", date(2026, 2, d)) for d in (3, 7, 11, 18, 24)],
    ("Anual", date(2026, 2, 14)),       # activo todo el año
    ("Premium", date(2026, 2, 20)),     # vencido
    # ── Marzo ──
    *[("Mensual", date(2026, 3, d)) for d in (4, 9, 14, 19, 28)],
    ("Semestral", date(2026, 3, 15)),   # activo hasta Sep
    ("Estudiante", date(2026, 3, 22)),  # vencido
    # ── Abril ──
    *[("Mensual", date(2026, 4, d)) for d in (2, 8, 15, 21, 27)],
    ("Trimestral", date(2026, 4, 10)),  # activo hasta Jul
    ("Pareja", date(2026, 4, 18)),      # vencido
    # ── Mayo: grupo POR VENCER (activos, vencen en los próximos 7 días) ──
    ("Mensual", TODAY - timedelta(days=30)),  # vence HOY  -> alerta urgente
    ("Mensual", TODAY - timedelta(days=29)),  # vence mañana -> alerta urgente
    ("Mensual", TODAY - timedelta(days=26)),  # vence en 4 días
    ("Mensual", TODAY - timedelta(days=24)),  # vence en 6 días
    ("Mensual", TODAY - timedelta(days=23)),  # vence en 7 días
    ("Trimestral", date(2026, 5, 5)),         # activo hasta Ago
    ("Mensual", date(2026, 5, 25)),           # activo (vence ~Jun 24)
    ("Mensual", date(2026, 5, 28)),           # activo (vence ~Jun 27)
    # ── Junio (altas recientes, activas) ──
    *[("Mensual", date(2026, 6, d)) for d in (2, 6, 10, 12)],
    ("Premium", date(2026, 6, 8)),
    ("Anual", date(2026, 6, 3)),
    ("Estudiante", date(2026, 6, 11)),
]

# Clientes sin membresía (quedan activos por defecto; aún sin plan)
NO_MEMBERSHIP = 3

HEADERS = [
    "nombres", "apellidos", "tipo_documento", "numero_documento", "fecha_nacimiento",
    "telefono", "email", "notas", "fecha_registro",
    "plan", "precio_plan", "duracion_dias", "fecha_inicio", "fecha_fin",
    "monto_pagado", "metodo_pago",
]


def main():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "clientes"
    ws.append(HEADERS)

    doc = 70000000
    rows = list(COHORTS) + [(None, None)] * NO_MEMBERSHIP

    for i, (plan_name, start) in enumerate(rows):
        first = FIRST[i % len(FIRST)]
        last = LAST[(i * 7 + 3) % len(LAST)]
        last2 = LAST[(i * 5 + 11) % len(LAST)]
        doc += 137
        doc_type = DOC_TYPES[i % len(DOC_TYPES)]
        birth_year = 1972 + (i * 3) % 35
        birth = date(birth_year, (i % 12) + 1, (i % 27) + 1)
        phone = f"9{(11111111 + i * 314159) % 90000000 + 10000000}"
        email = f"{first.lower()}.{last.lower()}{i}@{'gmail.com' if i % 2 else 'hotmail.com'}"
        notas = ""

        if plan_name:
            price, dur = PLANS[plan_name]
            end = start + timedelta(days=dur)
            method = METHODS[i % len(METHODS)]
            ws.append([
                first, f"{last} {last2}", doc_type, str(doc), birth.isoformat(),
                phone, email, notas, start.isoformat(),
                plan_name, price, dur, start.isoformat(), end.isoformat(),
                price, method,
            ])
        else:
            reg = TODAY - timedelta(days=3 + i % 5)
            ws.append([
                first, f"{last} {last2}", doc_type, str(doc), birth.isoformat(),
                phone, email, "Prospecto / sin plan aún", reg.isoformat(),
                "", "", "", "", "", "", "",
            ])

    out = "clientes_demo.xlsx"
    wb.save(out)

    total = len(rows)
    with_plan = sum(1 for p, _ in rows if p)
    print(f"OK -> {out}")
    print(f"Clientes: {total} | con plan/pago: {with_plan} | sin plan: {NO_MEMBERSHIP}")


if __name__ == "__main__":
    main()
