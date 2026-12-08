"""Keeps a schedule's dated flights and legs in step with the schedule.

Every operating day gets a DatedFlight with one Flight row per leg. Per-date overrides (aircraft swap,
retimes, sales, lock, cancellation) live on the DatedFlight and survive schedule edits. A schedule
change that would remove booked flights, or change the airports of booked flights, is refused.
"""

import hashlib
from collections import defaultdict
from datetime import date, datetime, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.flights.timing import chain_timings, great_circle_km, operating_dates, to_utc
from app.models import AncillarySale, Aircraft, Airport, Booking, CityPair, DatedFlight, DcsAirport, Flight, FlightSchedule, Passenger, Route, SeatHold, SeatHoldLeg

#: Reference distances (km) for routes whose airports have no coordinates or city pair.
REFERENCE_KM = {
    frozenset(p): km
    for p, km in (
        (("DAC", "CXB"), 296), (("DAC", "SPD"), 288), (("DAC", "BZL"), 117), (("DAC", "RJH"), 205), (("DAC", "JSR"), 164), (("DAC", "ZYL"), 196),
        (("DAC", "CGP"), 215), (("CGP", "CXB"), 118), (("CGP", "JSR"), 336), (("DAC", "CCU"), 245), (("DAC", "KUL"), 2590), (("DAC", "DOH"), 4110),
        (("DAC", "MCT"), 3300), (("DAC", "DXB"), 3550), (("CGP", "AUH"), 4270), (("CGP", "DOH"), 4250),
    )
}

#: Check-in/boarding windows when the origin has no DCS configuration (minutes before departure).
DEFAULT_WINDOWS = (180, 45, 40)


def flight_code(flight_number: str, day: date) -> str:
    return f"{flight_number}-{day.isoformat()}"


def route_for(db: Session, origin: str, destination: str) -> Route:
    route = db.scalar(select(Route).where(Route.origin == origin, Route.destination == destination))
    if route:
        return route
    pair = db.scalar(select(CityPair).where(CityPair.connection.is_(None), ((CityPair.origin == origin) & (CityPair.destination == destination)) | ((CityPair.origin == destination) & (CityPair.destination == origin))))
    km = pair.distance_km if pair else None
    if km is None:
        airports = {a.iata_code: a for a in db.scalars(select(Airport).where(Airport.iata_code.in_([origin, destination]))).all()}
        km = great_circle_km(airports.get(origin), airports.get(destination)) or REFERENCE_KM.get(frozenset((origin, destination)), 0)
    route = Route(origin=origin, destination=destination, distance_km=round(km))
    db.add(route)
    db.flush()
    return route


def _gate(code: str, leg: int, international: bool) -> str:
    n = int(hashlib.sha1(f"{code}|{leg}".encode()).hexdigest(), 16)
    return str(13 + n % 12 if international else 1 + n % 12)


class Context:
    """Lookups shared while generating many flights."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.airports = {a.iata_code: a for a in db.scalars(select(Airport)).all()}
        self.dcs = {d.airport_code: d for d in db.scalars(select(DcsAirport).where(DcsAirport.status == "active")).all()}
        self.seats = dict(db.execute(select(Aircraft.registration, Aircraft.total_seats)).all())
        self.routes: dict[tuple[str, str], Route] = {}

    def route(self, origin: str, destination: str) -> Route:
        key = (origin, destination)
        if key not in self.routes:
            self.routes[key] = route_for(self.db, origin, destination)
        return self.routes[key]

    def windows(self, origin: str) -> tuple[int, int, int]:
        d = self.dcs.get(origin)
        return (d.start_checkin_min, d.end_checkin_min, d.start_boarding_min) if d else DEFAULT_WINDOWS


def cabin_layout(ac: Aircraft | None) -> list[tuple[str, int]]:
    """(cabin, seats) as configured on the aircraft; a tail without cabins is all economy."""
    if ac is None:
        return [("Y", 0)]
    return [(c["cabinCode"], c["seats"]) for c in ac.cabins] if ac.cabins else [("Y", ac.total_seats)]


def has_cabin_layout(ac: Aircraft | None) -> bool:
    """A tail can carry passengers only once its cabins (with seats) are set in Aircraft Configuration."""
    return ac is not None and bool(ac.cabins) and sum(int(c.get("seats") or 0) for c in ac.cabins) > 0


def cabin_overflow(layout: list[tuple[str, int]], booked: dict[str, int]) -> list[str]:
    """Cabins whose bookings don't fit the layout, e.g. "Y 158 booked / 70 seats" (as the per-date swap reports)."""
    seats = dict(layout)
    return [f"{c} {n} booked / {seats.get(c, 0)} seats" for c, n in booked.items() if n > seats.get(c, 0)]


def retimed(leg: dict, times: dict | None) -> dict:
    """A leg with a date's own times. The times are complete: without `departureDayOffset` they depart on the
    flight date (retimes made before next-day departures existed), whatever the schedule's offset."""
    if not times:
        return leg
    out = leg | times
    if not times.get("departureDayOffset"):
        out.pop("departureDayOffset", None)
    return out


def effective_legs(schedule: FlightSchedule, df: DatedFlight) -> list[dict]:
    """The schedule's legs with this date's retimes applied."""
    return [retimed(leg, df.leg_times[i] if df.leg_times and i < len(df.leg_times) else None) for i, leg in enumerate(schedule.legs)]


def effective_aircraft(schedule: FlightSchedule, df: DatedFlight) -> str:
    return df.aircraft_registration or schedule.aircraft_registration


def not_operating(schedule: FlightSchedule, df: DatedFlight) -> bool:
    return df.status == "cancelled" or schedule.status != "active"


def build_legs(ctx: Context, schedule: FlightSchedule, df: DatedFlight) -> list[Flight]:
    """(Re)computes the leg rows of a dated flight, keeping existing rows (and their bookings) by index."""
    legs = effective_legs(schedule, df)
    reg = effective_aircraft(schedule, df)
    existing = {f.leg_index: f for f in df.legs}
    out = []
    for i, (leg, t) in enumerate(zip(legs, chain_timings(legs), strict=True)):
        origin, dest = ctx.airports.get(leg["origin"]), ctx.airports.get(leg["destination"])
        std = to_utc(df.date, t.departure_day * 1440 + t.departure_min, origin)
        sta = to_utc(df.date, t.arrival_day * 1440 + t.arrival_min, dest)
        international = (origin.country_code if origin else "BD") != (dest.country_code if dest else "BD")
        opens, closes, boarding = ctx.windows(leg["origin"])
        f = existing.get(i) or Flight(leg_index=i, gate=_gate(df.code, i, international))
        f.flight_number, f.route = df.flight_number, ctx.route(leg["origin"], leg["destination"])
        # Local departure date at the leg's origin (later legs can depart the next day).
        f.flight_date = df.date + timedelta(days=t.departure_day)
        f.std, f.sta, f.aircraft_reg, f.capacity = std, sta, reg, ctx.seats.get(reg, 0)
        f.cancelled = not_operating(schedule, df)
        f.check_in_opens_min, f.check_in_closes_min, f.boarding_starts_min = opens, closes, boarding
        out.append(f)
    return out


def _booked_counts(db: Session, dated_ids: list[int]) -> dict[int, int]:
    """Passengers on active bookings per dated flight."""
    if not dated_ids:
        return {}
    rows = db.execute(
        select(Flight.dated_flight_id, func.count(Passenger.id))
        .join(Passenger, Passenger.flight_id == Flight.id)
        .join(Booking, Booking.id == Passenger.booking_id)
        .where(Flight.dated_flight_id.in_(dated_ids), Booking.cancelled_at.is_(None))
        .group_by(Flight.dated_flight_id)
    ).all()
    return dict(rows)


def booked_by_cabin(db: Session, dated_ids: list[int]) -> dict[int, dict[str, int]]:
    """Seats (passengers other than infants) on active bookings per dated flight and cabin; a multi-leg
    flight counts its busiest leg in each cabin, as the Flight List does."""
    if not dated_ids:
        return {}
    rows = db.execute(
        select(Flight.dated_flight_id, Flight.id, Passenger.cabin_code, func.count(Passenger.id))
        .join(Passenger, Passenger.flight_id == Flight.id)
        .join(Booking, Booking.id == Passenger.booking_id)
        .where(Flight.dated_flight_id.in_(dated_ids), Booking.cancelled_at.is_(None), Passenger.pax_type != "INF")
        .group_by(Flight.dated_flight_id, Flight.id, Passenger.cabin_code)
    ).all()
    out: dict[int, dict[str, int]] = defaultdict(dict)
    for df_id, _leg, cabin, n in rows:
        out[df_id][cabin] = max(out[df_id].get(cabin, 0), n)
    return out


def _held_flights(db: Session, dated_ids: list[int], now: datetime | None) -> set[int]:
    """Dated flights with seats in an active (unexpired) seat hold."""
    if not dated_ids:
        return set()
    stmt = (
        select(Flight.dated_flight_id)
        .join(SeatHoldLeg, SeatHoldLeg.flight_id == Flight.id)
        .join(SeatHold, SeatHold.id == SeatHoldLeg.hold_id)
        .where(Flight.dated_flight_id.in_(dated_ids), SeatHold.status == "active")
    )
    if now is not None:
        stmt = stmt.where(SeatHold.expires_at > now)
    return set(db.scalars(stmt).all())


def _check_rename(db: Session, schedule: FlightSchedule, kept: list[DatedFlight], booked: dict[int, int], now: datetime | None) -> None:
    """A new flight number renames the dated flights (their codes too). Bookings and tickets name the flight,
    and seat holds keep its code, so a flight with either keeps its number."""
    renamed = sorted((df for df in kept if df.flight_number != schedule.flight_number), key=lambda df: df.date)
    if not renamed:
        return
    with_bookings = [df for df in renamed if booked.get(df.id)]
    if with_bookings:
        first = with_bookings[0]
        raise ApiError(409, f"{first.flight_number} {first.date} flight has bookings; a booked flight keeps its flight number. Transfer the passengers first, or start a new schedule for {schedule.flight_number}.")
    held = _held_flights(db, [df.id for df in renamed], now)
    if held:
        first = next(df for df in renamed if df.id in held)
        raise ApiError(409, f"{first.flight_number} {first.date} flight has seats on hold; release the holds (or let them expire) before changing the flight number.")


def _check_aircraft_fits(db: Session, schedule: FlightSchedule, kept: list[DatedFlight], now: datetime | None) -> None:
    """A new aircraft on the schedule must seat each future flight's bookings, cabin by cabin. Dates with their
    own aircraft swap keep that aircraft and aren't affected."""
    reg = schedule.aircraft_registration
    moving = [
        df for df in kept
        if not df.aircraft_registration and df.legs and df.legs[0].aircraft_reg != reg and (now is None or df.legs[0].std > now)
    ]
    if not moving:
        return
    layout = cabin_layout(db.scalar(select(Aircraft).where(Aircraft.registration == reg)))
    booked = booked_by_cabin(db, [df.id for df in moving])
    misfits = [(df, over) for df in sorted(moving, key=lambda x: x.date) if (over := cabin_overflow(layout, booked.get(df.id, {})))]
    if misfits:
        df, over = misfits[0]
        more = f" ({len(misfits)} flights in all)" if len(misfits) > 1 else ""
        raise ApiError(409, f"{reg} doesn’t fit current bookings on {df.flight_number} {df.date}: {', '.join(over)}{more}. Swap that date to another aircraft or transfer passengers first.")


def _drop(db: Session, flights: list[DatedFlight]) -> None:
    """Deletes dated flights with no active bookings, along with any cancelled bookings' passengers on them."""
    leg_ids = [f.id for df in flights for f in df.legs]
    if leg_ids:
        pax = select(Passenger.id).where(Passenger.flight_id.in_(leg_ids))
        db.execute(delete(AncillarySale).where(AncillarySale.passenger_id.in_(pax)))
        db.execute(delete(Passenger).where(Passenger.flight_id.in_(leg_ids)))
    for df in flights:
        db.delete(df)


def sync_schedule(db: Session, schedule: FlightSchedule, ctx: Context | None = None, *, route_changed_ok: bool = False, now: datetime | None = None) -> dict[str, int]:
    """Creates, updates and removes the schedule's dated flights. Raises 409 rather than dropping bookings,
    renaming booked or held flights, or moving bookings to an aircraft they don't fit. `now` limits the
    aircraft check to flights not yet departed and the hold check to unexpired holds (None: all of them)."""
    ctx = ctx or Context(db)
    wanted = set(operating_dates(schedule.start_date, schedule.end_date, schedule.operating_days))
    existing = {df.date: df for df in db.scalars(select(DatedFlight).where(DatedFlight.schedule_id == schedule.id)).unique().all()}
    removed = [df for d, df in existing.items() if d not in wanted]
    booked = _booked_counts(db, [df.id for df in existing.values()])
    stranded = sorted((df for df in removed if booked.get(df.id)), key=lambda df: df.date)
    if stranded:
        first = stranded[0]
        raise ApiError(409, f"{len(stranded)} flight{'s' if len(stranded) > 1 else ''} with bookings would be removed (first: {first.flight_number} {first.date}). Transfer the passengers or keep those dates.")
    airports = [(leg["origin"], leg["destination"]) for leg in schedule.legs]
    if not route_changed_ok:
        moved = [df for d, df in existing.items() if d in wanted and booked.get(df.id) and [(f.route.origin, f.route.destination) for f in df.legs] != airports]
        if moved:
            raise ApiError(409, f"{len(moved)} booked flight{'s' if len(moved) > 1 else ''} would change route (first: {moved[0].flight_number} {moved[0].date}). Transfer the passengers first.")
    kept = [df for d, df in existing.items() if d in wanted]
    _check_rename(db, schedule, kept, booked, now)
    _check_aircraft_fits(db, schedule, kept, now)
    _drop(db, removed)
    added = 0
    for d in sorted(wanted):
        df = existing.get(d)
        if df is None:
            df = DatedFlight(code=flight_code(schedule.flight_number, d), schedule_id=schedule.id, flight_number=schedule.flight_number, date=d, locked=False, status="scheduled")
            db.add(df)
            added += 1
        if df.flight_number != schedule.flight_number or df.code != flight_code(schedule.flight_number, d):
            # A renamed schedule renames its flights; the code follows the number.
            df.code = flight_code(schedule.flight_number, d)
        df.flight_number = schedule.flight_number
        # Retimes only fit the leg structure they were made for.
        if df.leg_times and len(df.leg_times) != len(schedule.legs):
            df.leg_times = None
        legs = build_legs(ctx, schedule, df)
        df.legs = legs
    db.flush()
    return {"added": added, "removed": len(removed), "total": len(wanted)}


def delete_schedule_flights(db: Session, schedule: FlightSchedule) -> str | None:
    """Refuses (with a message) when bookings exist; otherwise removes all the schedule's flights."""
    flights = db.scalars(select(DatedFlight).where(DatedFlight.schedule_id == schedule.id)).unique().all()
    booked = _booked_counts(db, [df.id for df in flights])
    if any(booked.values()):
        n = sum(1 for v in booked.values() if v)
        return f"{schedule.flight_number} has {n} flight{'s' if n > 1 else ''} with bookings; deactivate the schedule instead"
    _drop(db, list(flights))
    return None
