# GymFlow — Arquitectura MVP

## Stack

| Capa | Tecnología |
|---|---|
| Backend | Django 5 + Django REST Framework |
| Autenticación | JWT (djangorestframework-simplejwt) |
| Base de datos | PostgreSQL 16 |
| Frontend | React 18 + Vite + TypeScript + Tailwind + shadcn/ui |
| Deploy | Render (web service + PostgreSQL + cron job) |
| Storage | Cloudflare R2 (solo producción) |
| Observabilidad | Sentry |

## Estructura del proyecto

```
GYM/
├── backend/
│   ├── apps/
│   │   ├── users/         M-002: User + JWT auth
│   │   ├── gyms/          M-003: Gym + GymScopedMixin
│   │   ├── clients/       M-004: Client CRUD
│   │   ├── memberships/   M-005 + M-006: Plans + Memberships
│   │   ├── payments/      M-007: Payments
│   │   ├── attendance/    M-008: Check-in
│   │   ├── dashboard/     M-009: Stats + Alerts
│   │   └── notifications/ M-025: Email alerts
│   ├── core/              Mixins, paginación, excepciones, health check
│   ├── config/
│   └── render.yaml
└── frontend/              React (Sprint 3-5)
```

## Seguridad multi-tenant

Cada gimnasio es un tenant. El aislamiento se garantiza con `GymScopedMixin` en todos los ViewSets.
El `gym_id` viene del JWT. Un usuario de Gym A nunca puede ver datos de Gym B.

## Tareas periódicas (sin Celery)

Dos management commands corren como cron jobs en Render a las 08:00 UTC:

- `python manage.py update_membership_statuses` — marca membresías vencidas
- `python manage.py send_expiry_alerts` — envía email al admin

## Endpoints

- Base: `/api/v1/`
- Docs Swagger: `/api/docs/`
- Auth: Bearer JWT — header `Authorization: Bearer <token>`
