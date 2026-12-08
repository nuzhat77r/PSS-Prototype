"""Taxes: /taxes (with sector valuation rows and exemptions) and /taxes/global-modification (background job).
The fare-class IATA exemption is /tax-exemptions (fare_classes.py); the simulation is POST /taxes/simulate (engine)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, contains, raise_invalid, snapshot, status_filter, where_all
from app.deps import Db, Now
from app.history import User, log
from app.jobs import JobOut, enqueue, handler
from app.models import Job, Tax, TaxSector
from app.resources.common import Ccy, Channels, IataOrAll, Status, Upper, UpperList, airport_warnings, check_currency, check_range
from app.schemas import ApiModel

EXEMPTION_KEYS = ("paxTypes", "fareBases", "aircraftTypes", "channels", "pointsOfSale", "cabins", "originAirports")


class SectorOut(ApiModel):
    id: int
    departure: str
    arrival: str
    mode: str
    amount: float
    currency: str | None
    effective_date: date


class Exemptions(ApiModel):
    pax_types: UpperList = []
    fare_bases: UpperList = []
    aircraft_types: UpperList = []
    channels: Channels = []
    points_of_sale: Annotated[UpperList, Field(description="POS country codes (or office ids)")] = []
    cabins: UpperList = []
    origin_airports: UpperList = []
    screen: Annotated[dict, Field(description="Taxes Setup screen state: All/None radio per section and the design's checkbox ids (display only)")] = {}


class TaxOut(ApiModel):
    id: int
    tax_code: str
    tax_name: str
    include_in_revenue: bool
    refundable: bool
    applicable: bool
    tax_for_all_legs: bool
    included_in_base_fare: bool
    journey_type: str | None
    flight_types: str
    international: bool
    domestic: bool
    is_iata: bool
    exemptible_by_fare_class: bool
    unit: str
    authority: str
    definition: str
    exemptions: dict
    sectors: list[SectorOut]
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    created_by: str
    updated_at: datetime
    updated_by: str
    warnings: list[str] = []


class SectorIn(ApiModel):
    departure: Annotated[IataOrAll, Field(description="IATA airport or ALL")]
    arrival: IataOrAll
    mode: Annotated[Literal["VALUE", "PERCENTAGE", "FORMULA"], Field(description="VALUE: amount in currency; PERCENTAGE: % of the coupon fare; "
                                                                            "FORMULA: % of the coupon fare + carrier surcharges YQ/YR")] = "VALUE"
    amount: Annotated[float, Field(ge=0)]
    currency: Ccy | None = Field(None, description="Required for VALUE; kept for display on PERCENTAGE / FORMULA (the fare's currency is used)")
    effective_date: date


class TaxIn(ApiModel):
    tax_code: Annotated[Upper, Field(pattern=r"^[A-Z0-9][A-Z0-9 _]{1,11}$", description="Tax code, e.g. BD, UT, E5, THB E7 (2–12 characters)")]
    tax_name: Annotated[str, Field(min_length=1, max_length=100)]
    include_in_revenue: bool = False
    refundable: bool = False
    applicable: bool = True
    tax_for_all_legs: bool = False
    included_in_base_fare: bool = False
    journey_type: Literal["ONE_WAY", "ROUND_TRIP", "MULTI_CITY"] | None = None
    flight_types: Literal["ALL", "DIRECT_ONLY", "CONNECTING_ONLY"] = "ALL"
    international: bool = False
    domestic: bool = False
    is_iata: bool = False
    exemptible_by_fare_class: bool = True
    unit: Literal["PER_COUPON", "PER_JOURNEY"] = "PER_COUPON"
    authority: Annotated[str, Field(max_length=100)] = ""
    definition: Annotated[str, Field(max_length=2000)] = ""
    exemptions: Exemptions = Exemptions()
    sectors: Annotated[list[SectorIn], Field(min_length=1)]
    status: Status = "ACTIVE"
    effective_from: date | None = None
    effective_to: date | None = None


def validate_tax(db: Session, i: TaxIn, existing) -> Errors:
    e: Errors = {}
    if existing is not None and existing.tax_code != i.tax_code:
        e["taxCode"] = "The tax code cannot be changed"
    if i.applicable and not (i.international or i.domestic):
        e["international"] = "Select international, domestic or both"
    seen = set()
    for n, s in enumerate(i.sectors):
        k = f"sectors.{n}"
        if i.tax_for_all_legs and (s.departure, s.arrival) != ("ALL", "ALL"):
            e[f"{k}.departure"] = "A tax for all legs has one sector ALL → ALL"
        if s.departure == s.arrival and s.departure != "ALL":
            e[f"{k}.arrival"] = "Arrival must differ from departure"
        if s.mode == "VALUE":
            if not s.currency:
                e[f"{k}.currency"] = "Currency is required for a value tax"
            else:
                check_currency(db, e, f"{k}.currency", s.currency)
        else:
            if s.amount > 100:
                e[f"{k}.amount"] = "A percentage must be 0–100"
            if s.currency:
                check_currency(db, e, f"{k}.currency", s.currency)
        key = (s.departure, s.arrival, s.effective_date)
        if key in seen:
            e[f"{k}.effectiveDate"] = "Duplicate sector row (same departure, arrival and effective date)"
        seen.add(key)
    if i.tax_for_all_legs and len(i.sectors) != 1:
        e["sectors"] = "A tax for all legs has exactly one sector row"
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    # AF-4: the same tax code already configured for the sector and effective date on another tax record
    others = db.scalars(select(Tax).where(Tax.tax_code == i.tax_code, Tax.id != (existing.id if existing is not None else -1))).all()
    for n, s in enumerate(i.sectors):
        clash = next((t for t in others for o in t.sectors if (o.departure, o.arrival, o.effective_date) == (s.departure, s.arrival, s.effective_date)), None)
        if clash is not None:
            e[f"sectors.{n}.effectiveDate"] = Conflict(f"Tax {i.tax_code} already exists for {s.departure}-{s.arrival} effective {s.effective_date} ({clash.tax_name})")
    return e


def apply_tax(db: Session, row: Tax, i: TaxIn) -> None:
    for k in ("tax_code", "tax_name", "include_in_revenue", "refundable", "applicable", "tax_for_all_legs", "included_in_base_fare", "journey_type", "flight_types",
              "international", "domestic", "is_iata", "exemptible_by_fare_class", "unit", "authority", "definition", "status", "effective_from", "effective_to"):
        setattr(row, k, getattr(i, k))
    row.exemptions = i.exemptions.model_dump(by_alias=True)
    row.sectors = [TaxSector(departure=s.departure, arrival=s.arrival, mode=s.mode, amount=Decimal(str(s.amount)), currency=s.currency,
                             effective_date=s.effective_date) for s in i.sectors]


class TaxGlobalIn(ApiModel):
    tax_code: Upper
    applicable_on_all_legs: bool = True
    departure: IataOrAll | None = None
    arrival: IataOrAll | None = None
    valuation_type: Literal["VALUE", "PERCENTAGE"] = "VALUE"
    old_amount: Annotated[float | None, Field(ge=0)] = None
    new_amount: Annotated[float | None, Field(ge=0)] = None
    old_currency: Ccy | None = None
    new_currency: Ccy | None = None
    old_percentage: Annotated[float | None, Field(ge=0, le=100)] = None
    new_percentage: Annotated[float | None, Field(ge=0, le=100)] = None
    effective_date: Annotated[date | None, Field(description="Date of the new sector rows (default: today); older rows stay as history")] = None


def validate_tax_global(db: Session, i: TaxGlobalIn) -> Errors:
    e: Errors = {}
    taxes = db.scalars(select(Tax).where(Tax.tax_code == i.tax_code)).all()
    if not taxes:
        e["taxCode"] = "Tax code not found"
    elif not i.applicable_on_all_legs:
        if any(t.tax_for_all_legs for t in taxes):
            e["applicableOnAllLegs"] = "This tax applies to all legs: leg-specific modification is not possible"
        if not i.departure or not i.arrival:
            e["departure"] = "Departure and arrival are required unless applicableOnAllLegs"
    if i.valuation_type == "VALUE":
        for k in ("old_amount", "new_amount"):
            if getattr(i, k) is None:
                e[k.replace("_a", "A")] = "Required"
        for k in ("old_currency", "new_currency"):
            if getattr(i, k) is None:
                e[k.replace("_c", "C")] = "Required"
            else:
                check_currency(db, e, k.replace("_c", "C"), getattr(i, k))
    else:
        for k in ("old_percentage", "new_percentage"):
            if getattr(i, k) is None:
                e[k.replace("_p", "P")] = "Required"
    return e


@handler("TAX_GLOBAL_MODIFICATION")
def run_tax_global(db: Session, job: Job, ctx) -> dict:
    """Every current sector row of the code matching the old value (and the leg) gets a new row with the new value."""
    i = TaxGlobalIn.model_validate(job.params)
    eff = i.effective_date or ctx.now.date()
    affected = []
    taxes = db.scalars(select(Tax).where(Tax.tax_code == i.tax_code)).all()
    job.total = len(taxes)
    for n, t in enumerate(taxes, 1):
        before = snapshot(TaxOut, t)
        latest: dict[tuple, TaxSector] = {}
        for s in t.sectors:
            k = (s.departure, s.arrival)
            if s.effective_date <= eff and (k not in latest or s.effective_date > latest[k].effective_date):
                latest[k] = s
        for (dep, arr), s in latest.items():
            if not i.applicable_on_all_legs and (dep, arr) != (i.departure, i.arrival):
                continue
            if s.mode != i.valuation_type:
                continue
            if i.valuation_type == "VALUE" and not (s.amount == Decimal(str(i.old_amount)) and s.currency == i.old_currency):
                continue
            if i.valuation_type == "PERCENTAGE" and s.amount != Decimal(str(i.old_percentage)):
                continue
            new_amount = Decimal(str(i.new_amount if i.valuation_type == "VALUE" else i.new_percentage))
            ccy = i.new_currency if i.valuation_type == "VALUE" else None
            if s.effective_date == eff:
                s.amount, s.currency = new_amount, ccy
            else:
                t.sectors.append(TaxSector(departure=dep, arrival=arr, mode=s.mode, amount=new_amount, currency=ccy, effective_date=eff))
            affected.append({"taxId": t.id, "sector": f"{dep}-{arr}", "before": f"{s.amount} {s.currency or '%'}", "after": f"{new_amount} {ccy or '%'}"})
        db.flush()
        after = snapshot(TaxOut, t)
        if after != before:
            t.updated_at, t.updated_by = ctx.now, ctx.user
            log(db, "tax", t.id, t.tax_code, "update", f"Global modification (job #{job.id})", ctx.user, ctx.now, before=before, after=after, job_id=job.id)
        job.processed = n
    ctx.note(f"{len(affected)} sector rows updated")
    return {"updatedCount": len(affected), "affected": affected}


def tax_extra(router: APIRouter) -> None:
    @router.post("/global-modification", response_model=JobOut, status_code=202, response_model_by_alias=True)
    def global_modification(db: Db, now: Now, user: User, body: TaxGlobalIn):
        """Taxes Global Modification (SRS 2.13) as a background job: poll GET /jobs/{id}."""
        raise_invalid(validate_tax_global(db, body))
        job = enqueue(db, "TAX_GLOBAL_MODIFICATION", body.model_dump(mode="json"), f"Tax {body.tax_code} global modification", user, now)
        db.commit()
        db.refresh(job)
        return job


taxes = Resource(
    path="/taxes", entity="tax", tag="Taxes", model=Tax, out=TaxOut, inp=TaxIn, label=lambda r: f"{r.tax_code} {r.tax_name}", validate=validate_tax, apply=apply_tax,
    warnings=lambda db, i: airport_warnings([c for s in i.sectors for c in (s.departure, s.arrival)]),
    filters=lambda s, q: where_all(s, status_filter(Tax, q), Tax.tax_code == q["taxCode"].upper() if q.get("taxCode") else None, contains(Tax.tax_name, q.get("search")),
                                   Tax.id.in_(select(TaxSector.tax_id).where(TaxSector.departure == q["departure"].upper())) if q.get("departure") else None),
    order_by=lambda q: (Tax.tax_code, Tax.id), not_found="Tax not found", extra=[tax_extra],
)
