"""Los límites de día deben respetar la zona horaria local (America/Lima, UTC-5)."""
from datetime import date, datetime, timezone as dt_timezone

from core.dates import local_day_end, local_day_start


def test_local_day_start_is_lima_midnight():
    assert local_day_start(date(2026, 3, 15)) == datetime(2026, 3, 15, 5, 0, tzinfo=dt_timezone.utc)


def test_local_day_end_is_next_lima_midnight():
    assert local_day_end(date(2026, 3, 15)) == datetime(2026, 3, 16, 5, 0, tzinfo=dt_timezone.utc)
