"""Ancillary prices (/ancillaries, keyed by Inventory ancillary or SSR codes) and other EMD services (/other-services)."""

import re
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field, field_validator
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, contains, status_filter, where_all
from app.inventory import get_inventory
from app.models import AncillaryPrice, FareClass, OtherService, PassengerType, SeatMapPrice
from app.resources.common import Ccy, Channels, Iata, Status, Upper, UpperList, check_currency, check_range
from app.schemas import ApiModel


class RoutePrice(ApiModel):
    origin: Iata
    destination: Iata
    adult_price: Annotated[float, Field(ge=0)]
    child_price: Annotated[float | None, Field(ge=0)] = None
    infant_price: Annotated[float | None, Field(ge=0)] = None
    currency: Ccy
    priority: Annotated[int, Field(ge=1)] = 1


class TierDiscount(ApiModel):
    tier: Annotated[str, Field(min_length=1, max_length=20)]
    pct: Annotated[float, Field(ge=0, le=100)]


class AncillaryOut(ApiModel):
    id: int
    code: str
    kind: str
    name: str
    currency: str
    pricing_unit: str
    tax_handling: str
    tax_percent: float
    base_prices: dict
    route_prices: list[dict]
    channels: list[str]
    fare_classes: list[str]
    max_qty_per_booking: int
    exchangeable: bool
    refundable: bool
    emd_subcode: str | None
    emd_type: str
    notes: str
    featured: bool = False
    passenger_type: str = ""
    city_pairs: list[str] = []
    tier_discount: dict | None = None
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    updated_at: datetime
    updated_by: str
    warnings: list[str] = []

    @field_validator("featured", mode="before")
    @classmethod
    def _false(cls, v):
        return bool(v)

    @field_validator("passenger_type", mode="before")
    @classmethod
    def _empty(cls, v):
        return v or ""

    @field_validator("city_pairs", mode="before")
    @classmethod
    def _list(cls, v):
        return v or []


class AncillaryIn(ApiModel):
    code: Annotated[Upper, Field(description="Inventory ancillary code (e.g. XBAG10, SEAT-LEG) or SSR code (e.g. WCHR)")]
    kind: Literal["ANCILLARY", "SSR"] = "ANCILLARY"
    name: Annotated[str, Field(max_length=100)] = ""
    currency: Ccy
    pricing_unit: Literal["PER_SEGMENT", "PER_JOURNEY", "PER_PASSENGER", "PER_KG", "PER_ITEM"] = "PER_SEGMENT"
    tax_handling: Literal["INCLUSIVE", "EXCLUSIVE", "EXEMPT"] = "EXCLUSIVE"
    tax_percent: Annotated[float, Field(ge=0, le=100)] = 0
    base_prices: Annotated[dict[str, Annotated[float, Field(ge=0)]], Field(description='{"ADT": 1500, "CHD": 1500, "INF": 0}; ADT required')]
    route_prices: list[RoutePrice] = []
    channels: Channels = []
    fare_classes: UpperList = []
    max_qty_per_booking: Annotated[int, Field(ge=1, le=99)] = 5
    exchangeable: bool = False
    refundable: bool = False
    emd_subcode: Annotated[str | None, Field(pattern=r"^[0-9A-Z]{3}$")] = None
    emd_type: Literal["A", "S"] = "A"
    notes: Annotated[str, Field(max_length=1000)] = ""
    featured: bool = False
    passenger_type: Annotated[Upper, Field(max_length=10, description='"" = all passengers, else a passenger-type code (ADT, CHD, INF, …)')] = ""
    city_pairs: Annotated[UpperList, Field(description='["DAC-DXB", …] (either direction); empty = every route')] = []
    tier_discount: TierDiscount | None = None
    status: Status = "ACTIVE"
    effective_from: date | None = None
    effective_to: date | None = None


def _code_check(i: AncillaryIn, e: Errors | None, warn: list[str]) -> None:
    ref = get_inventory().reference()
    if ref.source != "inventory":
        warn.append(f"Inventory unreachable: {i.code} not validated")
        return
    known = ref.ancillary_codes if i.kind == "ANCILLARY" else ref.ssr_codes
    if i.code not in known:  # a code just set up in Inventory
        ref = get_inventory().reference(fresh=True)
        known = ref.ancillary_codes if i.kind == "ANCILLARY" else ref.ssr_codes
    if i.code not in known and e is not None:
        e["code"] = f"{i.code} is not an Inventory {'ancillary' if i.kind == 'ANCILLARY' else 'SSR'} code"


def validate_anc(db: Session, i: AncillaryIn, existing) -> Errors:
    e: Errors = {}
    _code_check(i, e, [])
    check_currency(db, e, "currency", i.currency)
    if "ADT" not in i.base_prices:
        e["basePrices"] = "The ADT price is required"
    seen = set()
    for n, r in enumerate(i.route_prices):
        check_currency(db, e, f"routePrices.{n}.currency", r.currency)
        if r.origin == r.destination:
            e[f"routePrices.{n}.destination"] = "Destination must differ from origin"
        if (r.origin, r.destination) in seen:
            e[f"routePrices.{n}.origin"] = "Duplicate route"
        seen.add((r.origin, r.destination))
    codes = set(db.scalars(select(FareClass.code)).all())
    if bad := [c for c in i.fare_classes if c not in codes]:
        e["fareClasses"] = f"Unknown fare class {', '.join(bad)}"
    for a in db.scalars(select(AncillaryPrice).where(AncillaryPrice.code == i.code, AncillaryPrice.status == "ACTIVE")).all():
        if existing is not None and a.id == existing.id or i.status != "ACTIVE":
            continue
        lo, hi = max(a.effective_from or date.min, i.effective_from or date.min), min(a.effective_to or date.max, i.effective_to or date.max)
        if lo <= hi and (not a.channels or not i.channels or set(a.channels) & set(i.channels)):
            e["code"] = Conflict(f"An active price for {i.code} already covers these dates and channels (#{a.id})")
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    if i.passenger_type and i.passenger_type not in set(db.scalars(select(PassengerType.code)).all()):
        e["passengerType"] = f"Unknown passenger type {i.passenger_type}"
    if bad := [c for c in i.city_pairs if not re.fullmatch(r"[A-Z]{3}-[A-Z]{3}", c)]:
        e["cityPairs"] = f"City pairs are written ORG-DST (e.g. DAC-DXB): {', '.join(bad)}"
    return e


def anc_warnings(db: Session, i: AncillaryIn) -> list[str]:
    w: list[str] = []
    _code_check(i, None, w)
    return w


def apply_anc(db: Session, row: AncillaryPrice, i: AncillaryIn) -> None:
    for k, v in i.model_dump().items():
        setattr(row, k, Decimal(str(v)) if isinstance(v, float) else v)
    row.route_prices = [r.model_dump(by_alias=True) for r in i.route_prices]
    row.tier_discount = i.tier_discount.model_dump() if i.tier_discount else None


ancillaries = Resource(
    path="/ancillaries", entity="ancillary-price", tag="Ancillaries", model=AncillaryPrice, out=AncillaryOut, inp=AncillaryIn, label=lambda r: f"{r.code} {r.name}".strip(),
    validate=validate_anc, apply=apply_anc, warnings=anc_warnings,
    filters=lambda s, q: where_all(s, status_filter(AncillaryPrice, q), AncillaryPrice.kind == q["kind"].upper() if q.get("kind") else None,
                                   or_(contains(AncillaryPrice.code, q.get("search")), contains(AncillaryPrice.name, q.get("search"))) if q.get("search") else None),
    order_by=lambda q: (AncillaryPrice.code,), not_found="Ancillary price not found",
)



# ---------- seat prices per Inventory seat map (Ancillaries.html › Seat Selection) ----------


class SeatPrice(ApiModel):
    seat: Annotated[Upper, Field(pattern=r"^[0-9]{1,3}[A-Z]$", description="Row + column, e.g. 12A")]
    price: Annotated[float, Field(ge=0)]
    currency: Ccy
    pax_type: Annotated[Upper, Field(max_length=10, description='"" = all passengers, else a passenger-type code')] = ""


class SeatMapPriceOut(ApiModel):
    id: int
    seat_map_id: int
    seat_map_name: str
    aircraft_code: str
    seats: list[dict]
    city_pairs: list[str]
    status: str
    created_at: datetime
    created_by: str
    updated_at: datetime
    updated_by: str
    warnings: list[str] = []


class SeatMapPriceIn(ApiModel):
    seat_map_id: Annotated[int, Field(ge=1, description="Inventory seat-map id (GET /seat-maps)")]
    seat_map_name: Annotated[str, Field(max_length=120)] = ""
    aircraft_code: Annotated[str, Field(max_length=10)] = ""
    seats: list[SeatPrice] = []
    city_pairs: UpperList = []
    status: Annotated[Upper, Field(pattern=r"^(ACTIVE|INACTIVE)$", description="ACTIVE = published, INACTIVE = draft")] = "INACTIVE"


def validate_seat_map_price(db: Session, i: SeatMapPriceIn, existing) -> Errors:
    e: Errors = {}
    clash = db.scalar(select(SeatMapPrice).where(SeatMapPrice.seat_map_id == i.seat_map_id))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["seatMapId"] = Conflict(f"Seat map {i.seat_map_id} already has seat prices (#{clash.id})")
    known = get_inventory().seat_map_ids()
    if known is not None and i.seat_map_id not in known:  # a seat map just set up in Inventory
        known = get_inventory().seat_map_ids(fresh=True)
    if known is not None and i.seat_map_id not in known:
        e["seatMapId"] = f"Seat map {i.seat_map_id} is not an Inventory seat map"
    seen: set[str] = set()
    paxes = set(db.scalars(select(PassengerType.code)).all())
    for n, sp in enumerate(i.seats):
        if sp.seat in seen:
            e[f"seats.{n}.seat"] = f"Seat {sp.seat} is priced twice"
        seen.add(sp.seat)
        check_currency(db, e, f"seats.{n}.currency", sp.currency)
        if sp.pax_type and sp.pax_type not in paxes:
            e[f"seats.{n}.paxType"] = f"Unknown passenger type {sp.pax_type}"
    if bad := [c for c in i.city_pairs if not re.fullmatch(r"[A-Z]{3}-[A-Z]{3}", c)]:
        e["cityPairs"] = f"City pairs are written ORG-DST (e.g. DAC-DXB): {', '.join(bad)}"
    return e


def seat_map_warnings(db: Session, i: SeatMapPriceIn) -> list[str]:
    return [] if get_inventory().seat_map_ids() is not None else [f"Inventory unreachable: seat map {i.seat_map_id} not validated"]


def apply_seat_map_price(db: Session, row: SeatMapPrice, i: SeatMapPriceIn) -> None:
    row.seat_map_id, row.seat_map_name, row.aircraft_code, row.status = i.seat_map_id, i.seat_map_name, i.aircraft_code, i.status
    row.seats = [sp.model_dump(by_alias=True) for sp in i.seats]
    row.city_pairs = list(dict.fromkeys(i.city_pairs))


seat_map_prices = Resource(
    path="/seat-map-prices", entity="seat-map-price", tag="Ancillaries", model=SeatMapPrice, out=SeatMapPriceOut, inp=SeatMapPriceIn,
    label=lambda r: r.seat_map_name or f"Seat map {r.seat_map_id}", validate=validate_seat_map_price, apply=apply_seat_map_price, warnings=seat_map_warnings,
    filters=lambda s, q: where_all(s, status_filter(SeatMapPrice, q), SeatMapPrice.seat_map_id == int(q["seatMapId"]) if (q.get("seatMapId") or "").isdigit() else None),
    order_by=lambda q: (SeatMapPrice.seat_map_id,), statuses=("ACTIVE", "INACTIVE"), not_found="Seat map prices not found",
)


class OtherServiceOut(ApiModel):
    id: int
    name: str
    position: str
    #: OthersServices.html "Type": FO_BO_EXTRANET, FO, BO, EXTRANET.
    service_type: str
    language: str
    channels: list[str]
    linked_ssr: str | None
    unit_of_service: str
    exchangeable: bool
    refundable: bool
    base_fare: float | None
    taxes: float | None
    fare_incl_tax: float | None = None
    currency: str | None
    rfic: str | None
    emd_subcode: str | None
    emd_type: str | None
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    updated_at: datetime
    updated_by: str

    def model_post_init(self, _ctx) -> None:
        if self.fare_incl_tax is None and self.base_fare is not None:
            self.fare_incl_tax = round(self.base_fare + (self.taxes or 0), 2)


OS_CHANNELS = ("FO", "BO", "EXTRANET")
OS_LANGUAGES = ("English", "French", "Spanish", "Arabic")


class OtherServiceIn(ApiModel):
    name: Annotated[str, Field(min_length=1, max_length=80)]
    position: Annotated[Upper, Field(pattern=r"^(STANDARD|CUSTOM)$")] = "CUSTOM"
    service_type: Annotated[Upper, Field(pattern=r"^(FO_BO_EXTRANET|FO|BO|EXTRANET)$")] = "FO_BO_EXTRANET"
    language: Literal["English", "French", "Spanish", "Arabic"] = "English"
    channels: Annotated[UpperList, Field(description="FO, BO, EXTRANET")] = ["FO", "BO", "EXTRANET"]
    linked_ssr: Annotated[Upper | None, Field(max_length=8)] = None
    unit_of_service: Annotated[Upper, Field(pattern=r"^(PERCENTAGE|FIXED_AMOUNT|SERVICE_UNIT)$")] = "SERVICE_UNIT"
    exchangeable: bool = True
    refundable: bool = True
    base_fare: Annotated[float | None, Field(ge=0)] = None
    taxes: Annotated[float | None, Field(ge=0)] = None
    fare_incl_tax: Annotated[float | None, Field(ge=0, description="As entered; empty = base fare + taxes")] = None
    currency: Ccy | None = None
    rfic: Annotated[str | None, Field(pattern=r"^[A-G]$")] = None
    emd_subcode: Annotated[str | None, Field(pattern=r"^[0-9A-Z]{3}$")] = None
    emd_type: Literal["EMD_S", "EMD_A"] | None = None
    status: Status = "ACTIVE"
    effective_from: date | None = None
    effective_to: date | None = None


def validate_os(db: Session, i: OtherServiceIn, existing) -> Errors:
    """The rules of OthersServices.html: a name (unique, case-insensitive) and at least one channel."""
    e: Errors = {}
    if not i.name.strip():
        e["name"] = "Please enter a service name."
    clash = db.scalar(select(OtherService).where(func.lower(OtherService.name) == i.name.strip().lower()))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["name"] = Conflict(f'Service name "{i.name.strip()}" already exists.')
    if not i.channels:
        e["channels"] = "Please select at least one channel."
    elif bad := [c for c in i.channels if c not in OS_CHANNELS]:
        e["channels"] = f"Unknown channel {', '.join(bad)} (use FO, BO, EXTRANET)"
    if i.currency:
        check_currency(db, e, "currency", i.currency)
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    return e


def apply_os(db: Session, row: OtherService, i: OtherServiceIn) -> None:
    for k, v in i.model_dump().items():
        setattr(row, k, Decimal(str(v)) if isinstance(v, float) else v)
    row.name = i.name.strip()


def _os_filters(s, q):
    channel = (q.get("channel") or "").upper()
    language = (q.get("language") or "").strip().capitalize()
    return where_all(
        s, status_filter(OtherService, q),
        OtherService.position == q["position"].upper() if q.get("position") else None,
        OtherService.service_type == q["type"].upper() if q.get("type") else None,
        OtherService.language == language if language else None,
        cast(OtherService.channels, String).like(f'%"{channel}"%') if channel in OS_CHANNELS else None,
        contains(OtherService.name, q.get("search")),
    )


other_services = Resource(
    path="/other-services", entity="other-service", tag="Other services", model=OtherService, out=OtherServiceOut, inp=OtherServiceIn, label=lambda r: r.name,
    validate=validate_os, apply=apply_os, filters=_os_filters,
    order_by=lambda q: (OtherService.id,),
    before_delete=lambda db, r: "A standard service cannot be deleted; deactivate it instead" if r.position == "STANDARD" else None, not_found="Service not found",
)
