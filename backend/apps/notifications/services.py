# Lógica de negocio de la app notifications
import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils.html import strip_tags

logger = logging.getLogger(__name__)


def send_admin_welcome_email(admin, gym):
    """
    Envía al nuevo administrador un correo de confirmación de que su cuenta
    quedó activa, con su email de acceso y un enlace para entrar.

    No incluye la contraseña (se entrega aparte por seguridad). Devuelve True si
    el correo se entregó al backend de email; lanza excepción si el envío falla,
    para que el llamador decida cómo manejarlo.
    """
    if not admin.email:
        return False

    context = {
        "admin_name": admin.first_name,
        "gym_name": gym.name,
        "login_email": admin.email,
        "login_url": f"{settings.FRONTEND_URL.rstrip('/')}/login",
    }

    html_body = render_to_string("emails/admin_welcome.html", context)
    text_body = strip_tags(html_body)
    subject = f"Bienvenido a GymFlow — {gym.name}"

    msg = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[admin.email],
    )
    msg.attach_alternative(html_body, "text/html")
    msg.send()

    backend = getattr(settings, "EMAIL_BACKEND", "")
    if "console" in backend or "dummy" in backend:
        logger.warning(
            "EMAIL_BACKEND='%s': el correo de bienvenida para %s se imprimió pero "
            "NO se entregó realmente. Configura SMTP para envío real.",
            backend,
            admin.email,
        )
    else:
        logger.info("Correo de bienvenida enviado al admin %s (gym %s)", admin.email, gym.name)
    return True
