"""Seat holds: seats set aside on flights for a short time while a booking is completed.

A hold's seats count against RBD availability until it expires, is released, or is confirmed into a
booking (whose passengers then take the seats). Expired holds are simply ignored; nothing needs to
clean them up.
"""

from datetime import datetime

from sqlalchemy import JSON, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, UTCDateTime


class SeatHold(Base):
    __tablename__ = "seat_holds"
    __table_args__ = (Index("ix_seat_holds_expires", "expires_at"),)

    #: Random reference, e.g. "H7K2M9QXA".
    id: Mapped[str] = mapped_column(String(12), primary_key=True)
    #: BO | FO | AGENCY | GDS | WEB | MOBILE
    channel: Mapped[str] = mapped_column(String(8))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    created_by: Mapped[str] = mapped_column(String(80))
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime)
    #: active | released | confirmed (an active hold past expires_at is expired)
    status: Mapped[str] = mapped_column(String(10), default="active")
    booking_id: Mapped[int | None] = mapped_column(ForeignKey("bookings.id"))
    #: The segments as requested and resolved: [{flightId, origin, destination, cabinCode, rbd, seats}]
    segments: Mapped[list[dict]] = mapped_column(JSON)

    legs: Mapped[list["SeatHoldLeg"]] = relationship(back_populates="hold", cascade="all, delete-orphan")


class SeatHoldLeg(Base):
    """Seats a hold takes on one leg (a segment over a multi-leg flight has one row per leg)."""

    __tablename__ = "seat_hold_legs"
    __table_args__ = (Index("ix_seat_hold_legs_flight", "flight_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    hold_id: Mapped[str] = mapped_column(ForeignKey("seat_holds.id"))
    segment_index: Mapped[int] = mapped_column(Integer)
    flight_id: Mapped[int] = mapped_column(ForeignKey("flights.id"))
    cabin_code: Mapped[str] = mapped_column(String(1))
    rbd: Mapped[str] = mapped_column(String(1))
    seats: Mapped[int] = mapped_column(Integer)

    hold: Mapped[SeatHold] = relationship(back_populates="legs")
