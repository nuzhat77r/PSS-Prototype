"""Offer Templates: /offer-templates, plus allocation, restrictions, duplicate and applicability.

PUT /{id} edits only name, category and status; the allocation and restrictions have their own
endpoints. Changing a template's allocation re-applies it to every active schedule using it (one
background job per schedule).
"""

import copy
import re
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Body, Request
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.config import get_settings
from app.crud import Conflict, Errors, Resource, Tracked, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.models import AircraftCabin, AircraftModel, Airport, DatedFlight, FlightSchedule, OfferTemplate, Rbd
from app.offers import jobs
from app.offers.allocation import (
    changes,
    check_applicability,
    empty_allocation,
    empty_restrictions,
    normalize_allocation,
    normalize_restrictions,
    restrictions_text,
    summary,
    validate_allocation,
    validate_restrictions,
)
from app.schemas import ApiModel

ENTITY = "offer-template"
LOG_ACTIONS = ("CREATED", "MODIFIED", "ACTIVATED", "RESTRICTION", "DEACTIVATED")
#: Point of sale recorded on Restrictions Log entries until users have one.
POS = "DAC-01 Head Office"


class OfferTemplateOut(ApiModel):
    id: int
    name: str
    category: str
    status: str
    #: "01NOV26 00:00 – 31OCT27 23:59"; empty when not set.
    period: str = ""
    #: Operating days, "1234567".
    days: str = "1234567"
    load_factor_from: int | None = None
    load_factor_to: int | None = None
    used: bool = False
    allocation: dict
    restrictions: dict
    created_at: datetime
    updated_at: datetime
    updated_by: str


class AllocationSaved(OfferTemplateOut):
    """PUT /{id}/allocation: the template, plus a note when the change wasn't re-applied to schedules using it."""

    note: str | None = None
    #: Background jobs queued to re-apply the change to the active schedules using the template.
    jobs_queued: int = 0


class OfferTemplateIn(ApiModel):
    #: Optional on create: the id to give the new template (default: the next free one).
    id: Any = None
    name: Any = None
    category: Any = None
    status: Any = None
    period: Any = None
    days: Any = None
    load_factor_from: Any = None
    load_factor_to: Any = None


class RestrictionLogEntry(ApiModel):
    action: str
    description: str
    date: str
    user: str
    pos: str


class Applicability(ApiModel):
    applies: bool
    reasons: list[str]


def label(t: OfferTemplate) -> str:
    return f"{t.id} {t.name}"


def _text(v: Any) -> str:
    return v.strip() if isinstance(v, str) else ""


def validate(db: Session, i: OfferTemplateIn, existing: OfferTemplate | None) -> Errors:
    e: Errors = {}
    name = _text(i.name)
    if not name:
        e["name"] = "Name is required"
    elif len(name) > 120:
        e["name"] = "Max 120 characters"
    else:
        clash = db.scalar(select(OfferTemplate).where(func.lower(OfferTemplate.name) == name.lower()))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["name"] = Conflict(f"A template named “{name}” already exists")
    if len(_text(i.category)) > 120:
        e["category"] = "Max 120 characters"
    if i.status not in ("active", "inactive"):
        e["status"] = "Status is required"
    if existing is None and i.id not in (None, ""):
        if not isinstance(i.id, int) or isinstance(i.id, bool) or i.id < 1:
            e["id"] = "ID must be a positive whole number"
        elif db.get(OfferTemplate, i.id) is not None:
            e["id"] = Conflict("ID already exists")
    if i.period is not None and (not isinstance(i.period, str) or len(i.period) > 60):
        e["period"] = "Invalid period"
    elif isinstance(i.period, str) and " – " in i.period:
        a, b = (_period_end(x) for x in i.period.split(" – ", 1))
        if a and b and b < a:
            e["period"] = "Period “To” must be after “From”"
    if i.days is not None and not (isinstance(i.days, str) and re.fullmatch(r"[1-7]{0,7}", i.days)):
        e["days"] = "Days must be digits 1-7"
    for k, key in (("load_factor_from", "loadFactorFrom"), ("load_factor_to", "loadFactorTo")):
        v = getattr(i, k)
        if v is not None and not (isinstance(v, int) and not isinstance(v, bool) and 0 <= v <= 100):
            e[key] = "0–100"
    return e


_MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]


def _period_end(s: str) -> tuple | None:
    m = re.match(r"(\d{2})([A-Z]{3})(\d{2}) (\d{2}):(\d{2})", s.strip())
    return (int(m[3]), _MONTHS.index(m[2]) if m[2] in _MONTHS else -1, int(m[1]), int(m[4]), int(m[5])) if m else None


def apply(db: Session, row: OfferTemplate, i: OfferTemplateIn) -> None:
    row.name, row.category, row.status = _text(i.name), _text(i.category), i.status
    if getattr(row, "id", None) is None and isinstance(i.id, int) and not isinstance(i.id, bool):
        row.id = i.id
    if i.period is not None:
        row.period = i.period.strip()
    if i.days is not None:
        row.days = i.days or "1234567"
    elif row.days is None:
        row.days = "1234567"
    if i.load_factor_from is not None or i.load_factor_to is not None or row.load_factor_from is None:
        row.load_factor_from, row.load_factor_to = i.load_factor_from, i.load_factor_to
    if row.used is None:
        row.used = False
    if row.restriction_log is None:
        row.restriction_log = []
    if row.period is None:
        row.period = ""
    # New templates start empty; allocation and restrictions are edited on their own screens.
    if row.allocation is None:
        row.allocation, row.restrictions = empty_allocation(), empty_restrictions()


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    code = (q.get("aircraftCode") or "").strip().upper()
    return where_all(
        stmt,
        or_(cast(OfferTemplate.id, String).contains(s), OfferTemplate.name.ilike(f"%{s}%"), OfferTemplate.category.ilike(f"%{s}%")) if s else None,
        OfferTemplate.status == q["status"] if q.get("status") else None,
        # Restrictions are JSON; the stored text is {"aircraftCode": "738", "status": "authorized"}.
        cast(OfferTemplate.restrictions, String).contains(f'{{"aircraftCode": "{code}", "status": "authorized"}}') if code else None,
    )


def _add_log(t: OfferTemplate, action: str, description: str, user: str, now: datetime) -> None:
    stamp = now.astimezone(get_settings().tz).strftime("%Y-%m-%d %H:%M")
    t.restriction_log = [*(t.restriction_log or []), {"action": action, "description": description, "date": stamp, "user": user, "pos": POS}][-200:]


def after_save(db: Session, t: OfferTemplate, before: dict | None, user: str, now: datetime) -> None:
    if before is None:
        _add_log(t, "CREATED", f'Template "{t.name}" created', user, now)
    elif before["status"] != t.status:
        _add_log(t, "ACTIVATED" if t.status == "active" else "DEACTIVATED", f"Status: {'Active' if t.status == 'active' else 'Deactivated'}", user, now)


def before_status(db: Session, t: OfferTemplate, status: str) -> str | None:
    """Not a refusal: records the status change in the Restrictions Log."""
    if status != t.status:
        _add_log(t, "ACTIVATED" if status == "active" else "DEACTIVATED", f"Status: {'Active' if status == 'active' else 'Deactivated'}", user="", now=datetime.now(UTC))
    return None


def before_delete(db: Session, t: OfferTemplate) -> str | None:
    schedules = db.scalar(select(func.count()).select_from(FlightSchedule).where(FlightSchedule.offer_template_id == t.id)) or 0
    if schedules:
        return f"Template {t.id} is used by {schedules} flight schedule(s); remove it from them or deactivate it instead"
    flights = db.scalar(select(func.count()).select_from(DatedFlight).where(DatedFlight.offer_template_id == t.id)) or 0
    if flights:
        return f"Template {t.id} is applied to {flights} flights; deactivate it instead"
    return None


def _get(db: Session, id_: int) -> OfferTemplate:
    t = db.get(OfferTemplate, id_)
    if t is None:
        raise ApiError(404, "Offer template not found")
    return t


def add_extra_routes(router: APIRouter) -> None:
    by_alias = {"response_model": OfferTemplateOut, "response_model_by_alias": True}

    @router.put("/{id_}/allocation", response_model=AllocationSaved, response_model_by_alias=True)
    def put_allocation(db: Db, now: Now, user: User, id_: int, body: Any = Body(None)):
        """Replace the seat allocation (cabins, groups, RBDs). Active schedules using an active template are
        re-applied (each flight checked against the restrictions); a deactivated template's change isn't."""
        t = _get(db, id_)
        # Optional hints for the activity log, not part of the allocation: {"logNote": "added cabin Y", "logAction": "create|update|delete|status"}
        hints = body if isinstance(body, dict) else {}
        note_text = hints.get("logNote") if isinstance(hints.get("logNote"), str) else None
        log_action = hints.get("logAction") if hints.get("logAction") in ("create", "update", "delete", "status") else "update"
        allocation = normalize_allocation(body)
        active_cabins = set(db.scalars(select(AircraftCabin.code).where(AircraftCabin.status == "active")).all())
        active_rbds = set(db.scalars(select(Rbd.code).where(Rbd.status == "active")).all())
        errors = validate_allocation(allocation, active_cabins, active_rbds)
        if errors:
            raise ApiError(400, "Validation failed", errors)
        if allocation == normalize_allocation(t.allocation):
            return t
        before, before_allocation = summary(t.allocation), t.allocation
        t.allocation, t.updated_at, t.updated_by = allocation, now, user
        db.flush()
        users = db.scalars(select(FlightSchedule).where(FlightSchedule.offer_template_id == t.id, FlightSchedule.status == "active")).all()
        after = summary(allocation)
        text = f"Settings: {before} → {after}" if after != before else f"Settings: {after}"
        text += f" ({'; '.join(what)})" if (what := changes(before_allocation, allocation)) else ""
        if note_text:
            text = f"Settings: {note_text[:200]}"
        note, queued = None, 0
        if users and t.status != "active":
            # A deactivated template isn't pushed to flights: schedules keep it only until they pick another.
            note = f"Template {t.id} is deactivated, so the change wasn't re-applied to the {len(users)} schedule(s) using it"
            log(db, ENTITY, t.id, label(t), log_action, f"{text}. {note}", user, now)
        else:
            log(db, ENTITY, t.id, label(t), log_action, text + (f". Re-applying to {len(users)} schedule(s)" if users else ""), user, now)
            for s in users:
                jobs.enqueue(db, s, user, now)
                queued += 1
        db.commit()
        db.refresh(t)
        return AllocationSaved.model_validate(t).model_copy(update={"note": note, "jobs_queued": queued})

    @router.put("/{id_}/restrictions", **by_alias)
    def put_restrictions(db: Db, now: Now, user: User, id_: int, body: Any = Body(None)):
        """Where the template may be applied: aircraft types, city pairs, flight numbers, partners, codeshare types.
        Checked when a schedule is saved; flights it's already applied to keep it."""
        t = _get(db, id_)
        # Optional entry for the Restrictions Log, not part of the restrictions: {"log": {"action": "RESTRICTION", "description": "…"}}
        hint = body.get("log") if isinstance(body, dict) and isinstance(body.get("log"), dict) else {}
        restrictions = normalize_restrictions(body)
        models = set(db.scalars(select(AircraftModel.code)).all())
        airports = set(db.scalars(select(Airport.iata_code)).all())
        errors = validate_restrictions(restrictions, models, airports)
        if errors:
            raise ApiError(400, "Validation failed", errors)
        unchanged = restrictions == t.restrictions
        if unchanged and not hint:
            return t
        before = restrictions_text(t.restrictions)
        action = hint.get("action") if hint.get("action") in LOG_ACTIONS else "RESTRICTION"
        description = (hint.get("description") if isinstance(hint.get("description"), str) else "").strip()[:300] or "Restrictions updated"
        stamp = now.astimezone(get_settings().tz).strftime("%Y-%m-%d %H:%M")
        t.restriction_log = [*(t.restriction_log or []), {"action": action, "description": description, "date": stamp, "user": user, "pos": POS}][-200:]
        t.restrictions, t.used, t.updated_at, t.updated_by = restrictions, True, now, user
        if not unchanged:
            log(db, ENTITY, t.id, label(t), "update", f"Restrictions: {before} → {restrictions_text(restrictions)}", user, now)
        db.commit()
        db.refresh(t)
        return t

    @router.post("/{id_}/duplicate", status_code=201, **by_alias)
    def duplicate(db: Db, now: Now, user: User, id_: int):
        """A copy named "<name> (copy)" (or "(copy 2)", …), created inactive."""
        t = _get(db, id_)
        taken = {n.lower() for n in db.scalars(select(OfferTemplate.name)).all()}
        name, n = f"{t.name}-Copy", 2
        while name.lower() in taken:
            name, n = f"{t.name}-Copy {n}", n + 1
        stamp = now.astimezone(get_settings().tz).strftime("%Y-%m-%d %H:%M")
        c = OfferTemplate(
            name=name, category=t.category, status="inactive", allocation=copy.deepcopy(t.allocation), restrictions=copy.deepcopy(t.restrictions),
            period=t.period, days=t.days, load_factor_from=t.load_factor_from, load_factor_to=t.load_factor_to, used=t.used,
            restriction_log=[{"action": "CREATED", "description": f'Template "{name}" duplicated from {label(t)}', "date": stamp, "user": user, "pos": POS}],
            created_at=now, updated_at=now, updated_by=user)
        db.add(c)
        db.flush()
        log(db, ENTITY, c.id, label(c), "create", f"Duplicated from {label(t)} (created inactive)", user, now)
        db.commit()
        db.refresh(c)
        return c

    @router.get("/{id_}/restriction-log", response_model=list[RestrictionLogEntry], response_model_by_alias=True)
    def restriction_log(db: Db, id_: int):
        """The template's Restrictions Log, newest last (as entered)."""
        return _get(db, id_).restriction_log or []

    @router.get("/{id_}/applicability", response_model=Applicability, response_model_by_alias=True)
    def applicability(db: Db, id_: int, request: Request):
        """?aircraftCode=738&route=DAC-CGP-MCT&flightNumber=BS321 → whether the restrictions allow it, and why not."""
        t = _get(db, id_)
        q = request.query_params
        route = [x for x in (q.get("route") or "").upper().split("-") if x]
        return check_applicability(t.restrictions, (q.get("aircraftCode") or "").upper(), route, (q.get("flightNumber") or "").upper())


resource = Resource(
    path="/offer-templates",
    entity_type=ENTITY,
    tag="Offer Templates",
    model=OfferTemplate,
    out=OfferTemplateOut,
    inp=OfferTemplateIn,
    label=label,
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: (OfferTemplate.id,),
    before_delete=before_delete,
    before_status=before_status,
    after_save=after_save,
    not_found="Offer template not found",
    status_label=lambda s: "Active" if s == "active" else "Deactivated",
    tracked=[Tracked("name", "Name"), Tracked("category", "Category"), Tracked("status", "Status"), Tracked("period", "Period")],
    describe_create=lambda r: "Created (empty settings and restrictions)",
    extra=[add_extra_routes],
)
