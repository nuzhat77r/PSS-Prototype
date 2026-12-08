"""Master data: cabins, aircraft models and types, the fleet, operating airports, city pairs, and the audit log.

Column names match the API fields in snake_case, so responses map attribute-for-attribute.
"""

from datetime import datetime

from sqlalchemy import JSON, Boolean, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, UTCDateTime


class Audited:
    """Maintained by the server on every create/update."""

    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime)
    updated_by: Mapped[str] = mapped_column(String(80))


class AircraftCabin(Audited, Base):
    __tablename__ = "aircraft_cabins"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60))
    #: Single letter A–Z, unique.
    code: Mapped[str] = mapped_column(String(1), unique=True)
    #: "yes" | "no"
    show_bo: Mapped[str] = mapped_column(String(3))
    show_fo: Mapped[str] = mapped_column(String(3))
    show_agency: Mapped[str] = mapped_column(String(3))
    status: Mapped[str] = mapped_column(String(10))
    #: Display order when adding a cabin to an offer template (lower first); optional.
    position: Mapped[int | None] = mapped_column(Integer, nullable=True)


class AircraftModel(Base):
    """IATA aircraft type codes (read-only reference catalogue)."""

    __tablename__ = "aircraft_models"

    code: Mapped[str] = mapped_column(String(3), primary_key=True)
    description: Mapped[str] = mapped_column(String(80))


class AircraftType(Audited, Base):
    """Standard passenger weights per aircraft model, for weight & balance."""

    __tablename__ = "aircraft_types"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(ForeignKey("aircraft_models.code"), unique=True)
    man_weight: Mapped[float] = mapped_column(Float)
    woman_weight: Mapped[float] = mapped_column(Float)
    child_weight: Mapped[float] = mapped_column(Float)
    infant_weight: Mapped[float] = mapped_column(Float)

    model: Mapped[AircraftModel] = relationship(lazy="joined")

    @property
    def description(self) -> str:
        return self.model.description if self.model else ""


class Aircraft(Audited, Base):
    """A tail in the fleet (Aircraft Configuration)."""

    __tablename__ = "aircraft"

    id: Mapped[int] = mapped_column(primary_key=True)
    registration: Mapped[str] = mapped_column(String(10), unique=True)
    aircraft_code: Mapped[str] = mapped_column(ForeignKey("aircraft_models.code"))
    #: 2-character IATA airline designator.
    airline: Mapped[str] = mapped_column(String(2))
    status: Mapped[str] = mapped_column(String(10))
    total_seats: Mapped[int] = mapped_column(Integer)
    jump_seats: Mapped[int] = mapped_column(Integer)
    #: [{"cabinCode": "J", "seats": 12}, …]; when present, seats add up to total_seats.
    cabins: Mapped[list[dict]] = mapped_column(JSON, default=list)
    modifiable_by_external: Mapped[bool] = mapped_column(Boolean, default=False)
    total_allowed_weight_kg: Mapped[float | None] = mapped_column(Float)
    max_weight_kg: Mapped[float | None] = mapped_column(Float)
    alert_threshold_pct: Mapped[int | None] = mapped_column(Integer)
    #: available | maintenance | unavailable | outoforder. `status` is derived (active = available).
    ops_status: Mapped[str] = mapped_column(String(12), default="available", server_default="available")
    #: Passenger type constraints: [{"id", "cabinCode", "pax", "max", "created", "by"}]
    restrictions: Mapped[list[dict]] = mapped_column(JSON, default=list)
    #: SSR stock: [{"id", "services": [...], "cabinCode": "all"|code, "max", "minutes", "history": [{"at","by","text"}]}]
    ssr_stock: Mapped[list[dict]] = mapped_column(JSON, default=list)
    ssr_replace: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0")
    #: Scheduled status changes (GMT): [{"id", "status", "start": "YYYY-MM-DD HH:MM"}] and the processed ones
    #: [{"status", "start", "processed"}].
    status_schedule: Mapped[list[dict]] = mapped_column(JSON, default=list)
    status_processed: Mapped[list[dict]] = mapped_column(JSON, default=list)

    model: Mapped[AircraftModel] = relationship(lazy="joined")

    @property
    def aircraft_type(self) -> str:
        return self.model.description if self.model else ""

    @property
    def operational_status(self) -> str:
        return self.ops_status or ("available" if self.status == "active" else "unavailable")


class Airport(Base):
    """An operating airport. Seeded from reference data; only its status is edited here."""

    __tablename__ = "airports"

    id: Mapped[int] = mapped_column(primary_key=True)
    iata_code: Mapped[str] = mapped_column(String(3), unique=True)
    icao_code: Mapped[str | None] = mapped_column(String(4))
    name: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(10))
    city: Mapped[str] = mapped_column(String(60))
    country: Mapped[str] = mapped_column(String(60))
    country_code: Mapped[str] = mapped_column(String(2))
    currency: Mapped[str] = mapped_column(String(3))
    category: Mapped[str] = mapped_column(String(30))
    latitude: Mapped[str | None] = mapped_column(String(20))
    longitude: Mapped[str | None] = mapped_column(String(20))
    altitude_m: Mapped[float | None] = mapped_column(Float)
    fly_over_altitude_ft: Mapped[float | None] = mapped_column(Float)
    runway_length_m: Mapped[float | None] = mapped_column(Float)
    terminal_area_sqm: Mapped[float | None] = mapped_column(Float)
    gmt_offset_hours: Mapped[float] = mapped_column(Float)
    summer_time_hours: Mapped[float] = mapped_column(Float)
    summer_start: Mapped[str | None] = mapped_column(String(10))
    summer_end: Mapped[str | None] = mapped_column(String(10))
    destination_code: Mapped[str | None] = mapped_column(String(10))
    terminals: Mapped[int | None] = mapped_column(Integer)
    runways: Mapped[int | None] = mapped_column(Integer)
    hub_for: Mapped[list[str]] = mapped_column(JSON, default=list)
    avg_daily_flights: Mapped[int | None] = mapped_column(Integer)
    passenger_capacity: Mapped[str | None] = mapped_column(String(40))
    last_renovation: Mapped[int | None] = mapped_column(Integer)
    contact_phone: Mapped[str | None] = mapped_column(String(40))
    website: Mapped[str | None] = mapped_column(String(120))
    updated_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    updated_by: Mapped[str | None] = mapped_column(String(80))


class CityPair(Audited, Base):
    """A commercial route, optionally via a connection. Market and statute miles are derived on save."""

    __tablename__ = "city_pairs"
    __table_args__ = (Index("ix_city_pairs_route", "origin", "connection", "destination"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    origin: Mapped[str] = mapped_column(ForeignKey("airports.iata_code"))
    connection: Mapped[str | None] = mapped_column(ForeignKey("airports.iata_code"))
    destination: Mapped[str] = mapped_column(ForeignKey("airports.iata_code"))
    departure_terminal: Mapped[str] = mapped_column(String(10), default="")
    connection_terminal: Mapped[str] = mapped_column(String(10), default="")
    arrival_terminal: Mapped[str] = mapped_column(String(10), default="")
    check_in_area: Mapped[str] = mapped_column(String(20), default="")
    market: Mapped[str] = mapped_column(String(15))
    level: Mapped[int] = mapped_column(Integer)
    distance_km: Mapped[float] = mapped_column(Float)
    distance_miles: Mapped[int] = mapped_column(Integer)
    mpm: Mapped[int | None] = mapped_column(Integer)
    tpm: Mapped[int | None] = mapped_column(Integer)
    ffp_miles: Mapped[int] = mapped_column(Integer)
    apis: Mapped[str] = mapped_column(String(40))
    id_card_mandatory: Mapped[bool] = mapped_column(Boolean)
    displayed_id_card: Mapped[str] = mapped_column(String(20))
    dob_mandatory: Mapped[bool] = mapped_column(Boolean)
    nationality_mandatory: Mapped[bool] = mapped_column(Boolean)
    leg_used_for_interline: Mapped[bool] = mapped_column(Boolean)
    #: {"searchCriteria": bool, "searchResults": bool, "eTicket": bool}
    comment_display: Mapped[dict] = mapped_column(JSON)
    language: Mapped[str] = mapped_column(String(20))
    message: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(10))


class ActivityLog(Base):
    """Audit trail: one entry per create/update/status/delete."""

    __tablename__ = "activity_logs"
    __table_args__ = (Index("ix_activity_entity", "entity_type", "entity_id"), Index("ix_activity_time", "timestamp"))

    id: Mapped[int] = mapped_column(primary_key=True)
    entity_type: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[str] = mapped_column(String(40))
    entity_label: Mapped[str] = mapped_column(String(200))
    #: create | update | status | delete
    action: Mapped[str] = mapped_column(String(10))
    details: Mapped[str] = mapped_column(Text)
    user: Mapped[str] = mapped_column(String(80))
    timestamp: Mapped[datetime] = mapped_column(UTCDateTime)


class Rbd(Audited, Base):
    """Reservation Booking Designator (fare class letter) with sales rules."""

    __tablename__ = "rbds"

    id: Mapped[int] = mapped_column(primary_key=True)
    #: Single letter A–Z, unique.
    code: Mapped[str] = mapped_column(String(1), unique=True)
    name: Mapped[str] = mapped_column(String(60))
    #: 0–200: 0–50 public, 51–85 private (vendors), 86–99 private (company), 100+ specific users.
    level: Mapped[int] = mapped_column(Integer)
    broadcast_to_gds: Mapped[bool] = mapped_column(Boolean)
    status: Mapped[str] = mapped_column(String(10))
    #: NO_FFP | FFP_ONLY
    ffp_class: Mapped[str] = mapped_column(String(10))
    max_availability: Mapped[int | None] = mapped_column(Integer)
    combinability: Mapped[str] = mapped_column(String(25))
    #: {"enabled": bool, "channels": {channel: [{fromMinutes, toMinutes, afterBookingMinutes, beforeFlightMinutes}]}}
    time_limits: Mapped[dict] = mapped_column(JSON)
    #: Name of the time-limit template last applied in RBDs Setup (a label; see RbdTemplate).
    template_name: Mapped[str | None] = mapped_column(String(60), nullable=True)
    #: Who created the RBD (updated_by is the last modifier).
    created_by: Mapped[str] = mapped_column(String(80), default="")


class RbdTemplate(Audited, Base):
    """A named time-limit template that can be applied to an RBD in RBDs Setup."""

    __tablename__ = "rbd_templates"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)
    #: {channel: {"rows": [...]}} - optional preset rows per sales channel (empty = label only).
    channels: Mapped[dict] = mapped_column(JSON, default=dict)


class RbdTimeLimitHistory(Base):
    """Audit trail of booking-period / time-limit band changes (RBDs Setup > History)."""

    __tablename__ = "rbd_time_limit_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    rbd_code: Mapped[str | None] = mapped_column(String(1), nullable=True)
    #: backOffice | frontOffice | extranetAgency | gds
    channel: Mapped[str] = mapped_column(String(20))
    from_minutes: Mapped[int] = mapped_column(Integer)
    to_minutes: Mapped[int] = mapped_column(Integer)
    before_flight_minutes: Mapped[int] = mapped_column(Integer)
    after_booking_minutes: Mapped[int] = mapped_column(Integer)
    #: "Name (id)" or just a name.
    creator: Mapped[str] = mapped_column(String(80))
    created: Mapped[datetime] = mapped_column(UTCDateTime)
    modifier: Mapped[str] = mapped_column(String(80))
    modified: Mapped[datetime] = mapped_column(UTCDateTime)


class DcsAirport(Audited, Base):
    """Departure-control configuration for one operating airport."""

    __tablename__ = "dcs_airports"

    id: Mapped[int] = mapped_column(primary_key=True)
    airport_code: Mapped[str] = mapped_column(ForeignKey("airports.iata_code"), unique=True)
    status: Mapped[str] = mapped_column(String(10))
    #: NONE | ALTEA | QUICK_DCS
    external_dcs: Mapped[str] = mapped_column(String(10))
    show_in_agency: Mapped[bool] = mapped_column(Boolean)
    # Type B messaging (SITA addresses are 7 characters, e.g. DACKKBS)
    type_b_address1: Mapped[str] = mapped_column(String(7))
    type_b_address2: Mapped[str] = mapped_column(String(7), default="")
    type_b_address_man: Mapped[str] = mapped_column(String(7), default="")
    email: Mapped[str] = mapped_column(String(120), default="")
    pnl_time_limit_min: Mapped[int] = mapped_column(Integer)
    adl_time_limit_min: Mapped[int] = mapped_column(Integer)
    multiple_adl: Mapped[bool] = mapped_column(Boolean)
    auto_reload_pnl: Mapped[bool] = mapped_column(Boolean)
    pnl_capital_letters: Mapped[bool] = mapped_column(Boolean)
    order_by_class_of_service: Mapped[bool] = mapped_column(Boolean)
    allow_space_in_names: Mapped[bool] = mapped_column(Boolean)
    send_ssr_doc: Mapped[bool] = mapped_column(Boolean)
    priority_to_mvt: Mapped[bool] = mapped_column(Boolean)
    # PAL / CAL
    pal_time_limit_min: Mapped[int] = mapped_column(Integer)
    cal_time_limit_min: Mapped[int] = mapped_column(Integer)
    pal_type_b_address1: Mapped[str] = mapped_column(String(7), default="")
    pal_type_b_address2: Mapped[str] = mapped_column(String(7), default="")
    pal_type_b_address_man: Mapped[str] = mapped_column(String(7), default="")
    pal_email: Mapped[str] = mapped_column(String(120), default="")
    # Check-in and boarding, in minutes before departure
    start_checkin_min: Mapped[int] = mapped_column(Integer)
    end_checkin_min: Mapped[int] = mapped_column(Integer)
    start_boarding_min: Mapped[int] = mapped_column(Integer)
    end_boarding_min: Mapped[int] = mapped_column(Integer)
    airport_control_time_min: Mapped[int] = mapped_column(Integer)
    departure_terminal: Mapped[str] = mapped_column(String(10), default="")
    arrival_terminal: Mapped[str] = mapped_column(String(10), default="")
    classic_boarding: Mapped[bool] = mapped_column(Boolean)
    barcode_reader: Mapped[bool] = mapped_column(Boolean)
    real_weight: Mapped[bool] = mapped_column(Boolean)
    allow_go_show: Mapped[bool] = mapped_column(Boolean)
    go_show_limit_days: Mapped[int] = mapped_column(Integer)
    #: Minimum/maximum connection minutes per kind: {"domDom": {"min", "max"}, "intlDom", "domIntl", "intlIntl"}
    connection_times: Mapped[dict] = mapped_column(JSON)
    # Baggage
    #: automated | manual | mixed
    bag_tag: Mapped[str] = mapped_column(String(10))
    group_checkin: Mapped[bool] = mapped_column(Boolean)
    same_pnr_only: Mapped[bool] = mapped_column(Boolean)
    authorize_through_checkin: Mapped[bool] = mapped_column(Boolean)
    special_baggage_counter: Mapped[bool] = mapped_column(Boolean)
    group_baggage_pooling: Mapped[bool] = mapped_column(Boolean)
    excess_baggage_payment: Mapped[bool] = mapped_column(Boolean)
    # APIS contact
    apis_contact_name: Mapped[str] = mapped_column(String(80), default="")
    apis_phone: Mapped[str] = mapped_column(String(40), default="")
    apis_email: Mapped[str] = mapped_column(String(120), default="")
    # Sales closing time per sales channel, in minutes before departure
    sales_closing_bo_min: Mapped[int] = mapped_column(Integer, default=2, server_default="2")
    sales_closing_extranet_min: Mapped[int] = mapped_column(Integer, default=2, server_default="2")
    sales_closing_web_min: Mapped[int] = mapped_column(Integer, default=2, server_default="2")
    sales_closing_gds_min: Mapped[int] = mapped_column(Integer, default=2, server_default="2")


class MetroCity(Audited, Base):
    """IATA metropolitan area code grouping two or more airports (members needn't be operating airports)."""

    __tablename__ = "metro_cities"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(3), unique=True)
    name: Mapped[str] = mapped_column(String(60))
    country: Mapped[str] = mapped_column(String(60))
    continent: Mapped[str] = mapped_column(String(10))
    #: IATA codes; an airport belongs to at most one metro group.
    airports: Mapped[list[str]] = mapped_column(JSON)


class SsrCode(Base):
    """IATA/AIRIMP special service request codes (read-only reference catalogue)."""

    __tablename__ = "ssr_codes"

    code: Mapped[str] = mapped_column(String(5), primary_key=True)
    description: Mapped[str] = mapped_column(String(200))


class SsrGroup(Audited, Base):
    __tablename__ = "ssr_groups"

    id: Mapped[int] = mapped_column(primary_key=True)
    #: Unique, case-insensitive.
    name: Mapped[str] = mapped_column(String(60))
    description: Mapped[str] = mapped_column(String(200), default="")
    codes: Mapped[list[str]] = mapped_column(JSON)
    #: How often the group is applied; the list shows the most used first.
    usage: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
