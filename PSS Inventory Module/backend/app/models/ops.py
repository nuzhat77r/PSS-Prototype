"""Operational data: flight schedules, the dated flights they generate (and their legs), bookings,
passengers and ancillary sales. The Flight List, DCS, Sales, Revenue and Inventory APIs all read these.

A schedule generates one DatedFlight per operating day; each dated flight has one Flight row per
leg (a departure). Timestamps are UTC. `Flight.flight_date` is the departure date in the departure airport's local time.
Check-in, boarding and departure events may be recorded ahead of time; queries only count
events whose timestamp is not in the future.
"""

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import JSON, Boolean, Date, ForeignKey, Index, Integer, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, UTCDateTime
from app.models.master import Aircraft, Audited

Money = Numeric(12, 2)


class Route(Base):
    """A nonstop segment flown, with its distance (for ASK/RASK)."""

    __tablename__ = "routes"
    __table_args__ = (UniqueConstraint("origin", "destination"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    origin: Mapped[str] = mapped_column(ForeignKey("airports.iata_code"))
    destination: Mapped[str] = mapped_column(ForeignKey("airports.iata_code"))
    distance_km: Mapped[int] = mapped_column(Integer)

    @property
    def code(self) -> str:
        return f"{self.origin}-{self.destination}"


class FlightSchedule(Audited, Base):
    """A flight number operated on some weekdays over a period, with one or more chained legs."""

    __tablename__ = "flight_schedules"
    __table_args__ = (Index("ix_schedules_number", "flight_number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_number: Mapped[str] = mapped_column(String(8))
    aircraft_registration: Mapped[str] = mapped_column(ForeignKey("aircraft.registration"))
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    #: ISO weekdays 1 (Mon) … 7 (Sun).
    operating_days: Mapped[list[int]] = mapped_column(JSON)
    #: [{origin, destination, departureTime, arrivalTime, arrivalDayOffset, departureTerminal, arrivalTerminal}]; local times.
    legs: Mapped[list[dict]] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(10))
    sales_open: Mapped[bool] = mapped_column(Boolean)
    web_checkin: Mapped[bool] = mapped_column(Boolean)
    published: Mapped[bool] = mapped_column(Boolean)
    excess_baggage: Mapped[dict] = mapped_column(JSON)
    connection_time_overrides: Mapped[dict] = mapped_column(JSON)
    traffic_restriction: Mapped[str] = mapped_column(String(25))
    ssr_limits: Mapped[list[dict]] = mapped_column(JSON)
    aircraft_change_rules: Mapped[dict] = mapped_column(JSON)
    comment: Mapped[dict] = mapped_column(JSON)
    #: Offer template applied to the schedule's flights (validated once offer templates are served here).
    offer_template_id: Mapped[int | None] = mapped_column(Integer)
    offer_options: Mapped[dict] = mapped_column(JSON)
    #: Flight Schedules filters / form: codeshare type ("" = none; marketing_block, marketing_free, operating_block,
    #: operating_free, wet_lease), SSIM publication status (missing | accepted | pending | rejected), partner flight ("UL 200").
    codeshare_type: Mapped[str] = mapped_column(String(20), default="", server_default="")
    ssim_status: Mapped[str] = mapped_column(String(10), default="missing", server_default="missing")
    partner_flight: Mapped[str] = mapped_column(String(12), default="", server_default="")
    #: "Display comment on" chips: back, front, extranet, passenger, pnr.
    display_comment_on: Mapped[list] = mapped_column(JSON, default=list, server_default="[]")
    #: [{passengerType, cabinCode, seats}] seats allocated by passenger type and cabin (Passenger Rules step).
    passenger_config: Mapped[list] = mapped_column(JSON, default=list, server_default="[]")
    #: [{category, product, cabin, price, active}] ancillary products switched on for the flight.
    ancillary_config: Mapped[list] = mapped_column(JSON, default=list, server_default="[]")
    #: Maximum connection time per kind (domDom, domIntl, intlDom, intlIntl); the minimum is connection_time_overrides.
    connection_time_max: Mapped[dict] = mapped_column(JSON, default=dict, server_default="{}")
    #: Offer template chosen per leg (same order as legs); offer_template_id is the one applied to the schedule.
    leg_offer_templates: Mapped[list] = mapped_column(JSON, default=list, server_default="[]")

    aircraft: Mapped[Aircraft] = relationship(lazy="joined")

    @property
    def aircraft_type(self) -> str:
        return self.aircraft.aircraft_type if self.aircraft else ""

    @property
    def flight_count(self) -> int:
        from app.flights.timing import count_flights

        return count_flights(self.start_date, self.end_date, self.operating_days)


class DatedFlight(Base):
    """One operating day of a schedule, with its per-date overrides. `code` is "BS101-2026-10-28"."""

    __tablename__ = "dated_flights"
    __table_args__ = (Index("ix_dated_flights_date", "date"), Index("ix_dated_flights_schedule", "schedule_id"))

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    schedule_id: Mapped[int] = mapped_column(ForeignKey("flight_schedules.id"))
    flight_number: Mapped[str] = mapped_column(String(8))
    #: Departure date of the first leg (local time at its origin).
    date: Mapped[date] = mapped_column(Date)
    #: Overrides for this date only (null = as scheduled).
    aircraft_registration: Mapped[str | None] = mapped_column(ForeignKey("aircraft.registration"))
    leg_times: Mapped[list[dict] | None] = mapped_column(JSON)
    sales_open: Mapped[bool | None] = mapped_column(Boolean)
    locked: Mapped[bool] = mapped_column(Boolean, default=False)
    #: scheduled | cancelled
    status: Mapped[str] = mapped_column(String(10), default="scheduled")
    #: Offer template last applied to this date by a background job, and the cabin capacities used
    #: (after "limit to aircraft capacity"). Null = no template applied.
    offer_template_id: Mapped[int | None] = mapped_column(Integer)
    offer_capacities: Mapped[dict | None] = mapped_column(JSON)
    #: Availability Tracking: offer typed in for single RBDs of this date, {rbdCode: authorized seats}. Null = as the template says.
    rbd_offer_overrides: Mapped[dict | None] = mapped_column(JSON)
    #: Flight List edit (this date only; null = as the schedule says): web check-in, "display comment on" chips and the GDS comments.
    web_checkin: Mapped[bool | None] = mapped_column(Boolean)
    display_comment_on: Mapped[list | None] = mapped_column(JSON)
    gds_publication_comment: Mapped[str | None] = mapped_column(String(250))
    gds_booking_comment: Mapped[str | None] = mapped_column(String(250))
    #: Flight List "Inventory Status": AS (flight open) | CN (flight not operating) | CC (FC:WL closed).
    inventory_status: Mapped[str] = mapped_column(String(2), default="AS", server_default="AS")

    schedule: Mapped[FlightSchedule] = relationship(lazy="joined")
    legs: Mapped[list["Flight"]] = relationship(order_by="Flight.leg_index", back_populates="dated_flight", cascade="all, delete-orphan")


class Flight(Base):
    """One leg (departure) of a dated flight. The DCS, Revenue and Inventory figures work per leg."""

    __tablename__ = "flights"
    __table_args__ = (UniqueConstraint("dated_flight_id", "leg_index"), Index("ix_flights_date", "flight_date"))

    id: Mapped[int] = mapped_column(primary_key=True)
    #: Null only for ad-hoc flights without a schedule.
    dated_flight_id: Mapped[int | None] = mapped_column(ForeignKey("dated_flights.id"))
    leg_index: Mapped[int] = mapped_column(Integer, default=0)
    flight_number: Mapped[str] = mapped_column(String(8))
    flight_date: Mapped[date] = mapped_column(Date)
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id"))
    std: Mapped[datetime] = mapped_column(UTCDateTime)
    sta: Mapped[datetime] = mapped_column(UTCDateTime)
    aircraft_reg: Mapped[str] = mapped_column(ForeignKey("aircraft.registration"))
    capacity: Mapped[int] = mapped_column(Integer)
    gate: Mapped[str | None] = mapped_column(String(5))
    cancelled: Mapped[bool] = mapped_column(Boolean, default=False)
    #: The expected departure when a delay has been announced (null = on schedule). Shown once check-in opens.
    estimated_departure_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    actual_departure_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    #: Minutes before STD: check-in opens / closes, boarding starts (from the origin's DCS configuration).
    check_in_opens_min: Mapped[int] = mapped_column(Integer, default=180)
    check_in_closes_min: Mapped[int] = mapped_column(Integer, default=45)
    boarding_starts_min: Mapped[int] = mapped_column(Integer, default=40)

    route: Mapped[Route] = relationship(lazy="joined")
    dated_flight: Mapped[DatedFlight | None] = relationship(back_populates="legs")


class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (Index("ix_bookings_created", "created_at"), Index("ix_bookings_cancelled", "cancelled_at"), Index("ix_bookings_ttl", "ticket_time_limit"))

    id: Mapped[int] = mapped_column(primary_key=True)
    pnr: Mapped[str] = mapped_column(String(6), unique=True)
    #: BO | FO | AGENCY | GDS | WEB | MOBILE
    channel: Mapped[str] = mapped_column(String(8))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    cancelled_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    currency: Mapped[str] = mapped_column(String(3))
    #: Bookings made through the reservations API: who made it, the ticketing deadline from the RBDs'
    #: time limits (unticketed bookings are cancelled when it passes) and why it was cancelled.
    created_by: Mapped[str | None] = mapped_column(String(80))
    ticket_time_limit: Mapped[datetime | None] = mapped_column(UTCDateTime)
    cancel_reason: Mapped[str | None] = mapped_column(String(200))


class Passenger(Base):
    """One passenger on one flight of a booking (a booked seat, except infants)."""

    __tablename__ = "passengers"
    __table_args__ = (Index("ix_passengers_flight", "flight_id"), Index("ix_passengers_booking", "booking_id"), Index("ix_passengers_ticketed", "ticketed_at"))

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"))
    flight_id: Mapped[int] = mapped_column(ForeignKey("flights.id"))
    #: "SURNAME/GIVEN"
    name: Mapped[str] = mapped_column(String(60), default="")
    #: ADT | CHD | INF (infants sit on a lap and don't take a seat)
    pax_type: Mapped[str] = mapped_column(String(3))
    cabin_code: Mapped[str] = mapped_column(String(1), default="Y")
    rbd: Mapped[str] = mapped_column(String(1), default="Y")
    fare_amount: Mapped[Decimal] = mapped_column(Money)
    ticket_number: Mapped[str | None] = mapped_column(String(14), unique=True)
    ticketed_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    checked_in_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    boarded_at: Mapped[datetime | None] = mapped_column(UTCDateTime)


class AncillarySale(Base):
    __tablename__ = "ancillary_sales"
    __table_args__ = (Index("ix_ancillary_passenger", "passenger_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    passenger_id: Mapped[int] = mapped_column(ForeignKey("passengers.id"))
    product_code: Mapped[str] = mapped_column(String(20))
    amount: Mapped[Decimal] = mapped_column(Money)
    sold_at: Mapped[datetime] = mapped_column(UTCDateTime)
