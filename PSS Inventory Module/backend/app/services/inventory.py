"""Inventory KPIs for the local day."""

from datetime import date, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Aircraft, Booking, Flight, Passenger
from app.schemas import InventoryKpis
from app.services.common import active_booking, pct, seat_passenger

#: A route is flagged when today's flights on it are more than this full.
LOW_INVENTORY_LOAD_PCT = 90.0


def inventory_kpis(db: Session, day: date, now: datetime) -> InventoryKpis:
    today = (Flight.flight_date == day) & Flight.cancelled.is_(False)
    capacity_by_route = dict(db.execute(select(Flight.route_id, func.sum(Flight.capacity)).where(today).group_by(Flight.route_id)).all())
    booked_by_route = dict(
        db.execute(
            select(Flight.route_id, func.count(Passenger.id))
            .join(Flight, Flight.id == Passenger.flight_id)
            .join(Booking, Booking.id == Passenger.booking_id)
            .where(today, active_booking(now), seat_passenger)
            .group_by(Flight.route_id)
        ).all()
    )
    capacity = sum(capacity_by_route.values())
    booked = sum(booked_by_route.values())
    return InventoryKpis(
        total_inventory_seats=capacity,
        active_flights=db.scalar(select(func.count(Flight.id)).where(today)) or 0,
        capacity_usage_pct=pct(booked, capacity),
        # Serviceable aircraft in the fleet.
        aircraft_available=db.scalar(select(func.count()).select_from(Aircraft).where(Aircraft.status == "active")) or 0,
        low_inventory_alerts=sum(1 for r, cap in capacity_by_route.items() if pct(booked_by_route.get(r, 0), cap) > LOW_INVENTORY_LOAD_PCT),
    )
