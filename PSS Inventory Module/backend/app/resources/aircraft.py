"""Aircraft Configuration (the fleet): /aircraft-configurations."""

import re
from datetime import datetime
from types import SimpleNamespace
from typing import Any

import copy

from fastapi import APIRouter
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.catalog.seatmap import registration_mismatch
from app.crud import Conflict, Errors, Resource, Tracked, is_int, is_number, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.models import Aircraft, AircraftCabin, AircraftModel, Flight, SeatMap
from app.schemas import ApiModel

REG_RE = re.compile(r"^[A-Z0-9]{1,2}-[A-Z0-9]{2,5}$|^N[0-9]{1,5}[A-Z]{0,2}$")
AIRLINE_RE = re.compile(r"^[A-Z0-9]{2}$")


OPS_STATUSES = {"available": "Available", "maintenance": "Maintenance", "unavailable": "Not available", "outoforder": "Out of order"}
PAX_TYPES = (
    "adult", "staff", "child", "child5", "hajj", "infant", "infant_seat", "mv_adult", "mv_child", "mv_infant", "two_seats", "stretcher", "minor",
)
TS_RE = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$")


class CabinSeats(ApiModel):
    cabin_code: str
    seats: int
    #: When and by whom the cabin was added to this aircraft (shown in the form).
    created: str | None = None
    by: str | None = None


class AircraftOut(ApiModel):
    id: int
    aircraft_code: str
    aircraft_type: str
    registration: str
    airline: str
    status: str
    total_seats: int
    jump_seats: int
    cabins: list[CabinSeats]
    modifiable_by_external: bool
    total_allowed_weight_kg: float | None
    max_weight_kg: float | None
    alert_threshold_pct: int | None
    #: available | maintenance | unavailable | outoforder (`status` is active only when available).
    operational_status: str
    restrictions: list[dict[str, Any]] = []
    ssr_stock: list[dict[str, Any]] = []
    ssr_replace: bool = False
    status_schedule: list[dict[str, Any]] = []
    status_processed: list[dict[str, Any]] = []
    created_at: datetime
    updated_at: datetime
    updated_by: str


class AircraftIn(ApiModel):
    aircraft_code: Any = None
    registration: Any = None
    airline: Any = None
    status: Any = None
    total_seats: Any = None
    jump_seats: Any = None
    cabins: list[dict[str, Any]] = []
    modifiable_by_external: bool = False
    total_allowed_weight_kg: Any = None
    max_weight_kg: Any = None
    alert_threshold_pct: Any = None
    operational_status: Any = None
    restrictions: list[dict[str, Any]] = []
    ssr_stock: list[dict[str, Any]] = []
    ssr_replace: bool = False
    status_schedule: list[dict[str, Any]] = []
    status_processed: list[dict[str, Any]] = []


def ops_status_of(i: AircraftIn) -> str | None:
    """The operational status: given explicitly, or derived from active/inactive for older clients."""
    if i.operational_status in OPS_STATUSES:
        return i.operational_status
    if i.operational_status in (None, ""):
        return {"active": "available", "inactive": "unavailable"}.get(i.status)
    return None


def _upper(v: Any) -> str:
    return v.strip().upper() if isinstance(v, str) else ""


def _int_in(v: Any, lo: int, hi: int) -> bool:
    return is_int(v) and lo <= v <= hi


def validate(db: Session, i: AircraftIn, existing: Aircraft | None) -> Errors:
    e: Errors = {}
    code, reg, airline = i.aircraft_code if isinstance(i.aircraft_code, str) else "", _upper(i.registration), _upper(i.airline)
    if db.get(AircraftModel, code) is None:
        e["aircraftCode"] = "Select an aircraft type from the list"
    if existing is not None and reg == existing.registration:
        pass  # e.g. a duplicated tail ("S2-AGE-COPY") keeps working
    elif not REG_RE.match(reg):
        e["registration"] = "Registration must look like S2-AJA (prefix, hyphen, 2–5 characters)"
    else:
        clash = db.scalar(select(Aircraft).where(Aircraft.registration == reg))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["registration"] = Conflict(f"{reg} is already registered")
    if not AIRLINE_RE.match(airline):
        e["airline"] = "Airline must be a 2-character IATA code, e.g. BS"
    # Type, registration and airline identify the tail; flights and seat maps refer to them.
    if existing is not None:
        for key, alias, new in (("aircraft_code", "aircraftCode", code), ("registration", "registration", reg), ("airline", "airline", airline)):
            if alias not in e and getattr(existing, key) != new:
                e[alias] = "Can't be changed after the aircraft is created"
    if ops_status_of(i) is None:
        e["status"] = "Status is required"
        e["operationalStatus"] = "Select an aircraft status"
    if not _int_in(i.total_seats, 1, 900):
        e["totalSeats"] = "Total seats must be a whole number between 1 and 900"
    if not _int_in(i.jump_seats, 0, 20):
        e["jumpSeats"] = "Jump seats must be between 0 and 20"

    # Cabin layout: known active cabins, no duplicates, seats within the aircraft's capacity.
    active = set(db.scalars(select(AircraftCabin.code).where(AircraftCabin.status == "active")).all())
    # A cabin already on this aircraft may stay even if it was deactivated since.
    if existing is not None:
        active |= {c.get("cabinCode") for c in existing.cabins or []}
    seen: set[str] = set()
    for idx, c in enumerate(i.cabins):
        cc = c.get("cabinCode")
        if cc not in active:
            e[f"cabins.{idx}.cabinCode"] = "Select an active cabin"
        elif cc in seen:
            e[f"cabins.{idx}.cabinCode"] = "Each cabin can appear once"
        seen.add(cc)
        if not _int_in(c.get("seats"), 1, 900):
            e[f"cabins.{idx}.seats"] = "Enter seats (1–900)"
    total = sum(c.get("seats") for c in i.cabins if is_number(c.get("seats")))
    if i.cabins and "totalSeats" not in e and total > i.total_seats:
        e["cabins"] = f"Total cabin seats ({total}) cannot exceed the aircraft capacity ({i.total_seats})"

    # Passenger type constraints.
    seen_r: set[tuple] = set()
    for idx, r in enumerate(i.restrictions):
        p = f"restrictions.{idx}"
        if r.get("pax") not in PAX_TYPES:
            e[f"{p}.pax"] = "Select a passenger type"
        if r.get("cabinCode") not in active:
            e[f"{p}.cabinCode"] = "Select an active cabin"
        mx = r.get("max")
        if not _int_in(mx, 0, 900):
            e[f"{p}.max"] = "Enter a valid maximum number"
        elif is_int(i.total_seats) and mx > i.total_seats:
            e[f"{p}.max"] = f"Maximum ({mx}) cannot exceed the aircraft capacity ({i.total_seats})"
        key = (r.get("cabinCode"), r.get("pax"))
        if key in seen_r:
            e[f"{p}.pax"] = "A restriction for this cabin and passenger type already exists"
        seen_r.add(key)

    # SSR stock: services, a cabin (or "all"), max quantity, minutes before departure.
    seen_s: set[tuple] = set()
    for idx, s_ in enumerate(i.ssr_stock):
        p = f"ssrStock.{idx}"
        services = s_.get("services")
        if not isinstance(services, list) or not services:
            e[f"{p}.services"] = "Select at least one special service"
            continue
        if s_.get("cabinCode") != "all" and s_.get("cabinCode") not in active:
            e[f"{p}.cabinCode"] = "Select a cabin"
        if not _int_in(s_.get("max"), 1, 99999):
            e[f"{p}.max"] = "Enter a valid maximum quantity"
        if not _int_in(s_.get("minutes"), 0, 99999):
            e[f"{p}.minutes"] = "Enter the minutes before flight"
        for svc in services:
            if (s_.get("cabinCode"), svc) in seen_s:
                e[f"{p}.services"] = f"{svc} is already configured for that cabin"
            seen_s.add((s_.get("cabinCode"), svc))

    # Status schedule (GMT).
    seen_t: set[str] = set()
    for idx, sc in enumerate(i.status_schedule):
        p = f"statusSchedule.{idx}"
        if sc.get("status") not in OPS_STATUSES:
            e[f"{p}.status"] = "Select the scheduled aircraft status"
        if not isinstance(sc.get("start"), str) or not TS_RE.match(sc["start"]):
            e[f"{p}.start"] = "Enter the schedule start (GMT)"
        elif sc["start"] in seen_t:
            e[f"{p}.start"] = "A status change is already scheduled for that time"
        else:
            seen_t.add(sc["start"])

    for key, alias in (("total_allowed_weight_kg", "totalAllowedWeightKg"), ("max_weight_kg", "maxWeightKg")):
        v = getattr(i, key)
        if v is not None and not (is_number(v) and v > 0):
            e[alias] = "Must be greater than 0"
    if is_number(i.total_allowed_weight_kg) and is_number(i.max_weight_kg) and i.max_weight_kg > i.total_allowed_weight_kg and "maxWeightKg" not in e:
        e["maxWeightKg"] = "Max weight cannot exceed total allowed weight"
    if i.alert_threshold_pct is not None and not _int_in(i.alert_threshold_pct, 1, 100):
        e["alertThresholdPct"] = "Enter a percentage from 1 to 100"
    # A tail flying a seat map keeps the seat map's seats (booking and DCS use the same count).
    if existing is not None and not e:
        m = next((s for s in db.scalars(select(SeatMap)).all() if existing.registration in s.registrations), None)
        if m is not None and (mismatch := registration_mismatch(m.seats_by_cabin, SimpleNamespace(cabins=i.cabins, total_seats=i.total_seats))):
            e["cabins"] = f"{existing.registration} flies seat map “{m.name}” ({'; '.join(mismatch)}); change the seat map first"
    return e


def apply(db: Session, row: Aircraft, i: AircraftIn) -> None:
    row.aircraft_code, row.registration, row.airline = i.aircraft_code, _upper(i.registration), _upper(i.airline)
    row.model = db.get(AircraftModel, i.aircraft_code)
    row.ops_status = ops_status_of(i)
    row.status = "active" if row.ops_status == "available" else "inactive"
    row.total_seats, row.jump_seats = i.total_seats, i.jump_seats
    row.cabins = [{"cabinCode": c["cabinCode"], "seats": c["seats"], **{k: c[k] for k in ("created", "by") if c.get(k)}} for c in i.cabins]
    # Older clients (Sales, Pricing) don't send these: keep what is saved.
    sent = i.model_fields_set
    if "restrictions" in sent:
        row.restrictions = [{k: r.get(k) for k in ("id", "cabinCode", "pax", "max", "created", "by")} for r in i.restrictions]
    if "ssr_stock" in sent:
        row.ssr_stock = [
            {"id": x.get("id"), "services": x.get("services"), "cabinCode": x.get("cabinCode"), "max": x.get("max"), "minutes": x.get("minutes"), "history": x.get("history") or []}
            for x in i.ssr_stock
        ]
    if "ssr_replace" in sent:
        row.ssr_replace = bool(i.ssr_replace)
    if "status_schedule" in sent:
        row.status_schedule = [{"id": x.get("id"), "status": x.get("status"), "start": x.get("start")} for x in i.status_schedule]
    if "status_processed" in sent:
        row.status_processed = [{"status": x.get("status"), "start": x.get("start"), "processed": x.get("processed")} for x in i.status_processed]
    row.modifiable_by_external = bool(i.modifiable_by_external)
    row.total_allowed_weight_kg, row.max_weight_kg, row.alert_threshold_pct = i.total_allowed_weight_kg, i.max_weight_kg, i.alert_threshold_pct


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    if s:
        like = f"%{s}%"
        stmt = stmt.join(AircraftModel, AircraftModel.code == Aircraft.aircraft_code).where(
            or_(Aircraft.registration.ilike(like), Aircraft.aircraft_code.ilike(like), AircraftModel.description.ilike(like), Aircraft.airline.ilike(like))
        )
    return where_all(
        stmt,
        Aircraft.status == q["status"] if q.get("status") else None,
        Aircraft.ops_status == q["operationalStatus"] if q.get("operationalStatus") else None,
        Aircraft.aircraft_code == q["aircraftCode"] if q.get("aircraftCode") else None,
    )


def operates_flights(db: Session, a: Aircraft) -> str | None:
    n = db.scalar(select(func.count(Flight.id)).where(Flight.aircraft_reg == a.registration)) or 0
    if n:
        return f"{a.registration} is assigned to {n:,} flights; deactivate it instead"
    m = next((s for s in db.scalars(select(SeatMap)).all() if a.registration in s.registrations), None)
    return f"{a.registration} flies seat map “{m.name}”; unassign it there first" if m else None


def cabins_text(cabins: list | None) -> str:
    # Rows hold {cabinCode, seats}; logged snapshots hold {cabin_code, seats}.
    return " ".join(f"{c.get('cabin_code') or c.get('cabinCode')}{c['seats']}" for c in cabins) if cabins else "—"


class StatusBody(ApiModel):
    status: Any = None


def add_routes(router: APIRouter) -> None:
    by_alias = {"response_model": AircraftOut, "response_model_by_alias": True}

    def _get(db: Session, id_: int) -> Aircraft:
        row = db.get(Aircraft, id_)
        if row is None:
            raise ApiError(404, "Aircraft not found")
        return row

    @router.patch("/{id_}/operational-status", **by_alias)
    def set_operational_status(db: Db, now: Now, user: User, id_: int, body: StatusBody):
        """Change the aircraft status inline (Available / Maintenance / Not available / Out of order)."""
        row = _get(db, id_)
        if body.status not in OPS_STATUSES:
            raise ApiError(400, "Invalid status", {"operationalStatus": "Select an aircraft status"})
        previous = row.operational_status
        if previous != body.status:
            row.ops_status = body.status
            row.status = "active" if body.status == "available" else "inactive"
            row.updated_at, row.updated_by = now, user
            log(db, ENTITY, row.id, label(row), "status", f"Status changed from {OPS_STATUSES[previous]} to {OPS_STATUSES[body.status]}", user, now)
            db.commit()
            db.refresh(row)
        return row

    @router.post("/{id_}/duplicate", status_code=201, **by_alias)
    def duplicate(db: Db, now: Now, user: User, id_: int):
        """Copy the configuration under a new registration (`-COPY`, `-COPY2`, …)."""
        src = _get(db, id_)
        base = re.sub(r"-COPY\d*$", "", src.registration)
        reg, n = f"{base}-COPY", 2
        taken = set(db.scalars(select(Aircraft.registration)).all())
        while reg in taken:
            reg, n = f"{base}-COPY{n}", n + 1
        row = Aircraft(
            registration=reg, aircraft_code=src.aircraft_code, airline=src.airline, status=src.status, ops_status=src.operational_status,
            total_seats=src.total_seats, jump_seats=src.jump_seats, cabins=copy.deepcopy(src.cabins or []), modifiable_by_external=src.modifiable_by_external,
            total_allowed_weight_kg=src.total_allowed_weight_kg, max_weight_kg=src.max_weight_kg, alert_threshold_pct=src.alert_threshold_pct,
            restrictions=copy.deepcopy(src.restrictions or []), ssr_stock=copy.deepcopy(src.ssr_stock or []), ssr_replace=src.ssr_replace,
            status_schedule=copy.deepcopy(src.status_schedule or []), status_processed=[], created_at=now, updated_at=now, updated_by=user,
        )
        row.model = src.model
        db.add(row)
        db.flush()
        log(db, ENTITY, row.id, label(row), "create", f"Duplicated from {src.registration}", user, now)
        db.commit()
        db.refresh(row)
        return row


ENTITY = "aircraft-config"
label = lambda r: f"{r.aircraft_type} ({r.registration})"  # noqa: E731

resource = Resource(
    path="/aircraft-configurations",
    entity_type=ENTITY,
    tag="Aircraft Configuration",
    model=Aircraft,
    out=AircraftOut,
    inp=AircraftIn,
    label=label,
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: (Aircraft.id.desc(),),
    status_label=lambda s: "Active" if s == "active" else "Deactivated",
    tracked=[
        Tracked("operational_status", "Status", lambda v: OPS_STATUSES.get(v, v)),
        Tracked("total_seats", "Total seats"),
        Tracked("jump_seats", "Jump seats"),
        Tracked("cabins", "Cabins", cabins_text),
        Tracked("modifiable_by_external", "External edits", lambda v: "Allowed" if v else "Blocked"),
        Tracked("total_allowed_weight_kg", "Total allowed weight"),
        Tracked("max_weight_kg", "Max weight"),
        Tracked("alert_threshold_pct", "Alert threshold %"),
        Tracked("restrictions", "Passenger type constraints", lambda v: f"{len(v or [])}"),
        Tracked("ssr_stock", "SSR stock", lambda v: f"{len(v or [])}"),
    ],
    describe_create=lambda r: "Added new aircraft to inventory",
    describe_delete=lambda r: "Removed from aircraft list",
    before_delete=operates_flights,
    extra=[add_routes],
)
