"""La caché de producción debe compartirse entre los workers de gunicorn."""
import importlib

import pytest
from django.core.cache.backends.db import DatabaseCache
from django.core.management import call_command
from django.test import override_settings

from apps.dashboard.services import DashboardService

pytestmark = pytest.mark.django_db


@pytest.fixture
def production_caches(monkeypatch):
    # Evita que importar los settings active Sentry con un DSN de un .env local.
    monkeypatch.setenv("SENTRY_DSN", "")
    return importlib.import_module("config.settings.production").CACHES


def test_production_uses_a_cache_shared_between_processes(production_caches):
    assert production_caches["default"]["BACKEND"].endswith("DatabaseCache")


def test_dashboard_invalidation_reaches_other_workers(production_caches, gym_a):
    config = production_caches["default"]
    key = f"dashboard_stats_{gym_a.id}"

    with override_settings(CACHES=production_caches):
        call_command("createcachetable", verbosity=0)
        other_worker = DatabaseCache(config["LOCATION"], config)

        DashboardService.get_stats(gym_a.id)
        assert other_worker.get(key) is not None

        DashboardService.invalidate_cache(gym_a.id)
        assert other_worker.get(key) is None
