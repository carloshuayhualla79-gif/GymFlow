"""Neutralización de fórmulas en exportes CSV (OWASP CSV Injection)."""
from decimal import Decimal

import pytest

from core.csv_export import csv_safe, safe_row


@pytest.mark.parametrize("value", [
    '=HYPERLINK("http://evil","x")',
    "+1+1",
    "-2+3",
    "@SUM(A1)",
    "\t=1+1",
    "\r=1+1",
    "  =1+1",
    "＝1+1",
])
def test_formula_values_are_neutralized(value):
    assert csv_safe(value) == f"'{value}"


@pytest.mark.parametrize("value", ["María", "García-López", "a=b", "juan@correo.com", "70707070", "", "   "])
def test_plain_text_is_unchanged(value):
    assert csv_safe(value) == value


@pytest.mark.parametrize("value", [Decimal("-80.00"), 5, None])
def test_non_text_values_are_unchanged(value):
    assert csv_safe(value) == value


def test_safe_row_applies_to_every_cell():
    assert safe_row(["=1+1", "Ana", Decimal("80.00")]) == ["'=1+1", "Ana", Decimal("80.00")]
