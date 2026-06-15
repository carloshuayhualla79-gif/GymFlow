from rest_framework.exceptions import ValidationError


def resolve_gym_id(request):
    """
    Extrae gym_id del JWT. Para superadmin que no tiene gym en el token,
    acepta el valor de query_params o body — pero SOLO para superadmin.
    """
    gym_id = request.auth.get("gym_id") if request.auth else None
    if gym_id:
        return gym_id

    user = getattr(request, "user", None)
    if user and user.role == "superadmin":
        return (
            request.query_params.get("gym_id")
            or request.data.get("gym_id")
        )
    return None


class GymScopedMixin:
    """
    ViewSet mixin que inyecta automáticamente gym_id desde el JWT
    en todos los querysets y operaciones de escritura.

    Garantiza aislamiento multi-tenant por convención sin requerir
    que cada ViewSet implemente la restricción manualmente.
    """

    def _has_soft_delete(self, qs):
        return hasattr(qs.model, "deleted_at")

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        soft = self._has_soft_delete(qs)

        if user.role == "superadmin":
            # El superadmin debe "entrar" a un gym (gym_id en la query) para ver
            # sus datos. Sin gym seleccionado NO se mezclan datos de todos los
            # gimnasios: un endpoint con scope de gym devuelve vacío (aislamiento
            # multi-tenant garantizado en el backend, sin depender del frontend).
            gym_id = resolve_gym_id(self.request)
            if gym_id:
                return (
                    qs.filter(gym_id=gym_id, deleted_at__isnull=True)
                    if soft
                    else qs.filter(gym_id=gym_id)
                )
            return qs.none()

        gym_id = resolve_gym_id(self.request)
        if gym_id:
            return (
                qs.filter(gym_id=gym_id, deleted_at__isnull=True)
                if soft
                else qs.filter(gym_id=gym_id)
            )
        return qs.none()

    def perform_create(self, serializer):
        gym_id = resolve_gym_id(self.request)
        if not gym_id:
            raise ValidationError({"gym_id": "Se requiere gym_id."})
        serializer.save(gym_id=gym_id)

    def perform_update(self, serializer):
        serializer.save()
