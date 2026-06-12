# GymFlow — TASKS_MVP.md

**Versión:** 1.0  
**Fecha:** 2026-06-11  
**Objetivo:** Lanzar en 30 días y conseguir los primeros 3 gimnasios piloto.  
**Audiencia:** 1 desarrollador junior trabajando solo.

---

## Decisiones de CTO

### Qué se incluye y por qué

El producto mínimo viable para que un gimnasio use GymFlow diariamente tiene un único loop de valor:

> Registrar cliente → Asignar membresía → Cobrar → Marcar asistencia → Ver quién está por vencer

Todo lo demás es ruido hasta que ese loop esté validado con usuarios reales.

### Qué se elimina (y cuándo vuelve)

| Eliminado del MVP | Razón | Vuelve en |
|---|---|---|
| Check-in QR (T-069–T-073) | Manual es suficiente para 3 pilotos | Semana 6–8 |
| Portal del cliente (T-063–T-068) | El admin gestiona todo en el piloto | Semana 6–8 |
| Rutinas y ejercicios (T-044–T-050) | No es el dolor principal de los pilotos | Mes 3 |
| WhatsApp Business (T-074–T-078) | Costoso de configurar, email es suficiente | Mes 2–3 |
| PDF de recibos (T-035–T-036) | No bloqueante para validar | Semana 6 |
| Medidas corporales (T-079–T-081) | Funcionalidad secundaria | Mes 3 |
| Reportes avanzados (T-082–T-084) | Dashboard básico es suficiente | Mes 2 |
| Celery + Redis (T-026–T-027) | Overhead de infra; usar management command | Semana 5 |
| Vistas materializadas SQL (T-051) | Con 3 pilotos las queries directas son OK | Mes 2 |
| Trigger SQL client_code (T-014) | Generar en Python para simplificar | Mes 2 |
| pg_trgm search (T-016) | ILIKE es suficiente para ≤500 clientes | Mes 2 |
| CI/CD GitHub Actions (T-004) | Deploy manual es OK en 30 días | Semana 5 |
| Load testing Locust (T-059) | No aplica con 3 pilotos | Mes 3 |
| Multi-sede (T-091–T-092) | Requiere arquitectura adicional | Mes 6 |
| Facturación electrónica (T-093–T-094) | Regulatory, post-validación | Mes 6 |
| App React Native (T-095–T-099) | Después de validar web | Mes 9+ |
| Stripe/Culqi SaaS (T-062) | Los pilotos son gratuitos o pago manual | Semana 5 |
| Webhooks / API pública (T-100–T-101) | Ecosistema post-product-market fit | Mes 12 |
| AuditLog (T-102) | Importante pero no bloqueante | Semana 5 |
| PgBouncer (T-104) | Escala de Fase 3 | Mes 9 |
| Particionamiento (T-105) | Problema de escala futura | Mes 9 |

---

## Las 30 Tareas del MVP

---

### Sprint 1 — Días 1–5: Fundación

---

- [ ] **M-001 — Proyecto Django + PostgreSQL + deploy en Render**
  - **Incluye:** T-001 + T-002 + T-003 (colapsadas)
  - **Objetivo:** Base corriendo en producción desde el día 1. El piloto debe poder ver una URL real, no localhost.
  - **Criterios de aceptación:**
    - `python manage.py runserver` sin errores localmente.
    - `https://<tu-app>.onrender.com/health/` responde `{"status": "ok"}`.
    - `python manage.py migrate` corre sin errores contra PostgreSQL en Render.
    - `.env` en `.gitignore`; `.env.example` documentado.
  - **Tiempo estimado:** 3 h

---

- [ ] **M-002 — Modelo User + autenticación JWT**
  - **Incluye:** T-005 + T-006
  - **Objetivo:** Login funcional. Sin esto nada más funciona.
  - **Criterios de aceptación:**
    - `User` extiende `AbstractBaseUser` con campos: `id` (UUID), `email`, `role` (superadmin/admin/trainer/client), `gym` (FK nullable), `first_name`, `last_name`, `phone`, `is_active`.
    - `POST /api/v1/auth/login/` retorna `access` + `refresh` con `role` y `gym_id` en el payload JWT.
    - `POST /api/v1/auth/token/refresh/` regenera el access token.
    - Token inválido → HTTP 401.
  - **Tiempo estimado:** 4 h

---

- [ ] **M-003 — Modelo Gym + GymScopedMixin + CRUD de staff**
  - **Incluye:** T-007 + T-008 + T-009
  - **Objetivo:** Aislamiento multi-tenant y gestión de equipo. Es la base de seguridad de todo el sistema.
  - **Criterios de aceptación:**
    - Modelo `Gym`: `id` (UUID), `name`, `slug` (único, auto-generado), `status`, `phone`, `address`, `logo_url`, timestamps.
    - `GymScopedMixin` filtra todos los querysets por `gym_id` del JWT. Test crítico: usuario del Gym A no puede ver datos del Gym B.
    - `GET/POST /api/v1/users/` y `PATCH/DELETE /api/v1/users/{id}/`: un admin crea entrenadores en su gimnasio. No puede crear superadmins.
    - Soft delete en usuarios (`deleted_at`).
  - **Tiempo estimado:** 4 h

---

### Sprint 2 — Días 6–10: Core del producto

---

- [ ] **M-004 — Modelo Client + CRUD endpoints**
  - **Incluye:** T-013 + T-015 (simplificado)
  - **Objetivo:** Registrar clientes es la acción más frecuente del sistema.
  - **Criterios de aceptación:**
    - Modelo `Client`: `id` (UUID), `gym` (FK), `client_code` (generado en Python, formato `GYM-0001`), `first_name`, `last_name`, `document_type`, `document_number`, `birth_date`, `phone`, `email`, `status` (active/inactive), `notes`, `photo_url` (opcional), timestamps, `deleted_at`.
    - Constraint único: `(gym_id, document_number)`.
    - `GET /api/v1/clients/?search=&status=` — búsqueda básica con ILIKE.
    - `POST`, `GET /{id}/`, `PATCH /{id}/`, `DELETE /{id}/` (soft delete).
    - Paginación por página (no cursor por simplicidad).
    - Cross-tenant: GET con UUID de cliente de otro gym → HTTP 404.
  - **Tiempo estimado:** 3.5 h

---

- [ ] **M-005 — Modelo MembershipPlan + CRUD**
  - **Incluye:** T-021
  - **Objetivo:** Los planes son el catálogo de productos del gimnasio.
  - **Criterios de aceptación:**
    - Modelo: `id` (UUID), `gym` (FK), `name`, `description`, `price` (DecimalField), `currency`, `duration_days`, `is_active`, timestamps.
    - CRUD completo, solo accesible por `admin`.
    - Plan inactivo no aparece en el selector de asignación.
    - `price` valida que sea positivo.
  - **Tiempo estimado:** 2 h

---

- [ ] **M-006 — Modelo Membership + service + endpoints**
  - **Incluye:** T-022 + T-024 + T-025 (simplificado)
  - **Objetivo:** El corazón del negocio. Sin membresías, no hay producto.
  - **Criterios de aceptación:**
    - Modelo: `id` (UUID), `gym`, `client`, `plan`, `start_date`, `end_date` (calculado automáticamente), `status` (active/frozen/expired/cancelled), `price_paid`, `payment_method`, `assigned_by`, timestamps.
    - `MembershipService.create_from_plan()` calcula `end_date = start_date + plan.duration_days` en transacción atómica.
    - `POST /api/v1/memberships/` — asignar membresía.
    - `GET /api/v1/memberships/expiring/?days=7` — próximas a vencer.
    - `PATCH /api/v1/memberships/{id}/freeze/` y `/unfreeze/`.
    - Signal `post_save` actualiza `client.status` automáticamente.
  - **Tiempo estimado:** 4 h

---

- [ ] **M-007 — Modelo Payment + endpoint (transacción atómica)**
  - **Incluye:** T-032 + T-033
  - **Objetivo:** Registrar cobros y vincularlos a la membresía. Es donde el producto genera valor económico al gimnasio.
  - **Criterios de aceptación:**
    - Modelo: `id` (UUID), `gym`, `client`, `membership`, `amount` (DecimalField), `currency`, `payment_method` (cash/transfer/card/other), `reference_code`, `notes`, `registered_by`, timestamps.
    - `POST /api/v1/payments/` crea el pago y activa la membresía en una sola transacción atómica. Si falla cualquier paso, rollback completo.
    - `GET /api/v1/payments/?client_id=&date_from=&date_to=` con filtros.
    - Solo `admin` puede registrar pagos.
  - **Tiempo estimado:** 3 h

---

- [ ] **M-008 — Modelo Attendance + check-in + historial**
  - **Incluye:** T-039 + T-040 + T-041
  - **Objetivo:** El check-in manual es la funcionalidad de uso diario más frecuente.
  - **Criterios de aceptación:**
    - Modelo: `id` (UUID), `gym`, `client`, `check_in_time`, `check_in_method` (manual/qr/app), `registered_by`.
    - Constraint único: `(gym, client, DATE(check_in_time))` — un check-in por día por cliente.
    - `POST /api/v1/attendance/check-in/`: valida membresía activa → retorna `{"access_granted": true/false, "message": "..."}`. Check-in duplicado → HTTP 409.
    - `GET /api/v1/attendance/?client_id=&date_from=&date_to=` — historial.
    - `GET /api/v1/attendance/at-risk/` — clientes activos sin check-in en 14 días.
  - **Tiempo estimado:** 3 h

---

- [ ] **M-009 — Dashboard API: stats + alertas**
  - **Incluye:** T-052 + T-053 (sin vistas materializadas — queries directas)
  - **Objetivo:** El admin debe poder ver el estado del negocio en segundos.
  - **Criterios de aceptación:**
    - `GET /api/v1/dashboard/stats/` retorna: `active_clients`, `revenue_this_month`, `revenue_last_month`, `checkins_today`, `expiring_soon_count` (7 días), `payments_today`.
    - Caché en memoria (Django's LocMemCache o Redis si disponible) con TTL 60 segundos por `gym_id`.
    - `GET /api/v1/dashboard/alerts/` retorna lista de alertas con `type`, `message`, `client_id`, `priority` (high/medium/low). Ordenadas por urgencia.
    - Los datos son del gimnasio del token (nunca de otro).
  - **Tiempo estimado:** 3 h

---

- [ ] **M-010 — Script de importación desde Excel**
  - **Incluye:** T-107
  - **Objetivo:** Los pilotos tienen sus clientes en Excel. Sin este script, el onboarding tarda días. Es el paso 1 de cualquier demo.
  - **Criterios de aceptación:**
    - `python manage.py import_clients --gym-id=<uuid> --file=clientes.xlsx`
    - Columnas esperadas: `nombre`, `apellido`, `documento`, `telefono`, `email`, `plan`, `fecha_inicio`, `monto_pagado`.
    - Valida cada fila antes de insertar. Documento duplicado → skip con warning (no aborta).
    - Crea `Client` + `Membership` + `Payment` por cada fila válida.
    - Al final: reporte `X clientes importados, Y errores` con detalle por fila.
    - Usa `bulk_create` en lotes de 50.
  - **Tiempo estimado:** 3.5 h

---

### Sprint 3 — Días 11–15: Frontend base

---

- [ ] **M-011 — Scaffolding React + layout + rutas protegidas**
  - **Incluye:** T-010 + T-011
  - **Objetivo:** La estructura que contiene todo el frontend.
  - **Criterios de aceptación:**
    - Vite + React 18 + TypeScript + ESLint + Prettier. `npm run dev` en `localhost:5173` sin errores.
    - Tailwind CSS + `shadcn/ui` inicializado.
    - `AppLayout` con sidebar (items según `role`), topbar con nombre de usuario y botón logout.
    - Rutas: `/login` (pública) y todo lo demás protegido. Sin token → redirige a `/login`.
    - Sidebar colapsa en pantallas < 768px.
  - **Tiempo estimado:** 3 h

---

- [ ] **M-012 — Pantalla de login + cliente Axios + interceptor JWT**
  - **Incluye:** T-012
  - **Objetivo:** Primer punto de contacto del usuario con el producto.
  - **Criterios de aceptación:**
    - Formulario llama `POST /api/v1/auth/login/`. Tokens en `localStorage`.
    - Login exitoso → redirige a `/dashboard`.
    - Error de credenciales → mensaje claro sin exponer stack técnico.
    - Interceptor Axios: añade `Authorization: Bearer ...` en cada request. Si recibe 401, intenta refresh automático. Si el refresh falla → limpia `localStorage` y redirige a `/login`.
  - **Tiempo estimado:** 3 h

---

- [ ] **M-013 — Listado de clientes con búsqueda**
  - **Incluye:** T-018 (simplificado)
  - **Objetivo:** La pantalla más visitada del sistema.
  - **Criterios de aceptación:**
    - Tabla con: nombre, código, teléfono, badge de estado de membresía (verde/amarillo/rojo), fecha de registro.
    - Búsqueda con debounce 300ms. Filtro por `status`.
    - Skeleton loader mientras carga. Estado vacío con CTA si no hay clientes.
    - Paginación con botones Anterior/Siguiente.
  - **Tiempo estimado:** 3 h

---

- [ ] **M-014 — Formulario crear/editar cliente**
  - **Incluye:** T-019 (sin upload de foto)
  - **Objetivo:** El flujo de registro de un nuevo socio.
  - **Criterios de aceptación:**
    - Campos: nombre, apellido, tipo/número de documento, teléfono, email, fecha de nacimiento, notas.
    - Validación inline. Documento duplicado → error claro.
    - Al guardar → invalida caché de TanStack Query → cliente aparece en el listado.
    - Modo edición: campos pre-rellenados.
    - Upload de foto: implementar si queda tiempo; si no, campo `photo_url` como texto opcional.
  - **Tiempo estimado:** 3 h

---

- [ ] **M-015 — Perfil del cliente**
  - **Incluye:** T-020
  - **Objetivo:** Vista unificada de todo lo que el admin necesita saber de un socio.
  - **Criterios de aceptación:**
    - Datos personales del cliente.
    - Estado de membresía activa (plan, fecha vencimiento, días restantes). Si no tiene → banner "Sin membresía activa" con CTA.
    - Últimas 5 asistencias.
    - Últimos 3 pagos.
    - Botones de acción rápida: "Asignar membresía", "Registrar pago", "Registrar check-in" (según permisos del rol).
  - **Tiempo estimado:** 3 h

---

### Sprint 4 — Días 16–20: Membresías y pagos en frontend

---

- [ ] **M-016 — Pantalla de planes de membresía**
  - **Incluye:** T-029
  - **Objetivo:** El admin define los productos que vende.
  - **Criterios de aceptación:**
    - Lista de planes con nombre, precio, duración y badge activo/inactivo.
    - Modal de creación/edición (nombre, precio, duración en días, descripción).
    - Toggle activo/desactivar con confirmación.
    - Precio negativo → error de validación.
  - **Tiempo estimado:** 2.5 h

---

- [ ] **M-017 — Modal asignar membresía**
  - **Incluye:** T-030
  - **Objetivo:** Flujo principal de negocio: cliente paga → se le asigna membresía.
  - **Criterios de aceptación:**
    - Accesible desde el perfil del cliente.
    - Selector muestra solo planes activos.
    - Al seleccionar plan → calcula y muestra automáticamente la fecha de vencimiento.
    - Campos: plan, fecha de inicio (default: hoy), precio pagado (pre-rellenado).
    - Si ya tiene membresía activa → advertencia visible (no bloqueo).
    - Al guardar → perfil del cliente muestra la nueva membresía sin recargar.
  - **Tiempo estimado:** 2 h

---

- [ ] **M-018 — Widget de membresías por vencer**
  - **Incluye:** T-031
  - **Objetivo:** La alerta más importante para el admin. Retención = dinero.
  - **Criterios de aceptación:**
    - Lista visible en el sidebar o dashboard con clientes venciendo en los próximos 7 días.
    - Cada ítem: nombre del cliente, días restantes, link directo al perfil.
    - Los que vencen hoy van primero.
    - Si no hay vencimientos → "Todo al día ✓".
    - Se refresca al abrir el dashboard (máx. caché 60s).
  - **Tiempo estimado:** 1.5 h

---

- [ ] **M-019 — Modal registrar pago**
  - **Incluye:** T-037
  - **Objetivo:** Registrar el cobro es el flujo de monetización.
  - **Criterios de aceptación:**
    - Accesible desde el perfil del cliente y desde la lista de por vencer.
    - Campos: monto (pre-rellenado con precio del plan), método de pago (efectivo/transferencia/tarjeta/otro), referencia, notas.
    - Al confirmar → toast "Pago registrado" + badge de membresía actualizado en el perfil.
  - **Tiempo estimado:** 2 h

---

- [ ] **M-020 — Historial de pagos**
  - **Incluye:** T-038 (sin exportación)
  - **Objetivo:** Trazabilidad de ingresos.
  - **Criterios de aceptación:**
    - En el perfil del cliente: tabla de pagos con fecha, monto, método y referencia.
    - Pantalla global `/payments` con filtros de fecha y método.
    - Total del período filtrado visible al final.
    - En mobile: scroll horizontal en la tabla.
  - **Tiempo estimado:** 2 h

---

### Sprint 5 — Días 21–25: Asistencia y dashboard en frontend

---

- [ ] **M-021 — Pantalla de check-in manual**
  - **Incluye:** T-042
  - **Objetivo:** Pantalla de recepción. Se usa decenas de veces al día.
  - **Criterios de aceptación:**
    - `/checkin`: buscador de cliente con autocompletado (debounce 200ms) + foto del cliente.
    - Respuesta visual: panel verde (membresía activa) o rojo (vencida) con nombre del cliente.
    - Respuesta en < 500ms.
    - Check-in duplicado → "Ya registró entrada hoy" (no error genérico).
    - Panel rojo muestra cuántos días lleva vencida la membresía.
    - Funciona en tablet de 10".
  - **Tiempo estimado:** 3 h

---

- [ ] **M-022 — Dashboard principal: KPIs y gráfica**
  - **Incluye:** T-055
  - **Objetivo:** La primera pantalla que ve el admin al entrar. Define la percepción del producto.
  - **Criterios de aceptación:**
    - 6 cards de KPI: clientes activos, ingresos del mes, asistencias hoy, por vencer, en riesgo, pagos del día.
    - Gráfica de barras de ingresos de los últimos 6 meses (Recharts). Tooltip con monto exacto.
    - % de cambio vs. mes anterior: verde si sube, rojo si baja.
    - Skeleton loader en cada card mientras carga.
    - Auto-refresh cada 60 segundos.
    - En mobile: grid de 2 columnas.
  - **Tiempo estimado:** 3.5 h

---

- [ ] **M-023 — Panel de alertas con acciones directas**
  - **Incluye:** T-056
  - **Objetivo:** El admin actúa desde el dashboard, no busca. Reduce la fricción.
  - **Criterios de aceptación:**
    - Sección "Alertas" en el dashboard con items ordenados por prioridad.
    - Cada alerta: botón "Ver cliente" → perfil directo. Botón "Registrar pago" → modal de pago pre-rellenado.
    - Alertas urgentes (vence hoy/mañana) con borde rojo.
    - Sin alertas → "Todo en orden 👍".
  - **Tiempo estimado:** 2 h

---

- [ ] **M-024 — Gestión de staff (admins y entrenadores)**
  - **Objetivo:** El admin titular puede agregar y gestionar su equipo.
  - **Criterios de aceptación:**
    - Pantalla `/staff` con lista de usuarios del gimnasio (admins + trainers).
    - Modal de creación: nombre, email, rol (admin/trainer), contraseña inicial.
    - Botón de desactivar usuario (soft delete).
    - Un admin no puede crear otro superadmin ni ver usuarios de otro gimnasio.
  - **Tiempo estimado:** 2.5 h

---

### Sprint 6 — Días 26–30: Notificaciones, QA y lanzamiento

---

- [ ] **M-025 — Email de alerta de vencimiento (Django email simple)**
  - **Incluye:** T-034 simplificado (sin SendGrid, usando SMTP básico o consola)
  - **Objetivo:** Notificación de retención sin complejidad. Un email diario que dice "estos 5 clientes vencen esta semana" vale más que nada.
  - **Criterios de aceptación:**
    - En desarrollo: emails van a consola (`EMAIL_BACKEND = console`).
    - En producción: configurar SMTP con Gmail o Mailgun (variable de entorno `EMAIL_HOST`).
    - Email diario al admin del gimnasio con la lista de clientes que vencen en 7 días.
    - Formato HTML limpio con nombre del cliente y días restantes.
    - Triggered por management command `python manage.py send_expiry_alerts` (no Celery por ahora).
  - **Tiempo estimado:** 2 h

---

- [ ] **M-026 — Tarea diaria de actualización de estados**
  - **Incluye:** T-027 simplificado (management command, no Celery)
  - **Objetivo:** Sin esto, una membresía vencida sigue apareciendo como activa hasta que alguien la toca.
  - **Criterios de aceptación:**
    - `python manage.py update_membership_statuses`: itera membresías con `status=active` y `end_date < today()`, las marca como `expired` y actualiza `client.status` en consecuencia.
    - Corre sin errores si no hay membresías que actualizar.
    - En Render: configurar como cron job diario a las 08:00 UTC en `render.yaml`.
    - Log de cuántas membresías fueron actualizadas.
  - **Tiempo estimado:** 1.5 h

---

- [ ] **M-027 — Sentry + health endpoint + configuración de producción**
  - **Incluye:** T-060 + T-061
  - **Objetivo:** Saber cuándo el sistema falla antes de que lo reporte el piloto.
  - **Criterios de aceptación:**
    - `GET /health/` retorna `{"status": "ok", "version": "<git commit>", "db": "ok"}`.
    - Sentry SDK instalado y configurado con `SENTRY_DSN` en variables de entorno de Render.
    - Un error simulado aparece en Sentry en < 1 minuto.
    - `https://<dominio>.onrender.com/api/docs/` muestra el Swagger UI funcional.
    - Backup automático de PostgreSQL habilitado en Render.
    - `DEBUG=False` en producción confirmado.
  - **Tiempo estimado:** 2 h

---

- [ ] **M-028 — Tests críticos de seguridad y funcionalidad**
  - **Incluye:** T-057 + T-058 (reducido a los casos más críticos)
  - **Objetivo:** Los bugs que arruinarían un piloto son los de seguridad cross-tenant y los del flujo de cobro.
  - **Criterios de aceptación:**
    - Test cross-tenant: usuario de Gym A no puede leer/modificar datos de Gym B en ningún endpoint.
    - Test flujo completo: crear cliente → asignar membresía → registrar pago → check-in → verificar estados.
    - Test autenticación: login inválido → 401. Token de otro gym → 404 en recursos ajenos.
    - Test check-in: membresía activa → acceso OK. Membresía vencida → acceso denegado. Duplicado → 409.
    - Cobertura mínima del 50 % en los módulos `users`, `clients`, `memberships`, `payments`, `attendance`.
  - **Tiempo estimado:** 3 h

---

- [ ] **M-029 — Checklist de onboarding para el piloto**
  - **Incluye:** T-108 simplificado
  - **Objetivo:** Poder hacer el onboarding del primer piloto en < 2 horas sin ayuda técnica del cliente.
  - **Criterios de aceptación:**
    - Documento `ONBOARDING.md` con pasos para el primer día:
      1. Crear cuenta de superadmin.
      2. Crear el gimnasio.
      3. Crear el primer admin del gimnasio.
      4. Crear 2–3 planes de membresía.
      5. Importar clientes desde Excel (`import_clients`).
      6. Registrar el primer pago manual.
      7. Hacer el primer check-in.
    - Capturas de pantalla o GIFs de los pasos principales.
    - Variables de entorno de producción documentadas con ejemplos reales (sin valores secretos).
    - Contacto de soporte del desarrollador incluido.
  - **Tiempo estimado:** 2 h

---

- [ ] **M-030 — Buffer: bugfixes y pulido pre-piloto**
  - **Objetivo:** El último 10 % del trabajo siempre toma el 30 % del tiempo.
  - **Criterios de aceptación:**
    - La app corre en los 3 browsers principales: Chrome, Firefox, Safari.
    - El flujo completo de onboarding (M-029) se puede completar sin errores en una pantalla limpia.
    - No hay errores en consola de JavaScript en producción.
    - Los datos del primer piloto están cargados y verificados.
    - El primer gimnasio piloto puede operar autónomamente durante 1 día sin asistencia técnica.
  - **Tiempo estimado:** 4 h (buffer para imprevistos)

---

## Resumen del Plan de 30 Días

| Días | Sprint | Entregable clave |
|---|---|---|
| 1–5 | Fundación | App deployada en Render + login funcional |
| 6–10 | Core backend | API completa: clientes, membresías, pagos, asistencia |
| 11–15 | Frontend base | Login + listado + perfil de cliente |
| 16–20 | Frontend negocio | Flujo completo de membresía y pago en UI |
| 21–25 | Frontend operación | Check-in + dashboard funcional |
| 26–30 | Lanzamiento | Tests + deploy final + primer piloto cargado |

---

## Métricas de éxito del MVP (a los 30 días)

- 3 gimnasios piloto activos usando el sistema diariamente.
- El flujo completo (registrar cliente → asignar membresía → cobrar → check-in) tarda < 3 minutos.
- 0 errores críticos de seguridad cross-tenant.
- Al menos 1 piloto importó sus clientes desde Excel exitosamente.

---

*Al terminar cada tarea, marcar con `[x]`. Si está bloqueada, marcar `[-]` y escribir el bloqueador debajo.*
