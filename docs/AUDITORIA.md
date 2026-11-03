# GymFlow — Auditoría integral (UX · UI · Funcional · Técnica)

**Fecha:** 2026-07-03
**Alcance:** frontend completo (React 19 + Tailwind v4), backend completo (Django 5 + DRF), flujo de los 4 roles.
**Contexto:** el producto ya pasó auditorías de seguridad y pentest previos (ver historial git). Esta auditoría se centra en lo que falta para competir comercialmente.

---

## Veredicto general

La base es sólida y por encima del promedio para un MVP: sistema de diseño propio y consistente ("Tinta & Papel"), multi-tenant con aislamiento verificado por tests, code-splitting por ruta, skeletons, estados vacíos con CTA, manejo correcto de zonas horarias, throttling, JWT con rotación y blacklist. **No hay problemas críticos de seguridad nuevos.**

Los hallazgos se concentran en tres frentes: (1) una funcionalidad de negocio clave que existe en el backend pero no en la UI, (2) métricas e informes que el dueño necesita y hoy no ve, y (3) pulido de responsive/accesibilidad.

---

## Problemas críticos

### C1 — No existe la pantalla de Equipo (staff) en el frontend
- **Evidencia:** el backend tiene `StaffViewSet` completo (`/api/v1/users/`: listar, crear, editar, desactivar, con permisos correctos), pero no hay página, ruta ni ítem de menú en el frontend.
- **Por qué es crítico:** sin esto, el dueño comparte su usuario y contraseña de admin con recepcionistas y entrenadores. Consecuencias: cero trazabilidad de quién cobró/registró qué (`registered_by` apunta siempre al mismo usuario), imposible revocar acceso cuando alguien deja el gimnasio sin cambiar la clave de todos, y el rol `trainer` (con permisos ya restringidos en backend) es inutilizable en la práctica.
- **Impacto de negocio:** "¿puedo darle acceso limitado a mi recepcionista?" es pregunta de compra en este mercado. Hoy la respuesta real es no.
- **Solución:** pantalla `/staff` (admin y superadmin): lista, alta con rol admin/entrenador, edición, desactivación. Backend listo, esfuerzo solo frontend.

## Problemas importantes

### I1 — Pagos no muestra el total del período filtrado
- El dueño filtra "junio" y ve filas paginadas, pero no cuánto sumó el período ni el desglose por método. Tiene que ir a Caja día por día o sumar a mano. (Era criterio de aceptación del M-020 y quedó sin cumplir.)
- **Solución:** endpoint `GET /payments/summary/` (total, nº de pagos, desglose por método, respetando los mismos filtros) + barra de resumen en la pantalla de Pagos.

### I2 — No hay exportación de datos (pagos ni clientes)
- Contabilidad real vive en Excel; sin export, cada cierre de mes es transcripción manual. Además, poder llevarse los datos reduce el miedo al lock-in al contratar.
- **Solución:** `GET /payments/export/` y `GET /clients/export/` en CSV (UTF-8 con BOM, abre bien en Excel), respetando filtros activos, con botón "Exportar" en ambas pantallas.

### I3 — El dashboard mide el día, no el negocio
- Los 4 KPIs actuales (activos, check-ins hoy, ingresos del mes, por vencer) son operativos. Faltan las métricas con las que un dueño decide: **nuevos clientes del mes** (¿estoy creciendo?), **asistencia de la semana** (¿mi gimnasio se usa?, ¿qué días flojean?), **ingresos por plan** (¿qué producto sostiene el negocio?).
- **Solución:** ampliar `/dashboard/stats/` con `new_clients_this_month` (+comparativa), asistencia de los últimos 7 días y top de planes por ingresos del mes; render con el mismo lenguaje visual.

### I4 — La tabla de Clientes se rompe en móvil
- 6 columnas sin ocultamiento responsive ni scroll: en un teléfono las celdas se comprimen hasta ser ilegibles. (Pagos sí lo resuelve con `hidden md:table-cell`.) Es la pantalla más usada.
- **Solución:** ocultar Código/Registro/Teléfono progresivamente en pantallas chicas; el nombre y el badge de membresía siempre visibles.

### I5 — Accesibilidad: el modal no atrapa el foco y los toasts no se anuncian
- Con Tab el foco se escapa del diálogo hacia la página de fondo (WCAG 2.4.3); al abrir, el foco no entra al modal; al cerrar, no vuelve al disparador. Los toasts de éxito/error no tienen `aria-live`, un lector de pantalla nunca los anuncia.
- **Solución:** focus trap + foco inicial + restauración en `Modal`; `role="status"`/`aria-live` en `Toaster`.

## Problemas menores

- **M1** — Perfil del cliente: el banner dice "Membresía vencida" también para clientes que nunca tuvieron membresía. Copy confuso; debe distinguir "Sin membresía" de "Vencida".
- **M2** — `DashboardService.get_stats` calcula la serie de 6 meses con 6 queries (1 por mes); con `TruncMonth` es 1. Mitigado por caché de 60 s, pero es deuda que crece con los tenants.
- **M3** — `get_platform_stats` (vista superadmin) no tiene caché, a diferencia del resto.
- **M4** — Moneda "S/" hardcodeada en Dashboard/Caja aunque los modelos ya tienen `currency` (bloqueo suave para internacionalización futura).
- **M5** — Tokens JWT en `localStorage`: riesgo XSS residual conocido y ya evaluado en el pentest previo; mitigado por rotación + blacklist + lifetime de 60 min. Migrar a cookies httpOnly implica rediseñar CORS/CSRF; queda anotado para la fase multi-país.
- **M6** — No hay "olvidé mi contraseña" self-service (hoy el superadmin resetea manualmente desde Gimnasios). Aceptable a esta escala; necesario antes de vender sin acompañamiento.

## Oportunidades (backlog recomendado, no bloqueante)

1. Recibo de pago compartible por WhatsApp (el canal real de los gimnasios en LATAM).
2. Command palette (Ctrl+K) para búsqueda global de clientes desde cualquier pantalla.
3. Portal/QR de autoservicio del socio (ya planificado en TASKS_MVP fase 2).
4. AuditLog de acciones sensibles (borrados, cambios de precio) cuando haya más de un usuario por gimnasio — cobra sentido justo después de C1.
5. Multi-moneda/idioma real (i18n) para salir de Perú.

---

## Plan de implementación (esta iteración)

| # | Cambio | Origen | Impacto |
|---|--------|--------|---------|
| 1 | Pantalla Equipo (`/staff`) | C1 | Alto — desbloquea roles y trazabilidad |
| 2 | Resumen del período + export CSV en Pagos | I1, I2 | Alto — cierre de mes en 1 clic |
| 3 | Export CSV en Clientes | I2 | Medio |
| 4 | Dashboard: nuevos del mes, asistencia semanal, ingresos por plan | I3 | Alto — percepción de valor |
| 5 | Responsive tabla Clientes | I4 | Medio — uso diario en móvil |
| 6 | Focus trap en Modal + aria-live en Toaster + copy M1 | I5, M1 | Medio — WCAG |
| 7 | TruncMonth + caché platform stats | M2, M3 | Bajo — deuda técnica |

Todo lo demás queda documentado como backlog en este archivo.
