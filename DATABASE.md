# GymFlow — Base de datos MVP

PostgreSQL 16. Todas las tablas tienen `created_at`, `updated_at`. Las que soportan soft delete tienen `deleted_at`.

---

## users

| Campo | Tipo | Notas |
|---|---|---|
| id | UUID PK | default uuid4 |
| email | VARCHAR unique | login principal |
| first_name, last_name | VARCHAR | |
| phone | VARCHAR nullable | |
| role | VARCHAR | superadmin / admin / trainer / client |
| gym_id | UUID FK → gyms nullable | null = superadmin |
| is_active | BOOLEAN | default true |
| deleted_at | TIMESTAMP nullable | soft delete |

---

## gyms

| Campo | Tipo | Notas |
|---|---|---|
| id | UUID PK | |
| name | VARCHAR | |
| slug | VARCHAR unique | auto-generado desde name |
| status | VARCHAR | active / inactive |
| phone, address | VARCHAR nullable | |
| logo_url | VARCHAR nullable | |

---

## clients

| Campo | Tipo | Notas |
|---|---|---|
| id | UUID PK | |
| gym_id | UUID FK → gyms | tenant key |
| client_code | VARCHAR | formato GYM-0001, generado en Python |
| first_name, last_name | VARCHAR | |
| document_type | VARCHAR | dni / passport / other |
| document_number | VARCHAR | unique por gym |
| birth_date | DATE nullable | |
| phone, email | VARCHAR nullable | |
| status | VARCHAR | active / inactive |
| notes | TEXT nullable | |
| photo_url | VARCHAR nullable | |
| deleted_at | TIMESTAMP nullable | |

Constraint: UNIQUE(gym_id, document_number)

---

## membership_plans

| Campo | Tipo | Notas |
|---|---|---|
| id | UUID PK | |
| gym_id | UUID FK → gyms | |
| name | VARCHAR | ej: "Mensual", "Trimestral" |
| description | TEXT nullable | |
| price | DECIMAL(10,2) | positivo |
| currency | VARCHAR | default PEN |
| duration_days | INTEGER | ej: 30, 90 |
| is_active | BOOLEAN | default true |

---

## memberships

| Campo | Tipo | Notas |
|---|---|---|
| id | UUID PK | |
| gym_id | UUID FK → gyms | |
| client_id | UUID FK → clients | |
| plan_id | UUID FK → membership_plans | |
| start_date | DATE | |
| end_date | DATE | calculado: start_date + duration_days |
| status | VARCHAR | active / frozen / expired / cancelled |
| price_paid | DECIMAL(10,2) | precio real cobrado |
| payment_method | VARCHAR | cash / transfer / card / other |
| assigned_by_id | UUID FK → users | |

---

## payments

| Campo | Tipo | Notas |
|---|---|---|
| id | UUID PK | |
| gym_id | UUID FK → gyms | |
| client_id | UUID FK → clients | |
| membership_id | UUID FK → memberships nullable | |
| amount | DECIMAL(10,2) | |
| currency | VARCHAR | default PEN |
| payment_method | VARCHAR | cash / transfer / card / other |
| reference_code | VARCHAR nullable | número de operación |
| notes | TEXT nullable | |
| registered_by_id | UUID FK → users | |

---

## attendance

| Campo | Tipo | Notas |
|---|---|---|
| id | UUID PK | |
| gym_id | UUID FK → gyms | |
| client_id | UUID FK → clients | |
| check_in_time | TIMESTAMP | default now() |
| check_in_method | VARCHAR | manual / qr / app |
| registered_by_id | UUID FK → users nullable | |

Constraint: UNIQUE(gym_id, client_id, DATE(check_in_time)) — un check-in por día por cliente
