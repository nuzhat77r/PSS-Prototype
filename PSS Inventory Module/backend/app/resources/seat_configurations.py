"""Seat Mapping's aircraft list: /seat-configurations (one row per aircraft, each with an optional saved seat configuration)."""

from datetime import datetime
from typing import Any

from fastapi import APIRouter
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.crud import Conflict, Errors, Resource, Tracked, is_int, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.models import SeatConfiguration
from app.schemas import ApiModel

ENTITY = "seat-configuration"


class SeatConfigurationOut(ApiModel):
    id: int
    aircraft_type: str
    seat_map: str
    registration: str
    row13_available: bool
    status: str
    jump_seats: int | None = None
    #: True once a configuration has been saved ("Not Configured" otherwise).
    configured: bool
    total_seats: int | None = None
    available_seats: int | None = None
    created_at: datetime
    updated_at: datetime
    updated_by: str


class SeatConfigurationIn(ApiModel):
    aircraft_type: Any = None
    seat_map: Any = None
    registration: Any = None
    row13_available: Any = True


class ConfigBody(ApiModel):
    """The configuration panel's Save: the layout plus the aircraft details shown in its header."""

    config: Any = None
    registration: Any = None
    status: Any = ""
    jump_seats: Any = None


class ExportBody(ApiModel):
    pass


def _label(r: SeatConfiguration) -> str:
    return f"{r.aircraft_type} ({r.registration})"


def _taken(db: Session, registration: str, own_id: int | None) -> bool:
    stmt = select(SeatConfiguration.id).where(func.upper(SeatConfiguration.registration) == registration.strip().upper())
    return any(i != own_id for i in db.scalars(stmt))


def validate(db: Session, i: SeatConfigurationIn, existing: SeatConfiguration | None) -> Errors:
    e: Errors = {}
    if not isinstance(i.aircraft_type, str) or not i.aircraft_type.strip():
        e["aircraftType"] = "Please select an aircraft type."
    elif len(i.aircraft_type.strip()) > 80:
        e["aircraftType"] = "Aircraft type must be 80 characters or fewer"
    if not isinstance(i.seat_map, str) or not i.seat_map.strip():
        e["seatMap"] = "Please enter a seat map name."
    elif len(i.seat_map.strip()) > 80:
        e["seatMap"] = "Seat map name must be 80 characters or fewer"
    if not isinstance(i.registration, str) or not i.registration.strip():
        e["registration"] = "Please enter a registration code."
    elif len(i.registration.strip()) > 12:
        e["registration"] = "Registration must be 12 characters or fewer"
    elif _taken(db, i.registration, existing.id if existing else None):
        e["registration"] = Conflict(f"Registration {i.registration.strip().upper()} already has a seat map")
    if not isinstance(i.row13_available, bool):
        e["row13Available"] = "Must be true or false"
    return e


def apply(db: Session, row: SeatConfiguration, i: SeatConfigurationIn) -> None:
    row.aircraft_type, row.seat_map, row.registration = i.aircraft_type.strip(), i.seat_map.strip(), i.registration.strip().upper()
    row.row13_available = i.row13_available
    if row.status is None:
        row.status = ""


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    if s:
        like = f"%{s}%"
        stmt = stmt.where(or_(SeatConfiguration.aircraft_type.ilike(like), SeatConfiguration.seat_map.ilike(like), SeatConfiguration.registration.ilike(like)))
    configured = q.get("configured")
    return where_all(
        stmt,
        SeatConfiguration.config.is_not(None) if configured == "true" else SeatConfiguration.config.is_(None) if configured == "false" else None,
    )


def add_routes(router: APIRouter) -> None:
    def _get(db: Session, id_: int) -> SeatConfiguration:
        row = db.get(SeatConfiguration, id_)
        if row is None:
            raise ApiError(404, "Seat configuration not found")
        return row

    @router.get("/{id_}/config")
    def get_config(db: Db, id_: int):
        """The saved layout ({deck1, deck2, details, totalSeats, availableSeats}), or null."""
        return _get(db, id_).config

    @router.put("/{id_}/config", response_model=SeatConfigurationOut, response_model_by_alias=True)
    def save_config(db: Db, now: Now, user: User, id_: int, body: ConfigBody):
        row = _get(db, id_)
        cfg = body.config
        errors: Errors = {}
        if not isinstance(cfg, dict) or not isinstance(cfg.get("deck1"), dict):
            errors["config"] = "Seat configuration is missing"
        if not isinstance(body.registration, str) or not body.registration.strip():
            errors["registration"] = "Please enter a registration code."
        if body.status not in ("", "Active", "Inactive", None):
            errors["status"] = "Status must be Active or Inactive"
        if body.jump_seats not in (None, "") and not (is_int(body.jump_seats) and 0 <= body.jump_seats <= 99):
            errors["jumpSeats"] = "Jump seats must be a whole number from 0 to 99"
        if not errors.get("registration") and _taken(db, body.registration, row.id):
            raise ApiError(409, "Validation failed", {"registration": f"Registration {body.registration.strip().upper()} already has a seat map"})
        if errors:
            raise ApiError(400, "Validation failed", errors)
        row.registration = body.registration.strip().upper()
        row.status = body.status or ""
        row.jump_seats = body.jump_seats if is_int(body.jump_seats) else None
        row.config = cfg
        row.updated_at, row.updated_by = now, user
        total = cfg.get("totalSeats") or 0
        log(db, ENTITY, row.id, _label(row), "update", f"Saved seat map for {row.aircraft_type} ({row.registration}) — {total} seats", user, now)
        db.commit()
        db.refresh(row)
        return row

    @router.delete("/{id_}/config", response_model=SeatConfigurationOut, response_model_by_alias=True)
    def clear_config(db: Db, now: Now, user: User, id_: int):
        """Remove the saved layout; the aircraft stays on the list as "Not Configured"."""
        row = _get(db, id_)
        row.config = None
        row.updated_at, row.updated_by = now, user
        log(db, ENTITY, row.id, _label(row), "delete", f"Removed saved configuration for {row.aircraft_type} ({row.registration})", user, now)
        db.commit()
        db.refresh(row)
        return row

    @router.post("/{id_}/export-log", status_code=204)
    def log_export(db: Db, now: Now, user: User, id_: int):
        """Record that the seat map was exported (the file itself is produced in the browser)."""
        row = _get(db, id_)
        log(db, ENTITY, row.id, _label(row), "export", f"Exported seat map for {row.aircraft_type} ({row.registration})", user, now)
        db.commit()


resource = Resource(
    path="/seat-configurations",
    entity_type=ENTITY,
    tag="Seat Mapping",
    model=SeatConfiguration,
    out=SeatConfigurationOut,
    inp=SeatConfigurationIn,
    label=_label,
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: (SeatConfiguration.id.asc(),),
    operations=frozenset({"list", "get", "create", "update"}),
    tracked=[Tracked("aircraft_type", "Aircraft type"), Tracked("seat_map", "Seat map"), Tracked("registration", "Registration"), Tracked("row13_available", "Row 13", lambda v: "Available" if v else "Not available")],
    describe_create=lambda r: f'Added new seat map "{r.seat_map}" for {r.aircraft_type} ({r.registration})',
    not_found="Seat configuration not found",
    extra=[add_routes],
)
