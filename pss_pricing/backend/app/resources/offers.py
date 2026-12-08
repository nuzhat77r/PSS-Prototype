"""Web classes (branded fares) with promo codes, and tour codes (SRS 2.6, 2.26)."""

import re
from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, contains, status_filter, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.history import User, log
from app.models import FareClass, PromoCode, TourCode, WebClass
from app.resources.common import Ccy, Channels, Status, Upper, UpperList, check_currency, check_ptcs, check_range
from app.schemas import ApiModel

COLOR = r"^#[0-9a-fA-F]{6}$"


class InfoLine(ApiModel):
    icon: Literal["baggage", "meal", "wifi", "seat", "cancel"] | None = None
    description: str = ""
    custom_text: str = ""
    order: int = 0


class WebClassOut(ApiModel):
    id: int
    brand_code: str
    language: str
    heading: str
    position: int
    background_color: str
    font_color: str
    passenger_types: list[str]
    display_in_front_office: bool
    display_in_back_office: bool
    display_in_extranet: bool
    display_banner: bool
    warning_message: str | None
    dcs_text: str | None
    included_baggage_kg: int | None
    seat_included: bool
    meal_included: bool
    change_text: str
    refund_text: str
    additional_info_title: str
    additional_info: list[dict]
    fare_class_codes: list[str]
    promo_codes: list[str]
    promo_valid_from: date | None = None
    promo_valid_to: date | None = None
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    updated_at: datetime
    updated_by: str
    warnings: list[str] = []


class WebClassIn(ApiModel):
    brand_code: Annotated[Upper | None, Field(pattern=r"^[A-Z0-9_-]{1,30}$", description="Default: kept on update, made from the heading on create")] = None
    language: Literal["English", "Bengali", "Arabic", "French"] = "English"
    heading: Annotated[str, Field(min_length=1, max_length=60)]
    position: Annotated[int, Field(ge=1)]
    background_color: Annotated[str, Field(pattern=COLOR)] = "#ffffff"
    font_color: Annotated[str, Field(pattern=COLOR)] = "#000000"
    passenger_types: Annotated[UpperList, Field(min_length=1)] = ["ADT"]
    display_in_front_office: bool = True
    display_in_back_office: bool = False
    display_in_extranet: bool = True
    display_banner: bool = False
    warning_message: Annotated[str | None, Field(max_length=300)] = None
    dcs_text: Annotated[str | None, Field(max_length=20)] = None
    included_baggage_kg: Annotated[int | None, Field(ge=0)] = None
    seat_included: bool = False
    meal_included: bool = False
    change_text: Annotated[str, Field(max_length=200)] = ""
    refund_text: Annotated[str, Field(max_length=200)] = ""
    additional_info_title: str = ""
    additional_info: list[InfoLine] = []
    fare_class_codes: Annotated[UpperList | None, Field(description="Fare classes shown under this brand (the Web Classes screen has no such field: "
                                                                    "null keeps the current ones)")] = None
    promo_codes: Annotated[UpperList, Field(description="The screen's 'Promotional code' (one code)")] = []
    promo_valid_from: Annotated[date | None, Field(description="Promotional code validity begins (sale date)")] = None
    promo_valid_to: Annotated[date | None, Field(description="Promotional code validity ends (sale date)")] = None
    status: Status = "ACTIVE"
    effective_from: date | None = None
    effective_to: date | None = None


def brand_of(db: Session, i: WebClassIn, existing) -> str:
    """The brand code to save: given, else the current one, else made unique from the heading."""
    if i.brand_code:
        return i.brand_code
    if existing is not None:
        return existing.brand_code
    base = re.sub(r"[^A-Z0-9]+", "", i.heading.upper())[:26] or "BRAND"
    taken = set(db.scalars(select(WebClass.brand_code)).all())
    code, n = base, 2
    while code in taken:
        code, n = f"{base}{n}", n + 1
    return code


def validate_web(db: Session, i: WebClassIn, existing) -> Errors:
    e: Errors = {}
    brand = brand_of(db, i, existing)
    fcs = i.fare_class_codes if i.fare_class_codes is not None else list(existing.fare_class_codes or []) if existing is not None else []
    codes = set(db.scalars(select(FareClass.code)).all())
    if bad := [c for c in fcs if c not in codes]:
        e["fareClassCodes"] = f"Unknown fare class {', '.join(bad)}"
    promos = set(db.scalars(select(PromoCode.code)).all())
    if bad := [c for c in i.promo_codes if c not in promos]:
        e["promoCodes"] = f"Unknown promo code {', '.join(bad)}"
    check_range(e, i.promo_valid_from, i.promo_valid_to, "promoValidFrom", "promoValidTo")
    check_ptcs(db, e, "passengerTypes", i.passenger_types, extra=("INS", "SRC"))
    for w in db.scalars(select(WebClass).where(WebClass.status == "ACTIVE", WebClass.language == i.language)).all():
        if existing is not None and w.id == existing.id:
            continue
        if w.brand_code == brand:
            e["brandCode"] = Conflict(f"Web class {brand} already exists in {i.language}")
        if i.status == "ACTIVE" and (shared := set(w.fare_class_codes) & set(fcs)):
            e["fareClassCodes"] = f"{', '.join(sorted(shared))} already belong to the active web class {w.brand_code}"
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    return e


def web_warnings(db: Session, i: WebClassIn) -> list[str]:
    clash = db.scalars(select(WebClass).where(WebClass.language == i.language, WebClass.position == i.position)).all()
    clash = [w for w in clash if w.heading != i.heading and (i.brand_code is None or w.brand_code != i.brand_code)]
    return [f"Position conflict: {clash[0].heading} also has position {i.position}"] if clash else []


def apply_web(db: Session, row: WebClass, i: WebClassIn) -> None:
    brand = brand_of(db, i, row if row.id is not None else None)
    for k, v in i.model_dump().items():
        if k == "fare_class_codes" and v is None:
            v = list(row.fare_class_codes or [])
        setattr(row, k, v)
    row.brand_code = brand
    row.additional_info = [x.model_dump(by_alias=True) for x in i.additional_info]
    # The screen's "Additional Information" lines feed the quote's webClass where they correspond: "23 kg" on a baggage
    # line is the included baggage; a seat / meal line means it is included. Other quote fields keep their values.
    for line in i.additional_info:
        text = f"{line.description} {line.custom_text}"
        if line.icon == "baggage" and (m := re.search(r"(\d+)\s*kg", text, re.I)):
            row.included_baggage_kg = int(m[1])
        elif line.icon == "seat":
            row.seat_included = True
        elif line.icon == "meal":
            row.meal_included = True


def renumber_web(db: Session, language: str, moved: WebClass | None = None, position: int | None = None, removed: WebClass | None = None) -> None:
    """Positions 1..n within a language, as the screen does after a move or a delete."""
    rows = [w for w in db.scalars(select(WebClass).where(WebClass.language == language).order_by(WebClass.position, WebClass.id)).all()
            if w is not moved and w is not removed]
    if moved is not None and position is not None:
        rows.insert(max(0, min(position - 1, len(rows))), moved)
    for n, w in enumerate(rows, 1):
        w.position = n


class PositionIn(ApiModel):
    position: Annotated[int, Field(ge=1)]


def web_position_routes(router: APIRouter) -> None:
    @router.patch("/{id_}/position", response_model=WebClassOut, response_model_by_alias=True, summary="Move a web class to a position (others renumbered)")
    def set_position(db: Db, now: Now, user: User, id_: int, body: PositionIn):
        row = db.get(WebClass, id_)
        if row is None:
            raise ApiError(404, "Web class not found")
        before = WebClassOut.model_validate(row).model_dump(mode="json", by_alias=True)
        renumber_web(db, row.language, moved=row, position=body.position)
        row.updated_at, row.updated_by = now, user
        db.flush()
        log(db, "web-class", row.id, f"{row.brand_code} {row.heading}", "update", f"position: {before['position']} -> {row.position}", user, now,
            before=before, after=WebClassOut.model_validate(row).model_dump(mode="json", by_alias=True))
        db.commit()
        db.refresh(row)
        return row


def web_before_delete(db: Session, row: WebClass) -> None:
    renumber_web(db, row.language, removed=row)  # the remaining web classes close the gap (saved with the delete)
    return None


web_classes = Resource(
    path="/web-classes", entity="web-class", tag="Web classes", model=WebClass, out=WebClassOut, inp=WebClassIn, label=lambda r: f"{r.brand_code} {r.heading}",
    validate=validate_web, apply=apply_web, warnings=web_warnings,
    filters=lambda s, q: where_all(s, status_filter(WebClass, q), WebClass.language == q["language"] if q.get("language") else None, contains(WebClass.heading, q.get("search"))),
    order_by=lambda q: (WebClass.language, WebClass.position), not_found="Web class not found", before_delete=web_before_delete, extra=[web_position_routes],
)


class PromoOut(ApiModel):
    id: int
    code: str
    description: str
    discount_mode: str
    discount_value: float
    currency: str | None
    channels: list[str]
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    updated_at: datetime
    updated_by: str


class PromoIn(ApiModel):
    code: Annotated[Upper, Field(pattern=r"^[A-Z0-9]{2,20}$")]
    description: str = ""
    discount_mode: Literal["PERCENTAGE", "FIXED_AMOUNT"] = "PERCENTAGE"
    discount_value: Annotated[float, Field(gt=0)]
    currency: Ccy | None = None
    channels: Channels = []
    status: Status = "ACTIVE"
    effective_from: Annotated[date | None, Field(description="Validity begins (sale date)")] = None
    effective_to: Annotated[date | None, Field(description="Validity ends (sale date)")] = None


def validate_promo(db: Session, i: PromoIn, existing) -> Errors:
    e: Errors = {}
    clash = db.scalar(select(PromoCode).where(PromoCode.code == i.code))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["code"] = Conflict(f"Promo code {i.code} already exists")
    if i.discount_mode == "PERCENTAGE" and i.discount_value > 100:
        e["discountValue"] = "A percentage must be ≤ 100"
    if i.discount_mode == "FIXED_AMOUNT":
        if not i.currency:
            e["currency"] = "Currency is required for a fixed discount"
        else:
            check_currency(db, e, "currency", i.currency)
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    return e


promo_codes = Resource(
    path="/promo-codes", entity="promo-code", tag="Web classes", model=PromoCode, out=PromoOut, inp=PromoIn, label=lambda r: r.code, validate=validate_promo,
    filters=lambda s, q: where_all(s, status_filter(PromoCode, q), contains(PromoCode.code, q.get("search"))), order_by=lambda q: (PromoCode.code,),
    before_delete=lambda db, r: "A web class uses this promo code" if any(r.code in (w.promo_codes or []) for w in db.scalars(select(WebClass)).all()) else None,
    not_found="Promo code not found",
)


class SegmentPair(ApiModel):
    origin: Upper
    destination: Upper


class TourCodeOut(ApiModel):
    id: int
    code: str
    status: str
    discount_mode: str
    discount_value: float
    discount_currency: str | None
    prevent_ffp_miles: bool
    all_coupons_eligible: bool
    first_coupon_only: bool
    booking_only: bool
    group_pnr: bool
    automatic: bool
    trip_type: str
    min_pax: int
    max_pax: int
    flight_numbers: list[str]
    first_airports: list[str]
    usage_count: int
    max_usage: int | None
    booking_date_from: date
    booking_date_to: date
    time_from: str
    time_to: str
    extranet_authorized: bool
    agencies: list[str]
    commission_on_discounted_fare: bool
    points_of_sale: list[str]
    passenger_types: list[str]
    fare_bases: list[str]
    segments: list[dict]
    channels: list[str]
    comment: str
    created_at: datetime
    updated_at: datetime
    updated_by: str


class TourCodeIn(ApiModel):
    code: Annotated[Upper, Field(pattern=r"^[A-Z0-9]{2,20}$")]
    status: Annotated[str, Field(pattern=r"^(ACTIVE|INACTIVE)$")] = "ACTIVE"
    discount_mode: Literal["PERCENTAGE", "FIXED_AMOUNT"] = "PERCENTAGE"
    discount_value: Annotated[float, Field(ge=0)] = 0
    discount_currency: Ccy | None = None
    prevent_ffp_miles: bool = False
    all_coupons_eligible: bool = False
    first_coupon_only: bool = False
    booking_only: bool = False
    group_pnr: bool = False
    automatic: bool = False
    trip_type: Literal["ONE_WAY", "ROUND_TRIP", "BOTH"] = "BOTH"
    min_pax: Annotated[int, Field(ge=0)] = 0
    max_pax: Annotated[int, Field(ge=0)] = 0
    flight_numbers: UpperList = []
    first_airports: UpperList = []
    max_usage: Annotated[int | None, Field(ge=1)] = None
    booking_date_from: date
    booking_date_to: date
    time_from: Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")] = "00:00"
    time_to: Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")] = "23:59"
    extranet_authorized: bool = False
    agencies: list[str] = []
    commission_on_discounted_fare: bool = False
    points_of_sale: Annotated[UpperList, Field(description="POS airports (TourCodeCreate.html) or countries; empty = all")] = []
    passenger_types: UpperList = []
    fare_bases: UpperList = []
    segments: list[SegmentPair] = []
    channels: Channels = []
    comment: Annotated[str, Field(max_length=1000)] = ""


def validate_tour(db: Session, i: TourCodeIn, existing) -> Errors:
    e: Errors = {}
    clash = db.scalar(select(TourCode).where(TourCode.code == i.code))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["code"] = Conflict(f"Tour code {i.code} already exists")
    if i.discount_mode == "PERCENTAGE" and i.discount_value > 100:
        e["discountValue"] = "A percentage must be ≤ 100"
    if i.discount_mode == "FIXED_AMOUNT" and i.discount_currency:
        check_currency(db, e, "discountCurrency", i.discount_currency)
    if bad := [p for p in i.points_of_sale if not re.match(r"^[A-Z]{2,3}$", p)]:
        e["pointsOfSale"] = f"Invalid point of sale {', '.join(bad)} (airport or country code)"
    if i.min_pax and i.max_pax and i.min_pax > i.max_pax:
        e["maxPax"] = "Max passengers must be ≥ min passengers"
    for f in i.flight_numbers:
        if not re.match(r"^[A-Z0-9]{2}\d{1,4}$", f):
            e["flightNumbers"] = f"Invalid flight number {f} (e.g. BS141)"
    check_range(e, i.booking_date_from, i.booking_date_to, "bookingDateFrom", "bookingDateTo")
    if existing is not None and i.max_usage is not None and i.max_usage < existing.usage_count:
        e["maxUsage"] = f"Already used {existing.usage_count} times"
    if i.passenger_types:
        check_ptcs(db, e, "passengerTypes", i.passenger_types)
    return e


def apply_tour(db: Session, row: TourCode, i: TourCodeIn) -> None:
    from decimal import Decimal

    for k, v in i.model_dump().items():
        setattr(row, k, Decimal(str(v)) if isinstance(v, float) else v)
    row.segments = [s.model_dump() for s in i.segments]
    if row.discount_mode == "FIXED_AMOUNT" and not row.discount_currency:
        row.discount_currency = "BDT"  # TourCodeCreate.html has no currency: a fixed discount is in the base currency
    if row.usage_count is None:
        row.usage_count = 0


TOUR_CHANNEL_FILTER = {"GDS": "GDS", "WEB": "WEB", "MOBILE": "WEB", "AGENCY": "AGENCY", "BO": "BO"}


def _tour_filters(s, q):
    from sqlalchemy import String, cast, or_

    ch = TOUR_CHANNEL_FILTER.get((q.get("channel") or "").upper())
    today = datetime.now().date()
    return where_all(
        s, status_filter(TourCode, q), contains(TourCode.code, q.get("search")),
        TourCode.usage_count > 0 if q.get("used") == "true" else None,
        or_(TourCode.status == "INACTIVE", TourCode.booking_date_to < today) if q.get("deactivated") == "true" else None,
        cast(TourCode.channels, String).like(f'%"{ch}"%') if ch else None,
    )


class TourUsageOut(ApiModel):
    transaction_at: datetime
    type: str
    pnr: str
    ticket_number: str
    pax_id: str
    channel: str


def _tour_usage_route(router: APIRouter) -> None:
    @router.get("/{id_}/usage", response_model=list[TourUsageOut], response_model_by_alias=True, summary="Bookings (ISSUE ledger rows) that used the tour code")
    def tour_usage(db: Db, id_: int):
        from app.models import Transaction

        t = db.get(TourCode, id_)
        if t is None:
            raise ApiError(404, "Tour code not found")
        rows = db.scalars(select(Transaction).where(Transaction.tour_code == t.code, Transaction.type == "ISSUE").order_by(Transaction.transaction_at)).all()
        return [TourUsageOut.model_validate(r) for r in rows]


tour_codes = Resource(
    path="/tour-codes", entity="tour-code", tag="Tour codes", model=TourCode, out=TourCodeOut, inp=TourCodeIn, label=lambda r: r.code, validate=validate_tour, apply=apply_tour,
    filters=_tour_filters, extra=[_tour_usage_route],
    order_by=lambda q: (TourCode.code,), statuses=("ACTIVE", "INACTIVE"),
    before_delete=lambda db, r: "The tour code has been used; deactivate it instead" if r.usage_count else None, not_found="Tour code not found",
)
