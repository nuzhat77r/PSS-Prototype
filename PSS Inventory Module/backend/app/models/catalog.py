"""The ancillary catalogue (categories and products), seat maps and seat pricing.

Seat-map layouts and pricing plans are JSON documents in the API's shape; the rules that keep them
consistent live in app/catalog/.
"""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, UTCDateTime
from app.models.master import Audited


class AncillaryCategory(Audited, Base):
    __tablename__ = "ancillary_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    #: Lowercase slug, unique, fixed after creation.
    code: Mapped[str] = mapped_column(String(24), unique=True)
    name: Mapped[str] = mapped_column(String(40))
    icon: Mapped[str] = mapped_column(String(60))
    group_label: Mapped[str] = mapped_column(String(40), default="")
    description: Mapped[str] = mapped_column(String(200), default="")
    #: seat | baggage | meal | retail | priority | wifi | lounge | insurance | generic
    kind: Mapped[str] = mapped_column(String(12))
    #: [{"code": "VGML", "label": "Vegetarian"}]
    subcategories: Mapped[list[dict]] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(10))
    #: Built in: can be edited and deactivated but not deleted.
    system: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class Ancillary(Audited, Base):
    __tablename__ = "ancillaries"

    id: Mapped[int] = mapped_column(primary_key=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("ancillary_categories.id"))
    #: SKU, unique.
    code: Mapped[str] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(500), default="")
    subcategory: Mapped[str | None] = mapped_column(String(12))
    tags: Mapped[list[str]] = mapped_column(JSON)
    #: An http(s) URL (uploads are served by this API) or a data URL.
    image_url: Mapped[str | None] = mapped_column(String)
    price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3))
    #: active | inactive (shown as Draft)
    status: Mapped[str] = mapped_column(String(10))
    featured: Mapped[bool] = mapped_column(Boolean, default=False)
    allow_partial_booking: Mapped[bool] = mapped_column(Boolean, default=False)
    booking_cutoff_hours: Mapped[int | None] = mapped_column(Integer)
    #: Kind-specific attributes (only the category kind's keys are kept).
    attributes: Mapped[dict] = mapped_column(JSON)
    #: {"cityPairIds": [..], "passengerType": ""}
    applicability: Mapped[dict] = mapped_column(JSON)
    #: {"tier": "", "pct": null}
    tier_discount: Mapped[dict] = mapped_column(JSON)


class SeatMap(Audited, Base):
    __tablename__ = "seat_maps"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60))
    #: IATA aircraft model code.
    aircraft_code: Mapped[str] = mapped_column(String(3))
    has_row13: Mapped[bool] = mapped_column(Boolean, default=True)
    #: One or two SeatDeck documents.
    decks: Mapped[list[dict]] = mapped_column(JSON)
    #: Tails flying this layout (each tail flies at most one seat map).
    registrations: Mapped[list[str]] = mapped_column(JSON)
    #: Derived on save: physical seats per cabin code, and seats that can be sold.
    seats_by_cabin: Mapped[dict] = mapped_column(JSON)
    sellable_seats: Mapped[int] = mapped_column(Integer)

    pricing: Mapped["SeatPricing | None"] = relationship(cascade="all, delete-orphan", uselist=False)


class SeatPricing(Base):
    """A seat map's seat-selection prices: the draft being edited and the last published version."""

    __tablename__ = "seat_pricing"

    seat_map_id: Mapped[int] = mapped_column(ForeignKey("seat_maps.id"), primary_key=True)
    #: {"currency", "cityPairIds", "rules"}
    draft: Mapped[dict] = mapped_column(JSON)
    #: The draft as published, plus version / publishedAt / publishedBy; null until first published.
    published: Mapped[dict | None] = mapped_column(JSON)
    updated_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    updated_by: Mapped[str | None] = mapped_column(String(80))
