import logging
from datetime import timedelta

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.core.management.base import BaseCommand
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.html import strip_tags

from apps.gyms.models import Gym
from apps.memberships.models import Membership
from apps.users.models import User

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = (
        "Envía a cada admin un email con las membresías que vencen en los "
        "próximos 7 días. En desarrollo los emails van a consola."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--days",
            type=int,
            default=7,
            help="Ventana de días hacia adelante (default: 7).",
        )
        parser.add_argument(
            "--gym-id",
            type=str,
            default=None,
            help="Limitar a un gimnasio específico (UUID).",
        )

    def handle(self, *args, **options):
        days = options["days"]
        gym_id = options["gym_id"]

        today = timezone.localdate()
        cutoff = today + timedelta(days=days)

        gyms = Gym.objects.filter(status=Gym.Status.ACTIVE)
        if gym_id:
            gyms = gyms.filter(id=gym_id)

        total_emails = 0
        total_gyms = 0

        for gym in gyms:
            memberships = (
                Membership.objects.filter(
                    gym_id=gym.id,
                    status=Membership.Status.ACTIVE,
                    end_date__range=(today, cutoff),
                )
                .select_related("client", "plan")
                .order_by("end_date")
            )

            if not memberships.exists():
                continue

            items = [
                {
                    "client_name": f"{m.client.first_name} {m.client.last_name}",
                    "client_code": m.client.client_code,
                    "plan_name": m.plan.name if m.plan else None,
                    "days_remaining": max((m.end_date - today).days, 0),
                }
                for m in memberships
            ]

            admins = User.objects.filter(
                gym_id=gym.id,
                role=User.Role.ADMIN,
                is_active=True,
                deleted_at__isnull=True,
            ).exclude(email="")

            recipients = [a.email for a in admins]
            if settings.ADMIN_EMAIL and settings.ADMIN_EMAIL not in recipients:
                recipients.append(settings.ADMIN_EMAIL)

            if not recipients:
                self.stdout.write(
                    self.style.WARNING(
                        f"[{gym.name}] {len(items)} por vencer, pero no hay admins con email. Omitido."
                    )
                )
                continue

            admin_name = admins[0].first_name if admins else ""
            context = {
                "gym_name": gym.name,
                "admin_name": admin_name,
                "count": len(items),
                "items": items,
                "dashboard_url": settings.FRONTEND_URL,
            }

            html_body = render_to_string("emails/expiry_alert.html", context)
            text_body = strip_tags(html_body)
            subject = f"{len(items)} membresía(s) por vencer — {gym.name}"

            msg = EmailMultiAlternatives(
                subject=subject,
                body=text_body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=recipients,
            )
            msg.attach_alternative(html_body, "text/html")
            try:
                msg.send()
            except Exception:
                # Un gym con el correo mal configurado no debe tumbar el cron
                # ni impedir que se procesen los demás gimnasios.
                logger.exception(
                    "No se pudo enviar la alerta de vencimiento para %s", gym.name
                )
                self.stdout.write(
                    self.style.ERROR(f"[{gym.name}] Falló el envío del correo, se omite.")
                )
                continue

            total_emails += 1
            total_gyms += 1
            self.stdout.write(
                f"[{gym.name}] {len(items)} por vencer -> enviado a {', '.join(recipients)}"
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Listo. {total_emails} email(s) enviado(s) para {total_gyms} gimnasio(s)."
            )
        )
