from django.contrib.postgres.operations import UnaccentExtension
from django.db import migrations


class Migration(migrations.Migration):
    """
    Habilita la extensión `unaccent` de Postgres para que la búsqueda de
    clientes por nombre ignore tildes (ej. buscar "Garcia" encuentra "García").
    """

    dependencies = [
        ("clients", "0002_unique_gym_client_code"),
    ]

    operations = [
        UnaccentExtension(),
    ]
