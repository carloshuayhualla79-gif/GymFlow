from django.core.management.base import BaseCommand
from django.db.models import Count

from apps.memberships.models import Membership


class Command(BaseCommand):
    help = (
        "Limpia membresías duplicadas: si un cliente tiene varias activas/"
        "congeladas, conserva la de fecha de fin más lejana y marca el resto "
        "como vencidas. Corrige datos antiguos creados antes de la regla de "
        "una sola membresía vigente por cliente."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Solo muestra qué se cambiaría, sin tocar la base de datos.",
        )

    def handle(self, *args, **options):
        # Es una limpieza de datos, no algo esencial para que la app funcione:
        # si falla, se reporta y se sigue, en vez de tumbar el deploy.
        try:
            self._run(options["dry_run"])
        except Exception as exc:
            self.stderr.write(self.style.ERROR(f"dedupe_active_memberships falló (ignorado): {exc!r}"))

    def _run(self, dry_run):
        live = (Membership.Status.ACTIVE, Membership.Status.FROZEN)

        # Clientes con más de una membresía vigente.
        dupes = (
            Membership.objects.filter(status__in=live)
            .values("client_id")
            .annotate(n=Count("id"))
            .filter(n__gt=1)
        )

        total_clients = 0
        total_expired = 0
        for row in dupes:
            client_id = row["client_id"]
            memberships = list(
                Membership.objects.filter(client_id=client_id, status__in=live)
                .order_by("-end_date", "-created_at")
            )
            keep = memberships[0]
            to_expire = memberships[1:]
            total_clients += 1
            self.stdout.write(
                f"Cliente {client_id}: conservo {keep.id} (vence {keep.end_date}), "
                f"vencen {len(to_expire)}."
            )
            if not dry_run:
                for m in to_expire:
                    m.status = Membership.Status.EXPIRED
                    m.frozen_at = None
                    m.save(update_fields=["status", "frozen_at", "updated_at"])
            total_expired += len(to_expire)

        prefix = "[dry-run] " if dry_run else ""
        self.stdout.write(
            self.style.SUCCESS(
                f"{prefix}{total_clients} cliente(s) con duplicados, "
                f"{total_expired} membresía(s) marcadas como vencidas."
            )
        )
