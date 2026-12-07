# GymFlow

Sistema web para administrar gimnasios: clientes, membresías, pagos, asistencia y métricas del negocio en un solo lugar. Está pensado para gimnasios pequeños y medianos de Lima que hoy llevan todo en cuadernos o en Excel.

Es **multi-gimnasio** (multi-tenant): cada gimnasio solo ve sus propios datos, y el aislamiento está cubierto por tests.

## Funcionalidades

- **Clientes**: registro, búsqueda, perfil con historial, importación desde Excel y exportación a CSV.
- **Membresías**: planes configurables (mensual, trimestral, anual…), asignación y vencimiento automático.
- **Pagos**: cobro por método (efectivo, Yape, tarjeta…), resumen del período y exportación a CSV.
- **Asistencia**: check-in de socios.
- **Dashboard**: socios activos, ingresos del mes, nuevos clientes, asistencia semanal e ingresos por plan.
- **Alertas**: aviso por correo de membresías por vencer (cron diario).
- **Roles**: superadmin (plataforma), admin del gimnasio y entrenador, con permisos distintos.

## Stack

| Capa | Tecnología |
|---|---|
| Backend | Python, Django 5.2, Django REST Framework |
| Autenticación | JWT con rotación y blacklist (SimpleJWT) |
| Base de datos | PostgreSQL |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query |
| Documentación de la API | OpenAPI / Swagger (drf-spectacular) en `/api/docs/` |
| Despliegue | Render (`render.yaml`) |

## Estructura

```
backend/
  apps/          users, gyms, clients, memberships, payments,
                 attendance, dashboard, notifications, billing
  core/          mixins, paginación, manejo de errores, health check
  config/        settings por entorno (development, testing, production)
frontend/
  src/           páginas, componentes y cliente de la API
docs/            arquitectura, base de datos, auditorías y guía de onboarding
```

## Cómo ejecutarlo en local

**Requisitos:** Python 3.12, Node.js 20+ y PostgreSQL.

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   |   Linux/macOS: source .venv/bin/activate
pip install -r requirements/development.txt
cp .env.example .env          # completa DATABASE_URL y SECRET_KEY
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver    # http://localhost:8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173 (redirige /api al backend)
```

### Tests

```bash
cd backend
pip install -r requirements/testing.txt
pytest                        # usa SQLite en memoria, no necesita PostgreSQL
```

El backend tiene más de 150 tests, incluidos los de aislamiento entre gimnasios.

## Documentación

- [Arquitectura](docs/ARCHITECTURE.md)
- [Base de datos](docs/DATABASE.md)
- [Guía de onboarding de un gimnasio piloto](docs/ONBOARDING.md)
- [Auditorías técnicas y de UX](docs/AUDITORIA_2026-07-08.md)

## Autor

Carlos Huayhualla Dueñas — estudiante de Ingeniería de Software (UCSUR), Lima.
GitHub: [@carloshuayhualla79-gif](https://github.com/carloshuayhualla79-gif)
