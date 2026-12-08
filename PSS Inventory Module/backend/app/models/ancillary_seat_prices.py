"""Seat Selection tab of Ancillary Management: per-aircraft seat price plans edited on the layout."""

from datetime import datetime

from sqlalchemy import JSON, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime


class AncillarySeatPricePlan(Base):
    """One plan per aircraft layout key (b738, dh8q, atr726, a330s2ala)."""

    __tablename__ = "ancillary_seat_price_plans"

    aircraft_key: Mapped[str] = mapped_column(String(20), primary_key=True)
    #: {"A1": {"price": 500, "currency": "BDT", "passengerType": "Adult", "remarks": ""}}
    seat_prices: Mapped[dict] = mapped_column(JSON)
    #: Ids of the city pairs the prices apply to selected in the editor.
    city_pair_ids: Mapped[list] = mapped_column(JSON)
    #: draft | published
    status: Mapped[str] = mapped_column(String(10), default="draft")
    version: Mapped[int] = mapped_column(Integer, default=0)
    saved_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    saved_by: Mapped[str | None] = mapped_column(String(80), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
