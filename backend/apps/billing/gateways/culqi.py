"""
Adaptador de Culqi (https://docs.culqi.com).

Diseño: el resto de la app habla con esta interfaz, no con Culqi directamente.
Si no hay `CULQI_SECRET_KEY` configurada, el adaptador entra en MODO PRUEBA y
simula un cobro exitoso — así el flujo completo (UI, gating, activación) funciona
en local/demo sin credenciales. Cuando cargues las llaves reales, el mismo código
ejecuta los cobros de verdad sin cambiar nada más.

Flujo MVP: el frontend tokeniza la tarjeta con Culqi.js (clave pública) y manda
el `token` al backend; aquí creamos cliente + cobramos el primer periodo. La
renovación mensual se maneja por webhook/cron en una iteración posterior.
"""
import logging

from django.conf import settings

logger = logging.getLogger(__name__)

CULQI_API = "https://api.culqi.com/v2"


class CulqiError(Exception):
    """Error de comunicación o de negocio con Culqi (cobro rechazado, etc.)."""


class CulqiGateway:
    def __init__(self):
        self.secret = getattr(settings, "CULQI_SECRET_KEY", "") or ""
        # Sin llave secreta → modo simulado (demo/local).
        self.test_mode = not self.secret

    def _headers(self):
        return {
            "Authorization": f"Bearer {self.secret}",
            "Content-Type": "application/json",
        }

    def charge_first_period(self, *, token, email, plan):
        """
        Cobra el primer periodo de la suscripción.
        Devuelve dict con: customer_id, subscription_id, card_brand, card_last4.
        Lanza CulqiError si el cobro es rechazado.
        """
        if self.test_mode:
            logger.warning("Culqi en MODO PRUEBA: cobro simulado para %s", email)
            return {
                "customer_id": "cus_test_demo",
                "subscription_id": "chr_test_demo",
                "card_brand": "Visa",
                "card_last4": "4242",
                "test_mode": True,
            }

        # Import perezoso: solo el cobro real necesita `requests`; así la app
        # arranca aunque la librería no esté (el modo prueba no la usa).
        import requests

        amount_cents = int(round(float(plan.price) * 100))
        try:
            # 1) Crear/registrar cliente
            cus = requests.post(
                f"{CULQI_API}/customers",
                json={"email": email, "first_name": "Gimnasio", "last_name": "GymFlow"},
                headers=self._headers(),
                timeout=20,
            )
            customer_id = cus.json().get("id", "") if cus.ok else ""

            # 2) Cobrar el primer periodo con el token de la tarjeta
            charge = requests.post(
                f"{CULQI_API}/charges",
                json={
                    "amount": amount_cents,
                    "currency_code": plan.currency,
                    "email": email,
                    "source_id": token,
                    "description": f"GymFlow — {plan.name}",
                },
                headers=self._headers(),
                timeout=20,
            )
            body = charge.json()
            if not charge.ok:
                msg = body.get("user_message") or body.get("merchant_message") or "Cobro rechazado."
                raise CulqiError(msg)

            source = body.get("source", {}) or {}
            card_info = source.get("iin", {}) or {}
            return {
                "customer_id": customer_id,
                "subscription_id": body.get("id", ""),
                "card_brand": card_info.get("card_brand", ""),
                "card_last4": source.get("last_four", ""),
                "test_mode": False,
            }
        except requests.RequestException as exc:
            logger.exception("Error de red al cobrar en Culqi")
            raise CulqiError("No se pudo contactar con la pasarela de pago.") from exc
