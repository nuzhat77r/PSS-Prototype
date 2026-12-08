"""Offer templates (seat allocation by cabin, group and RBD) and the background jobs that apply them to flights."""

from datetime import datetime

from sqlalchemy import JSON, Boolean, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime
from app.models.master import Audited


class OfferTemplate(Audited, Base):
    """Ids are stable (the prototype's 101–120 onwards); schedules and dated flights refer to them."""

    __tablename__ = "offer_templates"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(120), default="")
    status: Mapped[str] = mapped_column(String(10))
    #: {"cabins": [...], "groups": [...], "rbds": [...]} (see Allocation in the API contract)
    allocation: Mapped[dict] = mapped_column(JSON)
    #: {"aircraftTypes", "cityPairs", "flightNumbers", "partners", "codeshareTypes"}
    restrictions: Mapped[dict] = mapped_column(JSON)
    #: Validity window shown in the list, e.g. "01NOV26 00:00 – 31OCT27 23:59" (empty = not set).
    period: Mapped[str] = mapped_column(String(60), default="", server_default="")
    #: Operating days of the validity window, "1234567" (1 = Monday).
    days: Mapped[str] = mapped_column(String(7), default="1234567", server_default="1234567")
    #: Load-factor band (%) the template is meant for; the list's range filter looks at it.
    load_factor_from: Mapped[int | None] = mapped_column(Integer)
    load_factor_to: Mapped[int | None] = mapped_column(Integer)
    #: Applied somewhere (set once its restrictions have been customised); "display only not used templates" filters on it.
    used: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0")
    #: Restrictions Log: [{"action": CREATED|MODIFIED|ACTIVATED|RESTRICTION|DEACTIVATED, "description", "date": "YYYY-MM-DD HH:MM", "user", "pos"}]
    restriction_log: Mapped[list[dict]] = mapped_column(JSON, default=list)


class BackgroundJob(Base):
    """Applies a schedule's offer template to its flights that haven't departed yet.

    Runs on the in-process job worker; `results` has one entry per flight, `progress_pct` is updated as it goes.
    """

    __tablename__ = "background_jobs"
    __table_args__ = (Index("ix_background_jobs_status", "status"), Index("ix_background_jobs_schedule", "schedule_id"))

    id: Mapped[int] = mapped_column(primary_key=True)
    type: Mapped[str] = mapped_column(String(30), default="APPLY_OFFER_TEMPLATE")
    #: Not a foreign key: the job record outlives a deleted schedule.
    schedule_id: Mapped[int] = mapped_column(Integer)
    flight_number: Mapped[str] = mapped_column(String(8))
    template_id: Mapped[int] = mapped_column(Integer)
    template_name: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    created_by: Mapped[str] = mapped_column(String(80))
    started_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    #: queued | processing | succeeded | partial | failed
    status: Mapped[str] = mapped_column(String(12), default="queued")
    progress_pct: Mapped[int] = mapped_column(Integer, default=0)
    total: Mapped[int] = mapped_column(Integer, default=0)
    applied: Mapped[int] = mapped_column(Integer, default=0)
    skipped: Mapped[int] = mapped_column(Integer, default=0)
    failed: Mapped[int] = mapped_column(Integer, default=0)
    #: [{"flightId", "outcome": applied|skipped|failed, "message"}]
    results: Mapped[list[dict]] = mapped_column(JSON, default=list)
    #: Set when the job itself couldn't run (e.g. the schedule was deleted).
    error: Mapped[str | None] = mapped_column(String(300))
