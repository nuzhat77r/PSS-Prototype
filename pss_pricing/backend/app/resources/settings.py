"""Other settings: passenger types, exchange rates (+ history, schedule), currency restrictions, POS currencies,
fare seasons, time-limit templates."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any, Literal

from fastapi import APIRouter
from pydantic import Field, computed_field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, contains, raise_invalid, sort_param, status_filter, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.history import User, log
from app.models import CurrencyRestriction, ExchangeRate, ExchangeRateHistory, FareClass, FareSeason, PassengerType, PosCurrency, ScheduledRate, TimeLimitTemplate
from app.resources.common import Ccy, Country, Status, Upper, check_range
from app.schemas import ApiModel

# ---------- passenger types ----------

PAX_KINDS = ("PASSENGER", "CHILD", "INFANT", "STUDENT", "SENIOR", "MILITARY", "CORPORATE")
#: The engine keys passengers ADT / CHD / INF and reads the English row of each code.
ENGINE_PTCS = ("ADT", "CHD", "INF")


class PassengerTypeOut(ApiModel):
    id: int
    code: str
    designation: str
    description: str
    type: str
    language: str
    min_age: int | None
    max_age: int | None
    price_percentage: float
    seats_occupied: int
    ticket_count: int
    birth_date_required: bool
    include_by_default: bool
    display_front_office: bool
    display_back_office: bool
    display_extranet: bool
    export_to_atpco: bool
    regroupment_code: str
    ssr_code: str | None
    title: str
    note: str
    mileage_rate: float
    web_checkin: bool
    gds_eligible: bool
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    created_by: str
    updated_at: datetime
    updated_by: str


class PassengerTypeIn(ApiModel):
    code: Annotated[Upper, Field(pattern=r"^[A-Z]{3}$", description="IATA code, exactly 3 letters (ADT, CHD, INF, STU…)")]
    designation: Annotated[str, Field(min_length=1, max_length=40)]
    description: Annotated[str, Field(max_length=80)] = ""
    type: Upper
    language: Literal["English", "Bengali", "Arabic"] = "English"
    min_age: Annotated[int | None, Field(ge=0, le=120)] = None
    max_age: Annotated[int | None, Field(ge=0, le=120)] = None
    price_percentage: Annotated[float, Field(ge=0, le=1000, description="% of the adult base fare (D5, last resort)")] = 100
    seats_occupied: Annotated[int, Field(ge=0, le=10, description="0 = lap infant")] = 1
    ticket_count: Annotated[int, Field(ge=1, le=10)] = 1
    birth_date_required: bool = False
    include_by_default: bool = True
    display_front_office: bool = False
    display_back_office: bool = False
    display_extranet: bool = False
    export_to_atpco: bool = True
    regroupment_code: Upper = "AD"
    ssr_code: Upper | None = None
    title: Literal["Mr.", "Ms.", "Mrs.", "Dr.", "Prof.", ""] = "Mr."
    note: Annotated[str, Field(max_length=1000)] = ""
    mileage_rate: Annotated[float, Field(ge=0, le=1000)] = 100
    web_checkin: bool = False
    gds_eligible: bool = False
    status: Status = "ACTIVE"
    effective_from: date | None = None
    effective_to: date | None = None


def validate_pax(db: Session, i: PassengerTypeIn, existing) -> Errors:
    e: Errors = {}
    clash = db.scalar(select(PassengerType).where(PassengerType.code == i.code, PassengerType.language == i.language))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["code"] = Conflict(f'IATA Code "{i.code}" already exists for {i.language} language')
    if existing is not None and existing.language == "English" and existing.code in ENGINE_PTCS and (i.code != existing.code or i.language != "English"):
        e["code"] = f"{existing.code} (English) is used by the pricing engine: its IATA code and language cannot change"
    if i.type not in PAX_KINDS:
        e["type"] = f"Type must be one of {', '.join(PAX_KINDS)}"
    if i.min_age is not None and i.max_age is not None and i.max_age < i.min_age:
        e["maxAge"] = "Max age must be ≥ min age"
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    return e


passenger_types = Resource(
    path="/passenger-types", entity="passenger-type", tag="Passenger types", model=PassengerType, out=PassengerTypeOut, inp=PassengerTypeIn,
    label=lambda r: f"{r.code} {r.designation}", validate=validate_pax,
    filters=lambda s, q: where_all(s, status_filter(PassengerType, q), PassengerType.type == q["type"].upper() if q.get("type") else None,
                                   PassengerType.language == q["language"] if q.get("language") else None,
                                   or_(contains(PassengerType.code, q.get("search")), contains(PassengerType.designation, q.get("search")),
                                       contains(PassengerType.description, q.get("search")), contains(PassengerType.type, q.get("search"))) if q.get("search") else None),
    order_by=lambda q: (PassengerType.id,) if q.get("sort") == "id" else sort_param(q, {"code": PassengerType.code, "designation": PassengerType.designation}, "code"),
    before_delete=lambda db, r: "ADT, CHD and INF cannot be deleted; deactivate them instead" if r.code in ENGINE_PTCS and r.language == "English" else None,
    not_found="Passenger type not found",
)


# ---------- exchange rates ----------


class ExchangeRateOut(ApiModel):
    id: int
    code: str
    name: str
    rate: float | None = Field(description="BDT per 1 unit of this currency (D2)")
    decimals: int
    rounding_unit: float
    rounding_mode: str
    is_base: bool
    status: str
    rate_effective_at: datetime | None
    created_at: datetime
    created_by: str
    updated_at: datetime
    updated_by: str


class ExchangeRateIn(ApiModel):
    code: Annotated[Ccy, Field(description="ISO 4217")]
    name: Annotated[str, Field(min_length=1, max_length=60)]
    rate: Annotated[float | None, Field(gt=0, description="BDT per 1 unit (USD ≈ 122)")] = None
    decimals: Annotated[int, Field(ge=0, le=3)] = 2
    rounding_unit: Annotated[float | None, Field(gt=0, description="default 10^-decimals")] = None
    rounding_mode: Annotated[str, Field(pattern=r"^(HALF_UP|UP|DOWN)$")] = "HALF_UP"
    status: Annotated[str, Field(pattern=r"^(ACTIVE|INACTIVE)$")] = "ACTIVE"


def validate_rate(db: Session, i: ExchangeRateIn, existing) -> Errors:
    e: Errors = {}
    clash = db.scalar(select(ExchangeRate).where(ExchangeRate.code == i.code))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["code"] = Conflict(f"Currency code {i.code} already exists.")
    if existing is not None and existing.code != i.code:
        e["code"] = "The currency code cannot be changed"
    if i.status == "ACTIVE" and i.rate is None:
        e["rate"] = "Rate is required for an active currency"
    if i.code == "BDT":
        if i.rate is not None and i.rate != 1:
            e["rate"] = "BDT is the base currency: its rate is fixed at 1"
        if i.status != "ACTIVE":
            e["status"] = "BDT is the base currency and cannot be deactivated"
    return e


def apply_rate(db: Session, row: ExchangeRate, i: ExchangeRateIn) -> None:
    row.code, row.name, row.decimals, row.rounding_mode, row.status = i.code, i.name, i.decimals, i.rounding_mode, i.status
    row.rate = Decimal(1) if i.code == "BDT" else (Decimal(str(i.rate)) if i.rate is not None else None)
    row.rounding_unit = Decimal(str(i.rounding_unit)) if i.rounding_unit else Decimal(1).scaleb(-i.decimals)
    row.is_base = i.code == "BDT"


def rate_history(db: Session, row: ExchangeRate, before: dict | None, user: str, now: datetime) -> None:
    old = Decimal(str(before["rate"])) if before and before.get("rate") is not None else None
    if before is None or old != row.rate:
        row.rate_effective_at = now
        db.add(ExchangeRateHistory(currency_code=row.code, changed_at=now, old_rate=old, new_rate=row.rate, change_type="CREATE" if before is None else "MANUAL_UPDATE",
                                   effective_at=now, modified_by=user, status="APPLIED"))
    if before is not None and before.get("status") != row.status:
        db.add(ExchangeRateHistory(currency_code=row.code, changed_at=now, old_rate=row.rate, new_rate=row.rate, change_type="STATUS_CHANGE",
                                   effective_at=now, modified_by=user, status="APPLIED"))


class RateHistoryOut(ApiModel):
    id: int
    currency_code: str
    changed_at: datetime
    old_rate: float | None
    new_rate: float | None
    change_type: str
    effective_at: datetime
    modified_by: str
    status: str
    schedule_id: int | None = None


class RateStatsOut(ApiModel):
    code: str
    history_count: int
    scheduled_count: int = Field(description="Pending scheduled rates")


class ScheduleIn(ApiModel):
    new_rate: Annotated[float, Field(gt=0)]
    effective_at: Annotated[datetime, Field(description="GMT instant the rate applies from (must be in the future)")]


class ScheduleOut(ApiModel):
    id: int
    currency_code: str
    new_rate: float
    effective_at: datetime
    status: str
    created_at: datetime
    created_by: str


def apply_due_schedules(db: Session, now: datetime) -> int:
    """Apply PENDING scheduled rates whose time has come (rate, history SCHEDULED_UPDATE, APPLIED). Returns how many."""
    due = db.scalars(select(ScheduledRate).where(ScheduledRate.status == "PENDING", ScheduledRate.effective_at <= now).order_by(ScheduledRate.effective_at)).all()
    for s in due:
        row = db.scalar(select(ExchangeRate).where(ExchangeRate.code == s.currency_code))
        if row is None:
            s.status = "CANCELLED"
            continue
        old = row.rate
        row.rate, row.rate_effective_at = s.new_rate, s.effective_at
        pending = db.scalar(select(ExchangeRateHistory).where(ExchangeRateHistory.schedule_id == s.id, ExchangeRateHistory.status == "PENDING"))
        if pending is not None:
            pending.old_rate, pending.status = old, "APPLIED"
        else:
            db.add(ExchangeRateHistory(currency_code=row.code, changed_at=now, old_rate=old, new_rate=s.new_rate, change_type="SCHEDULED_UPDATE",
                                       effective_at=s.effective_at, modified_by=s.created_by, status="APPLIED", schedule_id=s.id))
        s.status = "APPLIED"
        log(db, "exchange-rate", row.id, row.code, "update", f"Scheduled rate applied: {old} → {s.new_rate}", s.created_by, now)
    if due:
        db.commit()
    return len(due)


def rate_extra(router: APIRouter) -> None:
    def find(db: Session, code: str) -> ExchangeRate:
        row = db.scalar(select(ExchangeRate).where(ExchangeRate.code == code.upper()))
        if row is None:
            raise ApiError(404, "Currency not found")
        return row

    @router.get("/{code}/history", response_model=list[RateHistoryOut], response_model_by_alias=True)
    def history(db: Db, now: Now, code: str):
        """Rate changes of one currency, newest first (manual and scheduled)."""
        apply_due_schedules(db, now)
        find(db, code)
        return db.scalars(select(ExchangeRateHistory).where(ExchangeRateHistory.currency_code == code.upper()).order_by(ExchangeRateHistory.changed_at.desc(), ExchangeRateHistory.id.desc())).all()

    @router.get("/stats", response_model=list[RateStatsOut], response_model_by_alias=True)
    def stats(db: Db, now: Now):
        """History and pending-schedule counts per currency (Exchange Rate screen: "View (n)", "Schedule (n)")."""
        apply_due_schedules(db, now)
        hist: dict[str, int] = {}
        for c in db.scalars(select(ExchangeRateHistory.currency_code)).all():
            hist[c] = hist.get(c, 0) + 1
        sched: dict[str, int] = {}
        for c in db.scalars(select(ScheduledRate.currency_code).where(ScheduledRate.status == "PENDING")).all():
            sched[c] = sched.get(c, 0) + 1
        codes = db.scalars(select(ExchangeRate.code).order_by(ExchangeRate.code)).all()
        return [RateStatsOut(code=c, history_count=hist.get(c, 0), scheduled_count=sched.get(c, 0)) for c in codes]

    @router.get("/{code}/schedule", response_model=list[ScheduleOut], response_model_by_alias=True)
    def schedules(db: Db, now: Now, code: str):
        apply_due_schedules(db, now)
        find(db, code)
        return db.scalars(select(ScheduledRate).where(ScheduledRate.currency_code == code.upper()).order_by(ScheduledRate.effective_at)).all()

    @router.post("/{code}/schedule", response_model=ScheduleOut, status_code=201, response_model_by_alias=True)
    def schedule(db: Db, now: Now, user: User, code: str, body: ScheduleIn):
        """Schedule a rate change at a future GMT instant. The engine uses it for sales from that instant on."""
        row = find(db, code)
        if row.is_base:
            raise ApiError(400, "Validation failed", {"code": "BDT is the base currency"})
        at = body.effective_at if body.effective_at.tzinfo else body.effective_at.replace(tzinfo=now.tzinfo)
        if at <= now:
            raise ApiError(400, "Validation failed", {"effectiveAt": "Effective date must be in the future."})
        if db.scalar(select(ScheduledRate).where(ScheduledRate.currency_code == row.code, ScheduledRate.effective_at == at, ScheduledRate.status == "PENDING")):
            raise ApiError(409, "Validation failed", {"effectiveAt": "A rate is already scheduled for this instant"})
        s = ScheduledRate(currency_code=row.code, new_rate=Decimal(str(body.new_rate)), effective_at=at, status="PENDING", created_at=now, created_by=user)
        db.add(s)
        db.flush()
        db.add(ExchangeRateHistory(currency_code=row.code, changed_at=now, old_rate=row.rate, new_rate=s.new_rate, change_type="SCHEDULED_UPDATE", effective_at=at,
                                   modified_by=user, status="PENDING", schedule_id=s.id))
        log(db, "exchange-rate", row.id, row.code, "update", f"Rate {body.new_rate} scheduled from {at.isoformat()}", user, now)
        db.commit()
        return s

    @router.delete("/{code}/schedule/{schedule_id}", status_code=204)
    def cancel(db: Db, now: Now, user: User, code: str, schedule_id: int):
        row = find(db, code)
        s = db.get(ScheduledRate, schedule_id)
        if s is None or s.currency_code != row.code:
            raise ApiError(404, "Scheduled rate not found")
        if s.status != "PENDING":
            raise ApiError(409, "Only a pending rate can be cancelled")
        s.status = "CANCELLED"
        for h in db.scalars(select(ExchangeRateHistory).where(ExchangeRateHistory.schedule_id == s.id, ExchangeRateHistory.status == "PENDING")).all():
            h.status = "CANCELLED"
        db.add(ExchangeRateHistory(currency_code=row.code, changed_at=now, old_rate=s.new_rate, new_rate=None, change_type="SCHEDULE_CANCELLED", effective_at=s.effective_at,
                                   modified_by=user, status="CANCELLED", schedule_id=s.id))
        log(db, "exchange-rate", row.id, row.code, "update", f"Scheduled rate {s.new_rate} cancelled", user, now)
        db.commit()
        from fastapi import Response

        return Response(status_code=204)


exchange_rates = Resource(
    path="/exchange-rates", entity="exchange-rate", tag="Exchange rates", model=ExchangeRate, out=ExchangeRateOut, inp=ExchangeRateIn,
    label=lambda r: r.code, validate=validate_rate, apply=apply_rate, after_save=rate_history,
    filters=lambda s, q: where_all(s, ExchangeRate.status == q["status"].upper() if q.get("status") else None,
                                   or_(contains(ExchangeRate.code, q.get("search")), contains(ExchangeRate.name, q.get("search"))) if q.get("search") else None),
    order_by=lambda q: sort_param(q, {"code": ExchangeRate.code, "name": ExchangeRate.name, "rate": ExchangeRate.rate}, "code"),
    statuses=("ACTIVE", "INACTIVE"),
    before_status=lambda db, r, s: "BDT is the base currency and cannot be deactivated" if r.is_base and s != "ACTIVE" else None,
    before_delete=lambda db, r: "BDT is the base currency and cannot be deleted" if r.is_base else None,
    not_found="Currency not found", extra=[rate_extra],
)


# ---------- currency conversion restrictions ----------


class RestrictionOut(ApiModel):
    id: int
    source: str
    destination: str
    restricted: bool
    updated_at: datetime
    updated_by: str


class RestrictionIn(ApiModel):
    source: Ccy
    destination: Ccy
    restricted: bool = False


def validate_restriction(db: Session, i: RestrictionIn, existing) -> Errors:
    e: Errors = {}
    known = set(db.scalars(select(ExchangeRate.code)).all())
    for k in ("source", "destination"):
        if getattr(i, k) not in known and not (k == "destination" and getattr(i, k) == "NUC"):
            e[k] = f"Unknown currency {getattr(i, k)}"
    if i.source == i.destination:
        e["destination"] = "Destination must differ from source"
    clash = db.scalar(select(CurrencyRestriction).where(CurrencyRestriction.source == i.source, CurrencyRestriction.destination == i.destination))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["destination"] = Conflict(f"{i.source} → {i.destination} already exists")
    if i.restricted and "BDT" in (i.source, i.destination):
        # SRS 2.20: conversions with the base currency can never be fully restricted; we keep BDT pairs allowed.
        other = i.destination if i.source == "BDT" else i.source
        reverse = db.scalar(select(CurrencyRestriction).where(CurrencyRestriction.source == (i.destination), CurrencyRestriction.destination == i.source))
        if reverse is not None and reverse.restricted:
            e["restricted"] = f"BDT ↔ {other} cannot be restricted in both directions"
    return e


class RestrictionBulkIn(ApiModel):
    pairs: Annotated[list[RestrictionIn], Field(min_length=1, max_length=2000)]


def restriction_extra(router: APIRouter) -> None:
    @router.put("/bulk", response_model=list[RestrictionOut], response_model_by_alias=True)
    def bulk(db: Db, now: Now, user: User, body: RestrictionBulkIn):
        """Set Restricted on many From -> To pairs at once (the Currency Conversion Restrictions matrix: a toggle or Select All).

        A pair without a row is allowed; a row is created or updated for each pair given. All or nothing."""
        e: Errors = {}
        rows = {(r.source, r.destination): r for r in db.scalars(select(CurrencyRestriction)).all()}
        wanted = {(p.source, p.destination): p.restricted for p in body.pairs}
        for n, p in enumerate(body.pairs):
            for k, msg in validate_restriction(db, p, rows.get((p.source, p.destination))).items():
                if k == "restricted" and wanted.get((p.destination, p.source)) is False:
                    continue  # the reverse pair is un-restricted in the same request
                e[f"pairs.{n}.{k}"] = f"{p.source} → {p.destination}: {msg}"
        for (src, dst), r in wanted.items():
            if r and "BDT" in (src, dst) and wanted.get((dst, src)) is True:
                other = dst if src == "BDT" else src
                e.setdefault("pairs", f"BDT ↔ {other} cannot be restricted in both directions")
        raise_invalid(e)
        out = []
        for p in body.pairs:
            row = rows.get((p.source, p.destination))
            label = f"{p.source} → {p.destination}"
            if row is None:
                row = CurrencyRestriction(source=p.source, destination=p.destination, restricted=p.restricted, created_at=now, created_by=user, updated_at=now, updated_by=user)
                db.add(row)
                db.flush()
                rows[(p.source, p.destination)] = row
                log(db, "currency-restriction", row.id, label, "create", f"Restricted: {p.restricted}", user, now)
            elif row.restricted != p.restricted:
                row.restricted, row.updated_at, row.updated_by = p.restricted, now, user
                log(db, "currency-restriction", row.id, label, "update", f"Restricted: {not p.restricted} → {p.restricted}", user, now)
            out.append(row)
        db.commit()
        return out


currency_restrictions = Resource(
    path="/currency-restrictions", entity="currency-restriction", tag="Currency restrictions", model=CurrencyRestriction, out=RestrictionOut, inp=RestrictionIn,
    label=lambda r: f"{r.source} → {r.destination}", validate=validate_restriction,
    filters=lambda s, q: where_all(s, or_(CurrencyRestriction.source == q["currency"].upper(), CurrencyRestriction.destination == q["currency"].upper()) if q.get("currency") else None,
                                   CurrencyRestriction.restricted == (q["restricted"] == "true") if q.get("restricted") in ("true", "false") else None),
    order_by=lambda q: (CurrencyRestriction.source, CurrencyRestriction.destination),
    operations=frozenset({"list", "get", "create", "update", "delete"}), not_found="Currency restriction not found", extra=[restriction_extra],
)


class PosCurrencyOut(ApiModel):
    id: int
    country: str
    currencies: list[str]
    default_currency: str
    status: str
    updated_at: datetime
    updated_by: str


class PosCurrencyIn(ApiModel):
    country: Annotated[Country, Field(description="POS country (ISO 3166 alpha-2)")]
    currencies: Annotated[list[Ccy], Field(min_length=1, description="Sale currencies allowed at this POS")]
    default_currency: Ccy
    status: Annotated[str, Field(pattern=r"^(ACTIVE|INACTIVE)$")] = "ACTIVE"


def validate_pos(db: Session, i: PosCurrencyIn, existing) -> Errors:
    e: Errors = {}
    known = set(db.scalars(select(ExchangeRate.code).where(ExchangeRate.status == "ACTIVE")).all())
    bad = [c for c in i.currencies if c not in known]
    if bad:
        e["currencies"] = f"Unknown or inactive currency {', '.join(bad)}"
    if i.default_currency not in i.currencies:
        e["defaultCurrency"] = "The default currency must be one of the allowed currencies"
    clash = db.scalar(select(PosCurrency).where(PosCurrency.country == i.country))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["country"] = Conflict(f"POS {i.country} already has a currency setting")
    return e


pos_currencies = Resource(
    path="/pos-currencies", entity="pos-currency", tag="Currency restrictions", model=PosCurrency, out=PosCurrencyOut, inp=PosCurrencyIn,
    label=lambda r: f"POS {r.country}", validate=validate_pos, order_by=lambda q: (PosCurrency.country,), statuses=("ACTIVE", "INACTIVE"),
    not_found="POS currency setting not found",
)


# ---------- fare seasons ----------


class SeasonOut(ApiModel):
    id: int
    code: str
    name: str
    start_date: date
    end_date: date
    status: str
    created_at: datetime
    updated_at: datetime
    updated_by: str


class SeasonIn(ApiModel):
    code: Annotated[Upper, Field(pattern=r"^[A-Z0-9_-]{1,20}$")]
    name: Annotated[str, Field(min_length=1, max_length=60)]
    start_date: date
    end_date: date
    status: Annotated[str, Field(pattern=r"^(ACTIVE|INACTIVE)$")] = "ACTIVE"


def validate_season(db: Session, i: SeasonIn, existing) -> Errors:
    e: Errors = {}
    check_range(e, i.start_date, i.end_date, "startDate", "endDate")
    for col, v, k in ((FareSeason.code, i.code, "code"), (FareSeason.name, i.name, "name")):
        clash = db.scalar(select(FareSeason).where(col.ilike(v)))
        if clash is not None and (existing is None or clash.id != existing.id):
            e[k] = Conflict(f"Season {v} already exists")
    return e


def season_in_use(db: Session, r: FareSeason) -> str | None:
    from app.models import Fare

    n = db.scalar(select(Fare.id).where(Fare.season_id == r.id).limit(1))
    return "The season has fares; delete or move them first" if n else None


fare_seasons = Resource(
    path="/fare-seasons", entity="fare-season", tag="Fares", model=FareSeason, out=SeasonOut, inp=SeasonIn, label=lambda r: r.name, validate=validate_season,
    filters=lambda s, q: where_all(s, FareSeason.status == q["status"].upper() if q.get("status") else None, contains(FareSeason.name, q.get("search"))),
    order_by=lambda q: (FareSeason.start_date,), statuses=("ACTIVE", "INACTIVE"), before_delete=season_in_use, not_found="Season not found",
)


# ---------- time limit templates ----------

TL_CHANNELS = ("backOffice", "frontOffice", "extranetAgency", "gds")
BAND_KEYS = ("fromMinutes", "toMinutes", "afterBookingMinutes", "beforeFlightMinutes")


def fmt_minutes(m: int) -> str:
    if m and m % 1440 == 0:
        v, u = m // 1440, "day"
    elif m and m % 60 == 0:
        v, u = m // 60, "hour"
    elif m:
        return f"{m} min"
    else:
        v, u = 0, "day"
    return f"{v} {u}{'' if v == 1 else 's'}"


def validate_bands(bands: Any, prefix: str) -> Errors:
    """The Inventory RBD time-limit band rules, with Inventory's messages (spec 02 §1.3.2)."""
    e: Errors = {}
    if not isinstance(bands, dict):
        return {prefix: "Bands must be an object {channel: [band…]}"}
    for ch, rules in bands.items():
        if ch not in TL_CHANNELS:
            e[f"{prefix}.{ch}"] = f"Unknown channel (use {', '.join(TL_CHANNELS)})"
            continue
        if not isinstance(rules, list):
            e[f"{prefix}.{ch}"] = "A list of bands is required"
            continue
        windows = []
        for idx, r in enumerate(rules):
            key = f"{prefix}.{ch}.{idx}"
            vals = [r.get(k) if isinstance(r, dict) else None for k in BAND_KEYS]
            if any(not isinstance(v, int) or isinstance(v, bool) or v < 0 for v in vals):
                e[key] = "All values must be whole numbers ≥ 0"
                continue
            if r.get("status", "active") not in ("active", "inactive"):
                e[key] = "Status must be active or inactive"
                continue
            if r["fromMinutes"] <= r["toMinutes"]:
                e[key] = '"From" must be further from departure than "To"'
                continue
            if r["afterBookingMinutes"] == 0:
                e[key] = '"After booking" must be greater than 0'
            elif r["toMinutes"] == 0 and r["beforeFlightMinutes"] != 0:
                e[key] = f"Cut-off before departure ({fmt_minutes(r['beforeFlightMinutes'])}) must be 0 in the band that ends at departure, or tickets would be due at once"
            elif r["toMinutes"] > 0 and r["beforeFlightMinutes"] >= r["toMinutes"]:
                e[key] = f"Cut-off before departure ({fmt_minutes(r['beforeFlightMinutes'])}) must be shorter than this band's end ({fmt_minutes(r['toMinutes'])}), or tickets would be due at once"
            if r.get("status", "active") == "active":
                windows.append((idx, r))
        windows.sort(key=lambda w: -w[1]["fromMinutes"])
        for (_, a), (j, b) in zip(windows, windows[1:]):
            key = f"{prefix}.{ch}.{j}"
            if b["fromMinutes"] > a["toMinutes"]:
                e.setdefault(key, f"Overlaps the {fmt_minutes(a['fromMinutes'])} – {fmt_minutes(a['toMinutes'])} band")
            elif b["fromMinutes"] < a["toMinutes"]:
                e.setdefault(key, f'Leaves a gap after the {fmt_minutes(a["fromMinutes"])} – {fmt_minutes(a["toMinutes"])} band: bands must be contiguous, so "From" should be {fmt_minutes(a["toMinutes"])}')
    return e


# ---- Time Limit Management screen rows (SRS 2.5): FROM/UNIT/TO/UNIT/AFTER BOOKING/BEFORE FLIGHT/STATUS ----

import re  # noqa: E402

from fastapi import Query  # noqa: E402

from app.models import TimeLimitAssignment  # noqa: E402

#: Distribution Channel select of the screen <-> engine channel (ALL = every channel).
TL_DESIGN_CHANNELS = {"all": "ALL", "backoffice": "BO", "frontoffice": "WEB", "extranet": "AGENCY", "gds": "GDS"}
TL_ENGINE_TO_DESIGN = {v: k for k, v in TL_DESIGN_CHANNELS.items()}
TL_BAND_CHANNEL = {"BO": "backOffice", "WEB": "frontOffice", "AGENCY": "extranetAgency", "GDS": "gds"}
TL_UNITS = {"Days": 1440, "Hours": 60, "Minutes": 1}
_DURATION = re.compile(r"^(\d+(?:\.\d+)?)\s*([A-Za-z]*)$")
_DURATION_UNITS = {"": 60, "m": 1, "min": 1, "mins": 1, "minute": 1, "minutes": 1, "h": 60, "hr": 60, "hrs": 60, "hour": 60, "hours": 60,
                   "d": 1440, "day": 1440, "days": 1440}


def duration_minutes(text: Any) -> int | None:
    """'24 Hours', '1 Hour', '30 Minutes', '2 Days', '1.5 hours'; a bare number is hours. None when unreadable."""
    m = _DURATION.match(str(text if text is not None else "").strip())
    if not m or m[2].lower() not in _DURATION_UNITS:
        return None
    return round(float(m[1]) * _DURATION_UNITS[m[2].lower()])


def normalize_tl_rules(rules: Any, e: Errors, key: str = "rules") -> list[dict]:
    """Validates the screen's rule rows (messages as the screen's "Rule n: ...") and adds their minutes (engine band format)."""
    if not isinstance(rules, list):
        e[key] = "A list of rules is required"
        return []
    out: list[dict] = []
    for n, r in enumerate(rules, 1):
        k = f"{key}.{n - 1}"
        if not isinstance(r, dict):
            e[k] = f"Rule {n}: invalid row"
            continue
        f = str(r.get("from") if r.get("from") is not None else "").strip()
        t = str(r.get("to") if r.get("to") is not None else "").strip()
        fu, tu = r.get("fromUnit") or "Days", r.get("toUnit") or "Days"
        ab, bf = str(r.get("afterBooking") or "").strip(), str(r.get("beforeFlight") or "").strip()
        status = str(r.get("status") or "active").lower()
        if not f or not t:
            e[k] = f"Rule {n}: From and To values are required"
        elif fu not in TL_UNITS or tu not in TL_UNITS:
            e[k] = f"Rule {n}: Unit must be Days, Hours or Minutes"
        elif not f.isdigit() or not t.isdigit():
            e[k] = f"Rule {n}: From and To must be whole numbers"
        elif int(f) * TL_UNITS[fu] <= int(t) * TL_UNITS[tu]:
            e[k] = f"Rule {n}: FROM ({f} {fu}) must be further from departure than TO ({t} {tu})"
        elif not ab or not bf:
            e[k] = f"Rule {n}: After Booking and Before Flight values are required"
        elif duration_minutes(ab) is None:
            e[k] = f'Rule {n}: After Booking "{ab}" is not a duration (e.g. 24 Hours)'
        elif duration_minutes(bf) is None:
            e[k] = f'Rule {n}: Before Flight "{bf}" is not a duration (e.g. 48 Hours)'
        elif status not in ("active", "inactive"):
            e[k] = f"Rule {n}: Status must be active or inactive"
        else:
            out.append({"from": f, "fromUnit": fu, "to": t, "toUnit": tu, "afterBooking": ab, "beforeFlight": bf, "status": status,
                        "fromMinutes": int(f) * TL_UNITS[fu], "toMinutes": int(t) * TL_UNITS[tu],
                        "afterBookingMinutes": duration_minutes(ab), "beforeFlightMinutes": duration_minutes(bf)})
    return out


def bands_from_rules(rows: list[dict], channel: str) -> dict:
    """Template bands for the screen's channel (all = every channel)."""
    band = [{k: r[k] for k in (*BAND_KEYS, "status")} for r in rows]
    engine = TL_DESIGN_CHANNELS.get(channel, "ALL")
    chans = list(TL_BAND_CHANNEL.values()) if engine == "ALL" else [TL_BAND_CHANNEL[engine]]
    return {c: [dict(b) for b in band] for c in chans}


class TemplateOut(ApiModel):
    id: int
    code: str
    name: str
    description: str
    bands: dict
    rules: list[dict] | None = None
    channel: str | None = None
    status: str
    created_at: datetime
    updated_at: datetime
    updated_by: str

    @computed_field
    @property
    def rules_count(self) -> int:
        if self.rules is not None:
            return len(self.rules)
        return max((len(v or []) for v in (self.bands or {}).values()), default=0)  # rules per channel


class TemplateIn(ApiModel):
    code: Annotated[Upper, Field(pattern=r"^[A-Z0-9_-]{1,20}$")]
    name: Annotated[str, Field(min_length=1, max_length=80)]
    description: Annotated[str, Field(max_length=300)] = ""
    bands: Annotated[dict, Field(description='{"backOffice"|"frontOffice"|"extranetAgency"|"gds": [{fromMinutes, toMinutes, afterBookingMinutes, beforeFlightMinutes, status?}]}')] = {}
    rules: Annotated[list[dict] | None, Field(description="Time Limit Management rows [{from, fromUnit, to, toUnit, afterBooking, beforeFlight, status}]; "
                                                          "when given, `bands` is built from them for `channel`")] = None
    channel: Annotated[str | None, Field(description="all | backoffice | frontoffice | extranet | gds (with `rules`)")] = None
    status: Annotated[str, Field(pattern=r"^(ACTIVE|INACTIVE)$")] = "ACTIVE"


def validate_template(db: Session, i: TemplateIn, existing) -> Errors:
    e: Errors
    if i.rules is not None:
        e = {}
        if i.channel is not None and i.channel not in TL_DESIGN_CHANNELS:
            e["channel"] = f"Unknown channel (use {', '.join(TL_DESIGN_CHANNELS)})"
        if not normalize_tl_rules(i.rules, e) and not e:
            e["rules"] = "At least one rule is required"
    else:
        e = validate_bands(i.bands, "bands")
        if not any(i.bands.get(ch) for ch in TL_CHANNELS):
            e.setdefault("bands", "At least one band is required")
    clash = db.scalar(select(TimeLimitTemplate).where(or_(TimeLimitTemplate.code == i.code, TimeLimitTemplate.name.ilike(i.name))))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["code"] = Conflict(f"Template {i.code} / {i.name} already exists")
    return e


def apply_template(db: Session, row: TimeLimitTemplate, i: TemplateIn) -> None:
    row.code, row.name, row.description, row.status = i.code, i.name, i.description, i.status
    if i.rules is not None:
        rows = normalize_tl_rules(i.rules, {})
        row.channel = i.channel or "all"
        row.rules = rows
        row.bands = bands_from_rules(rows, row.channel)
    else:
        row.bands, row.rules, row.channel = i.bands, None, None


# ---- rules per fare basis x PRBD x channel (the "Edit Time Limit" tab) ----


class AssignmentOut(ApiModel):
    id: int
    fare_basis: str
    prbd: str
    channel: str
    rules: list[dict]
    template_code: str | None
    updated_at: datetime
    updated_by: str


class AssignmentsIn(ApiModel):
    fare_bases: Annotated[list[str], Field(description="Fare basis codes; empty = any fare basis")] = []
    prbds: Annotated[list[str], Field(description="PRBD (Inventory RBD) letters; empty = any PRBD")] = []
    channel: Annotated[str, Field(description="all | backoffice | frontoffice | extranet | gds")] = "all"
    rules: Annotated[list[dict], Field(description="[{from, fromUnit, to, toUnit, afterBooking, beforeFlight, status}]; empty = remove the rules")] = []
    template_code: str | None = None


def assignment_out(a: TimeLimitAssignment) -> dict:
    d = AssignmentOut.model_validate(a).model_dump(by_alias=True, mode="json")
    d["channel"] = TL_ENGINE_TO_DESIGN.get(a.channel, a.channel)
    return d


def selection_keys(fare_bases: list[str], prbds: list[str], channel: str) -> list[tuple[str, str, str]]:
    ch = TL_DESIGN_CHANNELS[channel]
    return [(f, p, ch) for f in (fare_bases or ["*"]) for p in (prbds or ["*"])]


def _codes(v: str | None) -> list[str]:
    return [x.strip().upper() for x in (v or "").split(",") if x.strip()]


def tl_assignment_routes(router: APIRouter) -> None:
    @router.get("/assignments", summary="Time Limit Management rules per fare basis x PRBD x channel")
    def list_assignments(db: Db, fare_bases: Annotated[str | None, Query(alias="fareBases")] = None, prbds: str | None = None, channel: str | None = None):
        """Without filters: every stored selection. With fareBases / prbds / channel: the rows of exactly that selection
        (missing fareBases or prbds = "*", i.e. any)."""
        rows = db.scalars(select(TimeLimitAssignment).order_by(TimeLimitAssignment.fare_basis, TimeLimitAssignment.prbd, TimeLimitAssignment.channel)).all()
        if fare_bases is not None or prbds is not None or channel is not None:
            if (channel or "all") not in TL_DESIGN_CHANNELS:
                raise ApiError(400, "Validation failed", {"channel": f"Unknown channel (use {', '.join(TL_DESIGN_CHANNELS)})"})
            keys = set(selection_keys(_codes(fare_bases), _codes(prbds), channel or "all"))
            rows = [r for r in rows if (r.fare_basis, r.prbd, r.channel) in keys]
        return {"items": [assignment_out(r) for r in rows], "total": len(rows)}

    @router.put("/assignments", summary="Save Time Limit Management rules for every fare basis x PRBD combination of a selection")
    def save_assignments(db: Db, now: Now, user: User, body: AssignmentsIn):
        e: Errors = {}
        fbs = sorted({x.strip().upper() for x in body.fare_bases if x.strip()})
        prbds = sorted({x.strip().upper() for x in body.prbds if x.strip()})
        if not fbs and not prbds:
            e["selection"] = "Please select at least one Fare Basis or PRBD before saving rules."
        if body.channel not in TL_DESIGN_CHANNELS:
            e["channel"] = f"Unknown channel (use {', '.join(TL_DESIGN_CHANNELS)})"
        known = set(db.scalars(select(FareClass.code)).all())
        if bad := [f for f in fbs if f not in known]:
            e["fareBases"] = f"Unknown fare basis {', '.join(bad)}"
        if bad := [p for p in prbds if not re.fullmatch(r"[A-Z]", p)]:
            e["prbds"] = f"Invalid PRBD {', '.join(bad)} (one letter)"
        rows = normalize_tl_rules(body.rules, e)
        if e:
            raise ApiError(400, "Validation failed", e)
        existing = {(a.fare_basis, a.prbd, a.channel): a for a in db.scalars(select(TimeLimitAssignment)).all()}
        saved = removed = 0
        for fb, p, ch in selection_keys(fbs, prbds, body.channel):
            label = f"{fb} / {p} / {TL_ENGINE_TO_DESIGN[ch]}"
            a = existing.get((fb, p, ch))
            if not rows:
                if a is not None:
                    log(db, "time-limit-assignment", a.id, label, "delete", f"Removed the time limit rules of {label}", user, now, before=assignment_out(a))
                    db.delete(a)
                    removed += 1
                continue
            if a is None:
                a = TimeLimitAssignment(fare_basis=fb, prbd=p, channel=ch, rules=rows, template_code=body.template_code,
                                        created_at=now, created_by=user, updated_at=now, updated_by=user)
                db.add(a)
                db.flush()
                log(db, "time-limit-assignment", a.id, label, "create", f"{len(rows)} time limit rules for {label}", user, now, after=assignment_out(a))
            else:
                if a.rules == rows and a.template_code == body.template_code:
                    continue
                before = assignment_out(a)
                a.rules, a.template_code, a.updated_at, a.updated_by = rows, body.template_code, now, user
                db.flush()
                log(db, "time-limit-assignment", a.id, label, "update", f"{len(rows)} time limit rules for {label}", user, now, before=before, after=assignment_out(a))
            saved += 1
        db.commit()
        keys = set(selection_keys(fbs, prbds, body.channel))
        items = [assignment_out(a) for a in db.scalars(select(TimeLimitAssignment)).all() if (a.fare_basis, a.prbd, a.channel) in keys]
        return {"saved": saved, "removed": removed, "items": items}


time_limit_templates = Resource(
    path="/time-limit-templates", entity="time-limit-template", tag="Time limits", model=TimeLimitTemplate, out=TemplateOut, inp=TemplateIn,
    label=lambda r: r.name, validate=validate_template, apply=apply_template,
    filters=lambda s, q: where_all(s, contains(TimeLimitTemplate.name, q.get("search"))), order_by=lambda q: (TimeLimitTemplate.name,),
    statuses=("ACTIVE", "INACTIVE"),
    before_delete=lambda db, r: "Fare classes use this template" if db.scalar(select(FareClass.id).where(FareClass.time_limit_code == r.code).limit(1)) else None,
    not_found="Template not found", extra=[tl_assignment_routes],
)
