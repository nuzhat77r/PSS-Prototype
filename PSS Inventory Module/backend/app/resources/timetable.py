"""Flight Timetable: GET /timetable (built live from the published, active schedules) and
/timetable/publications (published versions, with a fingerprint to spot later schedule changes).

Every schedule contributes one entry per leg and per multi-leg origin → destination it serves
(DAC-CGP-MCT gives DAC-CGP, CGP-MCT and DAC-MCT via CGP).
"""

import hashlib
import json
import re
from datetime import date, datetime, timedelta
from typing import Any

from fastapi import APIRouter, Request
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.crud import Errors
from app.dates import today_local
from app.deps import Config, Db, Now
from app.errors import ApiError
from app.flights.timing import chain_timings
from app.models import Airport, FlightSchedule, TimetablePublication
from app.schemas import ApiModel

ENTITY = "timetable"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class PublicationOut(ApiModel):
    id: int
    from_: date = Field(alias="from")
    to: date
    note: str
    route_count: int
    entry_count: int
    fingerprint: str
    published_at: datetime
    published_by: str



class PublishIn(ApiModel):
    from_: Any = Field(None, alias="from")
    to: Any = None
    note: Any = None



def _date(v: Any) -> date | None:
    if isinstance(v, str) and DATE_RE.match(v):
        try:
            return date.fromisoformat(v)
        except ValueError:
            return None
    return None


def build(db: Session, start: date, end: date) -> tuple[list[dict], int]:
    """(routes, active schedules left out because they aren't published) for [start, end]."""
    active = db.scalars(select(FlightSchedule).where(FlightSchedule.status == "active", FlightSchedule.start_date <= end, FlightSchedule.end_date >= start).order_by(FlightSchedule.id)).unique().all()
    airports = {a.iata_code: a for a in db.scalars(select(Airport)).all()}
    routes: dict[str, dict] = {}
    for s in active:
        if not s.published:
            continue
        legs = s.legs
        for i in range(len(legs)):
            for j in range(i, len(legs)):
                first, last = legs[i], legs[j]
                if first["origin"] == last["destination"]:
                    continue
                key = f"{first['origin']}-{last['destination']}"
                if key not in routes:
                    a, b = airports.get(first["origin"]), airports.get(last["destination"])
                    routes[key] = {
                        "origin": first["origin"], "destination": last["destination"],
                        "originCity": a.city if a else first["origin"], "destinationCity": b.city if b else last["destination"],
                        "domestic": bool(a and b and a.country_code == b.country_code), "entries": [],
                    }
                # Days from this route's departure to its arrival (each leg's own offset plus any overnight wait at a
                # stop), and from the operating date to the departure (a next-day departure, or a later leg's).
                timings = chain_timings(legs)
                offset = timings[j].arrival_day - timings[i].departure_day
                dep_offset = timings[i].departure_day
                routes[key]["entries"].append({
                    "scheduleId": s.id, "flightNumber": s.flight_number, "operatedBy": s.flight_number[:2],
                    "via": [leg["destination"] for leg in legs[i:j]],
                    "departureTime": first["departureTime"], "departureDayOffset": dep_offset, "arrivalTime": last["arrivalTime"], "arrivalDayOffset": offset,
                    "departureTerminal": first.get("departureTerminal", ""), "arrivalTerminal": last.get("arrivalTerminal", ""),
                    "aircraftType": s.aircraft_type, "startDate": max(s.start_date, start).isoformat(), "endDate": min(s.end_date, end).isoformat(),
                    "operatingDays": s.operating_days,
                    # The first leg departs the day after the operating date (SSIM-style); operatingDays stay the
                    # operating dates' weekdays, so departure weekdays are operatingDays + departureDayOffset.
                    "nextDay": bool(legs[0].get("departureDayOffset")),
                })
    out = list(routes.values())
    for r in out:
        r["entries"].sort(key=lambda e: (e["departureTime"], e["startDate"], e["flightNumber"]))
    out.sort(key=lambda r: (not r["domestic"], r["originCity"], r["destinationCity"]))
    return out, sum(1 for s in active if not s.published)


def fingerprint(routes: list[dict]) -> str:
    """Identical timetables hash identically (schedule ids and cities aren't part of the content)."""
    content = [[r["origin"], r["destination"], [[e[k] for k in ("flightNumber", "via", "departureTime", "arrivalTime", "arrivalDayOffset", "departureTerminal", "arrivalTerminal", "aircraftType", "startDate", "endDate", "operatingDays")] + ([e["departureDayOffset"]] if e.get("nextDay") else []) for e in r["entries"]]] for r in routes]
    return hashlib.sha256(json.dumps(content, separators=(",", ":")).encode()).hexdigest()[:16]


def latest(db: Session) -> TimetablePublication | None:
    return db.scalar(select(TimetablePublication).order_by(TimetablePublication.id.desc()).limit(1))


router = APIRouter(tags=["Timetable"])
BY_ALIAS = {"response_model_by_alias": True}


@router.get("/timetable")
def get_timetable(db: Db, now: Now, settings: Config, request: Request):
    """The timetable over [from, to] (default today → +90 days). Filters: type (domestic | international), origin, destination."""
    q = request.query_params
    start = _date(q.get("from")) if q.get("from") else today_local(now, settings.tz)
    if start is None:
        raise ApiError(400, "Validation failed", {"from": "Enter a valid start date"})
    end = _date(q.get("to")) if q.get("to") else start + timedelta(days=90)
    if end is None or end < start:
        raise ApiError(400, "Validation failed", {"to": "End date must be on or after the start date"})
    routes, unpublished = build(db, start, end)
    kind, origin, destination = q.get("type"), q.get("origin"), q.get("destination")
    pub = latest(db)
    return {
        "routes": [r for r in routes if (not kind or r["domestic"] == (kind == "domestic")) and (not origin or r["origin"] == origin) and (not destination or r["destination"] == destination)],
        "unpublishedSchedules": unpublished,
        "latestPublication": PublicationOut.model_validate(pub).model_dump(by_alias=True, mode="json") if pub else None,
        "changedSincePublication": bool(pub) and fingerprint(build(db, pub.from_, pub.to)[0]) != pub.fingerprint,
    }


@router.get("/timetable/publications", response_model=list[PublicationOut], **BY_ALIAS)
def publications(db: Db):
    """Newest first."""
    return db.scalars(select(TimetablePublication).order_by(TimetablePublication.id.desc())).all()


@router.post("/timetable/publications", response_model=PublicationOut, status_code=201, **BY_ALIAS)
def publish(db: Db, now: Now, user: User, body: PublishIn):
    """Publish the timetable for [from, to] as the next version."""
    e: Errors = {}
    start, end = _date(body.from_), _date(body.to)
    note = body.note.strip() if isinstance(body.note, str) else ""
    if start is None:
        e["from"] = "Start date is required"
    if end is None:
        e["to"] = "End date is required"
    elif start is not None and end < start:
        e["to"] = "End date must be on or after the start date"
    if len(note) > 200:
        e["note"] = "Keep the note under 200 characters"
    if e:
        raise ApiError(400, "Validation failed", e)
    routes, _ = build(db, start, end)
    if not routes:
        raise ApiError(400, "Validation failed", {"from": "No published schedules operate in this period"})
    fp = fingerprint(routes)
    prev = latest(db)
    if prev and prev.fingerprint == fp and (prev.from_, prev.to) == (start, end):
        raise ApiError(409, f"Version {prev.id} already publishes this exact timetable")
    pub = TimetablePublication(from_=start, to=end, note=note, route_count=len(routes), entry_count=sum(len(r["entries"]) for r in routes), fingerprint=fp, published_at=now, published_by=user)
    db.add(pub)
    db.flush()
    log(db, ENTITY, pub.id, f"Timetable v{pub.id}", "create", f"Published {start} – {end}: {pub.route_count} routes, {pub.entry_count} flights" + (f". {note}" if note else ""), user, now)
    db.commit()
    db.refresh(pub)
    return pub
