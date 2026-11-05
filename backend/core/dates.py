"""Límites de un día local como datetimes.

Filtrar con `campo__date` convierte la columna en cada fila, y eso impide usar un
índice sobre ella. Comparar contra estos límites da el mismo resultado y sí lo usa.
"""
from datetime import datetime, time, timedelta

from django.utils import timezone


def local_day_start(day):
    """Inicio del día en la zona horaria actual (límite inferior inclusivo)."""
    return timezone.make_aware(datetime.combine(day, time.min))


def local_day_end(day):
    """Inicio del día siguiente (límite superior exclusivo)."""
    return local_day_start(day + timedelta(days=1))
