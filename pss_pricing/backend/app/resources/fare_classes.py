"""Fare classes (fare bases): /fare-classes, /fare-classes/usage, and the fare-class tax exemption /tax-exemptions (SRS 2.14)."""

from datetime import date, datetime
from typing import Annotated

from fastapi import APIRouter
from pydantic import Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, contains, default_apply, raise_invalid, snapshot, sort_param, status_filter, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.history import User, log
from app.inventory import get_inventory
from app.models import Fare, FareClass, Penalty, Rule, TimeLimitTemplate, WebClass
from app.resources.common import Status, Upper, check_range
from app.schemas import ApiModel

CABINS = ("F", "J", "W", "Y")


class FareClassOut(ApiModel):
    id: int
    carrier_code: str
    code: str
    name: str
    description: str
    rbd_code: str
    cabin_code: str
    level: int
    rule_code: str
    time_limit_code: str | None
    broadcast_to_gds: bool
    staff_travel: bool
    directional: bool
    derived: bool
    derived_from_id: int | None
    upgrade_class: bool = False
    prbd_code: str | None
    iata_tax_exempt: bool
    refundable: bool
    changeable: bool
    booking_from: date | None
    booking_to: date | None
    travel_from: date | None
    travel_to: date | None
    status: str
    effective_from: date | None
    effective_to: date | None
    created_at: datetime
    created_by: str
    updated_at: datetime
    updated_by: str
    warnings: list[str] = []


class FareClassIn(ApiModel):
    carrier_code: Annotated[Upper, Field(pattern=r"^[A-Z0-9]{2}$")] = "BS"
    code: Annotated[Upper, Field(pattern=r"^[A-Z0-9]{1,8}$", description="Fare basis, ≤ 8 chars; by convention starts with the RBD")]
    name: Annotated[str, Field(min_length=1, max_length=100)]
    description: Annotated[str, Field(max_length=500)] = ""
    rbd_code: Annotated[Upper, Field(pattern=r"^[A-Z]$", description="Inventory RBD letter (validated against Inventory active RBDs)")]
    cabin_code: Annotated[Upper, Field(pattern=r"^[FJWY]$")] = "Y"
    level: Annotated[int, Field(ge=1, le=99)]
    rule_code: Annotated[Upper, Field(pattern=r"^[A-Z0-9_-]{1,20}$", description="A new code creates a DRAFT rule stub")]
    time_limit_code: Upper | None = None
    broadcast_to_gds: bool = True
    staff_travel: bool = False
    directional: bool = False
    derived: bool = False
    derived_from_id: int | None = None
    upgrade_class: bool = False
    prbd_code: Annotated[Upper | None, Field(pattern=r"^[A-Z]$")] = None
    iata_tax_exempt: bool = False
    refundable: bool = True
    changeable: bool = True
    booking_from: date | None = None
    booking_to: date | None = None
    travel_from: date | None = None
    travel_to: date | None = None
    status: Status = "ACTIVE"
    effective_from: date | None = None
    effective_to: date | None = None


def _rbd_check(letter: str, key: str, e: Errors, warn: list[str]) -> None:
    status, answered = get_inventory().rbd_status(letter)
    if not answered:
        warn.append(f"Inventory unreachable: RBD {letter} not validated")
        return
    if status is None:
        e[key] = f"RBD {letter} does not exist in Inventory"
    elif status != "active":
        e[key] = f"RBD {letter} is inactive in Inventory"


def validate_fc(db: Session, i: FareClassIn, existing) -> Errors:
    e: Errors = {}
    warn: list[str] = []
    clash = db.scalar(select(FareClass).where(FareClass.carrier_code == i.carrier_code, FareClass.code == i.code))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["code"] = Conflict(f"Fare class {i.code} already exists")
    if existing is None or existing.rbd_code != i.rbd_code:
        _rbd_check(i.rbd_code, "rbdCode", e, warn)
    if i.prbd_code and (existing is None or existing.prbd_code != i.prbd_code):
        _rbd_check(i.prbd_code, "prbdCode", e, warn)
    if i.time_limit_code and not db.scalar(select(TimeLimitTemplate.id).where(TimeLimitTemplate.code == i.time_limit_code)):
        e["timeLimitCode"] = f"Time-limit template {i.time_limit_code} not found"
    # "Derived" is a plain checkbox on Create New Fare Class (no base picker); the base stays optional.
    if i.derived_from_id is not None:
        base = db.get(FareClass, i.derived_from_id)
        if base is None:
            e["derivedFromId"] = "Base fare class not found"
        elif existing is not None:
            seen, cur = {existing.id}, base
            while cur is not None:
                if cur.id in seen:
                    e["derivedFromId"] = "Derivation would create a cycle"
                    break
                seen.add(cur.id)
                cur = db.get(FareClass, cur.derived_from_id) if cur.derived_from_id else None
    check_range(e, i.booking_from, i.booking_to, "bookingFrom", "bookingTo")
    check_range(e, i.travel_from, i.travel_to, "travelFrom", "travelTo")
    check_range(e, i.effective_from, i.effective_to, "effectiveFrom", "effectiveTo")
    if i.status == "ACTIVE":
        rule = db.scalar(select(Rule).where(Rule.code == i.rule_code))
        if rule is None or rule.status == "DRAFT":
            pass  # allowed: the class is saved and the rule stub is DRAFT (the engine skips classes whose rule is not ACTIVE)
    db.info["fare_class_warnings"] = warn
    return e


def fc_warnings(db: Session, i: FareClassIn) -> list[str]:
    warn = list(db.info.pop("fare_class_warnings", []))
    rule = db.scalar(select(Rule).where(Rule.code == i.rule_code))
    if rule is not None and rule.status != "ACTIVE":
        warn.append(f"Rule {i.rule_code} is {rule.status}: the engine does not price this class until the rule is ACTIVE")
    if not i.code.startswith(i.rbd_code):
        warn.append(f"By convention the fare basis starts with its RBD ({i.rbd_code})")
    return warn


def create_rule_stub(db: Session, row: FareClass, before, user: str, now: datetime) -> None:
    if not db.scalar(select(Rule.id).where(Rule.code == row.rule_code)):
        stub = Rule(code=row.rule_code, carrier=row.carrier_code, name=row.rule_code, description="", categories={}, status="DRAFT", version=1,
                    created_at=now, created_by=user, updated_at=now, updated_by=user)
        db.add(stub)
        db.flush()
        log(db, "rule", stub.id, stub.code, "create", f"Rule stub created by fare class {row.code}", user, now)


def fc_in_use(db: Session, r: FareClass) -> str | None:
    if db.scalar(select(Fare.id).where(Fare.fare_class_id == r.id).limit(1)):
        return "The fare class has fares; deactivate it instead"
    if any(r.code in (p.fare_classes or []) for p in db.scalars(select(Penalty)).all()):
        return "Penalties use this fare class"
    if any(r.code in (w.fare_class_codes or []) for w in db.scalars(select(WebClass)).all()):
        return "A web class uses this fare class"
    return None


def fc_filters(s, q):
    return where_all(
        s, status_filter(FareClass, q),
        FareClass.rbd_code == q["rbd"].upper() if q.get("rbd") else None,
        FareClass.cabin_code == q["cabin"].upper() if q.get("cabin") else None,
        FareClass.rule_code == q["ruleCode"].upper() if q.get("ruleCode") else None,
        or_(contains(FareClass.code, q.get("search")), contains(FareClass.name, q.get("search"))) if q.get("search") else None,
    )


class UsageOut(ApiModel):
    rbd: str
    fare_classes: list[str]
    active_fare_classes: list[str]
    in_use: bool


class FareSummaryOut(ApiModel):
    fare_class_id: int
    fare_count: int
    legs: list[str]
    lowest_ow: float
    currency: str


class BulkIn(ApiModel):
    items: list[FareClassIn]


class ExemptionOut(ApiModel):
    fare_class_code: str
    name: str
    rbd_code: str
    exempt: bool


class ExemptionItem(ApiModel):
    fare_class_code: Upper
    exempt: bool


class ExemptionsIn(ApiModel):
    items: list[ExemptionItem]


def fc_extra(router: APIRouter) -> None:
    @router.get("/usage", response_model=UsageOut, response_model_by_alias=True)
    def usage(db: Db, rbd: str):
        """Fare classes using an RBD letter (Inventory asks before deleting or deactivating an RBD)."""
        rows = db.scalars(select(FareClass).where(FareClass.rbd_code == rbd.upper())).all()
        return UsageOut(rbd=rbd.upper(), fare_classes=[r.code for r in rows], active_fare_classes=[r.code for r in rows if r.status == "ACTIVE"], in_use=bool(rows))

    @router.get("/fare-summary", response_model=list[FareSummaryOut], response_model_by_alias=True)
    def fare_summary(db: Db):
        """The "Fare Setup" column of List of Fare Class: per fare class with fares, the fare count (rows with an OW amount),
        the legs (origin-destination) and the lowest OW amount with its currency. Classes without fares are omitted (= Pending)."""
        by_class: dict[int, list[Fare]] = {}
        for f in db.scalars(select(Fare).where(Fare.ow_amount.is_not(None)).order_by(Fare.id)).unique().all():
            by_class.setdefault(f.fare_class_id, []).append(f)
        out = []
        for fc_id, rows in by_class.items():
            legs = list(dict.fromkeys(f"{f.origin}-{f.destination}" for f in rows))
            low = min(rows, key=lambda f: f.ow_amount)
            out.append(FareSummaryOut(fare_class_id=fc_id, fare_count=len(rows), legs=legs, lowest_ow=float(low.ow_amount), currency=low.currency))
        return out

    @router.post("/bulk", response_model=list[FareClassOut], status_code=201, response_model_by_alias=True)
    def create_many(db: Db, now: Now, user: User, body: BulkIn):
        """Create New Fare Class: create every row in one transaction (all or nothing). Errors are keyed `items.<i>.<field>`."""
        if not body.items:
            raise ApiError(400, "Validation failed", {"items": "Fill in at least one fare class row"})
        errors: Errors = {}
        warnings: list[list[str]] = []
        first: dict[str, int] = {}
        for n, item in enumerate(body.items):
            e = validate_fc(db, item, None)
            if item.code in first:
                e["code"] = f"Same code as row {first[item.code] + 1}"
            first.setdefault(item.code, n)
            errors.update({f"items.{n}.{k}": v for k, v in e.items()})
            warnings.append(fc_warnings(db, item))
        raise_invalid(errors)
        rows = []
        for item in body.items:
            row = FareClass(created_at=now, created_by=user, updated_at=now, updated_by=user)
            default_apply(db, row, item)
            db.add(row)
            db.flush()
            create_rule_stub(db, row, None, user, now)
            db.flush()
            log(db, "fare-class", row.id, row.code, "create", f"Created {row.code}", user, now, after=snapshot(FareClassOut, row))
            rows.append(row)
        db.commit()
        for row, w in zip(rows, warnings, strict=True):
            db.refresh(row)
            row.warnings = w
        return rows


exemption_router = APIRouter(prefix="/tax-exemptions", tags=["Taxes"])


@exemption_router.get("", response_model=list[ExemptionOut], response_model_by_alias=True)
def list_exemptions(db: Db):
    """Every fare class with its IATA-tax exemption flag (SRS 2.14): exempt classes get no `isIata` taxes."""
    return [ExemptionOut(fare_class_code=r.code, name=r.name, rbd_code=r.rbd_code, exempt=r.iata_tax_exempt) for r in db.scalars(select(FareClass).order_by(FareClass.code)).all()]


@exemption_router.put("", response_model=list[ExemptionOut], response_model_by_alias=True)
def save_exemptions(db: Db, now: Now, user: User, body: ExemptionsIn):
    """Save the exemption flags in one transaction (unchanged rows are left alone)."""
    by_code = {r.code: r for r in db.scalars(select(FareClass)).all()}
    missing = [i.fare_class_code for i in body.items if i.fare_class_code not in by_code]
    if missing:
        raise ApiError(400, "Validation failed", {"items": f"Unknown fare class {', '.join(missing)}"})
    for i in body.items:
        r = by_code[i.fare_class_code]
        if r.iata_tax_exempt != i.exempt:
            r.iata_tax_exempt, r.updated_at, r.updated_by = i.exempt, now, user
            log(db, "fare-class", r.id, r.code, "update", f"IATA tax exempt: {not i.exempt} → {i.exempt}", user, now)
    db.commit()
    return list_exemptions(db)


fare_classes = Resource(
    path="/fare-classes", entity="fare-class", tag="Fare classes", model=FareClass, out=FareClassOut, inp=FareClassIn,
    label=lambda r: r.code, validate=validate_fc, warnings=fc_warnings, after_save=create_rule_stub, filters=fc_filters,
    order_by=lambda q: sort_param(q, {"code": FareClass.code, "level": FareClass.level, "rbd": FareClass.rbd_code, "name": FareClass.name, "cabin": FareClass.cabin_code,
                                     "status": FareClass.status, "createdAt": FareClass.created_at, "updatedAt": FareClass.updated_at}, "level"),
    before_delete=fc_in_use, not_found="Fare class not found", extra=[fc_extra],
)
