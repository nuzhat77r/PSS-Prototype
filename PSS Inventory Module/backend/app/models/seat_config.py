"""Seat Mapping's list of aircraft, each with an optional saved seat configuration (decks, cabins, zones, exits…)."""

from sqlalchemy import JSON, Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base
from app.models.master import Audited


class SeatConfiguration(Audited, Base):
    __tablename__ = "seat_configurations"

    id: Mapped[int] = mapped_column(primary_key=True)
    aircraft_type: Mapped[str] = mapped_column(String(80))
    seat_map: Mapped[str] = mapped_column(String(80))
    #: Aircraft registration (tail), e.g. S2-BGH.
    registration: Mapped[str] = mapped_column(String(12))
    row13_available: Mapped[bool] = mapped_column(Boolean, default=True)
    #: "" | "Active" | "Inactive" (set in the configuration panel).
    status: Mapped[str] = mapped_column(String(10), default="")
    jump_seats: Mapped[int | None] = mapped_column(Integer, nullable=True)
    #: Saved layout {deck1, deck2, details, totalSeats, availableSeats}; null = "Not Configured".
    config: Mapped[dict | None] = mapped_column(JSON(none_as_null=True), nullable=True)

    @property
    def configured(self) -> bool:
        return self.config is not None

    @property
    def total_seats(self) -> int | None:
        return (self.config or {}).get("totalSeats")

    @property
    def available_seats(self) -> int | None:
        return (self.config or {}).get("availableSeats")
