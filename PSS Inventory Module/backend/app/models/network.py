"""Connecting flights (two scheduled flights sold as one journey via a hub) and timetable publications."""

from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime
from app.models.master import Audited


class ConnectingFlight(Audited, Base):
    """The route, transit time and connection-time limits are derived from the schedules and the hub's
    DCS configuration, and stored (recomputed on every save)."""

    __tablename__ = "connecting_flights"

    id: Mapped[int] = mapped_column(primary_key=True)
    first_flight_number: Mapped[str] = mapped_column(String(8))
    second_flight_number: Mapped[str] = mapped_column(String(8))
    valid_from: Mapped[date] = mapped_column(Date)
    valid_to: Mapped[date] = mapped_column(Date)
    #: Weekdays (1 = Monday) the first flight departs on for this connection.
    operating_days: Mapped[list[int]] = mapped_column(JSON)
    #: Share of the through fare for segment 1; segment 2 gets the rest.
    first_segment_fare_pct: Mapped[int] = mapped_column(Integer)
    published: Mapped[bool] = mapped_column(Boolean, default=True)
    #: How the route was set up: "manual" (typed in the form) or "auto" (generated).
    mode: Mapped[str] = mapped_column(String(8), default="manual", server_default="manual")
    # ---- derived ----
    origin: Mapped[str] = mapped_column(String(3))
    hub: Mapped[str] = mapped_column(String(3))
    destination: Mapped[str] = mapped_column(String(3))
    transit_minutes: Mapped[int] = mapped_column(Integer)
    overnight: Mapped[bool] = mapped_column(Boolean)
    #: domDom | intlDom | domIntl | intlIntl
    connection_kind: Mapped[str] = mapped_column(String(8))
    min_connection_minutes: Mapped[int] = mapped_column(Integer)
    max_connection_minutes: Mapped[int] = mapped_column(Integer)
    connection_count: Mapped[int] = mapped_column(Integer)


class TimetablePublication(Base):
    """A published timetable version: the window, counts and a fingerprint of its content."""

    __tablename__ = "timetable_publications"

    #: Version number, 1..n.
    id: Mapped[int] = mapped_column(primary_key=True)
    from_: Mapped[date] = mapped_column("from_date", Date)
    to: Mapped[date] = mapped_column("to_date", Date)
    note: Mapped[str] = mapped_column(String(200), default="")
    route_count: Mapped[int] = mapped_column(Integer)
    entry_count: Mapped[int] = mapped_column(Integer)
    fingerprint: Mapped[str] = mapped_column(String(16))
    published_at: Mapped[datetime] = mapped_column(UTCDateTime)
    published_by: Mapped[str] = mapped_column(String(80))
