"""RBD Offer and Availability: /dated-flights/{id}/offer and /availability (seats per RBD from the applied offer templates)."""

import re
from datetime import date, timedelta
from typing import Annotated

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.audit import User, log
from app.crud import page_params
from app.dates import today_local
from app.deps import Config, Db, Now
from app.errors import ApiError
from app.models import DatedFlight, FlightSchedule
from app.offers.inventory import availability, flight_offers, navs
from app.resources.dated_flights import find, route, views

MAX_WINDOW_DAYS = 31

router = APIRouter(tags=["Availability"])


@router.get("/dated-flights/{code}/offer")
def get_offer(db: Db, now: Now, code: str):
    """Cabin inventory plus seats per RBD from the offer template applied to this flight."""
    df = find(db, code)
    return flight_offers(db, [df], views(db, [df], now), now)[0]


@router.get("/availability")
def list_availability(
    db: Db, now: Now, settings: Config, request: Request,
    from_: Annotated[str | None, Query(alias="from")] = None, to: str | None = None,
):
    """Flights of active schedules in [from, to] (at most 31 days; default today → +6) with their sale status and seats per RBD.

    RBD filters (rbd, cabin, group, onlyGds) narrow each flight's RBD list and drop flights with no match.
    """
    q = request.query_params
    try:
        start = date.fromisoformat(from_) if from_ else today_local(now, settings.tz)
        end = date.fromisoformat(to) if to else start + timedelta(days=6)
    except ValueError:
        raise ApiError(400, "Validation failed", {"from": "Use a date like 2026-09-24"}) from None
    if end < start:
        raise ApiError(400, "Validation failed", {"to": '"To" must be on or after "From"'})
    if (end - start).days > MAX_WINDOW_DAYS:
        raise ApiError(400, "Validation failed", {"to": f"Choose a window of at most {MAX_WINDOW_DAYS} days"})
    stmt = select(DatedFlight).join(FlightSchedule, FlightSchedule.id == DatedFlight.schedule_id).where(DatedFlight.date >= start, DatedFlight.date <= end, FlightSchedule.status == "active")
    fn = re.sub(r"\s", "", q.get("flightNumber") or "").upper()
    if fn:
        stmt = stmt.where(DatedFlight.flight_number.contains(fn))
    tpl = q.get("offerTemplateId") or ""
    if tpl:
        stmt = stmt.where(DatedFlight.offer_template_id == (int(tpl) if tpl.isdigit() else -1))
    flights = list(db.scalars(stmt.options(selectinload(DatedFlight.legs))).unique().all())
    vs = views(db, flights, now)
    days = {int(d) for d in (q.get("days") or "").split(",") if d.strip().isdigit()}
    reg, origin, destination = q.get("aircraftRegistration"), (q.get("origin") or "").upper(), (q.get("destination") or "").upper()
    pairs = [
        (df, v) for df, v in zip(flights, vs, strict=True)
        if (not days or v.weekday in days)
        and (not reg or v.aircraft_registration == reg)
        and (not origin or origin in route(v.legs)[:-1])
        and (not destination or destination in route(v.legs)[1:])
    ]
    pairs.sort(key=lambda p: (p[1].date, p[1].legs[0].get("departureDayOffset") or 0, p[1].legs[0]["departureTime"], p[1].flight_number))
    items = availability(db, [p[0] for p in pairs], [p[1] for p in pairs], now)

    rbd, cabin, group = (q.get("rbd") or "").upper(), (q.get("cabin") or "").upper(), (q.get("group") or "").lower()
    only_gds, only_open = q.get("onlyGds") == "true", q.get("onlyOpenForSale") == "true"
    #: "Search anything": every word must match the flight line or (failing that) one RBD row.
    words = [w for w in (q.get("search") or "").lower().split() if w]
    kept = []
    for a in items:
        if only_open and a["status"] != "OPEN":
            continue
        if rbd or cabin or group or only_gds:
            a["rbds"] = [
                r for r in a["rbds"]
                if (not rbd or r["rbdCode"] == rbd) and (not cabin or r["cabinCode"] == cabin) and (not group or r["groupName"].lower() == group) and (not only_gds or r["broadcastToGds"])
            ]
            if not a["rbds"]:
                continue
            a["navs"] = navs(a["rbds"])
        if words:
            fl = a["flight"]
            head = " ".join(str(x) for x in (fl["flightNumber"], fl["flightNumber"] + "/e", fl["date"], a["status"], fl["capacity"], fl["booked"], fl["ticketed"], fl["available"], " ".join(f"{x['origin']} {x['destination']}" for x in fl["legs"]))).lower()
            missing = [w for w in words if w not in head]
            if missing:
                a["rbds"] = [r for r in a["rbds"] if all(w in " ".join(str(x) for x in (r["rbdCode"], r["cabinCode"], r["authorized"], r["booked"], r["available"], r["groupName"], r["nestingLevel"], r.get("nestingType", ""), (a["template"] or {}).get("name", ""))).lower() for w in missing)]
                if not a["rbds"]:
                    continue
        kept.append(a)
    page, size = page_params(request)
    size = min(size, 500)
    return {"items": kept[(page - 1) * size : page * size], "total": len(kept), "page": page, "pageSize": size}


class OfferChange(BaseModel):
    flightId: str | None = None
    rbdCode: str | None = None
    offer: int | None = None


class OfferChanges(BaseModel):
    changes: list[OfferChange] = []


@router.put("/availability/offers")
def save_offers(db: Db, now: Now, user: User, body: OfferChanges):
    """Availability Tracking > Save Changes: sets the offer (authorized seats) of single RBDs on single flights.

    An offer can't be below the seats already booked or held in the RBD, nor above 9999. The flight must have an
    offer template applied. All changes are validated first; nothing is saved when any is refused.
    """
    errors: dict[str, str] = {}
    staged: list[tuple[DatedFlight, str, int]] = []
    flights: dict[str, DatedFlight] = {}
    for n, c in enumerate(body.changes):
        key = f"changes.{n}"
        code = (c.rbdCode or "").upper()
        if not c.flightId or not code or c.offer is None:
            errors[key] = "Give the flight, the RBD and the new offer"
            continue
        df = flights.get(c.flightId) or flights.setdefault(c.flightId, find(db, c.flightId))
        if not (0 <= c.offer <= 9999):
            errors[key] = "The offer must be between 0 and 9999"
            continue
        v = views(db, [df], now)[0]
        offer = flight_offers(db, [df], [v], now)[0]
        row = next((r for r in offer["rbds"] if r["rbdCode"] == code), None)
        if row is None:
            errors[key] = f"{df.code} has no RBD {code} in its offer"
        elif c.offer < row["booked"] + row.get("held", 0):
            errors[key] = f"{df.code} {code}: the offer can't be below the {row['booked'] + row.get('held', 0)} seats already booked or held"
        else:
            staged.append((df, code, c.offer))
    if errors:
        raise ApiError(400, "Validation failed", errors)
    for df, code, value in staged:
        before = (df.rbd_offer_overrides or {}).get(code)
        df.rbd_offer_overrides = {**(df.rbd_offer_overrides or {}), code: value}
        log(db, "availability", df.id, df.code, "update", f"RBD {code} offer set to {value}" + (f" (was {before})" if before is not None else ""), user, now)
    db.commit()
    return {"updated": len(staged)}
