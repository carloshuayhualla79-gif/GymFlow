from datetime import date, timedelta
from decimal import Decimal

from django.core.cache import cache
from django.db.models import Sum, Count
from django.db.models.functions import TruncDate, TruncMonth
from django.utils import timezone

from apps.clients.models import Client
from apps.memberships.models import Membership
from apps.payments.models import Payment
from apps.attendance.models import Attendance
from apps.gyms.models import Gym
from core.dates import local_day_end, local_day_start

MONTH_NAMES_ES = [
    "", "Ene", "Feb", "Mar", "Abr", "May", "Jun",
    "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
]

DAY_NAMES_ES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]


def _empty_attendance_week(today):
    week_start = today - timedelta(days=6)
    return [
        {
            "date": (week_start + timedelta(days=i)).isoformat(),
            "label": DAY_NAMES_ES[(week_start + timedelta(days=i)).weekday()],
            "count": 0,
        }
        for i in range(7)
    ]


class DashboardService:

    @staticmethod
    def invalidate_cache(gym_id):
        """Limpia el caché de stats/alertas de un gym (ej. tras borrar clientes)."""
        cache.delete(f"dashboard_stats_{gym_id}")
        cache.delete(f"dashboard_alerts_{gym_id}")

    @staticmethod
    def empty_stats():
        """Stats en cero para un superadmin sin gimnasio seleccionado."""
        today = timezone.localdate()
        monthly_revenue = []
        for i in range(5, -1, -1):
            year = today.year
            month = today.month - i
            while month <= 0:
                month += 12
                year -= 1
            monthly_revenue.append({
                "month": f"{year}-{month:02d}",
                "label": MONTH_NAMES_ES[month],
                "amount": "0.00",
            })
        return {
            "active_clients": 0,
            "revenue_this_month": "0.00",
            "revenue_last_month": "0.00",
            "checkins_today": 0,
            "expiring_soon_count": 0,
            "payments_today": "0.00",
            "new_clients_this_month": 0,
            "monthly_revenue": monthly_revenue,
            "attendance_week": _empty_attendance_week(today),
            "revenue_by_plan": [],
        }

    @staticmethod
    def get_stats(gym_id):
        cache_key = f"dashboard_stats_{gym_id}"
        cached = cache.get(cache_key)
        if cached is not None:
            return cached

        today = timezone.localdate()
        first_day_this_month = today.replace(day=1)
        first_day_last_month = (first_day_this_month - timedelta(days=1)).replace(day=1)
        expiry_cutoff = today + timedelta(days=7)
        today_start = local_day_start(today)
        today_end = local_day_end(today)
        month_start = local_day_start(first_day_this_month)

        active_clients = Client.objects.filter(
            gym_id=gym_id, status=Client.Status.ACTIVE, deleted_at__isnull=True
        ).count()

        revenue_this_month = (
            Payment.objects.filter(
                gym_id=gym_id,
                status=Payment.Status.COMPLETED,
                created_at__gte=month_start,
            ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        )

        revenue_last_month = (
            Payment.objects.filter(
                gym_id=gym_id,
                status=Payment.Status.COMPLETED,
                created_at__gte=local_day_start(first_day_last_month),
                created_at__lt=month_start,
            ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        )

        checkins_today = Attendance.objects.filter(
            gym_id=gym_id, check_in_time__gte=today_start, check_in_time__lt=today_end
        ).count()

        expiring_soon_count = (
            Membership.objects.filter(
                gym_id=gym_id,
                status=Membership.Status.ACTIVE,
                end_date__gte=today,
                end_date__lte=expiry_cutoff,
                client__deleted_at__isnull=True,
            )
            .values("client_id")
            .distinct()
            .count()  # clientes distintos, no membresías (evita duplicados)
        )

        payments_today = (
            Payment.objects.filter(
                gym_id=gym_id,
                status=Payment.Status.COMPLETED,
                created_at__gte=today_start,
                created_at__lt=today_end,
            ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        )

        # Crecimiento: socios registrados en el mes en curso.
        new_clients_this_month = Client.objects.filter(
            gym_id=gym_id,
            deleted_at__isnull=True,
            created_at__date__gte=first_day_this_month,
        ).count()

        # Serie de 6 meses en UNA query (antes: 1 query por mes).
        series_year = today.year
        series_month = today.month - 5
        while series_month <= 0:
            series_month += 12
            series_year -= 1
        series_start = date(series_year, series_month, 1)

        month_rows = (
            Payment.objects.filter(
                gym_id=gym_id,
                status=Payment.Status.COMPLETED,
                created_at__gte=local_day_start(series_start),
            )
            .annotate(m=TruncMonth("created_at"))
            .values("m")
            .annotate(total=Sum("amount"))
        )
        totals_by_month = {}
        for row in month_rows:
            local_m = timezone.localtime(row["m"])
            totals_by_month[(local_m.year, local_m.month)] = row["total"]

        monthly_revenue = []
        for i in range(5, -1, -1):
            year = today.year
            month = today.month - i
            while month <= 0:
                month += 12
                year -= 1
            total = totals_by_month.get((year, month)) or Decimal("0.00")
            monthly_revenue.append({
                "month": f"{year}-{month:02d}",
                "label": MONTH_NAMES_ES[month],
                "amount": str(total),
            })

        # Asistencia de los últimos 7 días (hoy incluido): muestra qué días
        # se usa el gimnasio y cuáles flojean.
        week_start = today - timedelta(days=6)
        day_rows = (
            Attendance.objects.filter(
                gym_id=gym_id, check_in_time__gte=local_day_start(week_start)
            )
            .annotate(day=TruncDate("check_in_time"))
            .values("day")
            .annotate(count=Count("id"))
        )
        counts_by_day = {row["day"]: row["count"] for row in day_rows}
        attendance_week = []
        for i in range(7):
            d = week_start + timedelta(days=i)
            attendance_week.append({
                "date": d.isoformat(),
                "label": DAY_NAMES_ES[d.weekday()],
                "count": counts_by_day.get(d, 0),
            })

        # Qué producto sostiene el negocio: top de planes por ingresos del mes.
        plan_rows = (
            Payment.objects.filter(
                gym_id=gym_id,
                status=Payment.Status.COMPLETED,
                created_at__gte=month_start,
            )
            .values("membership__plan__name")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("-total")[:5]
        )
        revenue_by_plan = [
            {
                "plan": row["membership__plan__name"] or "Sin plan",
                "total": str(row["total"] or Decimal("0.00")),
                "count": row["count"],
            }
            for row in plan_rows
        ]

        result = {
            "active_clients": active_clients,
            "revenue_this_month": str(revenue_this_month),
            "revenue_last_month": str(revenue_last_month),
            "checkins_today": checkins_today,
            "expiring_soon_count": expiring_soon_count,
            "payments_today": str(payments_today),
            "new_clients_this_month": new_clients_this_month,
            "monthly_revenue": monthly_revenue,
            "attendance_week": attendance_week,
            "revenue_by_plan": revenue_by_plan,
        }

        cache.set(cache_key, result, timeout=60)
        return result

    METHOD_LABELS = {
        "cash": "Efectivo",
        "card": "Tarjeta",
        "transfer": "Transferencia",
        "yape": "Yape",
        "plin": "Plin",
        "other": "Otro",
    }

    @staticmethod
    def get_platform_stats():
        """Totales de TODA la plataforma (para el superadmin, sin gym propio).

        Cacheado 60 s como el resto del dashboard: agrega sobre todas las
        tablas sin filtro de gym, la query más pesada de esta vista.
        """
        cache_key = "dashboard_platform_stats"
        cached = cache.get(cache_key)
        if cached is not None:
            return cached

        today = timezone.localdate()
        first_day_this_month = today.replace(day=1)

        total_gyms = Gym.objects.count()
        active_gyms = Gym.objects.filter(status="active").count()

        total_clients = Client.objects.filter(
            status=Client.Status.ACTIVE, deleted_at__isnull=True
        ).count()

        revenue_this_month = (
            Payment.objects.filter(
                status=Payment.Status.COMPLETED,
                created_at__date__gte=first_day_this_month,
            ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
        )

        checkins_today = Attendance.objects.filter(check_in_time__date=today).count()

        result = {
            "total_gyms": total_gyms,
            "active_gyms": active_gyms,
            "total_clients": total_clients,
            "revenue_this_month": str(revenue_this_month),
            "checkins_today": checkins_today,
        }
        cache.set(cache_key, result, timeout=60)
        return result

    @staticmethod
    def get_cash_report(gym_id, day):
        """Corte de caja de un día: total e ítems agrupados por método de pago."""
        payments = Payment.objects.filter(
            gym_id=gym_id,
            status=Payment.Status.COMPLETED,
            created_at__gte=local_day_start(day),
            created_at__lt=local_day_end(day),
        )

        agg = (
            payments.values("method")
            .annotate(total=Sum("amount"), count=Count("id"))
            .order_by("-total")
        )
        by_method = [
            {
                "method": row["method"],
                "label": DashboardService.METHOD_LABELS.get(row["method"], row["method"]),
                "total": str(row["total"] or Decimal("0.00")),
                "count": row["count"],
            }
            for row in agg
        ]

        totals = payments.aggregate(total=Sum("amount"), count=Count("id"))
        return {
            "date": day.isoformat(),
            "total": str(totals["total"] or Decimal("0.00")),
            "count": totals["count"] or 0,
            "by_method": by_method,
        }

    @staticmethod
    def get_alerts(gym_id):
        cache_key = f"dashboard_alerts_{gym_id}"
        cached = cache.get(cache_key)
        if cached is not None:
            return cached

        today = timezone.localdate()
        tomorrow = today + timedelta(days=1)
        week_out = today + timedelta(days=7)
        at_risk_cutoff = today - timedelta(days=14)

        alerts = []
        # Un cliente con varias membresías solo debe generar UNA alerta de
        # vencimiento (la más próxima). Lo recorremos ordenado por end_date y
        # nos quedamos con la primera membresía de cada cliente.
        seen_clients = set()

        # HIGH: expiring today or tomorrow
        urgent = Membership.objects.filter(
            gym_id=gym_id,
            status=Membership.Status.ACTIVE,
            end_date__gte=today,
            end_date__lte=tomorrow,
            client__deleted_at__isnull=True,
        ).select_related("client").order_by("end_date")

        for m in urgent:
            if m.client_id in seen_clients:
                continue
            seen_clients.add(m.client_id)
            days_left = (m.end_date - today).days
            label = "hoy" if days_left == 0 else "mañana"
            alerts.append({
                "type": "expiring_urgent",
                "message": f"Membresía de {m.client.first_name} {m.client.last_name} vence {label}",
                "client_id": str(m.client.id),
                "priority": "high",
            })

        # MEDIUM: expiring in 2–7 days
        soon = Membership.objects.filter(
            gym_id=gym_id,
            status=Membership.Status.ACTIVE,
            end_date__gt=tomorrow,
            end_date__lte=week_out,
            client__deleted_at__isnull=True,
        ).select_related("client").order_by("end_date")

        for m in soon:
            if m.client_id in seen_clients:
                continue
            seen_clients.add(m.client_id)
            days_left = (m.end_date - today).days
            alerts.append({
                "type": "expiring_soon",
                "message": f"Membresía de {m.client.first_name} {m.client.last_name} vence en {days_left} días",
                "client_id": str(m.client.id),
                "priority": "medium",
            })

        # LOW: active clients with no check-in in 14 days. Solo aplica a quien
        # alguna vez vino — un cliente recién creado sin ningún check-in
        # todavía no está "en riesgo" de abandono.
        ever_checked_in_ids = (
            Attendance.objects.filter(gym_id=gym_id)
            .values_list("client_id", flat=True)
            .distinct()
        )
        checked_in_ids = (
            Attendance.objects.filter(gym_id=gym_id, check_in_time__gte=local_day_start(at_risk_cutoff))
            .values_list("client_id", flat=True)
            .distinct()
        )
        at_risk = Client.objects.filter(
            gym_id=gym_id,
            status=Client.Status.ACTIVE,
            deleted_at__isnull=True,
            id__in=ever_checked_in_ids,
        ).exclude(id__in=checked_in_ids)

        for c in at_risk:
            alerts.append({
                "type": "at_risk",
                "message": f"{c.first_name} {c.last_name} no ha asistido en más de 14 días",
                "client_id": str(c.id),
                "priority": "low",
            })

        cache.set(cache_key, alerts, timeout=60)
        return alerts
