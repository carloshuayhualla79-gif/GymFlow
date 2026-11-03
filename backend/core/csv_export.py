"""Utilidades para exportar CSV que se abren en Excel."""

# Incluye variantes de ancho completo, que algunas hojas de cálculo normalizan.
_FORMULA_PREFIXES = ("=", "+", "-", "@", "＝", "＋", "－", "＠")
_CONTROL_PREFIXES = ("\t", "\r")


def csv_safe(value):
    """Evita que un texto se ejecute como fórmula al abrir el CSV (OWASP CSV Injection).

    Antepone un apóstrofo a los textos peligrosos. Los valores que no son texto,
    como los montos, no los escribe el usuario y se devuelven intactos.
    """
    if not isinstance(value, str):
        return value
    if value.startswith(_CONTROL_PREFIXES) or value.lstrip().startswith(_FORMULA_PREFIXES):
        return f"'{value}"
    return value


def safe_row(row):
    """Aplica csv_safe a todas las celdas de una fila."""
    return [csv_safe(cell) for cell in row]
