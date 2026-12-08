"""Penalties (SRS 2.16), waivers (2.17) and Copy Penalty from Fare Class (2.18, a background job)."""

import re
from copy import deepcopy
from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter
from pydantic import Field, PrivateAttr, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud import Errors, Resource, raise_invalid, snapshot, status_filter, where_all
from app.deps import Db, Now
from app.history import User, log
from app.jobs import JobOut, enqueue, handler
from app.models import FareClass, Job, Penalty, PenaltyWaiver
from app.resources.common import Ccy, IataOrAll, Status, Upper, UpperList, airport_warnings, check_currency, check_flight_tokens, check_ptcs, check_range
from app.schemas import ApiModel

UNIT_HOURS = {"DAYS": 24, "HOURS": 1, "MINUTES": 1 / 60}

# PenaltySetup.html "Flight Condition" labels (stored in `condition`) and the timing the engine reads.
STANDARD_CONDITIONS = {"Before Flight": "BEFORE_FLIGHT", "After Flight": "AFTER_FLIGHT", "Same Day By 23:59": "SAME_DAY"}
VOID_CONDITIONS = {"> 24 Hours Before Departure": "VOID_GT_24H", "> 12 Hours Before Departure": "VOID_GT_12H", "> 6 Hours Before Departure": "VOID_GT_6H",
                   "> 3 Hours Before Departure": "VOID_GT_3H", "< 3 Hours Before Departure": "VOID_LT_3H", "No Show": "NO_SHOW"}
#: Band of a Void condition in hours before departure (the band starts there; "No Show" = after departure).
VOID_HOURS = {"VOID_GT_24H": 24, "VOID_GT_12H": 12, "VOID_GT_6H": 6, "VOID_GT_3H": 3, "VOID_LT_3H": 0, "NO_SHOW": -1}
CONDITION_LABEL = {v: k for k, v in {**STANDARD_CONDITIONS, **VOID_CONDITIONS}.items()}
Timing = Literal["BEFORE_FLIGHT", "AFTER_FLIGHT", "SAME_DAY", "VOID_GT_24H", "VOID_GT_12H", "VOID_GT_6H", "VOID_GT_3H", "VOID_LT_3H", "NO_SHOW"]
WHEN_RE = re.compile(r"^\s*(?:[<>]=?)?\s*(-?\d+(?:\.\d+)?)\s*$")


def _num(v: float) -> float | int:
    return int(v) if float(v).is_integer() else v


class PenaltyRow(ApiModel):
    when: Annotated[str | None, Field(max_length=20, description='The design\'s "When" text, e.g. "> 3", "0", "-1" (sets whenValue)')] = None
    when_value: Annotated[float | None, Field(description="Units before departure (> 0), 0 = at departure, negative = after departure (no-show)")] = None
    time_unit: Literal["DAYS", "HOURS", "MINUTES", "NO_SHOW"] = "HOURS"
    timing: Timing = "BEFORE_FLIGHT"
    condition: Annotated[str | None, Field(description="Flight Condition label of the design (sets timing): Before Flight, After Flight, Same Day By 23:59, "
                                                       "or a Void condition (> 24 / > 12 / > 6 / > 3 / < 3 Hours Before Departure, No Show)")] = None
    leg_scope: Literal["FIRST_LEG", "RETURN_LEG", "BOTH_LEGS"] = "BOTH_LEGS"
    unit: Literal["AMOUNT", "PERCENTAGE"] = "AMOUNT"
    amount_adt: Annotated[float, Field(ge=0)] = 0
    amount_chd: Annotated[float | None, Field(ge=0, description="default round(ADT × 0.75)")] = None
    amount_inf: Annotated[float | None, Field(ge=0, description="INF with seat; default round(ADT × 0.5). INS (no seat) is always 0")] = None

    @model_validator(mode="after")
    def check(self):
        if self.condition is not None:
            timing = STANDARD_CONDITIONS.get(self.condition) or VOID_CONDITIONS.get(self.condition)
            if timing is None:
                raise ValueError(f"Unknown flight condition {self.condition}")
            self.timing = timing
        else:
            self.condition = CONDITION_LABEL[self.timing]
        if self.when is not None and self.when.strip():
            m = WHEN_RE.match(self.when)
            if not m:
                raise ValueError("When must be a number, e.g. > 3, 0, -1")
            self.when_value = _num(float(m.group(1)))
            self.when = self.when.strip()
        elif self.when_value is not None:
            self.when_value = _num(self.when_value)
            self.when = str(self.when_value)
        else:
            self.when = ""
        void = self.timing in VOID_HOURS
        if not void and self.time_unit != "NO_SHOW" and self.when_value is None:
            raise ValueError("whenValue is required")
        if self.unit == "PERCENTAGE" and max(self.amount_adt, self.amount_chd or 0, self.amount_inf or 0) > 100:
            raise ValueError("A percentage must be 0–100")
        if self.timing == "AFTER_FLIGHT" and self.time_unit != "NO_SHOW" and not self.when_value:
            raise ValueError("An After Flight row needs a non-zero When (e.g. -1)")
        if self.amount_chd is None:
            self.amount_chd = round(self.amount_adt * 0.75)
        if self.amount_inf is None:
            self.amount_inf = round(self.amount_adt * 0.5)
        return self


class PenaltySection(ApiModel):
    name: Annotated[str | None, Field(max_length=60)] = None
    currency: Ccy
    first_change_free: Literal["NA", "FIRST_LEG", "RETURN_LEG", "BOTH_LEGS"] = "NA"
    rows: Annotated[list[PenaltyRow], Field(min_length=1)]


def when_hours(row: dict) -> float:
    """A penalty row's band in hours before departure (D8: negative = after departure / no-show).

    The row applies from this many hours before departure on (the engine takes the row with the largest band that has
    started). Void conditions carry their own band; an After Flight row is after departure whatever the sign of When."""
    timing = row.get("timing")
    if timing in VOID_HOURS:
        return VOID_HOURS[timing]
    if row.get("timeUnit") == "NO_SHOW":
        return -1
    h = (row.get("whenValue") or 0) * UNIT_HOURS[row.get("timeUnit", "HOURS")]
    return -abs(h) if timing == "AFTER_FLIGHT" else h


class PenaltyOut(ApiModel):
    id: int
    origin: str
    destination: str
    fare_classes: list[str]
    pax_types: list[str]
    atpco_reference: str
    reissue: dict | None
    refund: dict | None
    void: dict | None
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    created_by: str
    updated_at: datetime
    updated_by: str
    warnings: list[str] = []


class PenaltyIn(ApiModel):
    origin: Annotated[IataOrAll, Field(description="Journey or component origin (ALL = any)")]
    destination: IataOrAll
    fare_classes: Annotated[UpperList, Field(min_length=1)]
    pax_types: Annotated[UpperList, Field(min_length=1, description="ADT, CHD, INF (with seat), INS (without seat)…")]
    atpco_reference: Annotated[str, Field(max_length=20)] = ""
    reissue: PenaltySection | None = None
    refund: PenaltySection | None = None
    void: PenaltySection | None = None
    status: Status = "ACTIVE"
    effective_from: Annotated[date, Field(description="Required (NFR 3.3)")]
    effective_to: date | None = None
    _overlaps: list[str] = PrivateAttr(default_factory=list)


def validate_penalty(db: Session, i: PenaltyIn, existing) -> Errors:
    e: Errors = {}
    i._overlaps = overlap_warnings(db, i, existing.id if existing is not None else None)
    if i.origin == i.destination and i.origin != "ALL":
        e["destination"] = "Destination must differ from origin"
    codes = set(db.scalars(select(FareClass.code)).all())
    if bad := [c for c in i.fare_classes if c not in codes]:
        e["fareClasses"] = f"Unknown fare class {', '.join(bad)}"
    check_ptcs(db, e, "paxTypes", i.pax_types)
    if i.reissue is not None and not i.reissue.name:
        e["reissue.name"] = "Please enter a name for Re-Issue penalty"
    if not (i.reissue or i.refund or i.void):
        e["reissue"] = "Configure at least one of reissue, refund or void"
    for k in ("reissue", "refund", "void"):
        sec = getattr(i, k)
        if sec is not None:
            check_currency(db, e, f"{k}.currency", sec.currency)
            if k != "void":
                for n, r in enumerate(sec.rows):
                    if r.timing in VOID_HOURS:
                        e[f"{k}.rows.{n}.condition"] = f"{r.condition} is a Void flight condition"
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    return e


def overlap_warnings(db: Session, i: PenaltyIn, own_id: int | None) -> list[str]:
    """AF-2: another penalty for the same origin-destination, fare class and passenger type with overlapping dates."""
    out = []
    for p in db.scalars(select(Penalty).where(Penalty.origin == i.origin, Penalty.destination == i.destination, Penalty.status != "INACTIVE")).all():
        if p.id == own_id:
            continue
        fcs = [c for c in i.fare_classes if c in (p.fare_classes or [])]
        ptcs = [c for c in i.pax_types if c in (p.pax_types or [])]
        start = max(i.effective_from, p.effective_from or date.min)
        end = min(i.effective_to or date.max, p.effective_to or date.max)
        if fcs and ptcs and start <= end:
            out.append(f"Conflict: penalty #{p.id} ({p.origin}-{p.destination}) already covers {', '.join(fcs)} / {', '.join(ptcs)} "
                       f"from {p.effective_from} to {p.effective_to or 'no expiry'}")
    return out


def apply_penalty(db: Session, row: Penalty, i: PenaltyIn) -> None:
    for k in ("origin", "destination", "fare_classes", "pax_types", "atpco_reference", "status", "effective_from", "effective_to"):
        setattr(row, k, getattr(i, k))
    for k in ("reissue", "refund", "void"):
        sec = getattr(i, k)
        setattr(row, k, sec.model_dump(mode="json", by_alias=True) if sec else None)


class CopyIn(ApiModel):
    source_fare_bases: Annotated[UpperList, Field(min_length=1)]
    target_fare_bases: Annotated[UpperList, Field(min_length=1)]
    remove_existing: Annotated[bool, Field(description="Delete the targets' existing penalties first; else merge")] = False


def _label(p: Penalty) -> str:
    return f"{p.origin}-{p.destination} {'/'.join(p.fare_classes)}"


@handler("PENALTY_COPY")
def run_copy(db: Session, job: Job, ctx) -> dict:
    """Duplicate the source fare bases' penalty rule sets onto the targets (new, independent rule sets).

    With removeExisting the targets' own penalties are removed first; otherwise they are merged: a target keeps its own
    rule set where it already has one for the same origin-destination and passenger type, and gets a copy elsewhere."""
    i = CopyIn.model_validate(job.params)
    targets = i.target_fare_bases
    removed = created = skipped = 0
    if i.remove_existing:
        for p in db.scalars(select(Penalty)).all():
            if set(p.fare_classes) & set(targets):
                before = snapshot(PenaltyOut, p)
                rest = [c for c in p.fare_classes if c not in targets]
                if rest:
                    p.fare_classes = rest
                    log(db, "penalty", p.id, _label(p), "update", f"Targets removed (job #{job.id})", ctx.user, ctx.now, before=before, after=snapshot(PenaltyOut, p), job_id=job.id)
                else:
                    log(db, "penalty", p.id, _label(p), "delete", f"Removed before copy (job #{job.id})", ctx.user, ctx.now, before=before, job_id=job.id)
                    db.delete(p)
                removed += 1
        db.flush()
    existing = list(db.scalars(select(Penalty).order_by(Penalty.id)).all())
    sources = [p for p in existing if set(p.fare_classes) & set(i.source_fare_bases)]
    job.total = len(sources)
    for n, p in enumerate(sources, 1):
        def covered(t: str) -> bool:
            return any(t in (q.fare_classes or []) and {q.origin, q.destination} == {p.origin, p.destination} and set(q.pax_types or []) & set(p.pax_types or [])
                       for q in existing)

        tg = [t for t in targets if not covered(t)]
        if tg:
            new = Penalty(origin=p.origin, destination=p.destination, fare_classes=tg, pax_types=list(p.pax_types or []), atpco_reference=p.atpco_reference,
                          reissue=deepcopy(p.reissue), refund=deepcopy(p.refund), void=deepcopy(p.void), status=p.status, effective_from=p.effective_from,
                          effective_to=p.effective_to, created_at=ctx.now, created_by=ctx.user, updated_at=ctx.now, updated_by=ctx.user)
            db.add(new)
            db.flush()
            log(db, "penalty", new.id, _label(new), "create", f"Copied from penalty #{p.id} {_label(p)} (job #{job.id})", ctx.user, ctx.now,
                after=snapshot(PenaltyOut, new), job_id=job.id)
            created += 1
        else:
            skipped += 1
        job.processed = n
    if not sources:
        ctx.note(f"No penalties found on {', '.join(i.source_fare_bases)}")
    ctx.note(f"{len(sources)} source rule sets; {created} copied to {', '.join(targets)}; {skipped} skipped (target already has one); {removed} target rule sets removed first")
    return {"sourceRuleSets": len(sources), "created": created, "skipped": skipped, "removed": removed}


def penalty_extra(router: APIRouter) -> None:
    @router.post("/copy", response_model=JobOut, status_code=202, response_model_by_alias=True)
    def copy(db: Db, now: Now, user: User, body: CopyIn):
        """Copy Penalty from Fare Class (SRS 2.18) as a background job: poll GET /jobs/{id}."""
        e: Errors = {}
        codes = set(db.scalars(select(FareClass.code)).all())
        if bad := [c for c in body.source_fare_bases + body.target_fare_bases if c not in codes]:
            e["sourceFareBases"] = f"Unknown fare class {', '.join(bad)}"
        if set(body.source_fare_bases) & set(body.target_fare_bases):
            e["targetFareBases"] = "Destination cannot include source fare basis."
        raise_invalid(e)
        job = enqueue(db, "PENALTY_COPY", body.model_dump(mode="json", by_alias=True), f"Copy penalty: {', '.join(body.source_fare_bases)} → {len(body.target_fare_bases)} fare bases",
                      user, now)
        db.commit()
        db.refresh(job)
        return job


penalties = Resource(
    path="/penalties", entity="penalty", tag="Penalties", model=Penalty, out=PenaltyOut, inp=PenaltyIn, label=_label,
    validate=validate_penalty, apply=apply_penalty, warnings=lambda db, i: airport_warnings([i.origin, i.destination]) + i._overlaps,
    filters=lambda s, q: where_all(s, status_filter(Penalty, q), Penalty.origin == q["origin"].upper() if q.get("origin") else None,
                                   Penalty.destination == q["destination"].upper() if q.get("destination") else None),
    order_by=lambda q: (Penalty.origin, Penalty.destination, Penalty.id), not_found="Penalty not found", extra=[penalty_extra],
)


class WaiverOut(ApiModel):
    id: int
    fare_basis: str
    origin: str
    destination: str
    pax_type: str
    transaction_from: date | None
    transaction_to: date | None
    transaction_inclusive: bool
    travel_from: date | None
    travel_to: date | None
    travel_inclusive: bool | None = True
    booking_from: date | None
    booking_to: date | None
    booking_inclusive: bool | None = True
    flight_from: date | None = None
    flight_to: date | None = None
    booking_period_from: date | None = None
    booking_period_to: date | None = None
    eligible_flight_numbers: str
    ffp_level: str | None
    waive_modification: bool
    waive_refund: bool
    reason: str
    status: str
    created_at: datetime
    updated_at: datetime
    updated_by: str


class WaiverFields(ApiModel):
    transaction_from: date | None = None
    transaction_to: date | None = None
    transaction_inclusive: Annotated[bool, Field(description="Include the boundary dates of the transaction range")] = True
    travel_from: date | None = None
    travel_to: date | None = None
    travel_inclusive: bool = True
    booking_from: date | None = None
    booking_to: date | None = None
    booking_inclusive: bool = True
    flight_from: Annotated[date | None, Field(description="Flight period: the flight (departure) date must be within it")] = None
    flight_to: date | None = None
    booking_period_from: Annotated[date | None, Field(description="Booking period: an additional booking date filter")] = None
    booking_period_to: date | None = None
    eligible_flight_numbers: Annotated[str, Field(max_length=500, description="e.g. 100-110, 200A, 1100")] = ""
    ffp_level: Literal["SILVER", "GOLD", "PLATINUM", "DIAMOND", "NONE"] | None = None
    waive_modification: bool = True
    waive_refund: bool = True
    reason: Annotated[str, Field(max_length=200)] = ""
    status: Annotated[str, Field(pattern=r"^(ACTIVE|INACTIVE)$")] = "ACTIVE"


class WaiverIn(WaiverFields):
    fare_basis: Upper
    origin: IataOrAll
    destination: IataOrAll
    pax_type: Upper


def validate_waiver_fields(e: Errors, i: WaiverFields) -> None:
    if not (i.waive_modification or i.waive_refund):
        e["waiveModification"] = "Select at least one of waive modification or waive refund"
    for a, b in (("transaction_from", "transaction_to"), ("travel_from", "travel_to"), ("booking_from", "booking_to"), ("flight_from", "flight_to"),
                 ("booking_period_from", "booking_period_to")):
        check_range(e, getattr(i, a), getattr(i, b), a, b)
    tokens = [t.strip().upper() for t in i.eligible_flight_numbers.split(",") if t.strip()]
    check_flight_tokens(e, "eligibleFlightNumbers", tokens)


def validate_waiver(db: Session, i: WaiverIn, existing) -> Errors:
    e: Errors = {}
    if not db.scalar(select(FareClass.id).where(FareClass.code == i.fare_basis)):
        e["fareBasis"] = f"Unknown fare basis {i.fare_basis}"
    check_ptcs(db, e, "paxType", [i.pax_type])
    validate_waiver_fields(e, i)
    return e


class WaiverLeg(ApiModel):
    origin: IataOrAll
    destination: IataOrAll


class WaiverBulkIn(WaiverFields):
    fare_bases: Annotated[UpperList, Field(min_length=1)]
    legs: Annotated[list[WaiverLeg], Field(min_length=1)]
    pax_types: Annotated[UpperList, Field(min_length=1)]


class WaiverBulkOut(ApiModel):
    created: int
    skipped: int
    ids: list[int]


def waiver_extra(router: APIRouter) -> None:
    @router.post("/bulk", response_model=WaiverBulkOut, status_code=201, response_model_by_alias=True)
    def bulk(db: Db, now: Now, user: User, body: WaiverBulkIn):
        """Add Waiver Rule (PenaltyWaiverSetup.html): one waiver per selected fare basis × leg × passenger type; existing combinations are skipped."""
        e: Errors = {}
        codes = set(db.scalars(select(FareClass.code)).all())
        if bad := [c for c in body.fare_bases if c not in codes]:
            e["fareBases"] = f"Unknown fare basis {', '.join(bad)}"
        check_ptcs(db, e, "paxTypes", body.pax_types)
        validate_waiver_fields(e, body)
        raise_invalid(e)
        have = {(w.fare_basis, w.origin, w.destination, w.pax_type) for w in db.scalars(select(PenaltyWaiver)).all()}
        fields = body.model_dump(exclude={"fare_bases", "legs", "pax_types"})
        ids, skipped = [], 0
        for fb in body.fare_bases:
            for leg in body.legs:
                for ptc in body.pax_types:
                    if (fb, leg.origin, leg.destination, ptc) in have:
                        skipped += 1
                        continue
                    have.add((fb, leg.origin, leg.destination, ptc))
                    w = PenaltyWaiver(fare_basis=fb, origin=leg.origin, destination=leg.destination, pax_type=ptc, **fields,
                                      created_at=now, created_by=user, updated_at=now, updated_by=user)
                    db.add(w)
                    db.flush()
                    log(db, "penalty-waiver", w.id, f"{fb} {leg.origin}-{leg.destination} {ptc}", "create", "Created (Add Waiver Rule)", user, now,
                        after=snapshot(WaiverOut, w))
                    ids.append(w.id)
        db.commit()
        return WaiverBulkOut(created=len(ids), skipped=skipped, ids=ids)


penalty_waivers = Resource(
    path="/penalty-waivers", entity="penalty-waiver", tag="Penalties", model=PenaltyWaiver, out=WaiverOut, inp=WaiverIn,
    label=lambda r: f"{r.fare_basis} {r.origin}-{r.destination} {r.pax_type}", validate=validate_waiver,
    filters=lambda s, q: where_all(s, PenaltyWaiver.fare_basis == q["fareBasis"].upper() if q.get("fareBasis") else None),
    statuses=("ACTIVE", "INACTIVE"), not_found="Waiver not found", extra=[waiver_extra],
)
