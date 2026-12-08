"""Flight List passenger screens: per-passenger manifest details, the PNRGOV message log and the per-flight seat-map state.

`flight_passenger_info` extends `passengers` (one row per passenger on a flight leg) with what the Passenger List shows
and the booking itself doesn't carry (title, passport, weight, baggage allowance, issuing agency, SSR...). Rows are
created the first time a flight's manifest is read, so passengers created later by Sales need no extra step.
"""

from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime


class FlightPassengerInfo(Base):
    __tablename__ = "flight_passenger_info"

    passenger_id: Mapped[int] = mapped_column(ForeignKey("passengers.id"), primary_key=True)
    #: Guards against a re-seeded database re-using passenger ids: the row is rebuilt when these no longer match.
    pnr: Mapped[str] = mapped_column(String(6))
    name: Mapped[str] = mapped_column(String(60), default="")
    title: Mapped[str] = mapped_column(String(6), default="")
    #: M | F
    gender: Mapped[str] = mapped_column(String(1), default="M")
    dob: Mapped[date | None] = mapped_column(Date)
    passport: Mapped[str] = mapped_column(String(20), default="")
    weight_kg: Mapped[int] = mapped_column(Integer, default=75)
    #: Fare class text, e.g. "KCAN6M" (the RBD is on the passenger).
    fare_class: Mapped[str] = mapped_column(String(12), default="")
    web_class: Mapped[str] = mapped_column(String(20), default="")
    baggage_allowance: Mapped[str] = mapped_column(String(10), default="30Kg")
    issuing_agency: Mapped[str] = mapped_column(String(80), default="")
    #: Outbound | Inbound
    direction: Mapped[str] = mapped_column(String(8), default="Outbound")
    #: One SSR code carried by the passenger ("" = none).
    ssr_code: Mapped[str] = mapped_column(String(4), default="")
    contact: Mapped[str] = mapped_column(String(80), default="")
    gds_locator: Mapped[str] = mapped_column(String(6), default="")
    #: "" | wl | pnrmod | gdsmod | partner | noshow: coupon state flags the coupon-status filter uses.
    flag: Mapped[str] = mapped_column(String(10), default="")
    #: "" | staff | twoseats | stretcher | hajj | um | child5 | infantseat: passenger sub-type for the passenger-type filter.
    ptag: Mapped[str] = mapped_column(String(12), default="")
    connection_text: Mapped[str] = mapped_column(String(80), default="")
    invalid_connection: Mapped[bool] = mapped_column(Boolean, default=False)


class PnrgovMessage(Base):
    """Every PNRGOV message generated for a flight (the send log)."""

    __tablename__ = "pnrgov_messages"
    __table_args__ = (Index("ix_pnrgov_flight", "flight_code"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_code: Mapped[str] = mapped_column(String(20))
    leg_index: Mapped[int] = mapped_column(Integer, default=0)
    #: "{flight}|{ORG}-{DST}|{cc}|{H-rule}", stable per row of the PNRGov table.
    item_id: Mapped[str] = mapped_column(String(60))
    message_type: Mapped[str] = mapped_column(String(40))
    country_code: Mapped[str] = mapped_column(String(2))
    country: Mapped[str] = mapped_column(String(40))
    origin: Mapped[str] = mapped_column(String(3))
    destination: Mapped[str] = mapped_column(String(3))
    #: dd/mm/yyyy HH:MM:SS local departure of the leg
    departs_local: Mapped[str] = mapped_column(String(20))
    #: Sent | Not sent
    status: Mapped[str] = mapped_column(String(10))
    error: Mapped[str | None] = mapped_column(Text)
    raw: Mapped[str] = mapped_column(Text)
    segment_count: Mapped[int] = mapped_column(Integer, default=0)
    record_count: Mapped[int] = mapped_column(Integer, default=0)
    passenger_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    created_by: Mapped[str] = mapped_column(String(80))


class FlightSeatState(Base):
    """The committed seat-map state of one flight leg: seat assignments, blocked seats, release rules, restrictions."""

    __tablename__ = "flight_seat_states"

    flight_code: Mapped[str] = mapped_column(String(20), primary_key=True)
    leg_index: Mapped[int] = mapped_column(Integer, primary_key=True, default=0)
    #: {assign: {passengerId: seat|null}, blocked: [seat], reasons: {seat: code}, auto: [rule], rules: {minor, assist, chars}}
    data: Mapped[dict] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime)
    updated_by: Mapped[str] = mapped_column(String(80))
