"""Message exchange of a dated flight (Flight List > Message exchange): the GDS queues (SSM/ASM and AVS), the messages
imported from partners, the outbox of hand-written messages, and the generated OAG schedule files.

Messages are keyed by the dated flight's code ("BS101-2026-10-28"), not a foreign key, so they survive a re-seed
of the schedules. Each (flight, store) is filled with its stable demo messages the first time it is opened
(`flight_message_seeds` remembers that), after which the rows are the data.
"""

from datetime import datetime

from sqlalchemy import JSON, Boolean, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime


class FlightMessageSeed(Base):
    """Marks that a message store of a flight has been generated (so emptying it doesn't bring the demo data back)."""

    __tablename__ = "flight_message_seeds"

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_code: Mapped[str] = mapped_column(String(24))
    #: ssm | avs (queues), avs-import | ssim-import, outbox
    store: Mapped[str] = mapped_column(String(16))

    __table_args__ = (UniqueConstraint("flight_code", "store"),)


class FlightQueueMessage(Base):
    """A message sent to the GDS queue (SSM, ASM, AVS or AVS RECAP)."""

    __tablename__ = "flight_queue_messages"
    __table_args__ = (UniqueConstraint("flight_code", "queue", "msg_no"), Index("ix_fqm_flight", "flight_code", "queue"))

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_code: Mapped[str] = mapped_column(String(24))
    #: ssm | avs
    queue: Mapped[str] = mapped_column(String(8))
    #: The message id shown to users (#189300000...).
    msg_no: Mapped[int] = mapped_column(Integer)
    type: Mapped[str] = mapped_column(String(12))
    action: Mapped[str] = mapped_column(String(12))
    scope: Mapped[str] = mapped_column(String(80), default="")
    hdr: Mapped[str] = mapped_column(String(24))
    orig: Mapped[str] = mapped_column(String(40))
    lines: Mapped[list[str]] = mapped_column(JSON)
    airline: Mapped[str] = mapped_column(String(3))
    number: Mapped[str] = mapped_column(String(6))
    flight: Mapped[str] = mapped_column(String(10))
    period_start: Mapped[datetime] = mapped_column(UTCDateTime)
    period_end: Mapped[datetime] = mapped_column(UTCDateTime)
    partner: Mapped[str] = mapped_column(String(4))
    partner_name: Mapped[str] = mapped_column(String(40))
    transport: Mapped[str] = mapped_column(String(4))
    #: Sent | Not Sent | Invalid Address | Invalid Message
    status: Mapped[str] = mapped_column(String(16))
    error: Mapped[str] = mapped_column(String(200), default="")
    #: High | Medium | Low | None
    priority: Mapped[str] = mapped_column(String(8))
    created_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    sent_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    modified_by: Mapped[str] = mapped_column(String(80))
    modified_at: Mapped[datetime] = mapped_column(UTCDateTime)
    gds_message_id: Mapped[int] = mapped_column(Integer)


class FlightImportMessage(Base):
    """An availability (AVS) or schedule (SSIM) message received from a partner."""

    __tablename__ = "flight_import_messages"
    __table_args__ = (UniqueConstraint("flight_code", "kind", "msg_no"), Index("ix_fim_flight", "flight_code", "kind"))

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_code: Mapped[str] = mapped_column(String(24))
    #: avs | ssim
    kind: Mapped[str] = mapped_column(String(6))
    msg_no: Mapped[int] = mapped_column(Integer)
    type: Mapped[str] = mapped_column(String(12))
    partner: Mapped[str] = mapped_column(String(4))
    partner_name: Mapped[str] = mapped_column(String(40))
    airline: Mapped[str] = mapped_column(String(3))
    number: Mapped[str] = mapped_column(String(6))
    flight: Mapped[str] = mapped_column(String(10))
    flight_day: Mapped[datetime] = mapped_column(UTCDateTime)
    hdr: Mapped[str] = mapped_column(String(24))
    text: Mapped[str] = mapped_column(Text)
    #: Imported | Pending | Invalid Message | Invalid Address
    status: Mapped[str] = mapped_column(String(16))
    error: Mapped[str] = mapped_column(String(200), default="")
    priority: Mapped[str] = mapped_column(String(8))
    created_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    received_at: Mapped[datetime] = mapped_column(UTCDateTime)
    modified_by: Mapped[str] = mapped_column(String(80))
    modified_at: Mapped[datetime] = mapped_column(UTCDateTime)


class FlightOutboxMessage(Base):
    """A message in the flight's outbox (written by hand or generated), optionally scheduled for later."""

    __tablename__ = "flight_outbox_messages"
    __table_args__ = (UniqueConstraint("flight_code", "msg_no"), Index("ix_fom_flight", "flight_code"))

    id: Mapped[int] = mapped_column(primary_key=True)
    flight_code: Mapped[str] = mapped_column(String(24))
    msg_no: Mapped[int] = mapped_column(Integer)
    type: Mapped[str] = mapped_column(String(8))
    hdr: Mapped[str] = mapped_column(Text)
    content: Mapped[str] = mapped_column(Text)
    airline: Mapped[str] = mapped_column(String(3))
    number: Mapped[str] = mapped_column(String(6))
    flight: Mapped[str] = mapped_column(String(10))
    flight_day: Mapped[datetime] = mapped_column(UTCDateTime)
    partner: Mapped[str] = mapped_column(String(4))
    partner_name: Mapped[str] = mapped_column(String(40))
    #: Sent | Not Sent | Invalid Address | Invalid Message
    status: Mapped[str] = mapped_column(String(16))
    error: Mapped[str] = mapped_column(String(200), default="")
    priority: Mapped[str] = mapped_column(String(8))
    created_by: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    #: When to send it (null = immediately); once sent, when it was sent.
    send_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    modified_by: Mapped[str] = mapped_column(String(80))
    modified_at: Mapped[datetime] = mapped_column(UTCDateTime)
    gds_message_id: Mapped[int] = mapped_column(Integer)


class OagFile(Base):
    """A generated OAG schedule publication file (the Excel request form)."""

    __tablename__ = "oag_files"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime)
    size: Mapped[int] = mapped_column(Integer, default=0)
    from_date: Mapped[str] = mapped_column(String(10))
    to_date: Mapped[str] = mapped_column(String(10))
    programs: Mapped[bool] = mapped_column(Boolean, default=False)
    classes: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by: Mapped[str] = mapped_column(String(80), default="")
