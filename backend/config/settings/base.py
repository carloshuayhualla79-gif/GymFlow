from pathlib import Path
from decouple import config, Csv
from datetime import timedelta
import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent.parent

SECRET_KEY = config("SECRET_KEY")
DEBUG = config("DEBUG", default=False, cast=bool)
ALLOWED_HOSTS = config("ALLOWED_HOSTS", default="localhost", cast=Csv())

# Ruta del panel de Django Admin. En producción se mueve a un valor secreto
# (variable DJANGO_ADMIN_PATH en Render) porque /admin/login/ no pasa por el
# throttle de DRF: ocultar la URL evita que los bots que escanean "/admin/"
# le hagan fuerza bruta a la cuenta de superadmin. En local queda "admin/".
ADMIN_PATH = config("DJANGO_ADMIN_PATH", default="admin/").strip("/") + "/"

# ── Apps ──────────────────────────────────────────────────────────────────────
DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "django.contrib.postgres",
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "drf_spectacular",
    "storages",
]

LOCAL_APPS = [
    "apps.users",
    "apps.gyms",
    "apps.clients",
    "apps.memberships",
    "apps.payments",
    "apps.attendance",
    "apps.dashboard",
    "apps.notifications",
    "apps.billing",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

# ── Middleware ─────────────────────────────────────────────────────────────────
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# ── Auth ──────────────────────────────────────────────────────────────────────
AUTH_USER_MODEL = "users.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# ── Database ──────────────────────────────────────────────────────────────────
DATABASES = {
    "default": dj_database_url.config(
        # Solo se usa en desarrollo local si no hay .env; producción siempre
        # define DATABASE_URL (Render la inyecta desde la base de datos).
        default=config(
            "DATABASE_URL",
            default="postgres://postgres:postgres@localhost:5432/gymflow_db",
        ),
        conn_max_age=config("CONN_MAX_AGE", default=60, cast=int),
        conn_health_checks=True,
    )
}

# ── Cache ─────────────────────────────────────────────────────────────────────
# MVP: LocMemCache (sin Redis). Suficiente para 3 pilotos.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "gymflow",
    }
}

# ── DRF ───────────────────────────────────────────────────────────────────────
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.OrderingFilter",
    ],
    "DEFAULT_PAGINATION_CLASS": "core.pagination.StandardPagePagination",
    "PAGE_SIZE": 25,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "100/hour",
        "user": "1000/hour",
        "signup": "10/hour",
        # Anti fuerza-bruta en el login: máximo 10 intentos por minuto por IP.
        "login": "10/min",
        # Check-in manual: una recepción real no pasa de unas pocas entradas
        # por minuto; limita el abuso de una cuenta de trainer comprometida.
        "checkin": "60/min",
    },
    "EXCEPTION_HANDLER": "core.exceptions.custom_exception_handler",
}

# ── JWT ───────────────────────────────────────────────────────────────────────
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(
        minutes=config("ACCESS_TOKEN_LIFETIME", default=60, cast=int)
    ),
    "REFRESH_TOKEN_LIFETIME": timedelta(
        days=config("REFRESH_TOKEN_LIFETIME", default=7, cast=int)
    ),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "TOKEN_OBTAIN_SERIALIZER": "apps.users.serializers.CustomTokenObtainPairSerializer",
}

# ── CORS ──────────────────────────────────────────────────────────────────────
CORS_ALLOWED_ORIGINS = config(
    "CORS_ALLOWED_ORIGINS",
    default="http://localhost:5173,http://localhost:3000",
    cast=Csv(),
)
CORS_ALLOW_CREDENTIALS = True

# ── Storage ───────────────────────────────────────────────────────────────────
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# ── i18n ──────────────────────────────────────────────────────────────────────
LANGUAGE_CODE = "es-pe"
TIME_ZONE = "America/Lima"
USE_I18N = True
USE_TZ = True

# ── DRF Spectacular ───────────────────────────────────────────────────────────
SPECTACULAR_SETTINGS = {
    "TITLE": "GymFlow API",
    "DESCRIPTION": "API para gestión de gimnasios — GymFlow MVP",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    # El esquema y el Swagger UI revelan todo el mapa de la API (endpoints,
    # parámetros, modelos). No deben ser públicos: solo el dueño de la
    # plataforma (is_staff = superadmin) puede verlos.
    "SERVE_PERMISSIONS": ["rest_framework.permissions.IsAdminUser"],
}

# ── Email ─────────────────────────────────────────────────────────────────────
DEFAULT_FROM_EMAIL = config("DEFAULT_FROM_EMAIL", default="noreply@gymflow.app")
ADMIN_EMAIL = config("ADMIN_EMAIL", default="")
# Tope para conexiones SMTP: si el servidor de correo no responde, fallamos
# rápido en vez de colgar la petición HTTP (gunicorn la cortaría a los 120s y
# el frontend mostraría "No se pudo conectar").
EMAIL_TIMEOUT = config("EMAIL_TIMEOUT", default=10, cast=int)

# El enlace de "restablecer contraseña" caduca en 1 hora (seguridad).
PASSWORD_RESET_TIMEOUT = 3600

# ── App vars ──────────────────────────────────────────────────────────────────
FRONTEND_URL = config("FRONTEND_URL", default="http://localhost:5173")

# ── Billing / Suscripciones (cobro a los gimnasios) ───────────────────────────
# Culqi: si CULQI_SECRET_KEY está vacío, el adaptador entra en MODO PRUEBA y
# simula cobros (la app funciona end-to-end sin credenciales). La clave pública
# se expone al frontend para tokenizar la tarjeta con Culqi.js.
CULQI_PUBLIC_KEY = config("CULQI_PUBLIC_KEY", default="")
CULQI_SECRET_KEY = config("CULQI_SECRET_KEY", default="")
BILLING_TRIAL_DAYS = config("BILLING_TRIAL_DAYS", default=14, cast=int)
BILLING_PLAN_CODE = config("BILLING_PLAN_CODE", default="estandar")
BILLING_PLAN_NAME = config("BILLING_PLAN_NAME", default="Plan Estándar")
BILLING_PLAN_PRICE = config("BILLING_PLAN_PRICE", default="99.00")
BILLING_PLAN_CURRENCY = config("BILLING_PLAN_CURRENCY", default="PEN")
