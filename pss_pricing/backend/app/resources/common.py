"""Shared input types and validation helpers for master-data resources."""

import re
from datetime import date
from typing import Annotated, Any

from pydantic import AfterValidator, BeforeValidator, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud import Errors
from app.inventory import get_inventory
from app.models import ExchangeRate, PassengerType

CHANNELS = ("BO", "WEB", "AGENCY", "GDS")
CHANNEL_ALIASES = {"FO": "WEB", "FRONT_OFFICE": "WEB", "MOBILE": "WEB", "IBE": "WEB", "BACK_OFFICE": "BO", "EXTRANET": "AGENCY", "AIRPORT_COUNTER": "BO"}


def _upper(v: Any) -> Any:
    return v.strip().upper() if isinstance(v, str) else v


def _upper_list(v: Any) -> Any:
    if isinstance(v, str):
        v = [p for p in re.split(r"[,\s]+", v) if p]
    return [x.strip().upper() for x in v if isinstance(x, str) and x.strip()] if isinstance(v, list) else v


def _channel(v: Any) -> Any:
    v = _upper(v)
    return CHANNEL_ALIASES.get(v, v)


def _channels(v: Any) -> Any:
    v = _upper_list(v)
    return [CHANNEL_ALIASES.get(x, x) for x in v] if isinstance(v, list) else v


def _check_channels(v: list[str]) -> list[str]:
    bad = [c for c in v if c not in CHANNELS]
    if bad:
        raise ValueError(f"Unknown channel {', '.join(bad)} (use {', '.join(CHANNELS)})")
    return v


Upper = Annotated[str, BeforeValidator(_upper)]
UpperList = Annotated[list[str], BeforeValidator(_upper_list)]
Iata = Annotated[str, BeforeValidator(_upper), Field(pattern=r"^[A-Z]{3}$")]
IataOrAll = Annotated[str, BeforeValidator(_upper), Field(pattern=r"^([A-Z]{3}|ALL)$")]
Ccy = Annotated[str, BeforeValidator(_upper), Field(pattern=r"^[A-Z]{3}$")]
Country = Annotated[str, BeforeValidator(_upper), Field(pattern=r"^[A-Z]{2}$")]
Status = Annotated[str, BeforeValidator(_upper), Field(pattern=r"^(DRAFT|ACTIVE|INACTIVE)$")]
Channel = Annotated[str, BeforeValidator(_channel), AfterValidator(lambda v: _check_channels([v])[0])]
Channels = Annotated[list[str], BeforeValidator(_channels), AfterValidator(_check_channels)]
Money = Annotated[float, Field(ge=0)]
Pct = Annotated[float, Field(ge=0, le=1000)]


def currency_codes(db: Session) -> set[str]:
    return set(db.scalars(select(ExchangeRate.code).where(ExchangeRate.status == "ACTIVE")).all())


def check_currency(db: Session, e: Errors, key: str, code: str | None, allow: tuple[str, ...] = ()) -> None:
    if code is None or code in allow:
        return
    if code not in currency_codes(db):
        e[key] = f"Currency {code} is not an active exchange-rate currency"


def ptc_codes(db: Session) -> set[str]:
    return set(db.scalars(select(PassengerType.code).where(PassengerType.status == "ACTIVE")).all())


def check_ptcs(db: Session, e: Errors, key: str, codes: list[str], extra: tuple[str, ...] = ("INS",)) -> None:
    known = ptc_codes(db) | set(extra)
    bad = [c for c in codes if c not in known]
    if bad:
        e[key] = f"Unknown passenger type {', '.join(bad)}"


def airport_warnings(codes: list[str]) -> list[str]:
    """Airports not active in Inventory, as warnings (Inventory may be down: then nothing is checked)."""
    inv = get_inventory()
    ref = inv.reference()
    if ref.source != "inventory":
        return ["Inventory unreachable: airports not validated"]
    codes = [c for c in codes if c not in ("ALL", None)]
    if any((ref.airport(c) or {}).get("status") != "active" for c in codes):
        ref = inv.reference(fresh=True)  # an airport just set up in Inventory
    out = []
    for c in codes:
        a = ref.airport(c)
        if a is None:
            out.append(f"Airport {c} is not an Inventory operating airport")
        elif a.get("status") != "active":
            out.append(f"Airport {c} is inactive in Inventory")
    return out


def check_range(e: Errors, start: date | None, end: date | None, start_key: str, end_key: str) -> None:
    if start is not None and end is not None and end < start:
        e[end_key] = f'"{end_key}" must be on or after "{start_key}"'


FLIGHT_TOKEN = re.compile(r"^(?:[A-Z0-9]{2})?(\d{1,4})[A-Z]?$")
RANGE_TOKEN = re.compile(r"^(\d{1,4})-(\d{1,4})$")


def check_flight_tokens(e: Errors, key: str, tokens: list[str]) -> None:
    for t in tokens:
        m = RANGE_TOKEN.match(t)
        if m:
            if int(m[1]) > int(m[2]):
                e[key] = f"Range {t}: from must be ≤ to"
        elif not FLIGHT_TOKEN.match(t):
            e[key] = f"Invalid flight number {t} (e.g. BS141, 141, 100-110)"
