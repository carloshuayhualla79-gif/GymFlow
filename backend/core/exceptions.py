from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)

    if response is not None:
        response.data = {
            "error": True,
            "status_code": response.status_code,
            "detail": response.data,
        }

    return response


class GymAccessDenied(Exception):
    """Se lanza cuando un recurso no pertenece al gym del usuario autenticado."""
    pass


class BusinessRuleViolation(Exception):
    """Error de regla de negocio (ej: membresía ya activa, cupo lleno)."""

    def __init__(self, message: str, code: str = "business_rule_violation"):
        self.message = message
        self.code = code
        super().__init__(message)
