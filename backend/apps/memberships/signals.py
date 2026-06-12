from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import Membership


@receiver(post_save, sender=Membership)
def sync_client_status(sender, instance, **kwargs):
    client = instance.client
    has_active = Membership.objects.filter(
        client=client,
        status=Membership.Status.ACTIVE,
    ).exists()

    from apps.clients.models import Client
    new_status = Client.Status.ACTIVE if has_active else Client.Status.INACTIVE
    if client.status != new_status:
        client.status = new_status
        client.save(update_fields=["status"])
