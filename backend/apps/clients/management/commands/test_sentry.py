from django.core.management.base import BaseCommand
from django.conf import settings


class Command(BaseCommand):
    help = (
        "Envía un evento de prueba a Sentry para verificar la integración. "
        "Requiere SENTRY_DSN configurado (settings de producción)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--raise",
            action="store_true",
            dest="do_raise",
            help="Lanzar una excepción real en vez de un mensaje de prueba.",
        )

    def handle(self, *args, **options):
        try:
            import sentry_sdk
        except ImportError:
            self.stderr.write(self.style.ERROR("sentry_sdk no está instalado."))
            return

        client = sentry_sdk.Hub.current.client
        dsn = getattr(client, "dsn", None) if client else None
        if not dsn:
            self.stderr.write(
                self.style.WARNING(
                    "Sentry no está inicializado (SENTRY_DSN vacío). "
                    "Corre con DJANGO_SETTINGS_MODULE=config.settings.production y SENTRY_DSN definido."
                )
            )
            return

        if options["do_raise"]:
            raise RuntimeError("GymFlow: excepción de prueba para Sentry.")

        event_id = sentry_sdk.capture_message(
            "GymFlow: mensaje de prueba para Sentry.", level="error"
        )
        sentry_sdk.flush(timeout=5)
        self.stdout.write(
            self.style.SUCCESS(f"Evento enviado a Sentry (id: {event_id}). Revisa el dashboard.")
        )
