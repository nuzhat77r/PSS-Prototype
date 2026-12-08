"""Sales: counted by booking date (when the sale happened)."""

from datetime import datetime
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.dates import DayRange
from app.models import AncillarySale, Booking, Passenger
from app.schemas import SALES_CHANNELS, DateRange, SalesByChannel, SalesSummary
from app.services.common import active_booking, money, pct_change, seat_passenger


def _seats_sold(db: Session, rng: DayRange, tz: ZoneInfo, now: datetime) -> int:
    """Seats on bookings made in the range that are still active."""
    lo, hi = rng.utc_bounds(tz)
    q = (
        select(func.count(Passenger.id))
        .join(Booking, Booking.id == Passenger.booking_id)
        .where(Booking.created_at >= lo, Booking.created_at < hi, active_booking(now), seat_passenger)
    )
    return db.scalar(q) or 0


def sales_summary(db: Session, rng: DayRange, tz: ZoneInfo, now: datetime) -> SalesSummary:
    lo, hi = rng.utc_bounds(tz)
    in_range = (Booking.created_at >= lo) & (Booking.created_at < hi) & (Booking.created_at <= now)
    bookings = db.scalar(select(func.count(Booking.id)).where(in_range)) or 0
    tickets = db.scalar(select(func.count(Passenger.id)).where(Passenger.ticketed_at >= lo, Passenger.ticketed_at < hi, Passenger.ticketed_at <= now)) or 0
    cancellations = db.scalar(select(func.count(Booking.id)).where(Booking.cancelled_at >= lo, Booking.cancelled_at < hi, Booking.cancelled_at <= now)) or 0
    seats = _seats_sold(db, rng, tz, now)
    before = _seats_sold(db, rng.previous(), tz, now)
    return SalesSummary(
        range=DateRange(from_=rng.start, to=rng.end),
        bookings=bookings,
        seats_sold=seats,
        tickets_issued=tickets,
        cancellations=cancellations,
        seats_sold_change_pct=pct_change(seats, before),
    )


def sales_by_channel(db: Session, rng: DayRange, tz: ZoneInfo, now: datetime) -> list[SalesByChannel]:
    """Seats and revenue (fares + ancillaries) of active bookings made in the range, per channel.

    Every channel is returned, busiest first by revenue.
    """
    lo, hi = rng.utc_bounds(tz)
    made_in_range = (Booking.created_at >= lo) & (Booking.created_at < hi) & active_booking(now)
    fares = db.execute(
        select(Booking.channel, func.count(Passenger.id).filter(seat_passenger), func.sum(Passenger.fare_amount))
        .join(Passenger, Passenger.booking_id == Booking.id)
        .where(made_in_range)
        .group_by(Booking.channel)
    ).all()
    extras = dict(
        db.execute(
            select(Booking.channel, func.sum(AncillarySale.amount))
            .join(Passenger, Passenger.booking_id == Booking.id)
            .join(AncillarySale, AncillarySale.passenger_id == Passenger.id)
            .where(made_in_range, AncillarySale.sold_at <= now)
            .group_by(Booking.channel)
        ).all()
    )
    by_channel = {c: (seats or 0, money(fare) + money(extras.get(c))) for c, seats, fare in fares}
    rows = [SalesByChannel(channel=c, seats_sold=by_channel.get(c, (0, 0.0))[0], revenue=round(by_channel.get(c, (0, 0.0))[1], 2)) for c in SALES_CHANNELS]
    return sorted(rows, key=lambda r: (-r.revenue, r.channel))
