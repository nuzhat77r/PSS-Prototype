"""Departure control: live flight status and passenger progress for one local day."""

from datetime import date, datetime, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models import Booking, Flight, Passenger
from app.schemas import DcsFlight, DcsFlightStatus, DcsSummary
from app.services.common import active_booking, pct, seat_passenger

#: A departure more than this late counts as delayed (the usual on-time threshold).
ON_TIME_MARGIN = timedelta(minutes=15)


def flight_status(f: Flight, now: datetime) -> DcsFlightStatus:
    if f.cancelled:
        return "CANCELLED"
    if f.actual_departure_at is not None and f.actual_departure_at <= now:
        return "DEPARTED"
    minutes_to_std = (f.std - now).total_seconds() / 60
    planned = f.estimated_departure_at or f.std
    # A known delay shows once the flight is in its check-in window; any flight still on the ground past STD is late.
    announced = planned > f.std + ON_TIME_MARGIN and minutes_to_std <= f.check_in_opens_min
    if announced or now > f.std + ON_TIME_MARGIN:
        return "DELAYED"
    if minutes_to_std <= f.boarding_starts_min:
        return "BOARDING"
    if minutes_to_std <= f.check_in_closes_min:
        return "CHECK_IN_CLOSED"
    if minutes_to_std <= f.check_in_opens_min:
        return "CHECK_IN_OPEN"
    return "SCHEDULED"


def _rows(db: Session, day: date, now: datetime) -> list[tuple[Flight, DcsFlight]]:
    flights = db.scalars(select(Flight).where(Flight.flight_date == day).order_by(Flight.std, Flight.flight_number)).all()
    counts = {
        fid: (booked or 0, checked or 0, boarded or 0)
        for fid, booked, checked, boarded in db.execute(
            select(
                Passenger.flight_id,
                func.count(Passenger.id),
                func.sum(case((Passenger.checked_in_at <= now, 1), else_=0)),
                func.sum(case((Passenger.boarded_at <= now, 1), else_=0)),
            )
            .join(Booking, Booking.id == Passenger.booking_id)
            .where(Passenger.flight_id.in_([f.id for f in flights]), active_booking(now), seat_passenger)
            .group_by(Passenger.flight_id)
        ).all()
    }
    out = []
    for f in flights:
        status = flight_status(f, now)
        booked, checked, boarded = counts.get(f.id, (0, 0, 0))
        out.append((
            f,
            DcsFlight(
                flight_number=f.flight_number,
                origin=f.route.origin,
                destination=f.route.destination,
                std=f.std,
                aircraft_reg=f.aircraft_reg,
                # The gate is announced when check-in opens.
                gate=f.gate if status not in ("SCHEDULED", "CANCELLED") else None,
                status=status,
                pax_booked=booked,
                pax_checked_in=checked,
                pax_boarded=boarded,
                capacity=f.capacity,
            ),
        ))
    return out


def dcs_flights(db: Session, day: date, now: datetime) -> list[DcsFlight]:
    return [row for _, row in _rows(db, day, now)]


def dcs_summary(db: Session, day: date, now: datetime) -> DcsSummary:
    rows = [(f, row) for f, row in _rows(db, day, now) if row.status != "CANCELLED"]
    operating = [row for _, row in rows]
    departed = [f for f, row in rows if row.status == "DEPARTED"]
    on_time = [f for f in departed if f.actual_departure_at <= f.std + ON_TIME_MARGIN]
    booked = sum(f.pax_booked for f in operating)
    checked = sum(f.pax_checked_in for f in operating)
    return DcsSummary(
        date=day,
        flights_scheduled=len(operating),
        flights_open_for_check_in=sum(1 for f in operating if f.status == "CHECK_IN_OPEN"),
        pax_booked=booked,
        pax_checked_in=checked,
        pax_boarded=sum(f.pax_boarded for f in operating),
        check_in_rate_pct=pct(checked, booked),
        # Nothing departed yet → nothing late yet.
        on_time_performance_pct=pct(len(on_time), len(departed)) if departed else 100.0,
    )
