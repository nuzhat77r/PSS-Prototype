"""Decimal money helpers: 2 dp intermediates, per-currency final rounding (D3), conversion through BDT (D2)."""

from decimal import ROUND_DOWN, ROUND_HALF_UP, ROUND_UP, Decimal
from typing import Any

ZERO = Decimal(0)
CENT = Decimal("0.01")
MODES = {"HALF_UP": ROUND_HALF_UP, "UP": ROUND_UP, "DOWN": ROUND_DOWN}


def D(v: Any) -> Decimal:  # noqa: N802
    if v is None:
        return ZERO
    if isinstance(v, Decimal):
        return v
    if isinstance(v, float):
        return Decimal(repr(v))
    return Decimal(v)


def q2(x: Decimal) -> Decimal:
    """An intermediate amount: 2 dp, HALF_UP."""
    return x.quantize(CENT, ROUND_HALF_UP)


def round_unit(x: Decimal, unit: Decimal, mode: str = "HALF_UP", decimals: int = 2) -> Decimal:
    """A final amount: to the currency's rounding unit (BDT 1, USD 0.01…)."""
    unit = unit if unit and unit > 0 else CENT
    v = (x / unit).quantize(Decimal(1), MODES.get(mode, ROUND_HALF_UP)) * unit
    return v.quantize(Decimal(1).scaleb(-decimals)) if decimals >= 0 else v


def round10(x: Decimal) -> Decimal:
    """DUMMY_V1's `Math.round(n / 10) * 10`."""
    return (x / 10).quantize(Decimal(1), ROUND_HALF_UP) * 10


def num(x: Decimal | None) -> float | None:
    """JSON number for an amount."""
    return None if x is None else float(x)
