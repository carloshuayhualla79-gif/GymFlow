from .models import Client


def generate_client_code(gym) -> str:
    """
    Genera código único por gym (ej. FITZN-0001).
    Usa select_for_update sobre la fila del gym para serializar requests
    concurrentes y evitar códigos duplicados. El caller DEBE envolver esta
    llamada y la creación del Client en el mismo `transaction.atomic()`:
    el lock se libera al hacer commit, así que si el Client se crea fuera
    de ese bloque, dos requests concurrentes podrían calcular el mismo código
    antes de que ninguno haya insertado su fila.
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
