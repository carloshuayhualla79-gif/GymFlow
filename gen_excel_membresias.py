import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from datetime import date, timedelta
import random

# Fecha de referencia (hoy)
HOY = date(2026, 6, 13)

wb = openpyxl.Workbook()
ws = wb.active
ws.title = 'Clientes'

headers = [
    'nombres', 'apellidos', 'tipo_documento', 'numero_documento',
    'fecha_nacimiento', 'telefono', 'email', 'notas',
    'plan', 'precio_plan', 'duracion_dias', 'fecha_inicio', 'fecha_fin',
]
header_fill = PatternFill('solid', fgColor='1a1a2e')
header_font = Font(bold=True, color='FFFFFF')

for col, h in enumerate(headers, 1):
    cell = ws.cell(row=1, column=col, value=h)
    cell.fill = header_fill
    cell.font = header_font
    cell.alignment = Alignment(horizontal='center')

widths = [16, 16, 14, 16, 16, 13, 26, 20, 12, 12, 14, 14, 14]
for i, w in enumerate(widths):
    ws.column_dimensions[chr(65 + i)].width = w

nombres = ['Carlos','Luis','Ana','Maria','Jose','Pedro','Rosa','Jorge','Carmen','Miguel','Sandra','Roberto','Lucia','Diego','Patricia','Fernando','Valeria','Andres','Sofia','Ricardo','Elena','Marco','Claudia','Pablo','Gabriela','Eduardo','Monica','Sergio','Natalia','Alvaro','Isabel','Javier','Daniela','Alejandro','Paola','Cristian','Veronica','Rodrigo','Jessica','Enrique','Adriana','Felipe','Mariana','Hugo','Xiomara','Cesar','Lourdes','Ivan','Beatriz','Oscar']
apellidos = ['Garcia','Lopez','Martinez','Rodriguez','Perez','Gonzalez','Sanchez','Ramirez','Torres','Flores','Rivera','Diaz','Cruz','Morales','Reyes','Vargas','Mendoza','Castillo','Romero','Herrera','Medina','Aguilar','Ortiz','Rojas','Navarro','Delgado','Chavez','Fuentes','Paredes','Quispe','Mamani','Huanca','Ccopa','Condori','Apaza','Benitez','Salinas','Espinoza','Vega','Cabrera','Lozano','Guerrero','Palacios','Ramos','Suarez','Molina','Campos','Silva','Salas','Cardenas']

# Planes: nombre -> (precio, duracion_dias)
PLANES = {
    'Mensual':    (80, 30),
    'Trimestral': (210, 90),
    'Anual':      (720, 365),
}

# Distribución de los 50 clientes por "días hasta vencer" (relativo a HOY).
# Negativo = ya vencida. Cada tupla: (cantidad, min_dias, max_dias, plan)
DISTRIBUCION = [
    (12, -120, -5,  'Mensual'),     # vencidas hace tiempo
    ( 8,   1,   7,  'Mensual'),     # ¡vencen esta semana!
    (10,   8,  30,  'Mensual'),     # vencen este mes
    (12,  31,  90,  'Trimestral'),  # activas con margen
    ( 8,  91, 320,  'Anual'),       # activas larga duración
]

random.seed(123)
docs_usados = set()

# Construir lista de (dias_hasta_vencer, plan) y mezclar
items = []
for cantidad, dmin, dmax, plan in DISTRIBUCION:
    for _ in range(cantidad):
        items.append((random.randint(dmin, dmax), plan))
random.shuffle(items)

for i in range(50):
    nombre = nombres[i]
    apellido = apellidos[i]
    while True:
        doc = str(random.randint(10000000, 99999999))
        if doc not in docs_usados:
            docs_usados.add(doc)
            break
    year = random.randint(1975, 2003)
    month = random.randint(1, 12)
    day = random.randint(1, 28)
    nacimiento = f'{year}-{month:02d}-{day:02d}'
    telefono = f'9{random.randint(10000000, 99999999)}'
    email = f'{nombre.lower()}.{apellido.lower()}{i}@gmail.com'

    dias_hasta_vencer, plan = items[i]
    precio, duracion = PLANES[plan]
    fin = HOY + timedelta(days=dias_hasta_vencer)
    inicio = fin - timedelta(days=duracion)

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
        plan, precio, duracion,
        inicio.strftime('%Y-%m-%d'), fin.strftime('%Y-%m-%d'),
    ])

ruta = r'C:\Users\51978\Desktop\clientes_con_membresia.xlsx'
wb.save(ruta)

# Resumen por consola
vencidas = sum(1 for d, _ in items if d < 0)
semana = sum(1 for d, _ in items if 0 <= d <= 7)
mes = sum(1 for d, _ in items if 8 <= d <= 30)
activas = sum(1 for d, _ in items if d > 30)
print(f'Excel creado: {ruta}')
print(f'  Vencidas:            {vencidas}')
print(f'  Por vencer (1-7d):   {semana}')
print(f'  Vencen este mes:     {mes}')
print(f'  Activas (>30d):      {activas}')
print(f'  TOTAL:               {len(items)}')
