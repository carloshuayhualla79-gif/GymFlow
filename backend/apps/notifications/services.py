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

    _warn_if_not_delivered(admin.email)
    return True


def send_password_reset_email(user, reset_url):
    """
    Envía el enlace para restablecer la contraseña. `reset_url` apunta a la
    página del frontend con el uid + token. Lanza excepción si el envío falla.
    """
    if not user.email:
        return False

    context = {
        "name": user.first_name,
        "reset_url": reset_url,
    }
    html_body = render_to_string("emails/password_reset.html", context)
    text_body = strip_tags(html_body)

    msg = EmailMultiAlternatives(
        subject="Restablece tu contraseña — GymFlow",
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    msg.attach_alternative(html_body, "text/html")
    msg.send()

    _warn_if_not_delivered(user.email)
    return True


def _warn_if_not_delivered(email):
    """Avisa en logs si el backend de correo es de consola (no entrega real)."""
    backend = getattr(settings, "EMAIL_BACKEND", "")
    if "console" in backend or "dummy" in backend:
        logger.warning(
            "EMAIL_BACKEND='%s': el correo para %s se imprimió pero NO se entregó "
            "realmente. Configura un proveedor (Brevo) para envío real.",
            backend,
            email,
        )
    else:
        logger.info("Correo enviado a %s", email)
