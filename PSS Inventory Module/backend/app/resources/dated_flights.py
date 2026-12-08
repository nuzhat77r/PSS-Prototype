"""Dated flights (Flight List): /dated-flights. Seat counts come from the bookings on each flight's legs."""

import re
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.audit import User, log
from app.crud import Errors, page_params
from app.dates import today_local
from app.deps import Config, Db, Now
from app.errors import ApiError
from app.flights.generation import Context, build_legs, cabin_layout, effective_aircraft, effective_legs, retimed
from app.flights.timing import TIME_RE, chain_timings, to_utc
from app.models import ActivityLog, Aircraft, Airport, Booking, DatedFlight, FlightSchedule, OfferTemplate, Passenger
from app.offers.allocation import check_applicability
from app.offers.jobs import Fleet, apply_to_flight
from app.schemas import ApiModel

ENTITY = "dated-flight"
MAX_WINDOW_DAYS = 92
TRANSFER_REASONS = (
    "Flight cancelled", "Involuntary downgrade", "Involuntary downgrade (passenger compensated)", "Involuntary downgrade (passenger not compensated)",
    "Involuntary reroute", "Schedule change", "Strike", "Weather",
)
COMMENT_CHIPS = ("back", "front", "extranet", "passenger", "pnr")
CABIN_ORDER = ("F", "J", "W", "Y")
#: The RBD a passenger gets when moved into another cabin.
CABIN_DEFAULT_RBD = {"F": "F", "J": "J", "W": "W", "Y": "Y"}
CHANNEL_LABEL = {"WEB": "Website", "AGENCY": "Travel Agency", "MOBILE": "Mobile App", "GDS": "GDS", "BO": "Back Office", "FO": "Front Office"}


class CabinInventory(ApiModel):
    cabin_code: str
    capacity: int
    booked: int
    ticketed: int
    unticketed: int
    voided: int
    available: int


class DatedFlightOut(ApiModel):
    id: str
    schedule_id: int
    flight_number: str
    date: date
    weekday: int
    legs: list[dict]
    aircraft_registration: str
    aircraft_type: str
    #: IATA aircraft model code (e.g. 738), for the Flight List aircraft-type filter.
    aircraft_code: str = ""
    cabins: list[CabinInventory]
    capacity: int
    booked: int
    ticketed: int
    unticketed: int
    voided: int
    available: int
    load_factor_pct: float
    sales_open: bool
    locked: bool
    status: Literal["scheduled", "cancelled"]
    modified: bool
    #: Effective for this date (the date's own value, else the schedule's).
    web_checkin: bool = True
    display_comment_on: list[str] = []
    gds_publication_comment: str = ""
    gds_booking_comment: str = ""
    #: AS flight open | CN flight not operating | CC FC:WL closed.
    inventory_status: Literal["AS", "CN", "CC"] = "AS"
    #: Sum of the fares of the passengers booked on the flight (Flight Revenue display).
    revenue: float = 0
    revenue_currency: str = "BDT"


class PassengerOut(ApiModel):
    name: str
    type: str
    ticket_number: str | None


class PnrOut(ApiModel):
    locator: str
    flight_id: str
    cabin_code: str
    rbd: str
    passengers: list[PassengerOut]
    booked_by: str
    created_at: datetime


def active(now: datetime):
    return and_(Booking.created_at <= now, or_(Booking.cancelled_at.is_(None), Booking.cancelled_at > now))


# ---------- building views ----------


def views(db: Session, flights: list[DatedFlight], now: datetime) -> list[DatedFlightOut]:
    """Dated flights with their seat inventory, computed in one query."""
    leg_owner = {f.id: df.id for df in flights for f in df.legs}
    counts: dict[int, dict[str, dict[int, tuple[int, int, int]]]] = defaultdict(lambda: defaultdict(dict))
    revenue: dict[int, float] = defaultdict(float)
    if leg_owner:
        seat = Passenger.pax_type != "INF"
        is_active = active(now)
        rows = db.execute(
            select(
                Passenger.flight_id,
                Passenger.cabin_code,
                func.sum(case((and_(seat, is_active), 1), else_=0)),
                func.sum(case((and_(seat, is_active, Passenger.ticketed_at <= now), 1), else_=0)),
                func.sum(case((and_(seat, Booking.cancelled_at <= now, Passenger.ticketed_at.is_not(None)), 1), else_=0)),
                func.sum(case((and_(seat, is_active), Passenger.fare_amount), else_=0)),
            )
            .join(Booking, Booking.id == Passenger.booking_id)
            .where(Passenger.flight_id.in_(list(leg_owner)))
            .group_by(Passenger.flight_id, Passenger.cabin_code)
        ).all()
        for leg_id, cabin, booked, ticketed, voided, fares in rows:
            counts[leg_owner[leg_id]][cabin][leg_id] = (booked or 0, ticketed or 0, voided or 0)
            revenue[leg_owner[leg_id]] += float(fares or 0)
    aircraft = {a.registration: a for a in db.scalars(select(Aircraft)).all()}
    out = []
    for df in flights:
        s = df.schedule
        reg = effective_aircraft(s, df)
        ac = aircraft.get(reg)
        cancelled = df.status == "cancelled"
        layout = cabin_layout(ac)
        cabins_seen = [c for c, _ in layout] + [c for c in counts[df.id] if c not in dict(layout)]
        cabins = []
        for code in cabins_seen:
            # A multi-leg flight is as full as its busiest leg in that cabin.
            per_leg = counts[df.id].get(code, {})
            booked, ticketed, voided = max(per_leg.values(), default=(0, 0, 0)) if not cancelled else (0, 0, 0)
            cap = dict(layout).get(code, 0)
            cabins.append(CabinInventory(cabin_code=code, capacity=cap, booked=booked, ticketed=ticketed, unticketed=booked - ticketed, voided=voided, available=cap - booked))
        total = lambda k: sum(getattr(c, k) for c in cabins)  # noqa: E731
        capacity, booked = total("capacity"), total("booked")
        out.append(
            DatedFlightOut(
                id=df.code, schedule_id=s.id, flight_number=df.flight_number, date=df.date, weekday=df.date.isoweekday(), legs=effective_legs(s, df),
                aircraft_registration=reg, aircraft_type=ac.aircraft_type if ac else "", aircraft_code=ac.aircraft_code if ac else "", cabins=cabins, capacity=capacity, booked=booked,
                ticketed=total("ticketed"), unticketed=total("unticketed"), voided=total("voided"), available=total("available"),
                load_factor_pct=round(booked / capacity * 100) if capacity else 0,
                sales_open=False if cancelled else (df.sales_open if df.sales_open is not None else s.sales_open),
                locked=df.locked, status=df.status,
                modified=bool(df.aircraft_registration or df.leg_times or df.sales_open is not None or df.web_checkin is not None or df.display_comment_on is not None or df.gds_publication_comment is not None or df.gds_booking_comment is not None),
                web_checkin=df.web_checkin if df.web_checkin is not None else s.web_checkin,
                display_comment_on=list(df.display_comment_on if df.display_comment_on is not None else (s.display_comment_on or [])),
                gds_publication_comment=df.gds_publication_comment if df.gds_publication_comment is not None else str((s.comment or {}).get("gdsPublication") or ""),
                gds_booking_comment=df.gds_booking_comment if df.gds_booking_comment is not None else str((s.comment or {}).get("gdsBooking") or ""),
                inventory_status=df.inventory_status or "AS", revenue=0 if cancelled else round(revenue[df.id], 2),
            )
        )
    return out


def view(db: Session, df: DatedFlight, now: datetime) -> DatedFlightOut:
    return views(db, [df], now)[0]


def find(db: Session, code: str) -> DatedFlight:
    """Flights of inactive schedules aren't offered, as in the Flight List."""
    df = db.scalar(select(DatedFlight).join(FlightSchedule, FlightSchedule.id == DatedFlight.schedule_id).where(DatedFlight.code == code, FlightSchedule.status == "active"))
    if df is None:
        raise ApiError(404, "Flight not found")
    return df


def route(legs: list[dict]) -> list[str]:
    return [legs[0]["origin"], *(l["destination"] for l in legs)] if legs else []


def label(v: DatedFlightOut) -> str:
    return f"{v.flight_number} {v.date} {'-'.join(route(v.legs))}"


def pnrs(db: Session, df: DatedFlight, now: datetime) -> list[PnrOut]:
    rows = db.execute(
        select(Booking, Passenger).join(Passenger, Passenger.booking_id == Booking.id).where(Passenger.flight_id.in_([f.id for f in df.legs]), active(now)).order_by(Booking.created_at, Passenger.id)
    ).all()
    grouped: dict[int, tuple[Booking, list[Passenger]]] = {}
    for b, p in rows:
        grouped.setdefault(b.id, (b, []))[1].append(p)
    return [
        PnrOut(
            locator=b.pnr, flight_id=df.code, cabin_code=ps[0].cabin_code, rbd=ps[0].rbd,
            passengers=[PassengerOut(name=p.name, type=p.pax_type, ticket_number=p.ticket_number if p.ticketed_at and p.ticketed_at <= now else None) for p in ps],
            booked_by=CHANNEL_LABEL.get(b.channel, b.channel), created_at=b.created_at,
        )
        for b, ps in grouped.values()
    ]


# ---------- requests ----------


class Remarks(BaseModel):
    remarks: str | None = None


class LegTime(BaseModel):
    departureTime: str = ""
    arrivalTime: str = ""
    arrivalDayOffset: int = 0
    #: First leg only: 1 = departs the day after the flight date (e.g. a 21:00 flight delayed to 01:00).
    departureDayOffset: int = 0


class FlightUpdate(Remarks):
    aircraftRegistration: str | None = None
    legTimes: list[LegTime] | None = None
    #: Flight List edit (this date only). Omitted = unchanged.
    salesOpen: bool | None = None
    webCheckin: bool | None = None
    displayCommentOn: list[str] | None = None
    gdsPublicationComment: str | None = None
    gdsBookingComment: str | None = None


class SalesChange(Remarks):
    salesOpen: bool = True


class LockChange(Remarks):
    locked: bool = True


class InventoryStatusChange(BaseModel):
    status: Literal["AS", "CN", "CC"]


INVENTORY_STATUS_LABEL = {"AS": "AS-Flight open", "CN": "CN-Flight not operating", "CC": "CC-FC:WL closed"}


class TransferRequest(BaseModel):
    toFlightId: str | None = None
    locators: list[str] = []
    reason: str | None = None
    remarks: str | None = None
    #: Transfer Pax confirmation: adapt the offer to accept every passenger (skips the seat check), and inform the passengers by email.
    allowOverbooking: bool = False
    informPassengers: bool = False


class TransferResult(ApiModel):
    moved: int
    from_: DatedFlightOut = Field(alias="from")
    to: DatedFlightOut


def need_remarks(r: str | None) -> str:
    if not (r or "").strip():
        raise ApiError(400, "Validation failed", {"remarks": "Remarks are required"})
    return r.strip()


def aircraft_allowed(template: OfferTemplate, aircraft_code: str) -> bool:
    """The template's aircraft-type restriction only: its route and flight-number rules don't change with a
    swap (and a template restricted later mustn't block it)."""
    r = template.restrictions or {}
    return check_applicability({"aircraftTypes": r.get("aircraftTypes") or [], "cityPairs": [], "flightNumbers": []}, aircraft_code, [], "")["applies"]


class _OverwritingManualChanges:
    """The schedule as `apply_to_flight` reads it, with overwriteManualChanges forced on."""

    def __init__(self, schedule: FlightSchedule) -> None:
        self._schedule = schedule
        self.offer_options = {**(schedule.offer_options or {}), "overwriteManualChanges": True}

    def __getattr__(self, name: str):
        return getattr(self._schedule, name)


def reapply_template(db: Session, now: datetime, template: OfferTemplate, schedule: FlightSchedule, df: DatedFlight, ac: Aircraft) -> str:
    """After a per-date swap: apply the flight's template again for the new aircraft (as a job would), so its
    capacities follow the new cabin layout. Returns the outcome for the activity log.

    The swap itself makes the flight "edited individually", which a job skips unless overwriteManualChanges;
    here the edit is the reason to re-apply, so that option is forced on for this one call (applying only
    sets the template and capacities, never the aircraft, times or sales the user edited). The schedule's
    limitToAircraftCapacity still applies. If it fails (the aircraft lacks a template cabin, or has fewer
    seats without limitToAircraftCapacity) the old capacities stay, and selling is still capped to the
    aircraft's seats per cabin, with its missing cabins closed (app/offers/inventory.py).
    """
    r = apply_to_flight(template, _OverwritingManualChanges(schedule), df, Fleet.load(db, now))  # type: ignore[arg-type]
    if r["outcome"] == "applied":
        return f"Offer template {template.id} re-applied ({r['message']})"
    return f"Offer template {template.id} not re-applied ({r['message']}); selling is capped to {ac.registration}’s seats"


def locked_error(v: DatedFlightOut) -> ApiError:
    return ApiError(409, f"{v.flight_number} on {v.date} is locked; unlock it first")


router = APIRouter(prefix="/dated-flights", tags=["Dated flights"])
BY_ALIAS = {"response_model_by_alias": True}


@router.get("", response_model=dict)
def list_flights(
    db: Db, now: Now, settings: Config, request: Request,
    from_: Annotated[str | None, Query(alias="from")] = None, to: str | None = None,
):
    """Flights of active schedules in [from, to] (at most 92 days; default today → +13), with seat inventory."""
    q = request.query_params
    try:
        start = date.fromisoformat(from_) if from_ else today_local(now, settings.tz)
        end = date.fromisoformat(to) if to else start + timedelta(days=13)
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
    # Legs in one batch query, not one per flight.
    flights = db.scalars(stmt.options(selectinload(DatedFlight.legs))).unique().all()
    items = views(db, list(flights), now)
    days = {int(d) for d in (q.get("days") or "").split(",") if d.strip().isdigit()}
    num = lambda k: float(q[k]) if (q.get(k) or "").replace(".", "", 1).isdigit() else None  # noqa: E731
    lf_min, lf_max = num("loadFactorMin"), num("loadFactorMax")

    types = {t.strip().upper() for t in (q.get("aircraftTypes") or "").split(",") if t.strip()}
    connecting = (q.get("connecting") or "").strip().upper()

    def keep(v: DatedFlightOut) -> bool:
        r = route(v.legs)
        return (
            (not days or v.weekday in days)
            and (not q.get("aircraftRegistration") or v.aircraft_registration == q["aircraftRegistration"])
            and (not q.get("origin") or q["origin"] in r[:-1])
            and (not q.get("destination") or q["destination"] in r[1:])
            and (not types or v.aircraft_code.upper() in types)
            and (not connecting or connecting in r)
            and (lf_min is None or v.load_factor_pct >= lf_min)
            and (lf_max is None or v.load_factor_pct <= lf_max)
            and (q.get("onlyAvailable") != "true" or (v.available > 0 and v.sales_open))
            and (q.get("onlyOverbooked") != "true" or v.available < 0)
            and (q.get("pendingTicketing") != "true" or v.unticketed > 0)
            and (q.get("includeLocked") != "false" or not v.locked)
            and (q.get("includeCancelled") == "true" or v.status != "cancelled")
        )

    matched = [v for v in items if keep(v)]
    if q.get("oppositeLegs") == "true":
        # Also list the return leg of every flight that matched (same window; locked / cancelled rules still apply).
        back = {tuple(reversed(route(v.legs))) for v in matched}
        have = {v.id for v in matched}
        matched += [
            v for v in items
            if v.id not in have and tuple(route(v.legs)) in back
            and (q.get("includeLocked") != "false" or not v.locked) and (q.get("includeCancelled") == "true" or v.status != "cancelled")
        ]
    items = sorted(matched, key=lambda v: (v.date, v.legs[0].get("departureDayOffset") or 0, v.legs[0]["departureTime"], v.flight_number))
    page, size = page_params(request)
    return {"items": [v.model_dump(by_alias=True, mode="json") for v in items[(page - 1) * size : page * size]], "total": len(items), "page": page, "pageSize": size}


@router.get("/{code}", response_model=DatedFlightOut, **BY_ALIAS)
def get_flight(db: Db, now: Now, code: str):
    return view(db, find(db, code), now)


@router.get("/{code}/pnrs", response_model=list[PnrOut], **BY_ALIAS)
def get_pnrs(db: Db, now: Now, code: str):
    df = find(db, code)
    return [] if df.status == "cancelled" else pnrs(db, df, now)


@router.patch("/{code}", response_model=DatedFlightOut, **BY_ALIAS)
def update_flight(db: Db, now: Now, user: User, code: str, body: FlightUpdate):
    """This date only: swap the aircraft (bookings must fit) and/or retime the legs."""
    df = find(db, code)
    current = view(db, df, now)
    if df.locked:
        raise locked_error(current)
    if df.status == "cancelled":
        raise ApiError(409, "Cancelled flights can’t be edited")
    remarks = need_remarks(body.remarks)
    s, e, changes = df.schedule, {}, []
    swapped: tuple[OfferTemplate | None, Aircraft] | None = None
    if body.aircraftRegistration and body.aircraftRegistration != current.aircraft_registration:
        ac = db.scalar(select(Aircraft).where(Aircraft.registration == body.aircraftRegistration))
        if ac is None:
            e["aircraftRegistration"] = "Unknown aircraft"
        elif ac.status != "active":
            e["aircraftRegistration"] = f"{ac.registration} is deactivated"
        else:
            seats = dict(cabin_layout(ac))
            overflow = [f"{c.cabin_code} {c.booked} booked / {seats.get(c.cabin_code, 0)} seats" for c in current.cabins if c.booked > seats.get(c.cabin_code, 0)]
            template = db.get(OfferTemplate, df.offer_template_id) if df.offer_template_id else None
            if overflow:
                e["aircraftRegistration"] = f"Doesn’t fit current bookings: {', '.join(overflow)}. Transfer passengers first."
            elif template is not None and not aircraft_allowed(template, ac.aircraft_code):
                db.rollback()
                msg = f"Template {template.id} isn’t authorized for {ac.aircraft_code}; change the schedule’s template or choose another aircraft"
                raise ApiError(409, msg, {"aircraftRegistration": msg})
            else:
                changes.append(f"Aircraft {current.aircraft_registration} → {ac.registration}")
                df.aircraft_registration = None if ac.registration == s.aircraft_registration else ac.registration
                swapped = (template, ac)
    if body.legTimes is not None:
        times = [t.model_dump() for t in body.legTimes]
        if len(times) != len(current.legs):
            e["legTimes"] = "Provide times for every leg"
        for i, t in enumerate(times):
            if not TIME_RE.match(t["departureTime"]) or not TIME_RE.match(t["arrivalTime"]):
                e[f"legTimes.{i}"] = "Use HH:mm"
            elif i > 0 and t["departureDayOffset"]:
                e[f"legTimes.{i}"] = "Only the first leg can depart the next day; later legs follow the previous arrival"
            elif not 0 <= t["departureDayOffset"] <= 1:
                e[f"legTimes.{i}"] = "Departure day: same day (0) or next day (+1)"
        if not any(k.startswith("legTimes") for k in e):
            # Block time in UTC on this flight's date (a westbound leg can land "before" it leaves by local clocks).
            legs = [retimed(leg, t) for leg, t in zip(s.legs, times, strict=False)]
            airports = {a.iata_code: a for a in db.scalars(select(Airport).where(Airport.iata_code.in_({x for leg in legs for x in (leg["origin"], leg["destination"])}))).all()}
            for i, (leg, t) in enumerate(zip(legs, chain_timings(legs), strict=True)):
                dep = to_utc(df.date, t.departure_day * 1440 + t.departure_min, airports.get(leg["origin"]))
                arr = to_utc(df.date, t.arrival_day * 1440 + t.arrival_min, airports.get(leg["destination"]))
                block = (arr - dep).total_seconds() / 60
                if block <= 0:
                    e[f"legTimes.{i}"] = "Arrival must be after departure (+1 day for overnight)"
                elif block > 20 * 60:
                    e[f"legTimes.{i}"] = "Block time over 20 hours; check the times"
        if not any(k.startswith("legTimes") for k in e):
            keys = ("departureTime", "arrivalTime", "arrivalDayOffset", "departureDayOffset")
            if any(t[k] != (leg.get(k) or 0 if k == "departureDayOffset" else leg[k]) for t, leg in zip(times, current.legs, strict=True) for k in keys):
                changes.append("Times " + ", ".join(f"{t['departureTime']}{' (+1)' if t['departureDayOffset'] else ''}-{t['arrivalTime']}" for t in times))
                same = all(t[k] == (leg.get(k) or 0 if k == "departureDayOffset" else leg[k]) for t, leg in zip(times, s.legs, strict=True) for k in keys)
                # departureDayOffset is stored only when set (a retime without it departs on the flight date).
                df.leg_times = None if same else [{k: v for k, v in t.items() if k != "departureDayOffset" or v} for t in times]
    if body.salesOpen is not None and body.salesOpen != current.sales_open:
        changes.append(f"Sales: {'Open' if current.sales_open else 'Closed'} → {'Open' if body.salesOpen else 'Closed'}")
        df.sales_open = None if body.salesOpen == s.sales_open else body.salesOpen
    if body.webCheckin is not None and body.webCheckin != current.web_checkin:
        changes.append(f"Web check-in: {'ON' if current.web_checkin else 'OFF'} → {'ON' if body.webCheckin else 'OFF'}")
        df.web_checkin = None if body.webCheckin == s.web_checkin else body.webCheckin
    if body.displayCommentOn is not None:
        if any(c not in COMMENT_CHIPS for c in body.displayCommentOn):
            e["displayCommentOn"] = "Choose from the listed channels"
        elif sorted(set(body.displayCommentOn)) != sorted(current.display_comment_on):
            changes.append("Display comment on: " + (", ".join(sorted(set(body.displayCommentOn))) or "none"))
            same = sorted(set(body.displayCommentOn)) == sorted(s.display_comment_on or [])
            df.display_comment_on = None if same else sorted(set(body.displayCommentOn))
    for field, attr, key, text in (("gdsPublicationComment", "gds_publication_comment", "gdsPublication", "GDS publication comment"), ("gdsBookingComment", "gds_booking_comment", "gdsBooking", "GDS booking comment")):
        val = getattr(body, field)
        if val is None:
            continue
        if len(val) > 250:
            e[field] = "At most 250 characters"
        elif val != getattr(current, attr):
            changes.append(f"{text} changed")
            setattr(df, attr, None if val == str((s.comment or {}).get(key) or "") else val)
    if e:
        db.rollback()
        raise ApiError(400, "Validation failed", e)
    if not changes:
        return current
    df.legs = build_legs(Context(db), s, df)
    if swapped is not None and swapped[0] is not None:
        db.flush()  # the new aircraft and legs, which applying reads
        changes.append(reapply_template(db, now, swapped[0], s, df, swapped[1]))
    db.flush()
    updated = view(db, df, now)
    log(db, ENTITY, df.code, label(updated), "update", f"{'; '.join(changes)}. Remarks: {remarks}", user, now)
    db.commit()
    return updated


@router.patch("/{code}/sales", response_model=DatedFlightOut, **BY_ALIAS)
def set_sales(db: Db, now: Now, user: User, code: str, body: SalesChange):
    df = find(db, code)
    current = view(db, df, now)
    if df.locked:
        raise locked_error(current)
    if df.status == "cancelled":
        raise ApiError(409, "Cancelled flights can’t be opened for sale")
    remarks = (body.remarks or "").strip()  # optional: the Flight List confirmation has no remarks field
    df.sales_open = None if body.salesOpen == df.schedule.sales_open else body.salesOpen
    updated = view(db, df, now)
    log(db, ENTITY, df.code, label(updated), "status", f"Sales: {'Open' if current.sales_open else 'Closed'} → {'Open' if body.salesOpen else 'Closed'}." + (f" Remarks: {remarks}" if remarks else ""), user, now)
    db.commit()
    return updated


@router.patch("/{code}/lock", response_model=DatedFlightOut, **BY_ALIAS)
def set_lock(db: Db, now: Now, user: User, code: str, body: LockChange):
    df = find(db, code)
    remarks = (body.remarks or "").strip()
    df.locked = body.locked
    updated = view(db, df, now)
    log(db, ENTITY, df.code, label(updated), "status", f"{'Emergency lock applied' if body.locked else 'Unlocked'}." + (f" Remarks: {remarks}" if remarks else ""), user, now)
    db.commit()
    return updated


def _set_cancelled(df: DatedFlight, cancelled: bool) -> None:
    df.status = "cancelled" if cancelled else "scheduled"
    for f in df.legs:
        f.cancelled = cancelled or df.schedule.status != "active"


@router.post("/{code}/cancel", response_model=DatedFlightOut, **BY_ALIAS)
def cancel(db: Db, now: Now, user: User, code: str, body: Remarks):
    df = find(db, code)
    current = view(db, df, now)
    if df.locked:
        raise locked_error(current)
    remarks = need_remarks(body.remarks)
    if current.booked > 0:
        raise ApiError(409, f"{current.booked} passengers are still booked on {current.flight_number} {current.date}. Transfer them before cancelling.")
    _set_cancelled(df, True)
    updated = view(db, df, now)
    log(db, ENTITY, df.code, label(updated), "status", f"Flight cancelled. Remarks: {remarks}", user, now)
    db.commit()
    return updated


@router.post("/{code}/reinstate", response_model=DatedFlightOut, **BY_ALIAS)
def reinstate(db: Db, now: Now, user: User, code: str, body: Remarks):
    df = find(db, code)
    remarks = need_remarks(body.remarks)
    _set_cancelled(df, False)
    updated = view(db, df, now)
    log(db, ENTITY, df.code, label(updated), "status", f"Flight reinstated. Remarks: {remarks}", user, now)
    db.commit()
    return updated


@router.post("/{code}/transfer", response_model=TransferResult, **BY_ALIAS)
def transfer(db: Db, now: Now, user: User, code: str, body: TransferRequest):
    """Move whole PNRs to another flight on the same origin → destination. Seats are checked per cabin;
    an involuntary downgrade may place passengers in a lower cabin with room."""
    src = find(db, code)
    e: Errors = {}
    dst = db.scalar(select(DatedFlight).join(FlightSchedule, FlightSchedule.id == DatedFlight.schedule_id).where(DatedFlight.code == (body.toFlightId or ""), FlightSchedule.status == "active"))
    if dst is None:
        e["toFlightId"] = "Select a destination flight"
    if not body.locators:
        e["locators"] = "Select at least one PNR"
    if body.reason not in TRANSFER_REASONS:
        e["reason"] = "Select a reason"
    if e:
        raise ApiError(400, "Validation failed", e)
    a, b = view(db, src, now), view(db, dst, now)
    if a.id == b.id:
        raise ApiError(400, "Validation failed", {"toFlightId": "Choose a different flight"})
    if a.locked:
        raise locked_error(a)
    if b.locked:
        raise locked_error(b)
    if b.status == "cancelled":
        raise ApiError(400, "Validation failed", {"toFlightId": "Destination flight is cancelled"})
    ends = lambda v: f"{v.legs[0]['origin']}-{v.legs[-1]['destination']}"  # noqa: E731
    if ends(a) != ends(b):
        raise ApiError(400, "Validation failed", {"toFlightId": f"Destination flight must also fly {ends(a)}"})

    moving = [p for p in pnrs(db, src, now) if p.locator in body.locators]
    if len(moving) != len(set(body.locators)):
        raise ApiError(400, "Validation failed", {"locators": "Some PNRs are no longer on this flight"})
    downgrade = body.reason.startswith("Involuntary downgrade")
    free = {c.cabin_code: c.available for c in b.cabins}
    placements: list[tuple[PnrOut, str]] = []
    for p in moving:
        need = sum(1 for x in p.passengers if x.type != "INF")
        candidates = CABIN_ORDER[CABIN_ORDER.index(p.cabin_code):] if downgrade and p.cabin_code in CABIN_ORDER else (p.cabin_code,)
        cabin = next((c for c in candidates if free.get(c, 0) >= need), None)
        if cabin is None and body.allowOverbooking and p.cabin_code in free:
            cabin = p.cabin_code  # overbooking allowed: keep the passenger's own cabin
        if cabin is None:
            raise ApiError(409, f"Not enough seats in {'any cabin' if downgrade else f'cabin {p.cabin_code}'} on {b.flight_number} {b.date} for PNR {p.locator} ({need} pax)")
        free[cabin] -= need
        placements.append((p, cabin))

    # Each passenger moves to the leg of the destination flight with the same route (single-leg flights: its only leg).
    dst_leg = {(f.route.origin, f.route.destination): f for f in dst.legs}
    by_locator = {p.locator: cabin for p, cabin in placements}
    rows = db.execute(select(Passenger, Booking.pnr).join(Booking, Booking.id == Passenger.booking_id).where(Passenger.flight_id.in_([f.id for f in src.legs]), Booking.pnr.in_(list(by_locator)), active(now))).all()
    src_leg = {f.id: f for f in src.legs}
    for pax, pnr in rows:
        leg = src_leg[pax.flight_id]
        target = dst_leg.get((leg.route.origin, leg.route.destination)) or (dst.legs[0] if len(dst.legs) == 1 else None)
        if target is None:
            raise ApiError(400, "Validation failed", {"toFlightId": f"{b.flight_number} has no {leg.route.origin}-{leg.route.destination} leg"})
        cabin = by_locator[pnr]
        pax.flight_id, pax.checked_in_at, pax.boarded_at = target.id, None, None
        if cabin != pax.cabin_code:
            pax.cabin_code, pax.rbd = cabin, CABIN_DEFAULT_RBD.get(cabin, pax.rbd)
    db.flush()
    moved = sum(len(p.passengers) for p, _ in placements)
    note = body.reason + (f": {body.remarks.strip()}" if (body.remarks or "").strip() else "")
    note += ("; passengers informed by email" if body.informPassengers else "") + ("; overbooking allowed" if body.allowOverbooking else "")
    locs = ", ".join(p.locator + (f" ({p.cabin_code}→{c})" if c != p.cabin_code else "") for p, c in placements)
    after_a, after_b = view(db, src, now), view(db, dst, now)
    log(db, ENTITY, a.id, label(after_a), "update", f"Transferred {moved} pax to {b.flight_number} {b.date}: {locs}. {note}", user, now)
    log(db, ENTITY, b.id, label(after_b), "update", f"Received {moved} pax from {a.flight_number} {a.date}: {locs}. {note}", user, now)
    db.commit()
    return {"moved": moved, "from": after_a.model_dump(by_alias=True, mode="json"), "to": after_b.model_dump(by_alias=True, mode="json")}


@router.patch("/{code}/inventory-status", response_model=DatedFlightOut, **BY_ALIAS)
def set_inventory_status(db: Db, now: Now, user: User, code: str, body: InventoryStatusChange):
    """Flight List "Inventory Status" drop-down (AS flight open / CN flight not operating / CC FC:WL closed)."""
    df = find(db, code)
    current = view(db, df, now)
    if df.locked:
        raise locked_error(current)
    before = df.inventory_status or "AS"
    df.inventory_status = body.status
    updated = view(db, df, now)
    if before != body.status:
        log(db, ENTITY, df.code, label(updated), "update", f"Inventory status {INVENTORY_STATUS_LABEL[before]} → {INVENTORY_STATUS_LABEL[body.status]}", user, now)
    db.commit()
    return updated


# ---------- Flight History (events of one dated flight) ----------


class HistoryEvent(ApiModel):
    #: Flight Schedule Creation | Flight Creation | Flight Schedule Modification | Flight Modification | Changing flight time |
    #: Flight Closed | Flight opened | Nesting template modification | File Modification | Ticket Modification
    type: str
    #: Colour family of the chip: sched | create | fmod | time | closed | opened | nest | file | ticket.
    kind: str
    description: str
    by: str
    at: datetime
    pnr: str | None = None
    passenger: str | None = None


MAX_BOOKING_EVENTS = 200
SALES_RE = re.compile(r"Sales: (Open|Closed) → (Open|Closed)")


def _fmt_d(d: date) -> str:
    return d.strftime("%d/%m/%Y")


def history_events(db: Session, df: DatedFlight, now: datetime) -> list[HistoryEvent]:
    s = df.schedule
    v = view(db, df, now)
    r = route(v.legs)
    dep_time = v.legs[0]["departureTime"] if v.legs else "00:00"
    when = f"{_fmt_d(df.date)} {dep_time}"
    ends = f"{r[0]} → {r[-1]}" if r else ""
    pair = "-".join(r)
    events: list[HistoryEvent] = []
    add = lambda *a, **k: events.append(HistoryEvent(*a, **k))  # noqa: E731

    sched_logs = db.scalars(select(ActivityLog).where(ActivityLog.entity_type == "flight-schedule", ActivityLog.entity_id == str(s.id)).order_by(ActivityLog.timestamp)).all()
    created = next((l for l in sched_logs if l.action == "create"), None)
    created_by = created.user if created else (s.updated_by or "System")
    created_at = created.timestamp if created else s.created_at
    add(type="Flight Schedule Creation", kind="sched", at=created_at, by=created_by,
        description=f"New flight schedule: {s.flight_number} {s.start_date.strftime('%d%b%y').upper()}-{s.end_date.strftime('%d%b%y').upper()} {''.join(str(d) for d in sorted(set(s.operating_days)))} {pair} (id: {s.id})")
    add(type="Flight Creation", kind="create", at=created_at + timedelta(seconds=1), by="System (/TTI)", description=f"New flight: {s.flight_number} {when} {ends} (id: {df.code})")
    for l in sched_logs:
        if l.action != "create":
            add(type="Flight Schedule Modification", kind="sched", at=l.timestamp, by=l.user, description=l.details)

    for l in db.scalars(select(ActivityLog).where(ActivityLog.entity_type == ENTITY, ActivityLog.entity_id == df.code).order_by(ActivityLog.timestamp)).all():
        m = SALES_RE.search(l.details)
        if m:
            opened = m.group(2) == "Open"
            add(type="Flight opened" if opened else "Flight Closed", kind="opened" if opened else "closed", at=l.timestamp, by=l.user,
                description=f"Flight {s.flight_number} {'opened' if opened else 'closed'} for sales ({_fmt_d(df.date)})" + (f". {l.details.split('Remarks: ', 1)[1]}" if "Remarks: " in l.details else ""))
        elif l.details.startswith(("Transferred", "Received")):
            add(type="File Modification", kind="file", at=l.timestamp, by=l.user, description=l.details)
        elif l.action == "update" and any(l.details.startswith(p) for p in ("Aircraft", "Times")):
            head, _, remark = l.details.partition(". Remarks:")
            for part in head.split("; "):
                if part.startswith("Times"):
                    add(type="Changing flight time", kind="time", at=l.timestamp, by=l.user, description=f"Flight time changed: {part[6:]} ({s.flight_number} {_fmt_d(df.date)})" + (f". {remark.strip()}" if remark else ""))
                elif part.startswith("Offer template"):
                    add(type="Nesting template modification", kind="nest", at=l.timestamp, by=l.user, description=part + f" ({s.flight_number}, City pair {pair})")
                else:
                    add(type="Flight Modification", kind="fmod", at=l.timestamp, by=l.user, description=part + (f". Remarks:{remark}" if remark else ""))
        else:
            add(type="Flight Modification", kind="fmod", at=l.timestamp, by=l.user, description=l.details)

    # Booking events: the PNRs on this flight (file creation, ticket issue / cancellation).
    rows = db.execute(
        select(Booking, Passenger)
        .join(Passenger, Passenger.booking_id == Booking.id)
        .where(Passenger.flight_id.in_([f.id for f in df.legs]), Passenger.pax_type != "INF")
        .order_by(Booking.created_at.desc(), Passenger.id)
    ).all()
    seen: dict[int, tuple[Booking, Passenger]] = {}
    for b, p in rows:
        seen.setdefault(b.id, (b, p))
    flight_txt = s.flight_number.replace(s.flight_number[:2], s.flight_number[:2] + " ", 1)
    for b, p in list(seen.values())[:MAX_BOOKING_EVENTS]:
        who = b.created_by or CHANNEL_LABEL.get(b.channel, b.channel)
        name = p.name.replace("/", " ")
        add(type="File Modification", kind="file", at=b.created_at, by=who, pnr=b.pnr, passenger=name,
            description=f"New ticket(s) added : flight {s.flight_number} {when}:00 ({r[0] if r else ''} -> {r[-1] if r else ''})")
        coupon = f"Coupon information: [{b.id}] {p.ticket_number or ''}C1 {flight_txt} /{p.rbd} {r[0] if r else ''} {r[-1] if r else ''} {_fmt_d(df.date)}"
        if b.cancelled_at is not None:
            add(type="Ticket Modification", kind="ticket", at=b.cancelled_at, by=who, pnr=b.pnr, passenger=name, description=coupon + "\nCoupon status :Option->Cancelled")
        elif p.ticketed_at is not None:
            add(type="Ticket Modification", kind="ticket", at=p.ticketed_at, by=who, pnr=b.pnr, passenger=name, description=coupon + "\nCoupon status :Option->Issued\nIATA Coupon status :->I")
    events.sort(key=lambda e: e.at, reverse=True)
    return events


@router.get("/{code}/history", response_model=list[HistoryEvent], **BY_ALIAS)
def get_history(db: Db, now: Now, code: str):
    """Everything that happened to this flight: schedule creation / changes, flight changes, sales opened or closed,
    template changes, and the booking and ticketing events of its PNRs. Newest first."""
    return history_events(db, find(db, code), now)
