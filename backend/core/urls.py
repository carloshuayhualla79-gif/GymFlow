import os
import subprocess

from django.urls import path
from django.http import JsonResponse
from django.db import connection


def _get_commit():
    # En Render, el commit se expone como variable de entorno (el contenedor
    # desplegado no incluye el directorio .git, por eso `git` fallaría ahí).
    commit = os.environ.get("RENDER_GIT_COMMIT") or os.environ.get("GIT_COMMIT")
    if commit:
        return commit[:7]
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"], stderr=subprocess.DEVNULL
        ).decode().strip()
    except Exception:
        return "unknown"


def health_check(request):
    db_status = "ok"
    try:
        connection.ensure_connection()
    except Exception:
        db_status = "error"

    commit = _get_commit()
    overall = "ok" if db_status == "ok" else "error"
    return JsonResponse(
        {
            "status": overall,
            "version": "1.0.0",
            "commit": commit,
            "db": db_status,
        },
        status=200 if overall == "ok" else 503,
    )


urlpatterns = [
    path("", health_check, name="health-check"),
]
