from datetime import datetime
from decimal import Decimal

from sqlalchemy import ColumnElement, and_, or_

from app.models import Booking, Passenger


def active_booking(now: datetime) -> ColumnElement[bool]:
    """A booking that exists at `now` and hasn't been cancelled by then."""
    return and_(Booking.created_at <= now, or_(Booking.cancelled_at.is_(None), Booking.cancelled_at > now))


#: Passengers that occupy a seat (infants travel on a lap).
seat_passenger: ColumnElement[bool] = Passenger.pax_type != "INF"


def pct(part: float, whole: float) -> float:
    return round(part / whole * 100, 1) if whole else 0.0


def pct_change(current: float, previous: float) -> float:
    return round((current - previous) / previous * 100, 1) if previous else 0.0


def money(value: Decimal | float | int | None) -> float:
    return round(float(value or 0), 2)
