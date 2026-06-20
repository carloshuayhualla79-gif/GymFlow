from django.core.management.base import BaseCommand
from django.db.models import Count
from django.db.models.functions import Lower, Concat
from django.db.models import Value

from apps.clients.models import Client


class Command(BaseCommand):
    help = (
        "Diagnóstico de solo lectura: lista clientes con el mismo nombre "
        "completo dentro de un mismo gimnasio (posibles registros duplicados "
        "por reimportación de Excel). No modifica nada."
    )

    def handle(self, *args, **options):
        # Es un diagnóstico de solo lectura: si algo falla (dato inesperado en
        # producción, etc.) NO debe tumbar el build/deploy. Se reporta el
        # error y se sigue, en vez de propagar la excepción.
        try:
            self._run()
        except Exception as exc:
            self.stderr.write(self.style.ERROR(f"find_duplicate_clients falló (ignorado): {exc!r}"))

    def _run(self):
        qs = (
            Client.objects.filter(deleted_at__isnull=True)
            .annotate(full=Lower(Concat("first_name", Value(" "), "last_name")))
        )

        dupes = (
            qs.values("gym_id", "full")
            .annotate(n=Count("id"))
            .filter(n__gt=1)
            .order_by("gym_id", "-n")
        )

        total_groups = 0
        for row in dupes:
            total_groups += 1
            clients = Client.objects.filter(
                gym_id=row["gym_id"], deleted_at__isnull=True
            ).annotate(full=Lower(Concat("first_name", Value(" "), "last_name"))).filter(
                full=row["full"]
            ).order_by("created_at")

            self.stdout.write(
                self.style.WARNING(
                    f"\nGYM {row['gym_id']} — '{row['full']}' aparece {row['n']} veces:"
                )
            )
            for c in clients:
                mem_count = c.memberships.count()
                self.stdout.write(
                    f"  id={c.id}  doc={c.document_type}:{c.document_number}  "
                    f"codigo={c.client_code}  status={c.status}  "
                    f"creado={c.created_at:%Y-%m-%d %H:%M}  membresias={mem_count}"
                )

        if total_groups == 0:
            self.stdout.write(self.style.SUCCESS("No se encontraron nombres duplicados."))
        else:
            self.stdout.write(
                self.style.WARNING(f"\nTotal grupos con nombre duplicado: {total_groups}")
            )
