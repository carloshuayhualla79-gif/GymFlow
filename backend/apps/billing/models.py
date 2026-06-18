import uuid
from datetime import timedelta

from django.db import models
from django.utils import timezone


class SubscriptionPlan(models.Model):
    """
    Plan SaaS que paga el GIMNASIO a la plataforma.

    OJO: no confundir con `memberships.MembershipPlan`, que es el plan que el
    socio le paga al gimnasio. Este es el cobro de GymFlow al gimnasio.
    MVP: tarifa plana mensual por gimnasio (socios ilimitados).
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.SlugField(max_length=50, unique=True)
    name = models.CharField(max_length=100)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default="PEN")
    interval = models.CharField(max_length=10, default="month")  # month / year
    is_active = models.BooleanField(default=True)
    # ID del plan en Culqi (para suscripción recurrente nativa, opcional)
    culqi_plan_id = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "subscription_plans"
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.name} ({self.currency} {self.price}/{self.interval})"


class Subscription(models.Model):
    """Suscripción de un gimnasio a la plataforma. Una por gimnasio."""

    class Status(models.TextChoices):
        TRIALING = "trialing", "En prueba"
        ACTIVE = "active", "Activa"
        PAST_DUE = "past_due", "Pago pendiente"
        CANCELED = "canceled", "Cancelada"

    # Días de gracia tras vencer antes de bloquear el acceso operativo.
    GRACE_DAYS = 3

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    gym = models.OneToOneField(
        "gyms.Gym", on_delete=models.CASCADE, related_name="subscription"
    )
    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="subscriptions",
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.TRIALING
    )
    trial_ends_at = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True)
    canceled_at = models.DateTimeField(null=True, blank=True)

    # Datos de Culqi
    culqi_customer_id = models.CharField(max_length=100, blank=True)
    culqi_subscription_id = models.CharField(max_length=100, blank=True)
    card_brand = models.CharField(max_length=30, blank=True)
    card_last4 = models.CharField(max_length=4, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "subscriptions"

    def __str__(self):
        return f"{self.gym.name} — {self.get_status_display()}"

    # ── Estado real (sin depender de un cron) ──────────────────────────────────

    @property
    def effective_status(self):
        """
        Calcula el estado considerando expiración de trial/periodo. Así un trial
        vencido se comporta como `past_due` aunque el cron no haya corrido aún.
        El comando `sync_subscriptions` solo persiste estos cambios.
        """
        now = timezone.now()
        if self.status == self.Status.CANCELED:
            return self.Status.CANCELED
        if self.status == self.Status.TRIALING:
            if self.trial_ends_at and now > self.trial_ends_at:
                return self.Status.PAST_DUE
            return self.Status.TRIALING
        if self.status == self.Status.ACTIVE:
            if self.current_period_end and now > self.current_period_end:
                return self.Status.PAST_DUE
            return self.Status.ACTIVE
        return self.Status.PAST_DUE

    @property
    def _expiry_ref(self):
        if self.status == self.Status.TRIALING:
            return self.trial_ends_at
        return self.current_period_end or self.trial_ends_at

    @property
    def is_usable(self):
        """¿El gimnasio puede operar (no bloqueado por cobro)?"""
        st = self.effective_status
        if st in (self.Status.TRIALING, self.Status.ACTIVE):
            return True
        if st == self.Status.PAST_DUE and self._expiry_ref:
            return timezone.now() <= self._expiry_ref + timedelta(days=self.GRACE_DAYS)
        return False

    @property
    def days_remaining(self):
        """Días que quedan de trial o del periodo pagado (None si no aplica)."""
        st = self.effective_status
        ref = self.trial_ends_at if st == self.Status.TRIALING else self.current_period_end
        if not ref:
            return None
        return max(0, (ref - timezone.now()).days)
