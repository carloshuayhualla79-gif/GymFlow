from .base import *  # noqa: F401, F403
from decouple import config
import sentry_sdk
from sentry_sdk.integrations.django import DjangoIntegration

DEBUG = False

# ── Email ─────────────────────────────────────────────────────────────────────
# Render bloquea la salida por SMTP (puertos 25/465/587), así que el envío real
# se hace por API HTTPS con Brevo (django-anymail). Prioridad:
#   1) BREVO_API_KEY  -> API de Brevo (recomendado en Render)
#   2) EMAIL_HOST     -> SMTP clásico (sirve fuera de Render)
#   3) ninguno        -> consola (los correos van a los logs)
BREVO_API_KEY = config("BREVO_API_KEY", default="")
EMAIL_HOST = config("EMAIL_HOST", default="")
if BREVO_API_KEY:
    INSTALLED_APPS += ["anymail"]  # noqa: F405
    EMAIL_BACKEND = "anymail.backends.brevo.EmailBackend"
    ANYMAIL = {"BREVO_API_KEY": BREVO_API_KEY}
elif EMAIL_HOST:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
    EMAIL_PORT = config("EMAIL_PORT", default=587, cast=int)
    EMAIL_HOST_USER = config("EMAIL_HOST_USER", default="")
    EMAIL_HOST_PASSWORD = config("EMAIL_HOST_PASSWORD", default="")
    EMAIL_USE_TLS = config("EMAIL_USE_TLS", default=True, cast=bool)
else:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# ── Seguridad ─────────────────────────────────────────────────────────────────
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
# Defensa en profundidad: la API no se embebe en iframes y las respuestas
# (incluido el Excel exportable y las fotos servidas por R2) no deben
# interpretarse con un content-type distinto al declarado.
X_FRAME_OPTIONS = "DENY"
SECURE_CONTENT_TYPE_NOSNIFF = True

# ── Storage: Cloudflare R2 (opcional) ─────────────────────────────────────────
# El MVP difiere la subida de fotos, así que R2 es opcional: si las variables no
# están definidas, el servidor arranca igual usando almacenamiento local para
# archivos (los estáticos siempre van por WhiteNoise). Cuando se habilite el
# upload de fotos, basta con definir las R2_* en el entorno.
R2_ACCESS_KEY_ID = config("R2_ACCESS_KEY_ID", default="")
_USE_R2 = bool(R2_ACCESS_KEY_ID)

if _USE_R2:
    import re

    AWS_ACCESS_KEY_ID = R2_ACCESS_KEY_ID
    AWS_SECRET_ACCESS_KEY = config("R2_SECRET_ACCESS_KEY")
    AWS_STORAGE_BUCKET_NAME = config("R2_BUCKET_NAME")
    AWS_S3_ENDPOINT_URL = f"https://{config('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com"
    # AWS_S3_CUSTOM_DOMAIN va sin protocolo (django-storages le antepone el
    # suyo); se acepta R2_PUBLIC_URL con o sin "https://" para no depender de
    # cómo se haya pegado la variable en el panel de Render.
    AWS_S3_CUSTOM_DOMAIN = re.sub(r"^https?://", "", config("R2_PUBLIC_URL")).rstrip("/")
    # R2 no soporta ACLs por objeto (a diferencia de S3): si se manda, la
    # subida falla. La visibilidad pública la da el "Public Development URL"
    # del bucket, no un ACL por archivo.
    AWS_DEFAULT_ACL = None
    # boto3 exige una región para firmar las peticiones; R2 usa "auto".
    AWS_S3_REGION_NAME = "auto"
    AWS_S3_FILE_OVERWRITE = False
    _DEFAULT_STORAGE = "storages.backends.s3boto3.S3Boto3Storage"
else:
    _DEFAULT_STORAGE = "django.core.files.storage.FileSystemStorage"

STORAGES = {
    "default": {"BACKEND": _DEFAULT_STORAGE},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# ── Cache ─────────────────────────────────────────────────────────────────────
# Compartida entre workers de gunicorn: invalidar el dashboard y contar intentos
# de login debe valer para todos. La tabla la crea createcachetable en el build.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "gymflow_cache",
        # El límite por defecto (300) expulsaría contadores de rate limit.
        "OPTIONS": {"MAX_ENTRIES": 10000},
    }
}

# ── Sentry ────────────────────────────────────────────────────────────────────
sentry_sdk.init(
    dsn=config("SENTRY_DSN", default=""),
    integrations=[DjangoIntegration()],
    traces_sample_rate=0.1,
    profiles_sample_rate=0.1,
    environment=config("SENTRY_ENVIRONMENT", default="production"),
    send_default_pii=False,
)

# ── Logging estructurado JSON (para Render / Datadog / Papertrail) ────────────
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "json": {
            "()": "pythonjsonlogger.jsonlogger.JsonFormatter",
            "format": "%(asctime)s %(levelname)s %(name)s %(message)s",
        }
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "json",
        }
    },
    "root": {"handlers": ["console"], "level": "INFO"},
    "loggers": {
        "django": {"handlers": ["console"], "level": "WARNING", "propagate": False},
    },
}
