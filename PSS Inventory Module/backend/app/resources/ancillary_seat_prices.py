"""Seat Selection tab of Ancillary Management: seat price plans per aircraft layout.

GET /ancillary-seat-prices               -> a plan for each layout (empty when never saved)
GET /ancillary-seat-prices/{aircraftKey}
PUT /ancillary-seat-prices/{aircraftKey}  {seatPrices, cityPairIds, action: "draft" | "publish"}
"""

import re
from datetime import datetime
from typing import Any

from fastapi import APIRouter
from sqlalchemy import select

from app.audit import User, log
from app.catalog.ancillary import CURRENCIES
from app.deps import Db, Now
from app.errors import ApiError
from app.models import CityPair
from app.models.ancillary_seat_prices import AncillarySeatPricePlan
from app.schemas import ApiModel

ENTITY = "ancillary-seat-price"
AIRCRAFT = {
    "b738": "Boeing 737-800",
    "dh8q": "De Havilland Dash 8-Q400",
    "atr726": "ATR 72-600",
    "a330s2ala": "Airbus A330-300 S2 ALA",
}
PASSENGER_TYPES = ("", "Adult", "Child", "Infant", "Hajj Passenger", "Maldivian Citizen")
SEAT_RE = re.compile(r"^[1-9][0-9]?[A-K]$")

router = APIRouter(prefix="/ancillary-seat-prices", tags=["Ancillaries"])


class SeatPrice(ApiModel):
    price: float
    currency: str
    passenger_type: str = ""
    remarks: str = ""


class PlanOut(ApiModel):
    aircraft_key: str
    aircraft_label: str
    seat_prices: dict[str, SeatPrice]
    city_pair_ids: list[int]
    status: str
    version: int
    saved_at: datetime | None
    saved_by: str | None
    published_at: datetime | None


class PlanIn(ApiModel):
    seat_prices: Any = None
    city_pair_ids: Any = None
    action: str = "draft"


def _out(key: str, row: AncillarySeatPricePlan | None) -> PlanOut:
    if row is None:
        return PlanOut(aircraft_key=key, aircraft_label=AIRCRAFT[key], seat_prices={}, city_pair_ids=[], status="draft", version=0, saved_at=None, saved_by=None, published_at=None)
    return PlanOut(
        aircraft_key=key, aircraft_label=AIRCRAFT[key], seat_prices={k: SeatPrice(**v) for k, v in row.seat_prices.items()}, city_pair_ids=list(row.city_pair_ids),
        status=row.status, version=row.version, saved_at=row.saved_at, saved_by=row.saved_by, published_at=row.published_at,
    )


def _key(key: str) -> str:
    if key not in AIRCRAFT:
        raise ApiError(404, "Unknown aircraft layout")
    return key


@router.get("", response_model=list[PlanOut], response_model_by_alias=True)
def list_plans(db: Db):
    rows = {r.aircraft_key: r for r in db.scalars(select(AncillarySeatPricePlan)).all()}
    return [_out(k, rows.get(k)) for k in AIRCRAFT]


@router.get("/{aircraft_key}", response_model=PlanOut, response_model_by_alias=True)
def get_plan(db: Db, aircraft_key: str):
    return _out(_key(aircraft_key), db.get(AncillarySeatPricePlan, aircraft_key))


@router.put("/{aircraft_key}", response_model=PlanOut, response_model_by_alias=True)
def save_plan(db: Db, now: Now, user: User, aircraft_key: str, body: PlanIn):
    key = _key(aircraft_key)
    errors: dict[str, str] = {}
    if body.action not in ("draft", "publish"):
        errors["action"] = "Action must be draft or publish"
    seats: dict[str, dict] = {}
    raw = body.seat_prices if isinstance(body.seat_prices, dict) else {}
    if body.seat_prices is not None and not isinstance(body.seat_prices, dict):
        errors["seatPrices"] = "Seat prices must be an object keyed by seat"
    for sid, v in raw.items():
        if not SEAT_RE.match(str(sid)) or not isinstance(v, dict):
            errors["seatPrices"] = f"Invalid seat {sid}"
            break
        price, cur, pax, remarks = v.get("price"), v.get("currency"), v.get("passengerType") or "", (v.get("remarks") or "").strip()
        if isinstance(price, bool) or not isinstance(price, int | float) or price < 0 or price > 10_000_000:
            errors["seatPrices"] = f"Seat {sid}: price must be 0 or more"
            break
        if cur not in CURRENCIES:
            errors["seatPrices"] = f"Seat {sid}: select a currency"
            break
        if pax not in PASSENGER_TYPES:
            errors["seatPrices"] = f"Seat {sid}: unknown passenger type"
            break
        if len(remarks) > 200:
            errors["seatPrices"] = f"Seat {sid}: remarks are limited to 200 characters"
            break
        seats[str(sid)] = {"price": price, "currency": cur, "passengerType": pax, "remarks": remarks}
    pairs: list[int] = []
    for x in body.city_pair_ids if isinstance(body.city_pair_ids, list) else []:
        if isinstance(x, int) and not isinstance(x, bool) and x not in pairs:
            pairs.append(x)
    if pairs:
        known = set(db.scalars(select(CityPair.id).where(CityPair.id.in_(pairs))).all())
        if len(known) != len(pairs):
            errors["cityPairIds"] = "Some selected city pairs no longer exist"
    if errors:
        raise ApiError(400, "Validation failed", errors)

    row = db.get(AncillarySeatPricePlan, key)
    created = row is None
    if row is None:
        row = AncillarySeatPricePlan(aircraft_key=key, version=0)
        db.add(row)
    publish = body.action == "publish"
    row.seat_prices, row.city_pair_ids = seats, pairs
    row.saved_at, row.saved_by = now, user
    if publish:
        row.status, row.published_at, row.version = "published", now, (row.version or 0) + 1
    else:
        row.status = "draft"
    n = len(seats)
    log(db, ENTITY, key, AIRCRAFT[key], "create" if created else "update", f"{'Published' if publish else 'Saved draft of'} seat prices: {n} seat{'s' if n != 1 else ''} priced, {len(pairs)} city pair{'s' if len(pairs) != 1 else ''}", user, now)
    db.commit()
    db.refresh(row)
    return _out(key, row)
