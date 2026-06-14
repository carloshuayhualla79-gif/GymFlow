import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from datetime import date, timedelta
import random

# Fecha de referencia (hoy)
HOY = date(2026, 6, 14)
N = 80

wb = openpyxl.Workbook()
ws = wb.active
ws.title = 'Clientes'

headers = [
    'nombres', 'apellidos', 'tipo_documento', 'numero_documento',
    'fecha_nacimiento', 'telefono', 'email', 'notas', 'fecha_registro',
    'plan', 'precio_plan', 'duracion_dias', 'fecha_inicio', 'fecha_fin',
]
header_fill = PatternFill('solid', fgColor='1a1a2e')
header_font = Font(bold=True, color='FFFFFF')

for col, h in enumerate(headers, 1):
    cell = ws.cell(row=1, column=col, value=h)
    cell.fill = header_fill
    cell.font = header_font
    cell.alignment = Alignment(horizontal='center')

widths = [15, 15, 13, 15, 15, 12, 25, 18, 14, 11, 11, 13, 13, 13]
for i, w in enumerate(widths):
    ws.column_dimensions[chr(65 + i)].width = w

nombres = ['Carlos','Luis','Ana','Maria','Jose','Pedro','Rosa','Jorge','Carmen','Miguel','Sandra','Roberto','Lucia','Diego','Patricia','Fernando','Valeria','Andres','Sofia','Ricardo','Elena','Marco','Claudia','Pablo','Gabriela','Eduardo','Monica','Sergio','Natalia','Alvaro','Isabel','Javier','Daniela','Alejandro','Paola','Cristian','Veronica','Rodrigo','Jessica','Enrique','Adriana','Felipe','Mariana','Hugo','Xiomara','Cesar','Lourdes','Ivan','Beatriz','Oscar']
apellidos = ['Garcia','Lopez','Martinez','Rodriguez','Perez','Gonzalez','Sanchez','Ramirez','Torres','Flores','Rivera','Diaz','Cruz','Morales','Reyes','Vargas','Mendoza','Castillo','Romero','Herrera','Medina','Aguilar','Ortiz','Rojas','Navarro','Delgado','Chavez','Fuentes','Paredes','Quispe','Mamani','Huanca','Ccopa','Condori','Apaza','Benitez','Salinas','Espinoza','Vega','Cabrera','Lozano','Guerrero','Palacios','Ramos','Suarez','Molina','Campos','Silva','Salas','Cardenas']

# Planes: nombre -> (precio, duracion_dias)
PLANES = {
    'Mensual':    (90, 30),
    'Trimestral': (240, 90),
    'Anual':      (800, 365),
}

# (cantidad, dias_min, dias_max, plan) — días hasta vencer relativo a HOY.
DISTRIBUCION = [
    (20, -150, -5,  'Mensual'),     # vencidas
    (12,   1,   7,  'Mensual'),     # ¡vencen esta semana!
    (16,   8,  30,  'Mensual'),     # vencen este mes
    (18,  31,  90,  'Trimestral'),  # activas con margen
    (14,  91, 330,  'Anual'),       # activas larga duración
]

random.seed(2026)
docs_usados = set()
emails_usados = set()

items = []
for cantidad, dmin, dmax, plan in DISTRIBUCION:
    for _ in range(cantidad):
        items.append((random.randint(dmin, dmax), plan))
random.shuffle(items)

for i in range(N):
    nombre = random.choice(nombres)
    apellido = random.choice(apellidos)

    while True:
        doc = str(random.randint(10000000, 99999999))
        if doc not in docs_usados:
            docs_usados.add(doc)
            break

    year = random.randint(1975, 2004)
    month = random.randint(1, 12)
    day = random.randint(1, 28)
    nacimiento = f'{year}-{month:02d}-{day:02d}'

    telefono = f'9{random.randint(10000000, 99999999)}'

    base_email = f'{nombre.lower()}.{apellido.lower()}'
    email = f'{base_email}{i}@gmail.com'
    while email in emails_usados:
        email = f'{base_email}{random.randint(1, 9999)}@gmail.com'
    emails_usados.add(email)

    dias_hasta_vencer, plan = items[i]
    precio, duracion = PLANES[plan]
    fin = HOY + timedelta(days=dias_hasta_vencer)
    inicio = fin - timedelta(days=duracion)
    # Se inscribió cuando empezó su membresía.
    fecha_registro = inicio

    if dias_hasta_vencer < 0:
        nota = 'Membresia vencida'
    elif dias_hasta_vencer <= 7:
        nota = 'POR VENCER esta semana'
    elif dias_hasta_vencer <= 30:
        nota = 'Vence este mes'
    else:
        nota = ''

    ws.append([
        nombre, apellido, 'dni', doc,
        nacimiento, telefono, email, nota,
        fecha_registro.strftime('%Y-%m-%d'),
        plan, precio, duracion,
        inicio.strftime('%Y-%m-%d'), fin.strftime('%Y-%m-%d'),
    ])

ruta = r'C:\Users\51978\Desktop\clientes_nuevo_gym.xlsx'
wb.save(ruta)

vencidas = sum(1 for d, _ in items if d < 0)
semana = sum(1 for d, _ in items if 0 <= d <= 7)
mes = sum(1 for d, _ in items if 8 <= d <= 30)
activas = sum(1 for d, _ in items if d > 30)
print(f'Excel creado: {ruta}')
print(f'  Total clientes:      {N}')
print(f'  Vencidas:            {vencidas}')
print(f'  Por vencer (1-7d):   {semana}')
print(f'  Vencen este mes:     {mes}')
print(f'  Activas (>30d):      {activas}')
