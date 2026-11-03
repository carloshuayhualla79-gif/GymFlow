# GymFlow — Guía de Onboarding del Piloto

> Objetivo: dejar un gimnasio piloto operando en **menos de 2 horas**, sin que el cliente necesite conocimientos técnicos.

Esta guía cubre los 7 pasos del primer día, las variables de entorno de producción y el contacto de soporte.

---

## Antes de empezar

| Necesitas | Detalle |
|---|---|
| URL del backend | `https://gymflow-api.onrender.com` (o tu dominio en Render) |
| URL del frontend | `https://gymflow-web.onrender.com` |
| Acceso al panel admin de Django | `https://gymflow-api.onrender.com/admin/` |
| El Excel de clientes del gimnasio | Columnas: `nombre`, `apellido`, `documento` (mínimo) |

Todos los comandos `python manage.py ...` se ejecutan desde `GYM/backend/`. En Render se corren desde la pestaña **Shell** del servicio web.

---

## Paso 1 — Crear la cuenta de superadmin

El superadmin es el dueño de la plataforma (tú). Solo se crea una vez.

```bash
python manage.py createsuperuser
# Email:      tu-correo@gymflow.app
# First name: Tu
# Last name:  Nombre
# Password:   ********
```

> El modelo usa **email** como usuario (no "username"). El superadmin no pertenece a ningún gimnasio: los ve todos.

---

## Paso 2 — Crear el gimnasio

1. Entra a `https://gymflow-api.onrender.com/admin/` con el superadmin.
2. Ve a **Gyms → Add Gym**.
3. Completa **name** (ej. "FitZone Lima"), teléfono y dirección. El `slug` se genera solo.
4. Guarda. Copia el **ID (UUID)** del gimnasio — lo necesitarás en el Paso 5.

---

## Paso 3 — Crear el primer admin del gimnasio

El admin es quien opera el gimnasio día a día (recepción/dueño).

1. En el admin de Django, ve a **Users → Add User**.
2. Completa email, nombre, apellido y **password**.
3. Asigna **role = Admin** y selecciona el **gym** del Paso 2.
4. Guarda.

A partir de aquí, **el admin entra por el frontend** (`https://gymflow-web.onrender.com`) con su email y contraseña. Todo lo demás se hace desde la app, sin tocar el panel de Django.

---

## Paso 4 — Crear 2–3 planes de membresía

Iniciando sesión como el **admin** en el frontend:

1. Menú lateral → **Membresías** → **Nuevo plan**.
2. Crea por ejemplo:
   - **Mensual** — S/ 80 — 30 días
   - **Trimestral** — S/ 210 — 90 días
   - **Anual** — S/ 700 — 365 días
3. Los planes activos son los que aparecerán al asignar membresías y cobrar.

> Importante: crea los planes **antes** de importar el Excel, para que el importador pueda vincular cada cliente a su plan por nombre.

---

## Paso 5 — Importar los clientes desde Excel

El archivo `.xlsx` debe tener encabezados en la primera fila. Columnas reconocidas:

| Columna | ¿Requerida? | Ejemplo |
|---|---|---|
| `nombre` | Sí | Juan |
| `apellido` | Sí | Pérez |
| `documento` | Sí | 70707070 |
| `telefono` | No | 999888777 |
| `email` | No | juan@correo.com |
| `plan` | No | Mensual |
| `fecha_inicio` | No | 2026-06-01 |
| `monto_pagado` | No | 80 |

Ejecuta el importador (usa el UUID del Paso 2):

```bash
python manage.py import_clients --gym-id=<UUID-DEL-GIMNASIO> --file=clientes.xlsx
```

Qué hace:
- Valida cada fila antes de insertar.
- **Documento duplicado → se omite con aviso** (no detiene la importación).
- Por cada fila con `plan` válido, crea **Cliente + Membresía + Pago** en una transacción.
- Inserta en lotes de 50.
- Al final imprime: `X clientes importados, Y membresías, Z pagos` y el detalle de errores por fila.

> Si una fila no trae `plan`, el cliente se crea igual (sin membresía) y queda **inactivo** hasta que se le asigne una.

---

## Paso 6 — Registrar el primer pago manual

Desde el frontend como admin:

1. **Clientes** → abre el perfil de un cliente.
2. **Registrar pago** → elige plan, método (efectivo/Yape/tarjeta…), monto y referencia.
3. Confirma. Verás el toast "Pago registrado" y la membresía activa en el perfil.

Esto valida el flujo de cobro completo (el pago crea/renueva la membresía atómicamente).

---

## Paso 7 — Hacer el primer check-in

1. Menú lateral → **Check-in**.
2. Busca al cliente por nombre o código.
3. Registra la entrada:
   - **Verde** → membresía activa, acceso concedido.
   - **Rojo** → sin membresía vigente.
   - **Ámbar** → ya registró entrada hoy.

Con esto el loop de valor queda validado: **cliente → membresía → cobro → check-in**.

---

## Variables de entorno de producción

En Render se configuran en el servicio web (la mayoría ya están en `render.yaml`). Mínimas para operar:

| Variable | Ejemplo | Notas |
|---|---|---|
| `DJANGO_SETTINGS_MODULE` | `config.settings.production` | Fijo |
| `SECRET_KEY` | *(auto-generado por Render)* | Nunca compartir |
| `DATABASE_URL` | *(inyectado por Render desde la BD)* | No editar a mano |
| `DEBUG` | `False` | Siempre False en producción |
| `ALLOWED_HOSTS` | `.onrender.com` | Tu dominio |
| `CORS_ALLOWED_ORIGINS` | `https://gymflow-web.onrender.com` | URL del frontend |
| `FRONTEND_URL` | `https://gymflow-web.onrender.com` | Para links en emails |
| `DEFAULT_FROM_EMAIL` | `noreply@gymflow.app` | Remitente de alertas |

**Email de alertas (opcional pero recomendado)** — para que el admin reciba el correo diario de vencimientos:

| Variable | Ejemplo |
|---|---|
| `EMAIL_HOST` | `smtp.gmail.com` |
| `EMAIL_PORT` | `587` |
| `EMAIL_HOST_USER` | `tu-correo@gmail.com` |
| `EMAIL_HOST_PASSWORD` | *(App Password de Gmail, no la contraseña real)* |
| `EMAIL_USE_TLS` | `True` |

**Monitoreo (opcional)**:

| Variable | Ejemplo |
|---|---|
| `SENTRY_DSN` | `https://xxxx@xxxx.ingest.sentry.io/xxxx` |

> Variables **no necesarias** para el MVP (déjalas vacías): R2 (subida de fotos), Redis/Celery, WhatsApp, Stripe/Culqi. El sistema arranca sin ellas.

---

## Tareas automáticas (ya configuradas en Render)

El cron `gymflow-daily-tasks` corre todos los días a las **08:00 UTC** (`render.yaml`) y ejecuta:

```bash
python manage.py update_membership_statuses   # marca membresías vencidas
python manage.py send_expiry_alerts           # email a admins de los que vencen en 7 días
```

No requieren acción manual. Para forzarlas a mano (ej. demo):

```bash
python manage.py update_membership_statuses
python manage.py send_expiry_alerts
```

---

## Verificación rápida de salud

```bash
curl https://gymflow-api.onrender.com/health/
# → {"status": "ok", "version": "1.0.0", "commit": "<hash>", "db": "ok"}
```

- Documentación de la API: `https://gymflow-api.onrender.com/api/docs/`
- Panel admin: `https://gymflow-api.onrender.com/admin/`

---

## Checklist del primer día

- [ ] Superadmin creado (`createsuperuser`)
- [ ] Gimnasio creado y UUID copiado
- [ ] Primer admin del gimnasio creado (role=admin + gym asignado)
- [ ] 2–3 planes de membresía creados
- [ ] Clientes importados desde Excel (reporte sin errores críticos)
- [ ] Primer pago manual registrado
- [ ] Primer check-in realizado (panel verde)
- [ ] `/health/` responde `ok`
- [ ] El admin recibió (o se le explicó) el email diario de vencimientos

---

## Soporte

**Desarrollador:** Carlos Huayhualla
**Email:** carloshuayhualla79@gmail.com

Ante cualquier error inesperado en producción, revisa primero `/health/` y el dashboard de Sentry (si está configurado). Incluye en el reporte: qué hacías, la hora aproximada y una captura de pantalla.
