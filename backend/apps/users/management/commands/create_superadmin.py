import os

from django.core.management.base import BaseCommand, CommandError
from django.contrib.auth import get_user_model

User = get_user_model()

DEFAULT_EMAIL = "admin@gymflow.app"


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

        # Primera creación: SUPERADMIN_PASSWORD es obligatoria. Antes, si
        # faltaba, se creaba con una contraseña fija ("Admin1234!") escrita en
        # este mismo archivo del repo — cualquiera con acceso al código podía
        # loguearse como superadmin si alguien olvidaba configurar la variable
        # en Render. Mejor que el deploy falle a que cree una cuenta con
        # contraseña conocida.
        if not password:
            raise CommandError(
                "SUPERADMIN_PASSWORD no está definida. Configúrala en las "
                "variables de entorno antes de crear el superadmin."
            )
        User.objects.create_superuser(email=email, password=password)
        self.stdout.write(self.style.SUCCESS(f"Superadmin {email} creado correctamente."))
