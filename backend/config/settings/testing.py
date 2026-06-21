import os
import dj_database_url
from .base import *  # noqa: F401, F403

DEBUG = False

# ── Base de datos de test ─────────────────────────────────────────────────────
# Por defecto SQLite en memoria: no requiere permisos de CREATE DATABASE, es
# rápido y portable (ideal para CI). Si se define TEST_DATABASE_URL (o
# DATABASE_URL) hacia un PostgreSQL con permisos, se usa ese en su lugar para
# máxima paridad con producción.
_test_db_url = os.environ.get("TEST_DATABASE_URL") or os.environ.get("DATABASE_URL")
if _test_db_url:
    DATABASES = {
        "default": dj_database_url.config(default=_test_db_url, conn_max_age=0)
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": ":memory:",
        }
    }

# ── Cache en memoria ──────────────────────────────────────────────────────────
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
    }
}

# ── Celery síncrono ───────────────────────────────────────────────────────────
# ALWAYS_EAGER ejecuta las tareas en la misma llamada (sin broker).
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True

# ── Storage local ─────────────────────────────────────────────────────────────
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}

# ── Email en memoria ──────────────────────────────────────────────────────────
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

# ── Hasher rápido (no MD5 en producción) ─────────────────────────────────────
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

# ── Throttling desactivado en tests ───────────────────────────────────────────
# Los tests hacen muchas llamadas seguidas (logins, etc.); sin esto, el límite
# anti fuerza-bruta los volvería intermitentes. El throttling sí aplica en prod.
# Cada rate se pone en None (no se vacía el dict): un ScopedRateThrottle con
# rate None no limita, pero si el scope faltara por completo lanzaría KeyError.
REST_FRAMEWORK = {  # noqa: F405
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_THROTTLE_CLASSES": [],
    "DEFAULT_THROTTLE_RATES": {k: None for k in REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]},  # noqa: F405
}

# ── Sentry desactivado en tests ───────────────────────────────────────────────
SENTRY_DSN = ""

# ── Variables de test ─────────────────────────────────────────────────────────
QR_HMAC_SECRET = "test-hmac-secret-32-chars-minimum!"
FRONTEND_URL = "http://testserver"
