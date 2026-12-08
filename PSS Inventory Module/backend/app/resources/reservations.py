"""Reservations: /holds (seats set aside while a booking is completed) and /bookings (PNRs: view, ticket, cancel).

    POST   /holds                   {channel, segments: [{flightId, origin?, destination?, rbd, cabinCode?, seats}], ttlMinutes?}
    GET    /holds/{id}
    DELETE /holds/{id}              release the seats
    POST   /holds/{id}/confirm      {passengers: [{name, type}], fares: [{ADT, CHD?, INF?}] per segment, ticketTimeLimit?} → the booking
    GET    /bookings/{pnr}
    POST   /bookings/{pnr}/tickets  issue tickets (before the ticketing time limit)
    POST   /bookings/{pnr}/cancel   {reason?}
    PUT    /bookings/{pnr}/ticket-time-limit   {ticketTimeLimit}  move the time limit (future, not after departure)

Seat and flight-state problems are 409, malformed requests 400.
"""

from collections import defaultdict
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.crud import Conflict, Errors
from app.deps import Config, Db, Now
from app.errors import ApiError
from app.models import Booking, DatedFlight, Flight, Passenger, SeatHold
from app.reservations import service
from app.schemas import ApiModel

ENTITY = "booking"


class HoldIn(ApiModel):
    channel: Any = None
    segments: Any = None
    ttl_minutes: Any = None


class HoldSegment(ApiModel):
    flight_id: str
    flight_number: str
    date: date
    origin: str
    destination: str
    cabin_code: str
    rbd: str
    seats: int


class HoldOut(ApiModel):
    id: str
    channel: str
    #: active | expired | released | confirmed
    status: str
    created_at: datetime
    created_by: str
    expires_at: datetime
    segments: list[HoldSegment]
    booking_pnr: str | None


class ConfirmIn(ApiModel):
    passengers: Any = None
    fares: Any = None
    #: Optional: the seller's own time limit instead of the one from RBDs Setup.
    ticket_time_limit: Any = None


class CancelIn(ApiModel):
    reason: Any = None


class TimeLimitIn(ApiModel):
    ticket_time_limit: Any = None


class BookingSegment(ApiModel):
    flight_id: str
    flight_number: str
    date: date
    origin: str
    destination: str
    departure_at: datetime
    cabin_code: str
    rbd: str


class BookingPassenger(ApiModel):
    name: str
    type: str
    fare: Decimal
    #: One ticket number per flight coupon, once ticketed.
    tickets: list[str]


class BookingOut(ApiModel):
    pnr: str
    channel: str
    #: booked | ticketed | cancelled
    status: str
    created_at: datetime
    created_by: str | None
    ticket_time_limit: datetime | None
    cancelled_at: datetime | None
    cancel_reason: str | None
    currency: str
    total_fare: Decimal
    segments: list[BookingSegment]
    passengers: list[BookingPassenger]


def _raise(errors: Errors) -> None:
    if errors:
        raise ApiError(409 if any(isinstance(m, Conflict) for m in errors.values()) else 400, "Validation failed", errors)


def hold_view(db: Session, h: SeatHold, now: datetime) -> HoldOut:
    pnr = db.get(Booking, h.booking_id).pnr if h.booking_id else None
    return HoldOut(id=h.id, channel=h.channel, status=service.hold_status(h, now), created_at=h.created_at, created_by=h.created_by, expires_at=h.expires_at, segments=h.segments, booking_pnr=pnr)


def booking_view(db: Session, b: Booking, now: datetime) -> BookingOut:
    rows = db.execute(
        select(Passenger, Flight, DatedFlight).join(Flight, Flight.id == Passenger.flight_id).outerjoin(DatedFlight, DatedFlight.id == Flight.dated_flight_id)
        .where(Passenger.booking_id == b.id).order_by(Flight.std, Passenger.id)
    ).all()
    by_flight: dict[Any, list] = defaultdict(list)
    for p, f, df in rows:
        by_flight[df.id if df else f"leg-{f.id}"].append((p, f, df))
    segments = []
    for items in by_flight.values():
        legs = sorted({f.id: f for _, f, _ in items}.values(), key=lambda f: f.leg_index)
        p0, _, df = items[0]
        segments.append(BookingSegment(
            flight_id=df.code if df else legs[0].flight_number, flight_number=legs[0].flight_number, date=df.date if df else legs[0].flight_date,
            origin=legs[0].route.origin, destination=legs[-1].route.destination, departure_at=legs[0].std, cabin_code=p0.cabin_code, rbd=p0.rbd,
        ))
    # A passenger appears once per leg: the n-th row with a given name and type on each leg is the same person.
    people: dict[tuple, dict] = {}
    seen: dict[tuple, int] = defaultdict(int)
    for p, f, _ in rows:
        key = (p.name, p.pax_type, f.id)
        n = seen[key]
        seen[key] += 1
        person = people.setdefault((p.name, p.pax_type, n), {"name": p.name, "type": p.pax_type, "fare": Decimal(0), "tickets": []})
        person["fare"] += p.fare_amount
        if p.ticket_number and p.ticketed_at and p.ticketed_at <= now:
            person["tickets"].append(p.ticket_number)
    cancelled_at, reason = b.cancelled_at if b.cancelled_at and b.cancelled_at <= now else None, b.cancel_reason
    unticketed = any(not (p.ticketed_at and p.ticketed_at <= now) for p, _, _ in rows)
    if cancelled_at is None and unticketed and b.ticket_time_limit and b.ticket_time_limit < now:
        # Not swept yet: it lapsed at its time limit.
        cancelled_at, reason = b.ticket_time_limit, service.OVERDUE_REASON
    if cancelled_at is not None:
        status = "cancelled"
    else:
        status = "booked" if unticketed else "ticketed"
    return BookingOut(
        pnr=b.pnr, channel=b.channel, status=status, created_at=b.created_at, created_by=b.created_by, ticket_time_limit=b.ticket_time_limit,
        cancelled_at=cancelled_at, cancel_reason=reason if cancelled_at else None, currency=b.currency,
        total_fare=sum((x["fare"] for x in people.values()), Decimal(0)), segments=segments, passengers=list(people.values()),
    )


def _hold(db: Session, id_: str) -> SeatHold:
    h = db.get(SeatHold, id_.upper())
    if h is None:
        raise ApiError(404, "Hold not found")
    return h


def _booking(db: Session, pnr: str) -> Booking:
    b = db.scalar(select(Booking).where(Booking.pnr == pnr.upper()))
    if b is None:
        raise ApiError(404, "Booking not found")
    return b


def _time_limit(raw: Any, now: datetime, first_departure: datetime) -> datetime:
    """A requested ticketing time limit: in the future and not after the first departure (naive = UTC)."""
    try:
        t = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
    except ValueError:
        raise ApiError(400, "Validation failed", {"ticketTimeLimit": "Use a date and time like 2026-10-01T18:00:00Z"}) from None
    t = (t if t.tzinfo else t.replace(tzinfo=UTC)).astimezone(UTC).replace(microsecond=0)
    if t <= now:
        raise ApiError(400, "Validation failed", {"ticketTimeLimit": "The time limit must be in the future"})
    if t > first_departure:
        raise ApiError(400, "Validation failed", {"ticketTimeLimit": f"The time limit can't be after departure ({first_departure:%Y-%m-%d %H:%MZ})"})
    return t


def _sweep(db: Session, user: str, now: datetime) -> None:
    for b in service.cancel_overdue(db, now):
        log(db, ENTITY, b.pnr, f"PNR {b.pnr}", "status", f"Cancelled: {service.OVERDUE_REASON} ({b.ticket_time_limit:%Y-%m-%d %H:%MZ})", "System", now)


holds = APIRouter(prefix="/holds", tags=["Reservations"])
bookings = APIRouter(prefix="/bookings", tags=["Reservations"])
BY_ALIAS = {"response_model_by_alias": True}


@holds.post("", response_model=HoldOut, status_code=201, **BY_ALIAS)
def create_hold(db: Db, now: Now, user: User, body: HoldIn):
    """Set seats aside (default 15 minutes, at most 60). All segments are held, or none."""
    e: Errors = {}
    if body.channel not in service.CHANNELS:
        e["channel"] = f"Channel is one of {', '.join(service.CHANNELS)}"
    ttl = service.DEFAULT_HOLD_MINUTES if body.ttl_minutes is None else body.ttl_minutes
    if not (isinstance(ttl, int) and not isinstance(ttl, bool) and 1 <= ttl <= service.MAX_HOLD_MINUTES):
        e["ttlMinutes"] = f"Hold for 1–{service.MAX_HOLD_MINUTES} minutes"
    with service.selling(db):
        _sweep(db, user, now)
        segments, errors = service.resolve(db, body.segments, now)
        _raise(e | errors)
        hold = service.create_hold(db, body.channel, segments, ttl, user, now)
        db.commit()
    return hold_view(db, hold, now)


@holds.get("/{id_}", response_model=HoldOut, **BY_ALIAS)
def get_hold(db: Db, now: Now, id_: str):
    return hold_view(db, _hold(db, id_), now)


@holds.delete("/{id_}", status_code=204)
def release_hold(db: Db, now: Now, id_: str):
    h = _hold(db, id_)
    if h.status == "confirmed":
        raise ApiError(409, "This hold became a booking; cancel the booking instead")
    h.status = "released"
    db.commit()
    return Response(status_code=204)


@holds.post("/{id_}/confirm", response_model=BookingOut, status_code=201, **BY_ALIAS)
def confirm_hold(db: Db, now: Now, user: User, settings: Config, id_: str, body: ConfirmIn):
    """Turn a hold into a booking (PNR). Fares are per passenger type and segment; a multi-leg segment's fare
    is split over its legs by distance. The ticketing time limit comes from the RBDs' time limits."""
    with service.selling(db):
        h = _hold(db, id_)
        status = service.hold_status(h, now)
        if status != "active":
            raise ApiError(409, f"This hold is {status}")
        pax, e = service.check_passengers(body.passengers, [s["seats"] for s in h.segments])
        # Fares are checked once the passengers are right (which types need one depends on them).
        fares, fe = service.check_fares(body.fares, len(h.segments), {p["type"] for p in pax}) if not e else ([], {})
        _raise(e | fe)
        requested = None
        if body.ticket_time_limit is not None:
            first = min(db.get(Flight, hl.flight_id).std for hl in h.legs)
            requested = _time_limit(body.ticket_time_limit, now, first)
        booking = service.confirm(db, h, pax, fares, user, now, settings.currency)
        if requested:
            booking.ticket_time_limit = requested
        view = booking_view(db, booking, now)
        route = ", ".join(f"{s.flight_number} {s.date} {s.origin}-{s.destination} {s.rbd}" for s in view.segments)
        log(db, ENTITY, booking.pnr, f"PNR {booking.pnr}", "create", f"{len(pax)} passenger(s) on {route}, {view.currency} {view.total_fare:,.2f}; ticket by {booking.ticket_time_limit:%Y-%m-%d %H:%MZ} (hold {h.id}, {h.channel})", user, now)
        db.commit()
    return view


@bookings.get("/{pnr}", response_model=BookingOut, **BY_ALIAS)
def get_booking(db: Db, now: Now, pnr: str):
    return booking_view(db, _booking(db, pnr), now)


@bookings.post("/{pnr}/tickets", response_model=BookingOut, **BY_ALIAS)
def ticket(db: Db, now: Now, user: User, pnr: str):
    with service.selling(db):
        _sweep(db, user, now)
        b = _booking(db, pnr)
        if b.cancelled_at is not None and b.cancelled_at <= now:
            db.commit()
            raise ApiError(409, f"PNR {b.pnr} is cancelled" + (f" ({b.cancel_reason})" if b.cancel_reason else ""))
        issued = service.issue_tickets(db, b, now)
        if issued:
            log(db, ENTITY, b.pnr, f"PNR {b.pnr}", "update", f"Issued {issued} ticket coupon(s)", user, now)
        db.commit()
    return booking_view(db, b, now)


@bookings.post("/{pnr}/cancel", response_model=BookingOut, **BY_ALIAS)
def cancel(db: Db, now: Now, user: User, pnr: str, body: CancelIn):
    """Cancel before any flight has departed; the seats return to sale and issued tickets are voided."""
    b = _booking(db, pnr)
    if b.cancelled_at is not None and b.cancelled_at <= now:
        raise ApiError(409, f"PNR {b.pnr} is already cancelled")
    first = db.scalar(select(Flight.std).join(Passenger, Passenger.flight_id == Flight.id).where(Passenger.booking_id == b.id).order_by(Flight.std).limit(1))
    if first is not None and first <= now:
        raise ApiError(409, f"PNR {b.pnr} has already flown or is departing")
    reason = str(body.reason).strip()[:200] if isinstance(body.reason, str) and body.reason.strip() else None
    b.cancelled_at, b.cancel_reason = now, reason
    log(db, ENTITY, b.pnr, f"PNR {b.pnr}", "status", "Cancelled" + (f": {reason}" if reason else ""), user, now)
    db.commit()
    return booking_view(db, b, now)


@bookings.put("/{pnr}/ticket-time-limit", response_model=BookingOut, **BY_ALIAS)
def set_ticket_time_limit(db: Db, now: Now, user: User, pnr: str, body: TimeLimitIn):
    """Move the ticketing time limit of a booking that isn't ticketed yet: later than now, and not after its first departure."""
    with service.selling(db):
        _sweep(db, user, now)
        b = _booking(db, pnr)
        if b.cancelled_at is not None and b.cancelled_at <= now:
            db.commit()
            raise ApiError(409, f"PNR {b.pnr} is cancelled" + (f" ({b.cancel_reason})" if b.cancel_reason else ""))
        view = booking_view(db, b, now)
        if view.status == "ticketed":
            raise ApiError(409, f"PNR {b.pnr} is already ticketed")
        new = _time_limit(body.ticket_time_limit, now, min(s.departure_at for s in view.segments))
        old = b.ticket_time_limit
        if old != new:
            b.ticket_time_limit = new
            log(db, ENTITY, b.pnr, f"PNR {b.pnr}", "update", f"Ticketing time limit: {old:%Y-%m-%d %H:%MZ} → {new:%Y-%m-%d %H:%MZ}" if old else f"Ticketing time limit: {new:%Y-%m-%d %H:%MZ}", user, now)
        db.commit()
    return booking_view(db, b, now)
