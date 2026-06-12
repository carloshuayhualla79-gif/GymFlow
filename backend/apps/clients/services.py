from django.db import transaction

from .models import Client


@transaction.atomic
def generate_client_code(gym) -> str:
    """
    Genera código único por gym (ej. FITZN-0001).
    Usa select_for_update sobre la fila del gym para serializar
    requests concurrentes y evitar códigos duplicados.
    """
    from apps.gyms.models import Gym
    Gym.objects.select_for_update().get(pk=gym.pk)

    prefix = gym.slug.upper()[:6].replace("-", "")
    codes = Client.objects.filter(gym=gym).values_list("client_code", flat=True)
    max_n = 0
    for code in codes:
        try:
            n = int(str(code).split("-")[-1])
            max_n = max(max_n, n)
        except (ValueError, IndexError):
            pass
    return f"{prefix}-{max_n + 1:04d}"
