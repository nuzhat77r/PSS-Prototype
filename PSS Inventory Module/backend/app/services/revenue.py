"""Revenue: counted by departure date, so it lines up with capacity, load factor and RASK."""

from collections import Counter
from dataclasses import dataclass
from datetime import date, datetime
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.dates import DayRange, local_date_of
from app.models import AncillarySale, Booking, Flight, Passenger, Route
from app.schemas import DateRange, RevenueSummary, RevenueTrendPoint, RouteRevenue
from app.services.common import active_booking, money, pct, pct_change, seat_passenger


def _flights_in(rng: DayRange):
    return (Flight.flight_date >= rng.start) & (Flight.flight_date <= rng.end) & (Flight.cancelled.is_(False))


@dataclass
class _Totals:
    passenger: float = 0.0
    ancillary: float = 0.0
    ask: float = 0.0

    @property
    def total(self) -> float:
        return round(self.passenger + self.ancillary, 2)


def _grouped(db: Session, q, key) -> dict:
    """Runs a SUM query per `key`, or once overall (under key None) when `key` is None."""
    if key is None:
        return {None: money(db.scalar(q))}
    # Columns come back as (sum, key).
    return {k: money(total) for total, k in db.execute(q.add_columns(key).group_by(key)).all()}


def _fares_by(db: Session, key, rng: DayRange, now: datetime) -> dict:
    q = (
        select(func.sum(Passenger.fare_amount))
        .join(Flight, Flight.id == Passenger.flight_id)
        .join(Booking, Booking.id == Passenger.booking_id)
        .where(_flights_in(rng), active_booking(now))
    )
    return _grouped(db, q, key)


def _ancillaries_by(db: Session, key, rng: DayRange, now: datetime) -> dict:
    q = (
        select(func.sum(AncillarySale.amount))
        .join(Passenger, Passenger.id == AncillarySale.passenger_id)
        .join(Flight, Flight.id == Passenger.flight_id)
        .join(Booking, Booking.id == Passenger.booking_id)
        .where(_flights_in(rng), active_booking(now), AncillarySale.sold_at <= now)
    )
    return _grouped(db, q, key)


def _totals(db: Session, rng: DayRange, now: datetime) -> _Totals:
    ask = db.scalar(select(func.sum(Flight.capacity * Route.distance_km)).join(Route, Route.id == Flight.route_id).where(_flights_in(rng))) or 0
    return _Totals(passenger=_fares_by(db, None, rng, now)[None], ancillary=_ancillaries_by(db, None, rng, now)[None], ask=float(ask))


def revenue_summary(db: Session, rng: DayRange, currency: str, now: datetime) -> RevenueSummary:
    cur = _totals(db, rng, now)
    before = _totals(db, rng.previous(), now)
    return RevenueSummary(
        range=DateRange(from_=rng.start, to=rng.end),
        currency=currency,
        total_revenue=cur.total,
        passenger_revenue=round(cur.passenger, 2),
        ancillary_revenue=round(cur.ancillary, 2),
        # Revenue per available seat-kilometre.
        rask=round(cur.total / cur.ask, 2) if cur.ask else 0.0,
        total_revenue_change_pct=pct_change(cur.total, before.total),
    )


def revenue_trend(db: Session, rng: DayRange, tz: ZoneInfo, now: datetime) -> list[RevenueTrendPoint]:
    """One point per day: revenue of flights departing that day, and bookings made that day."""
    fares = _fares_by(db, Flight.flight_date, rng, now)
    extras = _ancillaries_by(db, Flight.flight_date, rng, now)
    lo, hi = rng.utc_bounds(tz)
    made = db.scalars(select(Booking.created_at).where(Booking.created_at >= lo, Booking.created_at < hi, Booking.created_at <= now)).all()
    per_day: Counter[date] = Counter(local_date_of(ts, tz) for ts in made)
    return [RevenueTrendPoint(date=d, revenue=round(fares.get(d, 0.0) + extras.get(d, 0.0), 2), bookings=per_day.get(d, 0)) for d in rng.each_day()]


def revenue_by_route(db: Session, rng: DayRange, now: datetime) -> list[RouteRevenue]:
    """Routes flown in the range, most revenue first."""
    flights = db.execute(
        select(Route, func.count(Flight.id), func.sum(Flight.capacity)).join(Flight, Flight.route_id == Route.id).where(_flights_in(rng)).group_by(Route.id)
    ).all()
    seats = dict(
        db.execute(
            select(Flight.route_id, func.count(Passenger.id))
            .join(Flight, Flight.id == Passenger.flight_id)
            .join(Booking, Booking.id == Passenger.booking_id)
            .where(_flights_in(rng), active_booking(now), seat_passenger)
            .group_by(Flight.route_id)
        ).all()
    )
    fares = _fares_by(db, Flight.route_id, rng, now)
    extras = _ancillaries_by(db, Flight.route_id, rng, now)
    rows = [
        RouteRevenue(
            route=r.code,
            origin=r.origin,
            destination=r.destination,
            flights=n,
            capacity=cap or 0,
            seats_sold=seats.get(r.id, 0),
            load_factor_pct=pct(seats.get(r.id, 0), cap or 0),
            revenue=round(fares.get(r.id, 0.0) + extras.get(r.id, 0.0), 2),
        )
        for r, n, cap in flights
    ]
    return sorted(rows, key=lambda x: (-x.revenue, x.route))
