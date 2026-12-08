"""Fares: /fares (+ /fares/check, /fares/duplicate, /fares/global-modification as a background job) and /add-ons."""

import re
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, snapshot, sort_param, status_filter, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.history import User, log
from app.jobs import JobOut, enqueue, handler
from app.models import AddOn, ExchangeRate, Fare, FareClass, FareSeason, Job, Quote
from app.resources.common import Ccy, Channels, Iata, Status, Upper, airport_warnings, check_currency, check_ptcs, check_range
from app.schemas import ApiModel


class FareOut(ApiModel):
    id: int
    fare_class_id: int
    fare_class_code: str
    rbd_code: str
    season_id: int | None
    season_code: str | None
    origin: str
    destination: str
    currency: str
    ptc: str
    ow_amount: float | None
    rt_amount: float | None
    yq: float
    yr: float
    gds_ow_amount: float | None
    gds_rt_amount: float | None
    gds_yq: float | None
    gds_yr: float | None
    baggage_unit: str
    baggage_allowance: float | None
    excess_per_kg: float | None
    channels: list[str]
    rule_code: str | None
    routing_type: str
    mpm: int | None
    derived_from_fare_id: int | None
    derivation_pct: float | None
    coupons_ow: int | None = 0
    coupons_rt: int | None = 0
    ffp_miles_ow: int | None = None
    ffp_miles_rt: int | None = None
    fare_class_name: str = ""
    season_name: str | None = None
    season_start: date | None = None
    season_end: date | None = None
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    created_by: str
    updated_at: datetime
    updated_by: str
    warnings: list[str] = []

    @model_validator(mode="before")
    @classmethod
    def from_row(cls, v):
        if isinstance(v, Fare):
            d = {k: getattr(v, k) for k in v.__mapper__.columns.keys()}
            d["fare_class_code"] = v.fare_class.code if v.fare_class else ""
            d["fare_class_name"] = v.fare_class.name if v.fare_class else ""
            d["rbd_code"] = v.fare_class.rbd_code if v.fare_class else ""
            d["season_code"] = v.season.code if v.season else None
            d["season_name"] = v.season.name if v.season else None
            d["season_start"] = v.season.start_date if v.season else None
            d["season_end"] = v.season.end_date if v.season else None
            d["warnings"] = getattr(v, "warnings", [])
            return d
        return v


Amount = Annotated[float | None, Field(ge=0)]


class FareIn(ApiModel):
    fare_class_code: Annotated[Upper, Field(description="An ACTIVE fare class")]
    season_code: Annotated[Upper | None, Field(description="null = all year")] = None
    origin: Iata
    destination: Iata
    currency: Annotated[Upper, Field(pattern=r"^([A-Z]{3})$", description="Active currency, or NR (not rated, never saleable)")]
    ptc: Annotated[Upper, Field(pattern=r"^[A-Z]{3}$")] = "ADT"
    ow_amount: Annotated[float | None, Field(gt=0)] = None
    rt_amount: Amount = None
    yq: Annotated[float, Field(ge=0)] = 0
    yr: Annotated[float, Field(ge=0)] = 0
    gds_ow_amount: Amount = None
    gds_rt_amount: Amount = None
    gds_yq: Amount = None
    gds_yr: Amount = None
    baggage_unit: Literal["KG", "PC"] = "KG"
    baggage_allowance: Amount = None
    excess_per_kg: Amount = None
    channels: Annotated[Channels, Field(description="BO, WEB, AGENCY, GDS; empty = all")] = []
    rule_code: Upper | None = None
    routing_type: Literal["ROUTING", "MILEAGE"] = "ROUTING"
    mpm: Annotated[int | None, Field(gt=0)] = None
    derived_from_fare_id: int | None = None
    derivation_pct: Annotated[float | None, Field(ge=0, le=1000)] = None
    coupons_ow: Annotated[int | None, Field(ge=0, le=99)] = 0
    coupons_rt: Annotated[int | None, Field(ge=0, le=99)] = 0
    ffp_miles_ow: Annotated[int | None, Field(ge=0)] = None
    ffp_miles_rt: Annotated[int | None, Field(ge=0)] = None
    status: Status = "ACTIVE"
    effective_from: date | None = None
    effective_to: date | None = None


def _overlap(a0, a1, b0, b1) -> bool:
    lo = max(a0 or date.min, b0 or date.min)
    hi = min(a1 or date.max, b1 or date.max)
    return lo <= hi


def conflicts(db: Session, fc_id: int, origin: str, dest: str, ccy: str, ptc: str, season: FareSeason | None, eff_from, eff_to, channels: list[str],
              exclude_id: int | None = None, exclude_ids: frozenset[int] = frozenset()) -> Fare | None:
    """A fare row with the same key whose season, validity and channels overlap (SRS 2.11 rule 3)."""
    rows = db.scalars(select(Fare).where(Fare.fare_class_id == fc_id, Fare.origin == origin, Fare.destination == dest, Fare.currency == ccy,
                                         Fare.ptc == ptc, Fare.status != "INACTIVE")).all()
    for r in rows:
        if r.id == exclude_id or r.id in exclude_ids:
            continue
        s1 = (season.start_date, season.end_date) if season else (None, None)
        s2 = (r.season.start_date, r.season.end_date) if r.season else (None, None)
        if not _overlap(*s1, *s2) or not _overlap(eff_from, eff_to, r.effective_from, r.effective_to):
            continue
        if channels and r.channels and not set(channels) & set(r.channels):
            continue
        return r
    return None


def validate_fare(db: Session, i: FareIn, existing, exclude_ids: frozenset[int] = frozenset()) -> Errors:
    e: Errors = {}
    fc = db.scalar(select(FareClass).where(FareClass.code == i.fare_class_code))
    if fc is None:
        e["fareClassCode"] = f"Fare class {i.fare_class_code} not found"
    elif fc.status != "ACTIVE" and i.status == "ACTIVE":
        e["fareClassCode"] = f"Fare class {fc.code} is not active (fares can only be created for active fare classes)"
    season = None
    if i.season_code:
        season = db.scalar(select(FareSeason).where(FareSeason.code == i.season_code))
        if season is None:
            e["seasonCode"] = f"Season {i.season_code} not found"
    if i.origin == i.destination:
        e["destination"] = "Destination must differ from origin"
    if i.currency != "NR":
        check_currency(db, e, "currency", i.currency)
    check_ptcs(db, e, "ptc", [i.ptc], extra=())
    if i.ow_amount is None and not i.rt_amount and i.currency != "NR":
        e["owAmount"] = "Enter an OW amount, an RT amount, or both"
    if i.rule_code:
        from app.models import Rule

        if not db.scalar(select(Rule.id).where(Rule.code == i.rule_code)):
            e["ruleCode"] = f"Rule {i.rule_code} not found"
    if i.derived_from_fare_id is not None and (existing is not None and i.derived_from_fare_id == existing.id or db.get(Fare, i.derived_from_fare_id) is None):
        e["derivedFromFareId"] = "Base fare not found (and must not be the fare itself)"
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    if fc is not None and "seasonCode" not in e and i.status != "INACTIVE":
        clash = conflicts(db, fc.id, i.origin, i.destination, i.currency, i.ptc, season, i.effective_from, i.effective_to, i.channels, existing.id if existing else None, exclude_ids)
        if clash is not None:
            e["fareClassCode"] = Conflict(f"Overlaps fare #{clash.id} ({fc.code} {i.origin}-{i.destination} {i.currency} {i.ptc}): same key, overlapping season and dates")
    return e


def apply_fare(db: Session, row: Fare, i: FareIn) -> None:
    dec = lambda v: Decimal(str(v)) if v is not None else None  # noqa: E731
    row.fare_class = db.scalar(select(FareClass).where(FareClass.code == i.fare_class_code))
    row.season = db.scalar(select(FareSeason).where(FareSeason.code == i.season_code)) if i.season_code else None
    row.origin, row.destination, row.currency, row.ptc = i.origin, i.destination, i.currency, i.ptc
    row.ow_amount, row.rt_amount = dec(i.ow_amount), dec(i.rt_amount) if i.rt_amount else None
    row.yq, row.yr = dec(i.yq), dec(i.yr)
    row.gds_ow_amount, row.gds_rt_amount, row.gds_yq, row.gds_yr = dec(i.gds_ow_amount), dec(i.gds_rt_amount), dec(i.gds_yq), dec(i.gds_yr)
    row.baggage_unit, row.baggage_allowance, row.excess_per_kg = i.baggage_unit, dec(i.baggage_allowance), dec(i.excess_per_kg)
    row.channels, row.rule_code, row.routing_type, row.mpm = i.channels, i.rule_code, i.routing_type, i.mpm
    row.derived_from_fare_id, row.derivation_pct = i.derived_from_fare_id, dec(i.derivation_pct)
    row.status, row.effective_from, row.effective_to = i.status, i.effective_from, i.effective_to
    row.coupons_ow, row.coupons_rt, row.ffp_miles_ow, row.ffp_miles_rt = i.coupons_ow, i.coupons_rt, i.ffp_miles_ow, i.ffp_miles_rt


def fare_filters(s, q):
    fc = (q.get("fareClassCode") or "").upper()
    return where_all(
        s, status_filter(Fare, q),
        Fare.origin == q["origin"].upper() if q.get("origin") else None,
        Fare.destination == q["destination"].upper() if q.get("destination") else None,
        Fare.currency == q["currency"].upper() if q.get("currency") else None,
        Fare.ptc == q["ptc"].upper() if q.get("ptc") else None,
        Fare.fare_class_id.in_(select(FareClass.id).where(FareClass.code == fc)) if fc else None,
        Fare.fare_class_id.in_(select(FareClass.id).where(FareClass.rbd_code == q["rbd"].upper())) if q.get("rbd") else None,
        Fare.season_id.in_(select(FareSeason.id).where(FareSeason.code == q["seasonCode"].upper())) if q.get("seasonCode") else None,
        Fare.baggage_unit == q["baggageUnit"].upper() if q.get("baggageUnit") else None,
        Fare.fare_class_id.in_(_ids(q["fareClassIds"])) if q.get("fareClassIds") else None,
        period_filter(q["period"]) if q.get("period") else None,
    )


def _ids(v: str) -> list[int]:
    return [int(x) for x in str(v).split(",") if x.strip().isdigit()]


def period_filter(code: str):
    """View Fares "Period": fares filed for that season, plus all-year fares valid during it."""
    from sqlalchemy import and_, or_

    code = code.upper()
    sid = select(FareSeason.id).where(FareSeason.code == code).scalar_subquery()
    start = select(FareSeason.start_date).where(FareSeason.code == code).scalar_subquery()
    end = select(FareSeason.end_date).where(FareSeason.code == code).scalar_subquery()
    return or_(Fare.season_id == sid, and_(Fare.season_id.is_(None), or_(Fare.effective_from.is_(None), Fare.effective_from <= end),
                                            or_(Fare.effective_to.is_(None), Fare.effective_to >= start)))


# ---------- fares check ----------


class CheckIssue(ApiModel):
    rule_code: str
    severity: Literal["WARNING", "ERROR"]
    message: str


class CheckResult(ApiModel):
    fare_id: int
    status: Literal["PASS", "WARNING", "ERROR"]
    fare_basis: str
    route: str
    passenger_type: str
    issues: list[CheckIssue]


class FallbackRoute(ApiModel):
    route: str
    rbd: str
    quotes: int


class CheckOut(ApiModel):
    counts: dict[str, int]
    results: list[CheckResult]
    fallback_priced: list[FallbackRoute] = Field(description="Routes/RBDs priced with DUMMY_V1 in the last `days` days: file fares for them")


class CheckIn(ApiModel):
    fare_class_codes: list[Upper] = []
    season_code: Upper | None = None
    origin: Upper | None = None
    destination: Upper | None = None
    ptc: Upper | None = None
    days: Annotated[int, Field(ge=1, le=365)] = 30
    only_problems: bool = False


# ---------- duplicate ----------


class DuplicateIn(ApiModel):
    fare_ids: Annotated[list[int], Field(description="Fares to copy; empty = every fare matching origin/destination")] = []
    origin: Upper | None = None
    destination: Upper | None = None
    mode: Annotated[Literal["OPPOSITE", "COPY"], Field(description="OPPOSITE: same fare in the reverse direction; COPY: same route to targetSeasonCode")] = "OPPOSITE"
    target_season_code: Upper | None = None


class DuplicateOut(ApiModel):
    created: list[int]
    skipped: list[dict]


# ---------- global modification ----------

ADJUST_RE = re.compile(r"^[+-]\d+(\.\d+)?%?$")
CHANGE_RE = re.compile(r"^[+-]?\d+(\.\d+)?%?$")
NUMBER_RE = re.compile(r"^\d+(\.\d+)?$")


class Leg(ApiModel):
    origin: Iata
    destination: Iata


class GlobalModIn(ApiModel):
    """Fares Global Modification. Every value left empty keeps the stored value. Empty selection lists match every fare."""

    currency: Ccy
    fare_mode: Literal["SET", "ADJUST"] = Field("SET", description="How owFare/rtFare/gdsOwFare/gdsRtFare are read")
    base_fare: str | None = Field(None, description='"Modify base fare": new amount for every fare column not entered individually')
    base_fare_change: str | None = Field(None, description='"Increase/Decrease over base fare": "+500", "-10%" on every fare column not entered individually')
    ow_fare: str | None = Field(None, description='SET: "5000"; ADJUST: "+500", "-10%"; empty = unchanged')
    rt_fare: str | None = None
    gds_ow_fare: str | None = None
    gds_rt_fare: str | None = None
    tax_mode: Literal["SET", "ADJUST"] = "SET"
    tax_amount: str | None = Field(None, description='"Modify tax amount": new amount for every YQ/YR column not entered individually')
    tax_change: str | None = Field(None, description='"Increase/Decrease over tax value"')
    yq: str | None = None
    yr: str | None = None
    gds_yq: str | None = None
    gds_yr: str | None = None
    baggage: str | None = Field(None, description='Free text, e.g. "30kg", "30", "2 pieces"')
    baggage_allowance: Annotated[float | None, Field(ge=0)] = None
    excess_per_kg: Annotated[float | None, Field(ge=0)] = None
    ffp_miles_ow: Annotated[int | None, Field(ge=0)] = None
    ffp_miles_rt: Annotated[int | None, Field(ge=0)] = None
    create_if_not_exist: bool = True
    update_derived_fares: bool = True
    fare_class_codes: list[Upper] = []
    season_codes: Annotated[list[Upper | None], Field(description="null in the list = the all-year rows")] = []
    legs: list[Leg] = []
    passenger_types: list[Upper] = []


FARE_FIELDS = {"ow_fare": "ow_amount", "rt_fare": "rt_amount", "gds_ow_fare": "gds_ow_amount", "gds_rt_fare": "gds_rt_amount"}
TAX_FIELDS = {"yq": "yq", "yr": "yr", "gds_yq": "gds_yq", "gds_yr": "gds_yr"}
BAGGAGE_RE = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*(kg|kgs|k|pc|pcs|piece|pieces|p)?\b", re.I)


def parse_baggage(text: str | None) -> tuple[str, Decimal] | None:
    """30kg / 30 -> (KG, 30); 2 pieces / 2PC -> (PC, 2). The first quantity wins (2 pieces / 30kg -> 2 PC)."""
    m = BAGGAGE_RE.match(text or "")
    if not m:
        return None
    unit = "PC" if (m[2] or "").lower().startswith("p") else "KG"
    return unit, Decimal(m[1])


def _empty(v) -> bool:
    return v is None or str(v).strip() == ""


def column_specs(i: GlobalModIn) -> dict[str, tuple[str, str]]:
    """{column: (spec, SET|ADJUST)} for every fare/tax column the modification changes."""
    out: dict[str, tuple[str, str]] = {}
    for fields, mode, base, change in ((FARE_FIELDS, i.fare_mode, i.base_fare, i.base_fare_change), (TAX_FIELDS, i.tax_mode, i.tax_amount, i.tax_change)):
        for k, col in fields.items():
            v = getattr(i, k)
            if not _empty(v):
                out[col] = (str(v).replace(" ", ""), mode)
            elif not _empty(base):
                out[col] = (str(base).replace(" ", ""), "SET")
            elif not _empty(change):
                c = str(change).replace(" ", "")
                out[col] = (c if c[0] in "+-" else "+" + c, "ADJUST")
    return out


def validate_global(db: Session, i: GlobalModIn) -> Errors:
    e: Errors = {}
    check_currency(db, e, "currency", i.currency)
    for group, mode in ((FARE_FIELDS, i.fare_mode), (TAX_FIELDS, i.tax_mode)):
        for k in group:
            v = getattr(i, k)
            if _empty(v):
                continue
            v = v.replace(" ", "")
            key = re.sub(r"_(\w)", lambda m: m[1].upper(), k)
            if mode == "SET" and not NUMBER_RE.match(v):
                e[key] = "Enter a number (0 or more)"
            if mode == "ADJUST" and not ADJUST_RE.match(v):
                e[key] = 'In ADJUST mode enter e.g. "+500" or "-10%"'
    for set_v, change_v, set_key, change_key, label in ((i.base_fare, i.base_fare_change, "baseFare", "baseFareChange", "base fare"),
                                                         (i.tax_amount, i.tax_change, "taxAmount", "taxChange", "tax value")):
        if not _empty(set_v) and not NUMBER_RE.match(set_v.replace(" ", "")):
            e[set_key] = "Enter a number (0 or more)"
        if not _empty(change_v) and not CHANGE_RE.match(change_v.replace(" ", "")):
            e[change_key] = 'Enter +/- an amount or a percentage, e.g. "+500" or "-10%"'
        if not _empty(set_v) and not _empty(change_v):
            e[change_key] = f"Enter either a new value or an increase/decrease over the {label}, not both"
    if not _empty(i.baggage) and parse_baggage(i.baggage) is None:
        e["baggage"] = 'Enter e.g. "30kg" or "2 pieces"'
    codes = set(db.scalars(select(FareClass.code)).all())
    if bad := [c for c in i.fare_class_codes if c not in codes]:
        e["fareClassCodes"] = f"Unknown fare class {', '.join(bad)}"
    seasons = set(db.scalars(select(FareSeason.code)).all())
    if bad := [c for c in i.season_codes if c is not None and c not in seasons]:
        e["seasonCodes"] = f"Unknown season {', '.join(bad)}"
    check_ptcs(db, e, "passengerTypes", i.passenger_types, extra=())
    if not (i.fare_class_codes or i.season_codes or i.legs or i.passenger_types):
        e["selection"] = "Please select at least one item"
    if not column_specs(i) and all(_empty(v) for v in (i.baggage, i.baggage_allowance, i.excess_per_kg, i.ffp_miles_ow, i.ffp_miles_rt)):
        e["owFare"] = "Nothing to modify: enter at least one new value"
    return e


def adjust(old: Decimal | None, spec: str | None, mode: str) -> Decimal | None:
    if spec in (None, ""):
        return old
    spec = spec.replace(" ", "")
    if mode == "SET":
        return Decimal(spec)
    base = old or Decimal(0)
    if spec.endswith("%"):
        v = base * (1 + Decimal(spec[:-1]) / 100)
    else:
        v = base + Decimal(spec)
    return max(Decimal(0), v.quantize(Decimal("0.01")))


def plan_global(db: Session, i: GlobalModIn) -> tuple[list[Fare], list[tuple], list[dict]]:
    """(matching fare rows, combinations to create, skipped combinations) for a modification."""
    from sqlalchemy import and_, or_

    seasons = {s.code: s for s in db.scalars(select(FareSeason)).all()}
    stmt = select(Fare).where(Fare.currency == i.currency)
    if i.fare_class_codes:
        stmt = stmt.where(Fare.fare_class_id.in_(select(FareClass.id).where(FareClass.code.in_(i.fare_class_codes))))
    if i.season_codes:
        ids = [seasons[c].id for c in i.season_codes if c is not None and c in seasons]
        conds = [Fare.season_id.in_(ids)] if ids else []
        if None in i.season_codes:
            conds.append(Fare.season_id.is_(None))
        stmt = stmt.where(or_(*conds)) if conds else stmt.where(Fare.id.is_(None))
    if i.legs:
        stmt = stmt.where(or_(*(and_(Fare.origin == leg.origin, Fare.destination == leg.destination) for leg in i.legs)))
    if i.passenger_types:
        stmt = stmt.where(Fare.ptc.in_(i.passenger_types))
    rows = list(db.scalars(stmt.order_by(Fare.id)).unique().all())
    creates: list[tuple] = []
    skipped: list[dict] = []
    if i.fare_class_codes and i.legs and i.passenger_types:
        classes = {c.code: c for c in db.scalars(select(FareClass).where(FareClass.code.in_(i.fare_class_codes))).all()}
        have = {(r.fare_class_id, r.season_id, r.origin, r.destination, r.ptc) for r in rows}
        any_season = {(r.fare_class_id, r.origin, r.destination, r.ptc) for r in rows}  # no season selected: any existing row counts
        specs = column_specs(i)
        can_create = any(specs.get(col, ("", ""))[1] == "SET" for col in ("ow_amount", "rt_amount"))
        for code in i.fare_class_codes:
            fc = classes[code]
            for scode in i.season_codes or [None]:
                season = seasons.get(scode) if scode else None
                for leg in i.legs:
                    for ptc in i.passenger_types:
                        if (fc.id, season.id if season else None, leg.origin, leg.destination, ptc) in have or (not i.season_codes and (fc.id, leg.origin, leg.destination, ptc) in any_season):
                            continue
                        key = f"{code} {leg.origin}-{leg.destination} {scode or 'ALL-YEAR'} {ptc} {i.currency}"
                        if not i.create_if_not_exist or not can_create:
                            skipped.append({"key": key, "reason": "No fare row (createIfNotExist off, or no new OW/RT amount to create it with)"})
                        elif fc.status != "ACTIVE":
                            skipped.append({"key": key, "reason": "Fare class is not active"})
                        elif leg.origin == leg.destination:
                            skipped.append({"key": key, "reason": "Origin and destination are the same"})
                        else:
                            creates.append((fc, season, leg, ptc, key))
    return rows, creates, skipped


def _apply_mod(row: Fare, i: GlobalModIn, specs: dict) -> None:
    for col, (spec, mode) in specs.items():
        old = getattr(row, col)
        if mode == "ADJUST" and old is None and col.startswith("gds"):
            continue  # no GDS amount filed: an adjustment has nothing to apply to
        v = adjust(old, spec, mode)
        setattr(row, col, v if v is not None or col.startswith("gds") or col.endswith("_amount") else Decimal(0))
    if (bag := parse_baggage(i.baggage)) is not None:
        row.baggage_unit, row.baggage_allowance = bag
    elif i.baggage_allowance is not None:
        row.baggage_allowance = Decimal(str(i.baggage_allowance))
    if i.excess_per_kg is not None:
        row.excess_per_kg = Decimal(str(i.excess_per_kg))
    if i.ffp_miles_ow is not None:
        row.ffp_miles_ow = i.ffp_miles_ow
    if i.ffp_miles_rt is not None:
        row.ffp_miles_rt = i.ffp_miles_rt


@handler("FARE_GLOBAL_MODIFICATION")
def run_global_mod(db: Session, job: Job, ctx) -> dict:
    i = GlobalModIn.model_validate(job.params)
    specs = column_specs(i)
    rows, creates, skipped = plan_global(db, i)
    job.total = len(rows) + len(creates)
    result = {"matched": len(rows), "modified": 0, "created": 0, "skipped": skipped, "derivedUpdated": 0}
    changed_ids: list[int] = []
    work = [(r, False) for r in rows]
    for fc, season, leg, ptc, _key in creates:
        row = Fare(fare_class_id=fc.id, season_id=season.id if season else None, origin=leg.origin, destination=leg.destination, currency=i.currency, ptc=ptc,
                   yq=Decimal(0), yr=Decimal(0), baggage_unit="KG", routing_type="ROUTING", coupons_ow=0, coupons_rt=0, channels=[], status="ACTIVE",
                   created_at=ctx.now, created_by=ctx.user, updated_at=ctx.now, updated_by=ctx.user)
        db.add(row)
        work.append((row, True))
    for n, (row, created) in enumerate(work, 1):
        before = None if created else snapshot(FareOut, row)
        _apply_mod(row, i, specs)
        row.updated_at, row.updated_by = ctx.now, ctx.user
        db.flush()
        db.refresh(row, ["fare_class", "season"])
        after = snapshot(FareOut, row)
        if created or before != after:
            result["created" if created else "modified"] += 1
            changed_ids.append(row.id)
            log(db, "fare", row.id, f"{row.fare_class.code} {row.origin}-{row.destination}", "create" if created else "update", f"Global modification (job #{job.id})",
                ctx.user, ctx.now, before=before, after=after, job_id=job.id)
        job.processed = n
    if i.update_derived_fares and changed_ids:
        for d in db.scalars(select(Fare).where(Fare.derived_from_fare_id.in_(changed_ids))).unique().all():
            base = db.get(Fare, d.derived_from_fare_id)
            pct = (d.derivation_pct or Decimal(100)) / 100
            before = snapshot(FareOut, d)
            for col in ("ow_amount", "rt_amount", "gds_ow_amount", "gds_rt_amount"):
                v = getattr(base, col)
                setattr(d, col, (v * pct).quantize(Decimal("0.01")) if v is not None else None)
            db.flush()
            log(db, "fare", d.id, f"derived fare #{d.id}", "update", f"Derived from fare #{base.id} (job #{job.id})", ctx.user, ctx.now, before=before, after=snapshot(FareOut, d), job_id=job.id)
            result["derivedUpdated"] += 1
    ctx.note(f"{result['matched']} matched, {result['modified']} modified, {result['created']} created, {len(result['skipped'])} skipped")
    return result


class GlobalPreviewOut(ApiModel):
    matched: int
    to_create: int
    skipped: list[dict]


# ---------- bulk save (Fares Setup grid) ----------


class GridRow(ApiModel):
    """One Fares Setup grid row. Columns the grid does not show (channels, rule, routing, derivation, baggage unit, status, season)
    keep their stored values on an existing row; a new row gets: all channels, the fare class's rule, ROUTING, KG, ACTIVE, all year."""

    id: int | None = None
    fare_class_id: int | None = None
    origin: str = ""
    destination: str = ""
    currency: Upper
    ptc: Upper = "ADT"
    ow_amount: float | None = None
    rt_amount: float | None = None
    yq: float | None = None
    yr: float | None = None
    baggage_allowance: float | None = None
    excess_per_kg: float | None = None
    gds_ow_amount: float | None = None
    gds_rt_amount: float | None = None
    gds_yq: float | None = None
    gds_yr: float | None = None
    effective_from: date | None = None
    effective_to: date | None = None


class BulkSaveIn(ApiModel):
    rows: list[GridRow] = []
    delete_ids: list[int] = []


class BulkSaveOut(ApiModel):
    created: list[int]
    updated: list[int]
    deleted: list[int]
    items: list[FareOut]




def bulk_save(db: Session, now, user: str, body: BulkSaveIn) -> BulkSaveOut:
    from pydantic import ValidationError

    from app.crud import changed_keys, describe_changes

    errors: Errors = {}
    batch_ids = frozenset(r.id for r in body.rows if r.id) | frozenset(body.delete_ids)
    for fid in body.delete_ids:
        row = db.get(Fare, fid)
        if row is None:
            continue
        if db.scalar(select(Fare.id).where(Fare.derived_from_fare_id == fid, Fare.id.not_in(body.delete_ids)).limit(1)):
            errors["deleteIds"] = f"Fare #{fid} cannot be deleted: other fares are derived from it"
    inputs: list[tuple[int, Fare | None, FareIn]] = []
    for n, r in enumerate(body.rows):
        existing = db.get(Fare, r.id) if r.id else None
        if r.id and existing is None:
            errors[f"rows.{n}.id"] = "This fare no longer exists (deleted by someone else): reload the page"
            continue
        fc = db.get(FareClass, r.fare_class_id) if r.fare_class_id else None
        if fc is None:
            errors[f"rows.{n}.fareClassId"] = "Select a fare class"
            continue
        base = FareOut.model_validate(existing).model_dump() if existing else {}
        data = {
            **{k: base.get(k) for k in ("baggage_unit", "channels", "rule_code", "routing_type", "mpm", "derived_from_fare_id", "derivation_pct", "status",
                                        "coupons_ow", "coupons_rt", "ffp_miles_ow", "ffp_miles_rt") if existing},
            "season_code": existing.season.code if existing and existing.season else None,
            "fare_class_code": fc.code, "origin": r.origin.upper(), "destination": r.destination.upper(), "currency": r.currency, "ptc": r.ptc,
            "ow_amount": r.ow_amount, "rt_amount": r.rt_amount, "yq": r.yq or 0, "yr": r.yr or 0, "gds_ow_amount": r.gds_ow_amount, "gds_rt_amount": r.gds_rt_amount,
            "gds_yq": r.gds_yq, "gds_yr": r.gds_yr, "baggage_allowance": r.baggage_allowance, "excess_per_kg": r.excess_per_kg,
            "effective_from": r.effective_from, "effective_to": r.effective_to,
        }
        if existing is None:
            data.update(status="ACTIVE", channels=[], baggage_unit="KG", routing_type="ROUTING", coupons_ow=0, coupons_rt=0)
        try:
            fi = FareIn.model_validate({k: v for k, v in data.items() if v is not None or k in ("season_code",)})
        except ValidationError as ve:
            for err in ve.errors():
                field = str(err["loc"][0]) if err["loc"] else "row"
                key = re.sub(r"_(\w)", lambda m: m[1].upper(), field)
                errors[f"rows.{n}.{key}"] = "Must be greater than 0" if err["type"] == "greater_than" else err["msg"]
            continue
        inputs.append((n, existing, fi))
    for n, existing, fi in inputs:
        for k, msg in validate_fare(db, fi, existing, batch_ids).items():
            errors[f"rows.{n}.{k}"] = msg
    # clashes inside the batch (same key, overlapping season, dates and channels)
    seasons = {s.code: s for s in db.scalars(select(FareSeason)).all()}
    for a in range(len(inputs)):
        for b in range(a):
            n1, _, x = inputs[a]
            n2, _, y = inputs[b]
            if (x.fare_class_code, x.origin, x.destination, x.currency, x.ptc) != (y.fare_class_code, y.origin, y.destination, y.currency, y.ptc):
                continue
            if "INACTIVE" in (x.status, y.status):
                continue
            sx, sy = seasons.get(x.season_code or ""), seasons.get(y.season_code or "")
            if not _overlap(sx.start_date if sx else None, sx.end_date if sx else None, sy.start_date if sy else None, sy.end_date if sy else None):
                continue
            if not _overlap(x.effective_from, x.effective_to, y.effective_from, y.effective_to):
                continue
            if x.channels and y.channels and not set(x.channels) & set(y.channels):
                continue
            errors[f"rows.{n1}.fareClassCode"] = Conflict(f"Same fare class, leg, pax type and currency as row {n2 + 1} with overlapping dates")
            break
    if errors:
        from app.crud import raise_invalid

        raise_invalid(errors)
    out = BulkSaveOut(created=[], updated=[], deleted=[], items=[])
    for fid in body.delete_ids:
        row = db.get(Fare, fid)
        if row is None:
            continue
        label = fares.label(row)
        log(db, "fare", row.id, label, "delete", f"Deleted {label} (Fares Setup)", user, now, before=snapshot(FareOut, row))
        db.delete(row)
        out.deleted.append(fid)
    db.flush()
    saved: list[Fare] = []
    for _n, existing, fi in inputs:
        if existing is None:
            row = Fare(created_at=now, created_by=user, updated_at=now, updated_by=user)
            apply_fare(db, row, fi)
            db.add(row)
            db.flush()
            log(db, "fare", row.id, fares.label(row), "create", f"Created {fares.label(row)} (Fares Setup)", user, now, after=snapshot(FareOut, row))
            out.created.append(row.id)
        else:
            row = existing
            before = snapshot(FareOut, row)
            apply_fare(db, row, fi)
            db.flush()
            after = snapshot(FareOut, row)
            if keys := changed_keys(before, after):
                row.updated_at, row.updated_by = now, user
                log(db, "fare", row.id, fares.label(row), "update", describe_changes(before, after, keys), user, now, before=before, after=after)
                out.updated.append(row.id)
        saved.append(row)
    db.commit()
    for row in saved:
        db.refresh(row)
    out.items = [FareOut.model_validate(r) for r in saved]
    return out


def fare_extra(router: APIRouter) -> None:
    @router.post("/check", response_model=CheckOut, response_model_by_alias=True)
    def check(db: Db, now: Now, body: CheckIn):
        """Fares Check (SRS 2.11): validates fare rows and lists the routes/RBDs recently priced by the DUMMY_V1 fallback."""
        stmt = select(Fare)
        if body.fare_class_codes:
            stmt = stmt.where(Fare.fare_class_id.in_(select(FareClass.id).where(FareClass.code.in_(body.fare_class_codes))))
        for col, v in ((Fare.origin, body.origin), (Fare.destination, body.destination), (Fare.ptc, body.ptc)):
            if v:
                stmt = stmt.where(col == v)
        if body.season_code:
            stmt = stmt.where(Fare.season_id.in_(select(FareSeason.id).where(FareSeason.code == body.season_code)))
        rows = db.scalars(stmt.order_by(Fare.id)).unique().all()
        active_ccy = set(db.scalars(select(ExchangeRate.code).where(ExchangeRate.status == "ACTIVE")).all())
        adt_keys = {(r.fare_class_id, frozenset((r.origin, r.destination)), r.currency) for r in rows if r.ptc == "ADT" and r.status == "ACTIVE"}
        all_rows = db.scalars(select(Fare).where(Fare.status == "ACTIVE")).unique().all()
        adt_keys |= {(r.fare_class_id, frozenset((r.origin, r.destination)), r.currency) for r in all_rows if r.ptc == "ADT"}
        results, counts = [], Counter(checked=0, pass_=0, warning=0, error=0)
        for r in rows:
            issues: list[CheckIssue] = []
            fc = r.fare_class
            if fc.status != "ACTIVE" and r.status == "ACTIVE":
                issues.append(CheckIssue(rule_code="FC-05", severity="ERROR", message=f"Fare class {fc.code} is {fc.status}"))
            if r.currency not in active_ccy and r.currency != "NR":
                issues.append(CheckIssue(rule_code="FC-04", severity="ERROR", message=f"Currency {r.currency} is not active"))
            if r.status == "ACTIVE" and conflicts(db, r.fare_class_id, r.origin, r.destination, r.currency, r.ptc, r.season, r.effective_from, r.effective_to, r.channels, r.id):
                issues.append(CheckIssue(rule_code="FC-03", severity="ERROR", message="Overlaps another fare with the same key"))
            if r.ow_amount is None and r.rt_amount is None and r.currency != "NR":
                issues.append(CheckIssue(rule_code="FC-01", severity="ERROR", message="No OW or RT amount"))
            if r.ow_amount and r.rt_amount and not (r.ow_amount <= r.rt_amount <= 2 * r.ow_amount):
                issues.append(CheckIssue(rule_code="FC-02", severity="WARNING", message=f"RT {r.rt_amount} is outside OW..2×OW ({r.ow_amount})"))
            if r.ptc != "ADT" and (r.fare_class_id, frozenset((r.origin, r.destination)), r.currency) not in adt_keys:
                issues.append(CheckIssue(rule_code="FC-06", severity="WARNING", message="No ADT fare for this class, route and currency"))
            if r.season is not None and r.season.status != "ACTIVE":
                issues.append(CheckIssue(rule_code="FC-07", severity="WARNING", message=f"Season {r.season.code} is inactive"))
            if r.effective_to is not None and r.effective_to < now.date():
                issues.append(CheckIssue(rule_code="FC-08", severity="WARNING", message="Expired (effectiveTo in the past)"))
            status = "ERROR" if any(x.severity == "ERROR" for x in issues) else "WARNING" if issues else "PASS"
            counts["checked"] += 1
            counts[{"PASS": "pass_", "WARNING": "warning", "ERROR": "error"}[status]] += 1
            if not (body.only_problems and status == "PASS"):
                results.append(CheckResult(fare_id=r.id, status=status, fare_basis=fc.code, route=f"{r.origin}-{r.destination}", passenger_type=r.ptc, issues=issues))
        fb: Counter = Counter()
        for keys in db.scalars(select(Quote.fallback_keys).where(Quote.fallback.is_(True), Quote.created_at >= now - timedelta(days=body.days))).all():
            for k in keys or []:
                fb[k] += 1
        fallback = [FallbackRoute(route=k.rsplit(" ", 1)[0], rbd=k.rsplit(" ", 1)[1], quotes=n) for k, n in fb.most_common()]
        return CheckOut(counts={"checked": counts["checked"], "pass": counts["pass_"], "warning": counts["warning"], "error": counts["error"]}, results=results, fallback_priced=fallback)

    @router.post("/duplicate", response_model=DuplicateOut, response_model_by_alias=True)
    def duplicate(db: Db, now: Now, user: User, body: DuplicateIn):
        """Copy fares to the opposite direction (OPPOSITE) or to another season (COPY). Clashing copies are skipped."""
        stmt = select(Fare)
        if body.fare_ids:
            stmt = stmt.where(Fare.id.in_(body.fare_ids))
        elif body.origin and body.destination:
            stmt = stmt.where(Fare.origin == body.origin, Fare.destination == body.destination)
        else:
            raise ApiError(400, "Validation failed", {"fareIds": "Give fareIds, or origin and destination"})
        target = None
        if body.mode == "COPY":
            target = db.scalar(select(FareSeason).where(FareSeason.code == (body.target_season_code or "")))
            if target is None:
                raise ApiError(400, "Validation failed", {"targetSeasonCode": "Target season not found"})
        created, skipped = [], []
        for r in db.scalars(stmt).unique().all():
            o, d = (r.destination, r.origin) if body.mode == "OPPOSITE" else (r.origin, r.destination)
            season = target if body.mode == "COPY" else r.season
            if conflicts(db, r.fare_class_id, o, d, r.currency, r.ptc, season, r.effective_from, r.effective_to, r.channels):
                skipped.append({"fareId": r.id, "reason": f"A {o}-{d} fare with the same key already exists"})
                continue
            cols = {k: getattr(r, k) for k in r.__mapper__.columns.keys() if k not in ("id", "created_at", "created_by", "updated_at", "updated_by")}
            copy = Fare(**{**cols, "origin": o, "destination": d, "season_id": season.id if season else None, "derived_from_fare_id": None},
                        created_at=now, created_by=user, updated_at=now, updated_by=user)
            db.add(copy)
            db.flush()
            db.refresh(copy, ["fare_class", "season"])
            log(db, "fare", copy.id, f"{copy.fare_class.code} {o}-{d}", "create", f"Duplicated from fare #{r.id} ({body.mode})", user, now, after=snapshot(FareOut, copy))
            created.append(copy.id)
        db.commit()
        return DuplicateOut(created=created, skipped=skipped)

    @router.post("/global-modification", response_model=JobOut, status_code=202, response_model_by_alias=True)
    def global_modification(db: Db, now: Now, user: User, body: GlobalModIn):
        """Fares Global Modification (SRS 2.10) as a background job: poll GET /jobs/{id} for the result."""
        from app.crud import raise_invalid

        raise_invalid(validate_global(db, body))
        job = enqueue(db, "FARE_GLOBAL_MODIFICATION", body.model_dump(mode="json"), f"Fares global modification: {len(body.fare_class_codes)} classes × {len(body.legs)} legs", user, now)
        db.commit()
        db.refresh(job)
        return job


# ---------- View Fares display / exports, penalty panel, Export Fares files ----------

PAX_LABEL = {"ADT": "Adult(s)", "CHD": "Child(ren)", "INF": "Infant(s)", "STF": "Airline Staff(s)"}


def _d(v: date | None) -> str:
    return v.strftime("%d/%m/%Y") if v else "–"


def _n(v) -> float | int | str:
    if v is None:
        return "–"
    f = float(v)
    return int(f) if f.is_integer() else f


def pax_label(db: Session, code: str, cache: dict) -> str:
    if code in PAX_LABEL:
        return PAX_LABEL[code]
    if code not in cache:
        from app.models import PassengerType

        pt = db.scalar(select(PassengerType).where(PassengerType.code == code))
        cache[code] = pt.designation if pt else code
    return cache[code]


def view_columns(gds: bool) -> list[str]:
    return ["Period", "Season Start", "Season End", "Departure", "Arrival", "Fare Basis", "Passenger", "Currency", "OW", "RT",
            *(["GDS OW", "GDS RT"] if gds else []), "Coupons OW", "Coupons RT", "Weight"]


def fare_basis_label(r: Fare) -> str:
    fc = r.fare_class
    if not fc:
        return ""
    name = re.sub(rf"^{re.escape(fc.rbd_code)}\s*[-–]\s*", "", fc.name)
    return f"{fc.rbd_code} – {name} | {fc.code}"


def view_row(db: Session, r: Fare, gds: bool, cache: dict) -> list:
    start, end = (r.season.start_date, r.season.end_date) if r.season else (r.effective_from, r.effective_to)
    weight = "–" if r.baggage_allowance is None else f"{_n(r.baggage_allowance)} {'pc' if r.baggage_unit == 'PC' else 'kg'}"
    return [r.season.name if r.season else "All year", _d(start), _d(end), r.origin, r.destination, fare_basis_label(r), pax_label(db, r.ptc, cache), r.currency,
            _n(r.ow_amount), _n(r.rt_amount), *([_n(r.gds_ow_amount), _n(r.gds_rt_amount)] if gds else []), r.coupons_ow or 0, r.coupons_rt or 0, weight]


def full_row(db: Session, r: Fare, cache: dict) -> list:
    """Every column of a fare, for the Export Fares .dat file."""
    start, end = (r.season.start_date, r.season.end_date) if r.season else (r.effective_from, r.effective_to)
    blank = lambda v: "" if v is None else _n(v)  # noqa: E731
    return [r.season.name if r.season else "All year", _d(start), _d(end), r.origin, r.destination, r.fare_class.code, r.fare_class.rbd_code, r.fare_class.name,
            r.ptc, pax_label(db, r.ptc, cache), r.currency, blank(r.ow_amount), blank(r.rt_amount), blank(r.yq), blank(r.yr), blank(r.gds_ow_amount), blank(r.gds_rt_amount),
            blank(r.gds_yq), blank(r.gds_yr), r.baggage_unit, blank(r.baggage_allowance), blank(r.excess_per_kg), r.coupons_ow or 0, r.coupons_rt or 0,
            blank(r.ffp_miles_ow), blank(r.ffp_miles_rt), "ALL" if not r.channels else ",".join(r.channels), r.status,
            r.effective_from.isoformat() if r.effective_from else "", r.effective_to.isoformat() if r.effective_to else ""]


FULL_COLUMNS = ["Period", "Season Start", "Season End", "Departure", "Arrival", "Fare Basis", "RBD", "Fare Class Name", "PTC", "Passenger", "Currency", "OW", "RT", "YQ", "YR",
                "GDS OW", "GDS RT", "GDS YQ", "GDS YR", "Baggage Unit", "Baggage Allowance", "Excess per Kg", "Coupons OW", "Coupons RT", "FFP Miles OW", "FFP Miles RT",
                "Channels", "Status", "Effective Date", "Discontinue Date"]


class PenaltyLine(ApiModel):
    cls: str
    flight: str
    passenger: str
    season: str
    validity: str
    mod_type: str
    mod: float | str
    ref_type: str
    ref: float | str
    currency: str
    application: str


UNIT_WORD = {"HOURS": "hour", "DAYS": "day", "MINUTES": "minute"}


def _validity(row: dict) -> str:
    unit, v = row.get("timeUnit", "HOURS"), row.get("whenValue")
    if unit == "NO_SHOW":
        return "No-show"
    word = UNIT_WORD.get(unit, "hour")
    if v is None or v == 0:
        return "Until departure"
    if v > 0:
        return f"Until {v} {word}(s) before the flight"
    return f"Until {-v} {word}(s) after the flight"


def penalty_lines(db: Session, fare: Fare) -> list[PenaltyLine]:
    """The penalty rules that apply to a fare (same fare class, passenger type and O&D, or ALL), one line per timing band."""
    from app.models import Penalty

    out: list[PenaltyLine] = []
    code = fare.fare_class.code
    amount_key = {"ADT": "amountAdt", "CHD": "amountChd", "INF": "amountInf"}.get(fare.ptc, "amountAdt")
    period = fare.season.name if fare.season else "All year"
    for p in db.scalars(select(Penalty).where(Penalty.status == "ACTIVE").order_by(Penalty.id)).all():
        if code not in (p.fare_classes or []) and "ALL" not in (p.fare_classes or []):
            continue
        if fare.ptc not in (p.pax_types or []) and "ALL" not in (p.pax_types or []):
            continue
        if p.origin not in (fare.origin, "ALL") or p.destination not in (fare.destination, "ALL"):
            continue
        reissue, refund = p.reissue or {}, p.refund or {}
        bands: dict[tuple, dict] = {}
        for kind, sec in (("mod", reissue), ("ref", refund)):
            for row in sec.get("rows") or []:
                key = (row.get("whenValue"), row.get("timeUnit"), row.get("timing"))
                bands.setdefault(key, {})[kind] = (row, sec.get("currency") or "")
        def order(k: tuple) -> float:
            from app.resources.penalties import when_hours

            try:
                return -when_hours({"whenValue": k[0], "timeUnit": k[1]})
            except Exception:  # noqa: BLE001
                return 0
        for key in sorted(bands, key=order):
            b = bands[key]
            first = (b.get("mod") or b.get("ref"))[0]

            def amt(kind: str):
                if kind not in b:
                    return "–", "–"
                row = b[kind][0]
                v = row.get(amount_key, row.get("amountAdt", 0)) or 0
                return ("Percentage" if row.get("unit") == "PERCENTAGE" else "Value"), (f"{_n(v)}%" if row.get("unit") == "PERCENTAGE" else float(v))
            mod_type, mod = amt("mod")
            ref_type, ref = amt("ref")
            ccy = (b.get("mod") or b.get("ref"))[1]
            out.append(PenaltyLine(cls=fare_basis_label(fare), flight=f"{fare.origin}–{fare.destination}", passenger=PAX_LABEL.get(fare.ptc, fare.ptc), season=period,
                                   validity=_validity(first), mod_type=mod_type, mod=mod, ref_type=ref_type, ref=ref, currency=ccy,
                                   application="By origin-destination" if p.origin != "ALL" and p.destination != "ALL" else "All routes"))
    return out


class SetupStatus(ApiModel):
    fare_class_id: int
    fares: int
    with_ow: int


class LegOut(ApiModel):
    origin: str
    destination: str


class FareExportIn(ApiModel):
    season_codes: Annotated[list[Upper], Field(description='Season codes; "ALL-YEAR" = fares without a season')] = []
    fare_class_codes: list[Upper] = []
    passenger_types: list[Upper] = []
    origins: list[Upper] = []
    destinations: list[Upper] = []


class FareExportFileOut(ApiModel):
    id: int
    file_name: str
    size: int
    row_count: int
    params: dict
    job_id: int | None
    created_at: datetime
    created_by: str


def export_query(i: FareExportIn):
    from sqlalchemy import or_

    stmt = select(Fare)
    if i.season_codes:
        codes = [c for c in i.season_codes if c != "ALL-YEAR"]
        conds = [Fare.season_id.in_(select(FareSeason.id).where(FareSeason.code.in_(codes)))] if codes else []
        if "ALL-YEAR" in i.season_codes:
            conds.append(Fare.season_id.is_(None))
        stmt = stmt.where(or_(*conds))
    if i.fare_class_codes:
        stmt = stmt.where(Fare.fare_class_id.in_(select(FareClass.id).where(FareClass.code.in_(i.fare_class_codes))))
    if i.passenger_types:
        stmt = stmt.where(Fare.ptc.in_(i.passenger_types))
    if i.origins:
        stmt = stmt.where(Fare.origin.in_(i.origins))
    if i.destinations:
        stmt = stmt.where(Fare.destination.in_(i.destinations))
    return stmt.order_by(Fare.origin, Fare.destination, Fare.fare_class_id, Fare.ptc, Fare.id)


@handler("FARE_EXPORT")
def run_fare_export(db: Session, job: Job, ctx) -> dict:
    from app.models import FareExportFile
    from app.resources.fare_files import dat

    i = FareExportIn.model_validate(job.params)
    rows = db.scalars(export_query(i)).unique().all()
    job.total = len(rows)
    cache: dict = {}
    lines = []
    for n, r in enumerate(rows, 1):
        lines.append(full_row(db, r, cache))
        job.processed = n
    content = dat(FULL_COLUMNS, lines)
    stamp = ctx.now.strftime("%Y%m%d_%H%M%S")
    f = FareExportFile(file_name=f"fare_export_{stamp}.dat", size=len(content), row_count=len(rows), params=job.params, content=content, job_id=job.id,
                       created_at=ctx.now, created_by=ctx.user)
    db.add(f)
    db.flush()
    ctx.note(f"{len(rows)} fare(s) exported to {f.file_name} ({len(content)} bytes)")
    return {"fileId": f.id, "fileName": f.file_name, "rows": len(rows), "size": len(content)}


def fare_extra2(router: APIRouter) -> None:
    from fastapi import Request, Response

    from app.crud import raise_invalid

    @router.post("/bulk", response_model=BulkSaveOut, response_model_by_alias=True)
    def bulk(db: Db, now: Now, user: User, body: BulkSaveIn):
        """Fares Setup "Save All Changes": creates, updates and deletes grid rows in one transaction.
        Errors are keyed `rows.<index>.<field>` (409 when a row clashes with another fare)."""
        return bulk_save(db, now, user, body)

    @router.post("/global-modification/preview", response_model=GlobalPreviewOut, response_model_by_alias=True)
    def global_preview(db: Db, body: GlobalModIn):
        """What Apply Global Modification would do: fares matched, fares to create, combinations skipped. Nothing is written."""
        e = validate_global(db, body)
        e.pop("owFare", None)  # previewing before entering values is fine
        raise_invalid(e)
        rows, creates, skipped = plan_global(db, body)
        return GlobalPreviewOut(matched=len(rows), to_create=len(creates), skipped=skipped)

    @router.get("/setup-status", response_model=list[SetupStatus], response_model_by_alias=True)
    def setup_status(db: Db):
        """Per fare class: number of fares and of fares with an OW amount (a fare class is "set up" once it has an OW fare)."""
        from sqlalchemy import func

        rows = db.execute(select(Fare.fare_class_id, func.count(Fare.id), func.count(Fare.ow_amount)).group_by(Fare.fare_class_id)).all()
        return [SetupStatus(fare_class_id=a, fares=b, with_ow=c) for a, b, c in rows]

    @router.get("/legs", response_model=list[LegOut], response_model_by_alias=True)
    def legs(db: Db):
        """Distinct origin-destination pairs that have fares."""
        return [LegOut(origin=o, destination=d) for o, d in db.execute(select(Fare.origin, Fare.destination).distinct().order_by(Fare.origin, Fare.destination)).all()]

    @router.get("/export")
    def export_view(db: Db, request: Request):
        """View Fares Export .xlsx / .pdf: `format=xlsx|pdf`, `gds=true` adds GDS OW/RT, other parameters = the /fares list filters."""
        from app.resources.fare_files import pdf, xlsx

        q = request.query_params
        fmt = (q.get("format") or "xlsx").lower()
        if fmt not in ("xlsx", "pdf"):
            raise ApiError(400, "Validation failed", {"format": "format must be xlsx or pdf"})
        gds = (q.get("gds") or "").lower() in ("1", "true", "yes")
        try:
            limit = max(1, min(int(q.get("pageSize") or 1000), 10000))
        except ValueError:
            limit = 1000
        stmt = fare_filters(select(Fare), q).order_by(Fare.id).limit(limit)
        cache: dict = {}
        rows = [view_row(db, r, gds, cache) for r in db.scalars(stmt).unique().all()]
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        if fmt == "xlsx":
            data = xlsx("Fares", view_columns(gds), rows)
            media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        else:
            data = pdf("Fare Display", view_columns(gds), rows, f"{len(rows)} fare(s) - generated {datetime.now().strftime('%d/%m/%Y %H:%M')}")
            media = "application/pdf"
        return Response(data, media_type=media, headers={"Content-Disposition": f'attachment; filename="fares_{stamp}.{fmt}"'})

    @router.post("/exports", response_model=JobOut, status_code=202, response_model_by_alias=True)
    def create_export(db: Db, now: Now, user: User, body: FareExportIn):
        """Export Fares "Create": generates the .dat file in the background (poll GET /jobs/{id}); the file then appears in GET /fares/exports."""
        if not (body.season_codes or body.fare_class_codes or body.passenger_types or body.origins or body.destinations):
            raise_invalid({"params": "Please select at least one parameter"})
        job = enqueue(db, "FARE_EXPORT", body.model_dump(mode="json", by_alias=True), "Fare export", user, now)
        db.commit()
        db.refresh(job)
        return job

    @router.get("/exports", response_model=list[FareExportFileOut], response_model_by_alias=True)
    def list_exports(db: Db):
        from app.models import FareExportFile

        return db.scalars(select(FareExportFile).order_by(FareExportFile.created_at.desc(), FareExportFile.id.desc())).all()

    @router.get("/exports/{file_id}/download")
    def download_export(db: Db, file_id: int):
        from app.models import FareExportFile

        f = db.get(FareExportFile, file_id)
        if f is None:
            raise ApiError(404, "Export file not found")
        return Response(f.content, media_type="application/octet-stream", headers={"Content-Disposition": f'attachment; filename="{f.file_name}"'})

    @router.delete("/exports/{file_id}", status_code=204)
    def delete_export(db: Db, file_id: int):
        from app.models import FareExportFile

        f = db.get(FareExportFile, file_id)
        if f is None:
            raise ApiError(404, "Export file not found")
        db.delete(f)
        db.commit()
        return Response(status_code=204)

    @router.get("/{fare_id}/sales-check", response_model_by_alias=True)
    def fare_sales_check(db: Db, now: Now, fare_id: int):
        """Where this fare shows in Sales (next open Inventory flight it prices), or why it doesn't."""
        from app.resources.sales_check import SalesCheckOut, sales_check

        r = db.get(Fare, fare_id)
        if r is None:
            raise ApiError(404, "Fare not found")
        return SalesCheckOut.model_validate(sales_check(db, now, r)).model_dump(by_alias=True, mode="json")

    @router.get("/{fare_id}/penalties", response_model=list[PenaltyLine], response_model_by_alias=True)
    def fare_penalties(db: Db, fare_id: int):
        """View Fares penalty panel: the Penalty Setup rules that apply to this fare."""
        r = db.get(Fare, fare_id)
        if r is None:
            raise ApiError(404, "Fare not found")
        return penalty_lines(db, r)

    @router.get("/{fare_id}/penalties/export")
    def fare_penalties_pdf(db: Db, fare_id: int):
        from app.resources.fare_files import pdf

        r = db.get(Fare, fare_id)
        if r is None:
            raise ApiError(404, "Fare not found")
        cols = ["Class", "Flight", "Pass. Type", "Seasons / Periods", "Validity Period", "Modification Penalty Type", "Modif. Penalties", "Refund Penalty Type",
                "Refund Penalties", "Currency", "Application Type"]
        rows = [[x.cls, x.flight, x.passenger, x.season, x.validity, x.mod_type, x.mod, x.ref_type, x.ref, x.currency, x.application] for x in penalty_lines(db, r)]
        strip = f"{fare_basis_label(r)} - {r.origin} -> {r.destination} - {r.season.name if r.season else 'All year'} - {PAX_LABEL.get(r.ptc, r.ptc)} - OW {r.currency} {_n(r.ow_amount)} - RT {_n(r.rt_amount)}"
        data = pdf("Modification & Refund Penalties Management", cols, rows, strip)
        return Response(data, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="penalties_fare_{fare_id}.pdf"'})


fares = Resource(
    path="/fares", entity="fare", tag="Fares", model=Fare, out=FareOut, inp=FareIn,
    label=lambda r: f"{r.fare_class.code if r.fare_class else ''} {r.origin}-{r.destination} {r.ptc} {r.currency}",
    validate=validate_fare, apply=apply_fare, warnings=lambda db, i: airport_warnings([i.origin, i.destination]), filters=fare_filters,
    order_by=lambda q: sort_param(q, {"origin": Fare.origin, "destination": Fare.destination, "ow": Fare.ow_amount, "id": Fare.id}, "id"),
    before_delete=lambda db, r: "Other fares are derived from this fare" if db.scalar(select(Fare.id).where(Fare.derived_from_fare_id == r.id).limit(1)) else None,
    not_found="Fare not found", extra=[fare_extra, fare_extra2],
)


# ---------- add-ons ----------


class AddOnOut(ApiModel):
    id: int
    point: str
    gateway: str
    rbd_code: str | None
    fare_class_code: str | None
    currency: str
    ow_amount: float
    ptc: str
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    updated_at: datetime
    updated_by: str
    warnings: list[str] = []


class AddOnIn(ApiModel):
    point: Annotated[Iata, Field(description="The add-on point, e.g. CGP")]
    gateway: Annotated[Iata, Field(description="The gateway with the published fare, e.g. DAC")]
    rbd_code: Annotated[Upper | None, Field(pattern=r"^[A-Z]$", description="Applies to published fares of this RBD (null = any)")] = None
    fare_class_code: Annotated[Upper | None, Field(description="…or of this fare class only")] = None
    currency: Ccy
    ow_amount: Annotated[float, Field(ge=0)]
    ptc: Upper = "ADT"
    status: Status = "ACTIVE"
    effective_from: date | None = None
    effective_to: date | None = None


def validate_addon(db: Session, i: AddOnIn, existing) -> Errors:
    e: Errors = {}
    if i.point == i.gateway:
        e["gateway"] = "Gateway must differ from the add-on point"
    check_currency(db, e, "currency", i.currency)
    if i.fare_class_code and not db.scalar(select(FareClass.id).where(FareClass.code == i.fare_class_code)):
        e["fareClassCode"] = f"Fare class {i.fare_class_code} not found"
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    return e


add_ons = Resource(
    path="/add-ons", entity="add-on", tag="Fares", model=AddOn, out=AddOnOut, inp=AddOnIn, label=lambda r: f"{r.point}→{r.gateway} {r.currency} {r.ow_amount}",
    validate=validate_addon, warnings=lambda db, i: airport_warnings([i.point, i.gateway]),
    filters=lambda s, q: where_all(s, status_filter(AddOn, q), AddOn.point == q["point"].upper() if q.get("point") else None, AddOn.gateway == q["gateway"].upper() if q.get("gateway") else None),
    order_by=lambda q: (AddOn.point, AddOn.gateway), not_found="Add-on not found",
)
