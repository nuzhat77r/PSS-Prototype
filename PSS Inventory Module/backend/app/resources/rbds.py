"""RBDs (reservation booking designators): /rbds."""

from datetime import datetime
from itertools import pairwise
from typing import Any

from fastapi import APIRouter, Response
from sqlalchemy import String, cast, distinct, func, or_, select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.crud import (
    ALL_OPERATIONS,
    Conflict,
    Errors,
    Resource,
    Tracked,
    is_int,
    sort_param,
    where_all,
    yes_no,
)
from app.deps import Db, Now
from app.errors import ApiError
from app.models import OfferTemplate, Passenger, Rbd, RbdTemplate, RbdTimeLimitHistory, SeatHold, SeatHoldLeg
from app.schemas import ApiModel

CHANNELS = ("backOffice", "frontOffice", "extranetAgency", "gds")
COMBINABILITY = ("NOT_APPLICABLE", "NOT_COMBINABLE", "FULLY_COMBINABLE", "PARTIALLY_COMBINABLE", "COMBINATION_ONLY")
RULE_KEYS = ("fromMinutes", "toMinutes", "afterBookingMinutes", "beforeFlightMinutes")


class RbdOut(ApiModel):
    id: int
    code: str
    name: str
    level: int
    broadcast_to_gds: bool
    status: str
    ffp_class: str
    max_availability: int | None
    combinability: str
    #: {"enabled": bool, "channels": {"backOffice": [TimeLimitRule…], …}}
    time_limits: dict
    #: Time-limit template last applied in RBDs Setup (a label), or null.
    template_name: str | None = None
    created_by: str = ""
    created_at: datetime
    updated_at: datetime
    updated_by: str


class RbdIn(ApiModel):
    code: Any = None
    name: Any = None
    level: Any = None
    broadcast_to_gds: bool = False
    status: Any = None
    ffp_class: Any = None
    max_availability: Any = None
    combinability: Any = None
    time_limits: dict = {}
    template_name: Any = None


def format_duration(minutes: int) -> str:
    """Largest whole unit, as the frontend shows it: 43200 → "30 days", 90 → "90 min"."""
    if minutes and minutes % 1440 == 0:
        v, unit = minutes // 1440, "day"
    elif minutes and minutes % 60 == 0:
        v, unit = minutes // 60, "hour"
    elif minutes:
        return f"{minutes} min"
    else:
        v, unit = 0, "day"
    return f"{v} {unit}{'' if v == 1 else 's'}"


def _bands(i: RbdIn, channel: str) -> list:
    channels = (i.time_limits or {}).get("channels") or {}
    rules = channels.get(channel) or []
    return rules if isinstance(rules, list) else []


def validate(db: Session, i: RbdIn, existing: Rbd | None) -> Errors:
    e: Errors = {}
    code = i.code.strip().upper() if isinstance(i.code, str) else ""
    if len(code) != 1 or not ("A" <= code <= "Z"):
        e["code"] = "RBD code must be a single letter A–Z"
    else:
        clash = db.scalar(select(Rbd).where(Rbd.code == code))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["code"] = Conflict(f"RBD {code} already exists")
    if not isinstance(i.name, str) or not i.name.strip():
        e["name"] = "Name is required"
    if not (is_int(i.level) and 0 <= i.level <= 200):
        e["level"] = "Level must be a whole number from 0 to 200"
    if i.status not in ("active", "inactive"):
        e["status"] = "Status is required"
    if i.ffp_class not in ("NO_FFP", "FFP_ONLY"):
        e["ffpClass"] = "FFP class is required"
    if i.combinability not in COMBINABILITY:
        e["combinability"] = "Select a combinability type"
    if i.max_availability is not None and not (is_int(i.max_availability) and i.max_availability >= 0):
        e["maxAvailability"] = "Must be a whole number ≥ 0"
    if i.template_name is not None and (not isinstance(i.template_name, str) or len(i.template_name.strip()) > 60):
        e["templateName"] = "Template name must be 60 characters or fewer"

    # Time-limit bands, per channel. Each band covers bookings made between `fromMinutes` and `toMinutes`
    # before departure; its time limit is min(booked + afterBooking, departure − beforeFlight).
    for ch in CHANNELS:
        rules = _bands(i, ch)
        windows = []  # (idx, band) of the well-formed bands, which are checked against each other below
        for idx, r in enumerate(rules):
            key = f"timeLimits.{ch}.{idx}"
            values = [r.get(k) if isinstance(r, dict) else None for k in RULE_KEYS]
            if any(not is_int(v) or v < 0 for v in values):
                e[key] = "All values must be whole numbers ≥ 0"
                continue
            if r["fromMinutes"] <= r["toMinutes"]:
                e[key] = '"From" must be further from departure than "To"'
                continue
            windows.append((idx, r))
            # The cut-off must fall inside the band (after its end), or a booking made at the band's end
            # would already be past its time limit and have to be ticketed at once.
            if r["toMinutes"] == 0 and r["beforeFlightMinutes"] != 0:
                e[key] = f"Cut-off before departure ({format_duration(r['beforeFlightMinutes'])}) must be 0 in the band that ends at departure, or tickets would be due at once"
            elif r["toMinutes"] > 0 and r["beforeFlightMinutes"] >= r["toMinutes"]:
                e[key] = (
                    f"Cut-off before departure ({format_duration(r['beforeFlightMinutes'])}) must be shorter than this band's end "
                    f"({format_duration(r['toMinutes'])}), or tickets would be due at once"
                )
        # A band with a bad cut-off or "after booking" still covers its window, so it takes part (its own error is kept).
        ordered = sorted(windows, key=lambda x: (-x[1]["fromMinutes"], -x[1]["toMinutes"]))
        band = lambda r: f"{format_duration(r['fromMinutes'])} – {format_duration(r['toMinutes'])}"  # noqa: E731
        # Every band against every other: a band can sit inside a wider one, not only overlap its neighbour.
        overlapping = False
        for n, (_, a) in enumerate(ordered):
            for idx, b in ordered[n + 1:]:
                if min(a["fromMinutes"], b["fromMinutes"]) > max(a["toMinutes"], b["toMinutes"]):
                    overlapping = True
                    e.setdefault(f"timeLimits.{ch}.{idx}", f"Overlaps the {band(a)} band")
        # Bands must be contiguous: a booking made in a gap would silently get no rule from this channel.
        if not overlapping:
            for (_, prev), (idx, r) in pairwise(ordered):
                if r["fromMinutes"] < prev["toMinutes"]:
                    e.setdefault(
                        f"timeLimits.{ch}.{idx}",
                        f"Leaves a gap after the {band(prev)} band: bands must be contiguous, so “From” should be {format_duration(prev['toMinutes'])}",
                    )

    # Templates, bookings and holds refer to an RBD by its letter: once it's used, the letter is fixed.
    if existing is not None and "code" not in e and code != existing.code:
        used = usage_text(db, existing.code, None)
        if used:
            e["code"] = Conflict(f"{used}; its code can't change. Create a new RBD instead")
    return e


def _join(items: list[str]) -> str:
    return items[0] if len(items) == 1 else f"{', '.join(items[:-1])} and {items[-1]}"


def usage(db: Session, code: str, now: datetime | None) -> tuple[list[int], int, int]:
    """(ids of offer templates allocating the RBD, bookings with passengers in it, active seat holds on it).

    Bookings count whether or not they're cancelled (their history still names the RBD). A hold counts while
    it's active and, given `now`, not yet expired (without `now`, any hold still marked active counts).
    """
    templates = sorted(t.id for t in db.scalars(select(OfferTemplate)).all() if any(r.get("rbdCode") == code for r in (t.allocation or {}).get("rbds", [])))
    bookings = db.scalar(select(func.count(distinct(Passenger.booking_id))).where(Passenger.rbd == code)) or 0
    holds_q = select(func.count(distinct(SeatHold.id))).join(SeatHoldLeg, SeatHoldLeg.hold_id == SeatHold.id).where(SeatHoldLeg.rbd == code, SeatHold.status == "active")
    holds = db.scalar(holds_q.where(SeatHold.expires_at > now) if now is not None else holds_q) or 0
    return templates, bookings, holds


def usage_text(db: Session, code: str, now: datetime | None) -> str | None:
    """e.g. "T is used by templates 102, 107 and 12 bookings", or None when nothing uses the RBD."""
    templates, bookings, holds = usage(db, code, now)
    parts = []
    if templates:
        parts.append(f"template{'s' if len(templates) > 1 else ''} {', '.join(map(str, templates))}")
    if bookings:
        parts.append(f"{bookings} booking{'s' if bookings > 1 else ''}")
    if holds:
        parts.append(f"{holds} active seat hold{'s' if holds > 1 else ''}")
    return f"{code} is used by {_join(parts)}" if parts else None


def apply(db: Session, row: Rbd, i: RbdIn) -> None:
    row.code, row.name, row.level, row.status = i.code.strip().upper(), i.name.strip(), i.level, i.status
    row.broadcast_to_gds, row.ffp_class, row.max_availability, row.combinability = bool(i.broadcast_to_gds), i.ffp_class, i.max_availability, i.combinability
    # Each channel's bands are stored furthest-from-departure first.
    row.time_limits = {
        "enabled": bool((i.time_limits or {}).get("enabled")),
        "channels": {ch: sorted(({k: r[k] for k in RULE_KEYS} for r in _bands(i, ch)), key=lambda r: -r["fromMinutes"]) for ch in CHANNELS},
    }
    row.template_name = (i.template_name.strip() or None) if isinstance(i.template_name, str) else None


def after_save(db: Session, row: Rbd, before: dict | None, user: str, now: datetime) -> None:
    """Stamp the creator and record every new or changed time-limit band in the history."""
    if before is None:
        row.created_by = user
    old = ((before or {}).get("time_limits") or {}).get("channels") or {}
    new = (row.time_limits or {}).get("channels") or {}
    for ch in CHANNELS:
        known = {tuple(r.get(k) for k in RULE_KEYS) for r in old.get(ch, [])}
        for r in new.get(ch, []):
            if tuple(r[k] for k in RULE_KEYS) in known:
                continue
            db.add(RbdTimeLimitHistory(
                rbd_code=row.code, channel=ch, from_minutes=r["fromMinutes"], to_minutes=r["toMinutes"], before_flight_minutes=r["beforeFlightMinutes"],
                after_booking_minutes=r["afterBookingMinutes"], creator=user, created=now, modifier=user, modified=now,
            ))


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    lo, hi = _int(q.get("levelMin")), _int(q.get("levelMax"))
    if lo is not None and hi is not None and lo > hi:
        lo, hi = hi, lo
    # `fields` limits the text search to some of name, code, level (default: all three).
    fields = {f for f in (q.get("fields") or "name,code,level").split(",") if f}
    parts = []
    if "name" in fields:
        parts.append(Rbd.name.ilike(f"%{s}%"))
    if "code" in fields:
        parts.append(Rbd.code.ilike(f"%{s}%"))
    if "level" in fields:
        parts.append(cast(Rbd.level, String).ilike(f"%{s}%"))
    cond = (or_(*parts) if parts else or_(False)) if s else None
    return where_all(stmt, cond, Rbd.status == q["status"] if q.get("status") else None, Rbd.level >= lo if lo is not None else None, Rbd.level <= hi if hi is not None else None)


def _int(v) -> int | None:
    try:
        return int(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def snapshot(r: Rbd) -> str:
    """The detail line of an RBD log entry, e.g. "(Man: 8, Broadcast: Yes, Status: Active)"."""
    return f"(Man: {r.level}, Broadcast: {'Yes' if r.broadcast_to_gds else 'No'}, Status: {'Active' if r.status == 'active' else 'Deactivated'})"


def band_counts(t: dict) -> str:
    return f"{'on' if t.get('enabled') else 'off'} " + "/".join(str(len((t.get("channels") or {}).get(ch, []))) for ch in CHANNELS)


def add_delete_route(router: APIRouter) -> None:
    """DELETE /{id}: refused (409) while templates, bookings or active holds use the RBD. It replaces the
    standard delete because whether a hold has expired depends on the request's clock."""

    @router.delete("/{id_}", status_code=204)
    def delete_rbd(db: Db, now: Now, user: User, id_: int):
        row = db.get(Rbd, id_)
        if row is None:
            raise ApiError(404, "Record not found")
        used = usage_text(db, row.code, now)
        if used:
            raise ApiError(409, f"{used}; deactivate it instead")
        label = f"{row.code} - {row.name}"
        log(db, "rbd", row.id, label, "delete", snapshot(row), user, now)
        db.delete(row)
        db.commit()
        return Response(status_code=204)


resource = Resource(
    path="/rbds",
    entity_type="rbd",
    tag="RBDs",
    model=Rbd,
    out=RbdOut,
    inp=RbdIn,
    label=lambda r: f"{r.code} - {r.name}",
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: (*sort_param(q, {"code": Rbd.code, "name": Rbd.name, "level": Rbd.level}, "code"), Rbd.id),
    status_label=lambda s: "Active" if s == "active" else "Deactivated",
    tracked=[
        Tracked("name", "Name"),
        Tracked("code", "Code"),
        Tracked("level", "Level"),
        Tracked("status", "Status"),
        Tracked("broadcast_to_gds", "Broadcast to GDS", yes_no),
        Tracked("ffp_class", "FFP class"),
        Tracked("max_availability", "Max availability"),
        Tracked("combinability", "Combinability"),
        Tracked("time_limits", "Time limits (BO/FO/Agency/GDS bands)", band_counts),
    ],
    operations=ALL_OPERATIONS - {"delete"},
    extra=[add_delete_route],
    after_save=after_save,
    describe_create=snapshot,
    describe_update=lambda r, changes: f"{snapshot(r)} - {changes}",
)


# ---------- time-limit templates: /rbd-templates ----------


class RbdTemplateOut(ApiModel):
    id: int
    name: str
    channels: dict
    created_at: datetime
    updated_at: datetime
    updated_by: str


class RbdTemplateIn(ApiModel):
    name: Any = None
    channels: dict = {}


def validate_template(db: Session, i: RbdTemplateIn, existing: RbdTemplate | None) -> Errors:
    e: Errors = {}
    name = i.name.strip() if isinstance(i.name, str) else ""
    if not name:
        e["name"] = "Please enter a template name."
    elif len(name) > 60:
        e["name"] = "Keep the name under 60 characters"
    else:
        clash = db.scalar(select(RbdTemplate).where(func.lower(RbdTemplate.name) == name.lower()))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["name"] = Conflict("A template with this name already exists.")
    return e


def apply_template(db: Session, row: RbdTemplate, i: RbdTemplateIn) -> None:
    row.name, row.channels = i.name.strip(), i.channels or {}


def rename_in_rbds(db: Session, row: RbdTemplate, before: dict | None, user: str, now: datetime) -> None:
    """RBDs keep the template's name as a label: follow a rename."""
    if before and before["name"] != row.name:
        for r in db.scalars(select(Rbd).where(Rbd.template_name == before["name"])).all():
            r.template_name = row.name


def template_filters(stmt, q):
    s = (q.get("search") or "").strip()
    return where_all(stmt, RbdTemplate.name.ilike(f"%{s}%") if s else None)


templates_resource = Resource(
    path="/rbd-templates",
    entity_type="rbd-template",
    tag="RBD time-limit templates",
    model=RbdTemplate,
    out=RbdTemplateOut,
    inp=RbdTemplateIn,
    label=lambda r: r.name,
    validate=validate_template,
    apply=apply_template,
    filters=template_filters,
    order_by=lambda q: (RbdTemplate.id,),
    after_save=rename_in_rbds,
    operations=frozenset({"list", "get", "create", "update", "delete"}),
    tracked=[Tracked("name", "Name")],
)


# ---------- time-limit history: /rbd-time-limit-history (read-only) ----------


class RbdHistoryOut(ApiModel):
    id: int
    rbd_code: str | None
    channel: str
    from_minutes: int
    to_minutes: int
    before_flight_minutes: int
    after_booking_minutes: int
    creator: str
    created: datetime
    modifier: str
    modified: datetime


def history_filters(stmt, q):
    s = (q.get("search") or "").strip()
    ch = q.get("channel")
    return where_all(
        stmt,
        RbdTimeLimitHistory.channel == ch if ch in CHANNELS else None,
        or_(RbdTimeLimitHistory.creator.ilike(f"%{s}%"), RbdTimeLimitHistory.modifier.ilike(f"%{s}%")) if s else None,
    )


history_resource = Resource(
    path="/rbd-time-limit-history",
    entity_type="rbd-time-limit-history",
    tag="RBD time-limit history",
    model=RbdTimeLimitHistory,
    out=RbdHistoryOut,
    label=lambda r: str(r.id),
    filters=history_filters,
    # Newest first; the seeded sample (all created together) keeps its listed order.
    order_by=lambda q: (RbdTimeLimitHistory.created.desc(), RbdTimeLimitHistory.id),
    operations=frozenset({"list"}),
)
