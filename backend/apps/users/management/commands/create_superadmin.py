import os

from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

User = get_user_model()

# Solo se usa en la PRIMERA creación si no hay variable de entorno definida.
# La contraseña real de producción se configura en Render (SUPERADMIN_PASSWORD).
DEFAULT_EMAIL = "admin@gymflow.app"
FALLBACK_PASSWORD = "Admin1234!"


class Command(BaseCommand):
    help = "Crea o actualiza el superadmin usando variables de entorno."

    def handle(self, *args, **kwargs):
        email = os.environ.get("SUPERADMIN_EMAIL", DEFAULT_EMAIL)
        password = os.environ.get("SUPERADMIN_PASSWORD")

        user = User.objects.filter(email=email).first()

        if user:
            # Si hay una contraseña definida en el entorno, la sincronizamos en
            # cada deploy (permite rotarla sin acceso a Shell). Si no, no tocamos.
            if password:
                user.set_password(password)
                user.save(update_fields=["password"])
                self.stdout.write(self.style.SUCCESS(
                    f"Superadmin {email}: contraseña actualizada desde el entorno."
                ))
            else:
                self.stdout.write(
                    f"Superadmin {email} ya existe (sin SUPERADMIN_PASSWORD, no se cambia)."
                )
            return

        # Primera creación.
        User.objects.create_superuser(
            email=email,
            password=password or FALLBACK_PASSWORD,
        )
        self.stdout.write(self.style.SUCCESS(f"Superadmin {email} creado correctamente."))
