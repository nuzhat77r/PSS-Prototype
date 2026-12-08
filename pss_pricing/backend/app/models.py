"""Pricing database tables. Money is Numeric(12,2), rates Numeric(18,8) (DESIGN §2).

Master rows carry `status` DRAFT | ACTIVE | INACTIVE and, where dated, `effective_from` / `effective_to`
(inclusive dates; null = open). The engine reads only ACTIVE rows effective at the sale or travel date.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import JSON, Boolean, Date, ForeignKey, Integer, LargeBinary, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, Money, Rate, UTCDateTime


class AuditMixin:
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())
    created_by: Mapped[str] = mapped_column(String(80), default="")
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime())
    updated_by: Mapped[str] = mapped_column(String(80), default="")


class DatedMixin:
    status: Mapped[str] = mapped_column(String(10), default="ACTIVE", index=True)
    effective_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    effective_to: Mapped[date | None] = mapped_column(Date, nullable=True)


# ---------- audit, versioning, jobs ----------


class History(Base):
    """One row per master-data write: {entity, id, before, after, user, at} (NFR 3.2)."""

    __tablename__ = "history"
    id: Mapped[int] = mapped_column(primary_key=True)
    entity: Mapped[str] = mapped_column(String(40), index=True)
    entity_id: Mapped[str] = mapped_column(String(64), index=True)
    label: Mapped[str] = mapped_column(String(200))
    action: Mapped[str] = mapped_column(String(20))
    details: Mapped[str] = mapped_column(Text, default="")
    before: Mapped[Any] = mapped_column(JSON, nullable=True)
    after: Mapped[Any] = mapped_column(JSON, nullable=True)
    user: Mapped[str] = mapped_column(String(80))
    at: Mapped[datetime] = mapped_column(UTCDateTime(), index=True)
    job_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    pricing_data_version: Mapped[int] = mapped_column(Integer, default=0)


class DataVersion(Base):
    """A single row: pricingDataVersion, bumped by every master-data write."""

    __tablename__ = "data_version"
    id: Mapped[int] = mapped_column(primary_key=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime())


class Job(Base):
    """Background jobs for bulk operations (fare/tax global modification, penalty copy) (NFR 3.6)."""

    __tablename__ = "jobs"
    id: Mapped[int] = mapped_column(primary_key=True)
    type: Mapped[str] = mapped_column(String(40), index=True)
    description: Mapped[str] = mapped_column(String(300), default="")
    status: Mapped[str] = mapped_column(String(12), index=True)  # PENDING PROCESSING SUCCEEDED FAILED
    params: Mapped[Any] = mapped_column(JSON)
    result: Mapped[Any] = mapped_column(JSON, nullable=True)
    log: Mapped[Any] = mapped_column(JSON, default=list)
    total: Mapped[int] = mapped_column(Integer, default=0)
    processed: Mapped[int] = mapped_column(Integer, default=0)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())
    created_by: Mapped[str] = mapped_column(String(80))
    started_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)


# ---------- other settings ----------


class PassengerType(AuditMixin, DatedMixin, Base):
    __tablename__ = "passenger_types"
    #: The IATA code is unique per language (PassengerTypes.html); the engine reads the English row of each code.
    __table_args__ = (UniqueConstraint("code", "language"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(3), index=True)
    designation: Mapped[str] = mapped_column(String(40))
    description: Mapped[str] = mapped_column(String(80), default="")
    type: Mapped[str] = mapped_column(String(12))
    language: Mapped[str] = mapped_column(String(12), default="English")
    min_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    price_percentage: Mapped[Decimal] = mapped_column(Numeric(7, 2), default=Decimal(100))
    seats_occupied: Mapped[int] = mapped_column(Integer, default=1)
    ticket_count: Mapped[int] = mapped_column(Integer, default=1)
    birth_date_required: Mapped[bool] = mapped_column(Boolean, default=False)
    include_by_default: Mapped[bool] = mapped_column(Boolean, default=True)
    display_front_office: Mapped[bool] = mapped_column(Boolean, default=False)
    display_back_office: Mapped[bool] = mapped_column(Boolean, default=False)
    display_extranet: Mapped[bool] = mapped_column(Boolean, default=False)
    export_to_atpco: Mapped[bool] = mapped_column(Boolean, default=True)
    regroupment_code: Mapped[str] = mapped_column(String(4), default="AD")
    ssr_code: Mapped[str | None] = mapped_column(String(4), nullable=True)
    title: Mapped[str] = mapped_column(String(8), default="Mr.")  # Mr. Ms. Mrs. Dr. Prof. or "" (None)
    note: Mapped[str] = mapped_column(Text, default="")
    mileage_rate: Mapped[Decimal] = mapped_column(Numeric(7, 2), default=Decimal(100))
    web_checkin: Mapped[bool] = mapped_column(Boolean, default=False)
    gds_eligible: Mapped[bool] = mapped_column(Boolean, default=False)


class ExchangeRate(AuditMixin, Base):
    """The currency master. `rate` = BDT per 1 unit of the currency (D2); BDT is the base (rate 1)."""

    __tablename__ = "exchange_rates"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(3), unique=True)
    name: Mapped[str] = mapped_column(String(60))
    rate: Mapped[Decimal | None] = mapped_column(Rate(), nullable=True)
    decimals: Mapped[int] = mapped_column(Integer, default=2)
    rounding_unit: Mapped[Decimal] = mapped_column(Numeric(10, 4), default=Decimal("0.01"))
    rounding_mode: Mapped[str] = mapped_column(String(8), default="HALF_UP")
    is_base: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(10), default="ACTIVE")
    rate_effective_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)


class ExchangeRateHistory(Base):
    __tablename__ = "exchange_rate_history"
    id: Mapped[int] = mapped_column(primary_key=True)
    currency_code: Mapped[str] = mapped_column(String(3), index=True)
    changed_at: Mapped[datetime] = mapped_column(UTCDateTime())
    old_rate: Mapped[Decimal | None] = mapped_column(Rate(), nullable=True)
    new_rate: Mapped[Decimal | None] = mapped_column(Rate(), nullable=True)
    change_type: Mapped[str] = mapped_column(String(20))  # MANUAL_UPDATE SCHEDULED_UPDATE STATUS_CHANGE CREATE SCHEDULE_CANCELLED
    effective_at: Mapped[datetime] = mapped_column(UTCDateTime())
    modified_by: Mapped[str] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(10), default="APPLIED")
    schedule_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # the ScheduledRate a SCHEDULED_UPDATE / SCHEDULE_CANCELLED row is about


class ScheduledRate(Base):
    __tablename__ = "scheduled_rates"
    id: Mapped[int] = mapped_column(primary_key=True)
    currency_code: Mapped[str] = mapped_column(String(3), index=True)
    new_rate: Mapped[Decimal] = mapped_column(Rate())
    effective_at: Mapped[datetime] = mapped_column(UTCDateTime())
    status: Mapped[str] = mapped_column(String(10), default="PENDING")  # PENDING APPLIED CANCELLED
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())
    created_by: Mapped[str] = mapped_column(String(80))


class CurrencyRestriction(AuditMixin, Base):
    """Currency conversion restriction (SRS 2.20): converting `source` → `destination` is allowed or restricted."""

    __tablename__ = "currency_restrictions"
    __table_args__ = (UniqueConstraint("source", "destination"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    source: Mapped[str] = mapped_column(String(3))
    destination: Mapped[str] = mapped_column(String(3))
    restricted: Mapped[bool] = mapped_column(Boolean, default=False)


class PosCurrency(AuditMixin, Base):
    """POS country → the sale currencies allowed there, and the default (DESIGN §3 CurrencyRestriction)."""

    __tablename__ = "pos_currencies"
    id: Mapped[int] = mapped_column(primary_key=True)
    country: Mapped[str] = mapped_column(String(2), unique=True)
    currencies: Mapped[list] = mapped_column(JSON)
    default_currency: Mapped[str] = mapped_column(String(3))
    status: Mapped[str] = mapped_column(String(10), default="ACTIVE")


class FareSeason(AuditMixin, Base):
    __tablename__ = "fare_seasons"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(60))
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(10), default="ACTIVE")


class TimeLimitTemplate(AuditMixin, Base):
    """Ticketing time-limit bands per channel (SRS 2.5; same semantics as Inventory RBD bands, minutes)."""

    __tablename__ = "time_limit_templates"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(300), default="")
    #: {"backOffice": [band…], "frontOffice": [...], "extranetAgency": [...], "gds": [...]}
    bands: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(10), default="ACTIVE")
    #: Time Limit Management screen rows ({from, fromUnit, to, toUnit, afterBooking, beforeFlight, status}) when the template
    #: was saved from that screen; `bands` then holds the same rows in minutes. Null for band-only templates.
    rules: Mapped[list | None] = mapped_column(JSON, nullable=True)
    #: Design channel the rules were saved for: all | backoffice | frontoffice | extranet | gds (null = band-only template).
    channel: Mapped[str | None] = mapped_column(String(12), nullable=True)


class TimeLimitAssignment(AuditMixin, Base):
    """Time Limit Management rules for one fare basis × PRBD × channel (SRS 2.5). "*" = any fare basis / any PRBD;
    channel ALL = every channel. `rules` rows keep the screen values plus their minutes (engine band format)."""

    __tablename__ = "time_limit_assignments"
    __table_args__ = (UniqueConstraint("fare_basis", "prbd", "channel"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    fare_basis: Mapped[str] = mapped_column(String(8), default="*")
    prbd: Mapped[str] = mapped_column(String(1), default="*")
    channel: Mapped[str] = mapped_column(String(6), default="ALL")  # ALL | BO | WEB | AGENCY | GDS
    #: [{from, fromUnit, to, toUnit, afterBooking, beforeFlight, status, fromMinutes, toMinutes, afterBookingMinutes, beforeFlightMinutes}]
    rules: Mapped[list] = mapped_column(JSON, default=list)
    template_code: Mapped[str | None] = mapped_column(String(20), nullable=True)


# ---------- classes management ----------


class Rule(AuditMixin, Base):
    __tablename__ = "rules"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    carrier: Mapped[str] = mapped_column(String(3), default="BS")
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(255), default="")
    fare_type: Mapped[str | None] = mapped_column(String(12), nullable=True)
    rule_type: Mapped[str | None] = mapped_column(String(12), nullable=True)
    priority: Mapped[str] = mapped_column(String(6), default="medium")
    #: {categoryId: config} for the 18 SRS 2.3 categories (validated, see app/resources/rule_categories.py).
    categories: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(10), default="DRAFT")
    version: Mapped[int] = mapped_column(Integer, default=1)


class FareClass(AuditMixin, DatedMixin, Base):
    """A fare basis: code (≤ 8), Inventory RBD letter, cabin, level, rule code and flags (SRS 2.1)."""

    __tablename__ = "fare_classes"
    __table_args__ = (UniqueConstraint("carrier_code", "code"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    carrier_code: Mapped[str] = mapped_column(String(2), default="BS")
    code: Mapped[str] = mapped_column(String(8), index=True)
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(String(500), default="")
    rbd_code: Mapped[str] = mapped_column(String(1), index=True)
    cabin_code: Mapped[str] = mapped_column(String(1), default="Y")
    level: Mapped[int] = mapped_column(Integer)
    rule_code: Mapped[str] = mapped_column(String(20))
    time_limit_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    broadcast_to_gds: Mapped[bool] = mapped_column(Boolean, default=True)
    staff_travel: Mapped[bool] = mapped_column(Boolean, default=False)
    directional: Mapped[bool] = mapped_column(Boolean, default=False)
    derived: Mapped[bool] = mapped_column(Boolean, default=False)
    derived_from_id: Mapped[int | None] = mapped_column(ForeignKey("fare_classes.id"), nullable=True)
    #: "Upgrade" checkbox of Create New Fare Class (informational; the engine does not read it).
    upgrade_class: Mapped[bool] = mapped_column(Boolean, default=False)
    prbd_code: Mapped[str | None] = mapped_column(String(1), nullable=True)
    iata_tax_exempt: Mapped[bool] = mapped_column(Boolean, default=False)
    refundable: Mapped[bool] = mapped_column(Boolean, default=True)
    changeable: Mapped[bool] = mapped_column(Boolean, default=True)
    booking_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    booking_to: Mapped[date | None] = mapped_column(Date, nullable=True)
    travel_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    travel_to: Mapped[date | None] = mapped_column(Date, nullable=True)


class WebClass(AuditMixin, DatedMixin, Base):
    """A branded fare shown in the IBE, mapped to fare classes (SRS 2.6)."""

    __tablename__ = "web_classes"
    id: Mapped[int] = mapped_column(primary_key=True)
    brand_code: Mapped[str] = mapped_column(String(30))
    language: Mapped[str] = mapped_column(String(12), default="English")
    heading: Mapped[str] = mapped_column(String(60))
    position: Mapped[int] = mapped_column(Integer)
    background_color: Mapped[str] = mapped_column(String(7), default="#ffffff")
    font_color: Mapped[str] = mapped_column(String(7), default="#000000")
    passenger_types: Mapped[list] = mapped_column(JSON, default=list)
    display_in_front_office: Mapped[bool] = mapped_column(Boolean, default=True)
    display_in_back_office: Mapped[bool] = mapped_column(Boolean, default=False)
    display_in_extranet: Mapped[bool] = mapped_column(Boolean, default=True)
    display_banner: Mapped[bool] = mapped_column(Boolean, default=False)
    warning_message: Mapped[str | None] = mapped_column(String(300), nullable=True)
    dcs_text: Mapped[str | None] = mapped_column(String(20), nullable=True)
    included_baggage_kg: Mapped[int | None] = mapped_column(Integer, nullable=True)
    seat_included: Mapped[bool] = mapped_column(Boolean, default=False)
    meal_included: Mapped[bool] = mapped_column(Boolean, default=False)
    change_text: Mapped[str] = mapped_column(String(200), default="")
    refund_text: Mapped[str] = mapped_column(String(200), default="")
    additional_info_title: Mapped[str] = mapped_column(String(80), default="")
    additional_info: Mapped[list] = mapped_column(JSON, default=list)
    fare_class_codes: Mapped[list] = mapped_column(JSON, default=list)
    promo_codes: Mapped[list] = mapped_column(JSON, default=list)
    #: "Related Promotional Code" validity (Web Classes screen): the promo applies to this web class's fare classes only
    #: on sale dates inside it (null = open).
    promo_valid_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    promo_valid_to: Mapped[date | None] = mapped_column(Date, nullable=True)


class PromoCode(AuditMixin, DatedMixin, Base):
    """Web-class promotional code: a discount on the base fare (engine step 25)."""

    __tablename__ = "promo_codes"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    description: Mapped[str] = mapped_column(String(200), default="")
    discount_mode: Mapped[str] = mapped_column(String(12))  # PERCENTAGE FIXED_AMOUNT
    discount_value: Mapped[Decimal] = mapped_column(Money())
    currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    channels: Mapped[list] = mapped_column(JSON, default=list)


# ---------- fares ----------


class Fare(AuditMixin, DatedMixin, Base):
    """A fare row (SRS 2.7): route × fare class × season × currency × PTC × dates; OW / RT, YQ / YR, GDS columns."""

    __tablename__ = "fares"
    id: Mapped[int] = mapped_column(primary_key=True)
    fare_class_id: Mapped[int] = mapped_column(ForeignKey("fare_classes.id"), index=True)
    season_id: Mapped[int | None] = mapped_column(ForeignKey("fare_seasons.id"), nullable=True)
    origin: Mapped[str] = mapped_column(String(3), index=True)
    destination: Mapped[str] = mapped_column(String(3), index=True)
    currency: Mapped[str] = mapped_column(String(3))
    ptc: Mapped[str] = mapped_column(String(3), default="ADT")
    ow_amount: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    rt_amount: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    yq: Mapped[Decimal] = mapped_column(Money(), default=Decimal(0))
    yr: Mapped[Decimal] = mapped_column(Money(), default=Decimal(0))
    gds_ow_amount: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    gds_rt_amount: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    gds_yq: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    gds_yr: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    baggage_unit: Mapped[str] = mapped_column(String(2), default="KG")
    baggage_allowance: Mapped[Decimal | None] = mapped_column(Numeric(6, 1), nullable=True)
    excess_per_kg: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    #: Channels this row is sold in (BO, WEB, AGENCY, GDS); empty = all.
    channels: Mapped[list] = mapped_column(JSON, default=list)
    #: Overrides the fare class's rule for this row (optional).
    rule_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    routing_type: Mapped[str] = mapped_column(String(8), default="ROUTING")  # ROUTING MILEAGE
    mpm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    derived_from_fare_id: Mapped[int | None] = mapped_column(ForeignKey("fares.id"), nullable=True)
    derivation_pct: Mapped[Decimal | None] = mapped_column(Numeric(7, 2), nullable=True)
    #: View Fares "Coupons OW / Coupons RT" (display only; the engine does not read them).
    coupons_ow: Mapped[int | None] = mapped_column(Integer, nullable=True, default=0)
    coupons_rt: Mapped[int | None] = mapped_column(Integer, nullable=True, default=0)
    #: Fares Global Modification "FFP miles one-way / round trip" (display only; the engine does not read them).
    ffp_miles_ow: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ffp_miles_rt: Mapped[int | None] = mapped_column(Integer, nullable=True)

    fare_class: Mapped[FareClass] = relationship(lazy="joined")
    season: Mapped[FareSeason | None] = relationship(lazy="joined")


class FareExportFile(Base):
    """A file generated by Export Fares (FARE_EXPORT job); kept until the user deletes it."""

    __tablename__ = "fare_export_files"
    id: Mapped[int] = mapped_column(primary_key=True)
    file_name: Mapped[str] = mapped_column(String(80))
    size: Mapped[int] = mapped_column(Integer, default=0)
    row_count: Mapped[int] = mapped_column(Integer, default=0)
    params: Mapped[Any] = mapped_column(JSON, default=dict)
    content: Mapped[bytes] = mapped_column(LargeBinary)
    job_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())
    created_by: Mapped[str] = mapped_column(String(80), default="")


class AddOn(AuditMixin, DatedMixin, Base):
    """Add-on (arbitrary) amount point → gateway, combined with a published gateway fare (SRS 7.3.3, 7.7.3.1)."""

    __tablename__ = "add_ons"
    id: Mapped[int] = mapped_column(primary_key=True)
    point: Mapped[str] = mapped_column(String(3), index=True)
    gateway: Mapped[str] = mapped_column(String(3))
    rbd_code: Mapped[str | None] = mapped_column(String(1), nullable=True)
    fare_class_code: Mapped[str | None] = mapped_column(String(8), nullable=True)
    currency: Mapped[str] = mapped_column(String(3))
    ow_amount: Mapped[Decimal] = mapped_column(Money())
    ptc: Mapped[str] = mapped_column(String(3), default="ADT")


# ---------- taxes and penalties ----------


class Tax(AuditMixin, DatedMixin, Base):
    __tablename__ = "taxes"
    id: Mapped[int] = mapped_column(primary_key=True)
    tax_code: Mapped[str] = mapped_column(String(12), index=True)  # IATA code, or a design code such as "THB E7" / "BD_COPY"
    tax_name: Mapped[str] = mapped_column(String(100))
    include_in_revenue: Mapped[bool] = mapped_column(Boolean, default=False)
    refundable: Mapped[bool] = mapped_column(Boolean, default=False)
    applicable: Mapped[bool] = mapped_column(Boolean, default=True)
    tax_for_all_legs: Mapped[bool] = mapped_column(Boolean, default=False)
    included_in_base_fare: Mapped[bool] = mapped_column(Boolean, default=False)
    journey_type: Mapped[str | None] = mapped_column(String(12), nullable=True)  # ONE_WAY ROUND_TRIP MULTI_CITY
    flight_types: Mapped[str] = mapped_column(String(16), default="ALL")  # ALL DIRECT_ONLY CONNECTING_ONLY
    international: Mapped[bool] = mapped_column(Boolean, default=False)
    domestic: Mapped[bool] = mapped_column(Boolean, default=False)
    is_iata: Mapped[bool] = mapped_column(Boolean, default=False)
    exemptible_by_fare_class: Mapped[bool] = mapped_column(Boolean, default=True)
    unit: Mapped[str] = mapped_column(String(12), default="PER_COUPON")  # PER_COUPON PER_JOURNEY
    authority: Mapped[str] = mapped_column(String(100), default="")
    definition: Mapped[str] = mapped_column(Text, default="")
    #: {paxTypes, fareBases, aircraftTypes, channels, pointsOfSale, cabins, originAirports}: lists of values exempted.
    exemptions: Mapped[dict] = mapped_column(JSON, default=dict)

    sectors: Mapped[list["TaxSector"]] = relationship(back_populates="tax", cascade="all, delete-orphan", order_by="TaxSector.id", lazy="selectin")


class TaxSector(Base):
    __tablename__ = "tax_sectors"
    id: Mapped[int] = mapped_column(primary_key=True)
    tax_id: Mapped[int] = mapped_column(ForeignKey("taxes.id", ondelete="CASCADE"), index=True)
    departure: Mapped[str] = mapped_column(String(3))  # IATA or ALL
    arrival: Mapped[str] = mapped_column(String(3))
    mode: Mapped[str] = mapped_column(String(10))  # VALUE PERCENTAGE FORMULA (% of fare + YQ/YR)
    amount: Mapped[Decimal] = mapped_column(Money())
    currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    effective_date: Mapped[date] = mapped_column(Date)

    tax: Mapped[Tax] = relationship(back_populates="sectors")


class Penalty(AuditMixin, DatedMixin, Base):
    """Penalty rule set (SRS 2.16): Re-Issue, Refund and Void sections with timing bands, per O&D × fare classes × pax types."""

    __tablename__ = "penalties"
    id: Mapped[int] = mapped_column(primary_key=True)
    origin: Mapped[str] = mapped_column(String(3), index=True)
    destination: Mapped[str] = mapped_column(String(3))
    fare_classes: Mapped[list] = mapped_column(JSON)
    pax_types: Mapped[list] = mapped_column(JSON)
    atpco_reference: Mapped[str] = mapped_column(String(20), default="")
    reissue: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    refund: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    void: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class PenaltyWaiver(AuditMixin, Base):
    __tablename__ = "penalty_waivers"
    id: Mapped[int] = mapped_column(primary_key=True)
    fare_basis: Mapped[str] = mapped_column(String(8), index=True)
    origin: Mapped[str] = mapped_column(String(3))
    destination: Mapped[str] = mapped_column(String(3))
    pax_type: Mapped[str] = mapped_column(String(3))
    transaction_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    transaction_to: Mapped[date | None] = mapped_column(Date, nullable=True)
    transaction_inclusive: Mapped[bool] = mapped_column(Boolean, default=True)
    travel_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    travel_to: Mapped[date | None] = mapped_column(Date, nullable=True)
    booking_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    booking_to: Mapped[date | None] = mapped_column(Date, nullable=True)
    travel_inclusive: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1")
    booking_inclusive: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1")
    flight_from: Mapped[date | None] = mapped_column(Date, nullable=True)  # PenaltyWaiverSetup "Flight period"
    flight_to: Mapped[date | None] = mapped_column(Date, nullable=True)
    booking_period_from: Mapped[date | None] = mapped_column(Date, nullable=True)  # "Booking period" (additional booking-date filter)
    booking_period_to: Mapped[date | None] = mapped_column(Date, nullable=True)
    eligible_flight_numbers: Mapped[str] = mapped_column(String(500), default="")
    ffp_level: Mapped[str | None] = mapped_column(String(10), nullable=True)
    waive_modification: Mapped[bool] = mapped_column(Boolean, default=True)
    waive_refund: Mapped[bool] = mapped_column(Boolean, default=True)
    reason: Mapped[str] = mapped_column(String(200), default="")
    status: Mapped[str] = mapped_column(String(10), default="ACTIVE")


# ---------- other services, ancillaries, tour codes ----------


class TourCode(AuditMixin, Base):
    __tablename__ = "tour_codes"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    status: Mapped[str] = mapped_column(String(10), default="ACTIVE")
    discount_mode: Mapped[str] = mapped_column(String(12))  # PERCENTAGE FIXED_AMOUNT
    discount_value: Mapped[Decimal] = mapped_column(Money())
    discount_currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    prevent_ffp_miles: Mapped[bool] = mapped_column(Boolean, default=False)
    all_coupons_eligible: Mapped[bool] = mapped_column(Boolean, default=False)
    first_coupon_only: Mapped[bool] = mapped_column(Boolean, default=False)
    booking_only: Mapped[bool] = mapped_column(Boolean, default=False)
    group_pnr: Mapped[bool] = mapped_column(Boolean, default=False)
    automatic: Mapped[bool] = mapped_column(Boolean, default=False)
    trip_type: Mapped[str] = mapped_column(String(10), default="BOTH")  # ONE_WAY ROUND_TRIP BOTH
    min_pax: Mapped[int] = mapped_column(Integer, default=0)
    max_pax: Mapped[int] = mapped_column(Integer, default=0)
    flight_numbers: Mapped[list] = mapped_column(JSON, default=list)
    first_airports: Mapped[list] = mapped_column(JSON, default=list)
    usage_count: Mapped[int] = mapped_column(Integer, default=0)
    max_usage: Mapped[int | None] = mapped_column(Integer, nullable=True)
    booking_date_from: Mapped[date] = mapped_column(Date)
    booking_date_to: Mapped[date] = mapped_column(Date)
    time_from: Mapped[str] = mapped_column(String(5), default="00:00")
    time_to: Mapped[str] = mapped_column(String(5), default="23:59")
    extranet_authorized: Mapped[bool] = mapped_column(Boolean, default=False)
    agencies: Mapped[list] = mapped_column(JSON, default=list)
    commission_on_discounted_fare: Mapped[bool] = mapped_column(Boolean, default=False)
    points_of_sale: Mapped[list] = mapped_column(JSON, default=list)
    passenger_types: Mapped[list] = mapped_column(JSON, default=list)
    fare_bases: Mapped[list] = mapped_column(JSON, default=list)
    segments: Mapped[list] = mapped_column(JSON, default=list)
    channels: Mapped[list] = mapped_column(JSON, default=list)
    comment: Mapped[str] = mapped_column(Text, default="")


class AncillaryPrice(AuditMixin, DatedMixin, Base):
    """The price of an Inventory ancillary product or SSR code (Inventory owns the product, Pricing the price)."""

    __tablename__ = "ancillary_prices"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), index=True)
    kind: Mapped[str] = mapped_column(String(10), default="ANCILLARY")  # ANCILLARY SSR
    name: Mapped[str] = mapped_column(String(100), default="")
    currency: Mapped[str] = mapped_column(String(3))
    pricing_unit: Mapped[str] = mapped_column(String(14), default="PER_SEGMENT")
    tax_handling: Mapped[str] = mapped_column(String(10), default="EXCLUSIVE")  # INCLUSIVE EXCLUSIVE EXEMPT
    tax_percent: Mapped[Decimal] = mapped_column(Numeric(7, 2), default=Decimal(0))
    #: {"ADT": 1500, "CHD": 1500, "INF": 0}
    base_prices: Mapped[dict] = mapped_column(JSON)
    #: [{origin, destination, adultPrice, childPrice, infantPrice, currency, priority}]
    route_prices: Mapped[list] = mapped_column(JSON, default=list)
    channels: Mapped[list] = mapped_column(JSON, default=list)
    fare_classes: Mapped[list] = mapped_column(JSON, default=list)
    max_qty_per_booking: Mapped[int] = mapped_column(Integer, default=5)
    exchangeable: Mapped[bool] = mapped_column(Boolean, default=False)
    refundable: Mapped[bool] = mapped_column(Boolean, default=False)
    emd_subcode: Mapped[str | None] = mapped_column(String(3), nullable=True)
    emd_type: Mapped[str] = mapped_column(String(1), default="A")
    notes: Mapped[str] = mapped_column(Text, default="")
    #: Ancillaries.html "Featured" (highlighted for sale); reported by /ancillary-prices, no effect on the price.
    featured: Mapped[bool] = mapped_column(Boolean, default=False)
    #: Ancillaries.html "Applicable Passenger Type" ("" = all; else a passenger-type code, e.g. ADT, CHD, HAJ); reported, not enforced.
    passenger_type: Mapped[str] = mapped_column(String(10), default="")
    #: Ancillaries.html "Applicable City Pairs" ["DAC-DXB", …] (either direction); empty = every route.
    city_pairs: Mapped[list] = mapped_column(JSON, default=list)
    #: Ancillaries.html "Tier Discount" {"tier": "Gold", "pct": 10} or null; reported by /ancillary-prices (Sales sends no tier).
    tier_discount: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class SeatMapPrice(AuditMixin, Base):
    """Seat prices for one Inventory seat map (Ancillaries.html › Seat Selection): Inventory owns the map, Pricing the prices."""

    __tablename__ = "seat_map_prices"
    id: Mapped[int] = mapped_column(primary_key=True)
    seat_map_id: Mapped[int] = mapped_column(Integer, unique=True, index=True)
    #: Copy of the Inventory seat-map name / aircraft code at save time (display only).
    seat_map_name: Mapped[str] = mapped_column(String(120), default="")
    aircraft_code: Mapped[str] = mapped_column(String(10), default="")
    #: [{"seat": "12A", "price": 500, "currency": "BDT", "paxType": "" | "ADT" | …}], one entry per seat.
    seats: Mapped[list] = mapped_column(JSON, default=list)
    #: City pairs the seat prices apply to ["DAC-DXB", …] (either direction); empty = every route.
    city_pairs: Mapped[list] = mapped_column(JSON, default=list)
    #: ACTIVE = published (Save & Publish), INACTIVE = saved as draft.
    status: Mapped[str] = mapped_column(String(10), default="INACTIVE", index=True)


class OtherService(AuditMixin, DatedMixin, Base):
    """EMD-based services and fees that are not catalogue products (SRS 2.24)."""

    __tablename__ = "other_services"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    position: Mapped[str] = mapped_column(String(8), default="CUSTOM")  # STANDARD CUSTOM
    channels: Mapped[list] = mapped_column(JSON)
    linked_ssr: Mapped[str | None] = mapped_column(String(8), nullable=True)
    unit_of_service: Mapped[str] = mapped_column(String(14))  # PERCENTAGE FIXED_AMOUNT SERVICE_UNIT
    exchangeable: Mapped[bool] = mapped_column(Boolean, default=True)
    refundable: Mapped[bool] = mapped_column(Boolean, default=True)
    base_fare: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    taxes: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    rfic: Mapped[str | None] = mapped_column(String(1), nullable=True)
    emd_subcode: Mapped[str | None] = mapped_column(String(3), nullable=True)
    emd_type: Mapped[str | None] = mapped_column(String(5), nullable=True)
    language: Mapped[str] = mapped_column(String(12), default="English")  # English French Spanish Arabic
    service_type: Mapped[str] = mapped_column(String(16), default="FO_BO_EXTRANET")  # FO_BO_EXTRANET FO BO EXTRANET
    #: As entered on OthersServices.html; null = base fare + taxes.
    fare_incl_tax: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)


# ---------- engine output ----------


class Quote(Base):
    """A stored quote (also reissue and refund quotes): the request, the result, and the data version used."""

    __tablename__ = "quotes"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    kind: Mapped[str] = mapped_column(String(10), default="QUOTE")  # QUOTE REISSUE REFUND
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), index=True)
    expires_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)
    pricing_data_version: Mapped[int] = mapped_column(Integer)
    request: Mapped[Any] = mapped_column(JSON)
    result: Mapped[Any] = mapped_column(JSON)
    fallback: Mapped[bool] = mapped_column(Boolean, default=False)
    currency: Mapped[str] = mapped_column(String(3))
    total: Mapped[Decimal] = mapped_column(Money())
    #: Fallback-priced O&D / RBD keys, for /fares/check monitoring.
    fallback_keys: Mapped[list] = mapped_column(JSON, default=list)
    created_by: Mapped[str] = mapped_column(String(80), default="")


class Transaction(Base):
    """Immutable ledger row per ISSUE, REISSUE, EXCHANGE, REFUND, VOID (SRS 7.8). Ticket numbers stay Inventory's (D10)."""

    __tablename__ = "transactions"
    id: Mapped[int] = mapped_column(primary_key=True)
    type: Mapped[str] = mapped_column(String(10), index=True)
    transaction_at: Mapped[datetime] = mapped_column(UTCDateTime(), index=True)
    ticket_number: Mapped[str] = mapped_column(String(20), index=True)
    original_ticket_number: Mapped[str | None] = mapped_column(String(20), nullable=True)
    conjunction_numbers: Mapped[list] = mapped_column(JSON, default=list)
    pnr: Mapped[str] = mapped_column(String(12), default="", index=True)
    pax_id: Mapped[str] = mapped_column(String(40), default="")
    ptc: Mapped[str] = mapped_column(String(3), default="ADT")
    quote_id: Mapped[str | None] = mapped_column(String(40), nullable=True)
    pricing_data_version: Mapped[int | None] = mapped_column(Integer, nullable=True)
    fare_calc_line: Mapped[str] = mapped_column(Text, default="")
    fare_bases: Mapped[list] = mapped_column(JSON, default=list)
    currency: Mapped[str] = mapped_column(String(3))
    fare: Mapped[Decimal] = mapped_column(Money(), default=Decimal(0))
    equivalent_fare: Mapped[Decimal | None] = mapped_column(Money(), nullable=True)
    fare_currency: Mapped[str | None] = mapped_column(String(3), nullable=True)
    surcharges: Mapped[list] = mapped_column(JSON, default=list)
    taxes: Mapped[list] = mapped_column(JSON, default=list)
    charges: Mapped[list] = mapped_column(JSON, default=list)
    additional_collection: Mapped[Decimal] = mapped_column(Money(), default=Decimal(0))
    refund_amount: Mapped[Decimal] = mapped_column(Money(), default=Decimal(0))
    taxes_retained: Mapped[Decimal] = mapped_column(Money(), default=Decimal(0))
    discounts: Mapped[list] = mapped_column(JSON, default=list)
    commission: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    net_revenue: Mapped[Decimal] = mapped_column(Money(), default=Decimal(0))
    pos: Mapped[str] = mapped_column(String(2), default="")
    office_id: Mapped[str] = mapped_column(String(20), default="")
    channel: Mapped[str] = mapped_column(String(8), default="")
    agency_id: Mapped[str] = mapped_column(String(40), default="")
    user: Mapped[str] = mapped_column(String(80))
    fop: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    tour_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    fallback_priced: Mapped[bool] = mapped_column(Boolean, default=False)


# ---------- ATPCO files (GenerateATPCO.html, ATPCOExport.html) ----------

from sqlalchemy import LargeBinary  # noqa: E402


class AtpcoFile(Base):
    """A generated ATPCO file, stored in the database and downloaded from the Pricing UI.

    `source` GENERATE (Generate ATPCO: one batch = fares, taxes and rules files) or EXPORT (ATPCO Export).
    """

    __tablename__ = "atpco_files"
    id: Mapped[int] = mapped_column(primary_key=True)
    source: Mapped[str] = mapped_column(String(10), index=True)
    batch: Mapped[str] = mapped_column(String(40), index=True)
    file_name: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(100))
    size: Mapped[int] = mapped_column(Integer, default=0)
    content: Mapped[bytes] = mapped_column(LargeBinary)
    params: Mapped[Any] = mapped_column(JSON, default=dict)
    row_count: Mapped[int] = mapped_column(Integer, default=0)
    job_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), index=True)
    created_by: Mapped[str] = mapped_column(String(80), default="")
