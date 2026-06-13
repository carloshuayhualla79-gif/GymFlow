from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

User = get_user_model()


class Command(BaseCommand):
    help = "Create default superadmin if it does not exist"

    def handle(self, *args, **kwargs):
        email = "admin@gymflow.app"
        password = "Admin1234!"

        if User.objects.filter(email=email).exists():
            self.stdout.write(f"Superadmin {email} already exists, skipping.")
            return

        User.objects.create_superuser(
            email=email,
            password=password,
        )
        self.stdout.write(self.style.SUCCESS(f"Superadmin {email} created successfully."))
