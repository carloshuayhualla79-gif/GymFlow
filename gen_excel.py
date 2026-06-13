import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
import random

wb = openpyxl.Workbook()
ws = wb.active
ws.title = 'Clientes'

headers = ['nombres', 'apellidos', 'tipo_documento', 'numero_documento', 'fecha_nacimiento', 'telefono', 'email', 'notas']
header_fill = PatternFill('solid', fgColor='1a1a2e')
header_font = Font(bold=True, color='FFFFFF')

for col, h in enumerate(headers, 1):
    cell = ws.cell(row=1, column=col, value=h)
    cell.fill = header_fill
    cell.font = header_font
    cell.alignment = Alignment(horizontal='center')

ws.column_dimensions['A'].width = 18
ws.column_dimensions['B'].width = 18
ws.column_dimensions['C'].width = 18
ws.column_dimensions['D'].width = 15
ws.column_dimensions['E'].width = 18
ws.column_dimensions['F'].width = 14
ws.column_dimensions['G'].width = 28
ws.column_dimensions['H'].width = 25

nombres = ['Carlos','Luis','Ana','Maria','Jose','Pedro','Rosa','Jorge','Carmen','Miguel','Sandra','Roberto','Lucia','Diego','Patricia','Fernando','Valeria','Andres','Sofia','Ricardo','Elena','Marco','Claudia','Pablo','Gabriela','Eduardo','Monica','Sergio','Natalia','Alvaro','Isabel','Javier','Daniela','Alejandro','Paola','Cristian','Veronica','Rodrigo','Jessica','Enrique','Adriana','Felipe','Mariana','Hugo','Xiomara','Cesar','Lourdes','Ivan','Beatriz','Oscar']
apellidos = ['Garcia','Lopez','Martinez','Rodriguez','Perez','Gonzalez','Sanchez','Ramirez','Torres','Flores','Rivera','Diaz','Cruz','Morales','Reyes','Vargas','Mendoza','Castillo','Romero','Herrera','Medina','Aguilar','Ortiz','Rojas','Navarro','Delgado','Chavez','Fuentes','Paredes','Quispe','Mamani','Huanca','Ccopa','Condori','Apaza','Benitez','Salinas','Espinoza','Vega','Cabrera','Lozano','Guerrero','Palacios','Ramos','Suarez','Molina','Campos','Silva','Salas','Cardenas']

random.seed(42)
docs_usados = set()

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
    fecha = f'{year}-{month:02d}-{day:02d}'
    telefono = f'9{random.randint(10000000, 99999999)}'
    email = f'{nombre.lower()}.{apellido.lower()}{i}@gmail.com'
    ws.append([nombre, apellido, 'dni', doc, fecha, telefono, email, ''])

wb.save(r'C:\Users\51978\Desktop\clientes_ejemplo.xlsx')
print('Excel creado: C:\\Users\\51978\\Desktop\\clientes_ejemplo.xlsx')
