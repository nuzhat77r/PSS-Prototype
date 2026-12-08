"""Message exchange of a dated flight (Flight List > Message exchange) and the OAG files.

    GET    /dated-flights/{code}/messages/queue?queue=ssm|avs       messages sent to the GDS queue (SSM/ASM, AVS)
    POST   /dated-flights/{code}/messages/queue/resend              resend Not Sent / Invalid Address messages
    GET    /dated-flights/{code}/messages/imports?kind=avs|ssim     messages received from partners
    GET    /dated-flights/{code}/messages/outbox                    the flight's outbox
    POST   /dated-flights/{code}/messages/outbox                    write a message
    PUT    /dated-flights/{code}/messages/outbox/{id}               modify a message
    DELETE /dated-flights/{code}/messages/outbox/{id}               delete a message
    POST   /dated-flights/{code}/messages/outbox/mark-sent          mark everything waiting as sent to the GDS
    GET/POST /oag-files, POST /oag-files/delete                     generated OAG schedule files

The demo messages of a flight are generated, once, when its store is first opened (app.seed.flight_messages).
"""

import re
from datetime import date, datetime, timedelta
from typing import Literal

from fastapi import APIRouter
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import User
from app.deps import Db, Now
from app.errors import ApiError
from app.models import DatedFlight, FlightSchedule
from app.models.flight_messages import FlightImportMessage, FlightOutboxMessage, FlightQueueMessage, OagFile
from app.flights.generation import effective_legs
from app.resources import dated_flights
from app.schemas import ApiModel
from app.seed import flight_messages as gen

MAX_OAG_FILES = 2
OUTBOX_TYPES = gen.OUTBOX_TYPES
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
RESENDABLE = ("Not Sent", "Invalid Address")
MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


# ---------- output shapes ----------


class QueueMessageOut(ApiModel):
    id: int
    type: str
    action: str
    scope: str
    hdr: str
    orig: str
    lines: list[str]
    airline: str
    number: str
    flight: str
    period_start: datetime
    period_end: datetime
    partner: str
    partner_name: str
    transport: str
    status: str
    error: str
    priority: str
    created_by: str
    created_at: datetime
    sent_at: datetime | None
    modified_by: str
    modified_at: datetime
    gds_message_id: int


class ImportMessageOut(ApiModel):
    id: int
    type: str
    partner: str
    partner_name: str
    airline: str
    number: str
    flight: str
    flight_day: datetime
    hdr: str
    text: str
    status: str
    error: str
    priority: str
    created_by: str
    created_at: datetime
    received_at: datetime
    modified_by: str
    modified_at: datetime


class OutboxMessageOut(ApiModel):
    id: int
    type: str
    hdr: str
    content: str
    airline: str
    number: str
    flight: str
    flight_day: datetime
    partner: str
    partner_name: str
    status: str
    error: str
    priority: str
    created_by: str
    created_at: datetime
    send_at: datetime | None
    modified_by: str
    modified_at: datetime
    gds_message_id: int


class OagFileOut(ApiModel):
    id: int
    name: str
    created_at: datetime
    size: int
    from_: str = Field(alias="from")
    to: str
    programs: bool
    classes: bool


def queue_out(m: FlightQueueMessage) -> QueueMessageOut:
    return QueueMessageOut(
        id=m.msg_no, type=m.type, action=m.action, scope=m.scope, hdr=m.hdr, orig=m.orig, lines=m.lines, airline=m.airline, number=m.number, flight=m.flight, period_start=m.period_start,
        period_end=m.period_end, partner=m.partner, partner_name=m.partner_name, transport=m.transport, status=m.status, error=m.error, priority=m.priority, created_by=m.created_by,
        created_at=m.created_at, sent_at=m.sent_at, modified_by=m.modified_by, modified_at=m.modified_at, gds_message_id=m.gds_message_id,
    )


def import_out(m: FlightImportMessage) -> ImportMessageOut:
    return ImportMessageOut(
        id=m.msg_no, type=m.type, partner=m.partner, partner_name=m.partner_name, airline=m.airline, number=m.number, flight=m.flight, flight_day=m.flight_day, hdr=m.hdr, text=m.text,
        status=m.status, error=m.error, priority=m.priority, created_by=m.created_by, created_at=m.created_at, received_at=m.received_at, modified_by=m.modified_by, modified_at=m.modified_at,
    )


def outbox_out(m: FlightOutboxMessage) -> OutboxMessageOut:
    return OutboxMessageOut(
        id=m.msg_no, type=m.type, hdr=m.hdr, content=m.content, airline=m.airline, number=m.number, flight=m.flight, flight_day=m.flight_day, partner=m.partner, partner_name=m.partner_name,
        status=m.status, error=m.error, priority=m.priority, created_by=m.created_by, created_at=m.created_at, send_at=m.send_at, modified_by=m.modified_by, modified_at=m.modified_at,
        gds_message_id=m.gds_message_id,
    )


def oag_out(f: OagFile) -> OagFileOut:
    return OagFileOut(id=f.id, name=f.name, created_at=f.created_at, size=f.size, from_=f.from_date, to=f.to_date, programs=f.programs, classes=f.classes)


# ---------- the flight ----------


def _ctx(legs: list[dict], number: str, day: date, aircraft: str, capacity: int) -> gen.FlightCtx:
    return gen.FlightCtx(
        flight=number, dep=legs[0]["origin"] if legs else "DAC", arr=legs[-1]["destination"] if legs else "", dep_time=(legs[0].get("departureTime") if legs else None) or "08:00",
        arr_time=(legs[-1].get("arrivalTime") if legs else None) or "09:00", aircraft=aircraft or "", capacity=capacity,
        day_ms=int(datetime(day.year, day.month, day.day, tzinfo=gen.UTC).timestamp() * 1000),
    )


def flight_ctx(db: Session, code: str, now: datetime) -> tuple[gen.FlightCtx, list[gen.FlightCtx]]:
    """The flight, and a few other flights around its date whose messages get mixed into its queues."""
    df = dated_flights.find(db, code)
    v = dated_flights.view(db, df, now)
    mine = _ctx(v.legs, v.flight_number, v.date, v.aircraft_type, v.capacity)
    rows = db.execute(
        select(DatedFlight, FlightSchedule).join(FlightSchedule, FlightSchedule.id == DatedFlight.schedule_id)
        .where(FlightSchedule.status == "active", DatedFlight.date >= v.date - timedelta(days=15), DatedFlight.date <= v.date + timedelta(days=15), DatedFlight.flight_number != v.flight_number)
        .order_by(DatedFlight.flight_number, DatedFlight.date)
    ).all()
    others: dict[str, gen.FlightCtx] = {}
    for d, s in rows:
        if d.flight_number not in others and len(others) < 12:
            others[d.flight_number] = _ctx(effective_legs(s, d), d.flight_number, d.date, "", mine.capacity)
    return mine, list(others.values())


def _open(db: Session, code: str, store: str, now: datetime) -> None:
    mine, others = flight_ctx(db, code, now)
    gen.ensure(db, code, store, mine, others, now)
    db.commit()


# ---------- the GDS queue (SSM / ASM / AVS) ----------

router = APIRouter(prefix="/dated-flights/{code}/messages", tags=["Flight messages"])


@router.get("/queue", response_model=list[QueueMessageOut])
def get_queue(db: Db, now: Now, code: str, queue: Literal["ssm", "avs"] = "ssm"):
    """Messages sent to the GDS queue for this flight, oldest first."""
    _open(db, code, queue, now)
    return [queue_out(m) for m in db.scalars(select(FlightQueueMessage).where(FlightQueueMessage.flight_code == code, FlightQueueMessage.queue == queue).order_by(FlightQueueMessage.created_at, FlightQueueMessage.msg_no))]


class ResendRequest(ApiModel):
    queue: Literal["ssm", "avs"] = "ssm"
    ids: list[int]


class ResendResult(ApiModel):
    resent: int
    messages: list[QueueMessageOut]


@router.post("/queue/resend", response_model=ResendResult)
def resend(db: Db, now: Now, user: User, code: str, body: ResendRequest):
    """Resend messages that are Not Sent or have an Invalid Address (Invalid Message ones must be corrected first)."""
    _open(db, code, body.queue, now)
    rows = db.scalars(select(FlightQueueMessage).where(FlightQueueMessage.flight_code == code, FlightQueueMessage.queue == body.queue, FlightQueueMessage.msg_no.in_(body.ids))).all()
    done = []
    for m in rows:
        if m.status not in RESENDABLE:
            continue
        m.status, m.error, m.priority, m.sent_at, m.modified_by, m.modified_at = "Sent", "", "None", now, user, now
        done.append(m)
    db.commit()
    return ResendResult(resent=len(done), messages=[queue_out(m) for m in done])


# ---------- messages received from partners ----------


@router.get("/imports", response_model=list[ImportMessageOut])
def get_imports(db: Db, now: Now, code: str, kind: Literal["avs", "ssim"] = "avs"):
    """AVS / SSIM messages imported from partners for this flight, oldest first."""
    _open(db, code, f"{kind}-import", now)
    return [import_out(m) for m in db.scalars(select(FlightImportMessage).where(FlightImportMessage.flight_code == code, FlightImportMessage.kind == kind).order_by(FlightImportMessage.created_at, FlightImportMessage.msg_no))]


# ---------- the outbox ----------


class OutboxInput(ApiModel):
    type: str = ""
    hdr: str = ""
    content: str = ""
    #: When to send it (null = immediately).
    send_at: datetime | None = None


class MarkSent(ApiModel):
    #: Use the GDS test addresses (default) instead of the live ones.
    test: bool = True


class MarkSentResult(ApiModel):
    marked: int
    test: bool


def _check(body: OutboxInput) -> tuple[str, str, str]:
    errors: dict[str, str] = {}
    typ, hdr, content = body.type.strip(), body.hdr.strip(), body.content.rstrip()
    if not typ:
        errors["type"] = "Select a message type."
    elif typ not in OUTBOX_TYPES:
        errors["type"] = "Unknown message type."
    if not hdr:
        errors["hdr"] = "The message header is required."
    if not content.strip():
        errors["content"] = "The message content is required."
    if errors:
        raise ApiError(400, "Validation failed", errors)
    return typ, hdr, content


def _scheduled(send_at: datetime | None, now: datetime) -> str:
    return "Scheduled - will be sent at the chosen time" if send_at and send_at > now else "Queued - waiting for the next transmission window"


def _outbox_row(db: Session, code: str, msg_id: int) -> FlightOutboxMessage:
    m = db.scalar(select(FlightOutboxMessage).where(FlightOutboxMessage.flight_code == code, FlightOutboxMessage.msg_no == msg_id))
    if m is None:
        raise ApiError(404, "Message not found")
    return m


@router.get("/outbox", response_model=list[OutboxMessageOut])
def get_outbox(db: Db, now: Now, code: str):
    """The flight's outbox: sent, waiting and failed messages, oldest first."""
    _open(db, code, "outbox", now)
    return [outbox_out(m) for m in db.scalars(select(FlightOutboxMessage).where(FlightOutboxMessage.flight_code == code).order_by(FlightOutboxMessage.created_at, FlightOutboxMessage.msg_no))]


@router.post("/outbox", response_model=OutboxMessageOut, status_code=201)
def add_outbox(db: Db, now: Now, user: User, code: str, body: OutboxInput):
    """Writes a message: it waits in the outbox (Not Sent) until it is sent now or at the chosen time."""
    typ, hdr, content = _check(body)
    _open(db, code, "outbox", now)
    mine, _ = flight_ctx(db, code, now)
    top = max((n for n in db.scalars(select(FlightOutboxMessage.msg_no).where(FlightOutboxMessage.flight_code == code))), default=gen.OUTBOX_BASE)
    m = FlightOutboxMessage(
        flight_code=code, msg_no=max(top, gen.OUTBOX_BASE) + 1, type=typ, hdr=hdr, content=content, airline=mine.al, number=mine.num, flight=mine.flight, flight_day=gen.utc(mine.day_ms),
        partner="1S", partner_name="Sabre 1S", status="Not Sent", error=_scheduled(body.send_at, now), priority="Low", created_by=user, created_at=now, send_at=body.send_at,
        modified_by=user, modified_at=now, gds_message_id=7_000_000 + (len(code) * 7919 + int(now.timestamp())) % 2_999_999,
    )
    db.add(m)
    db.commit()
    return outbox_out(m)


@router.put("/outbox/{msg_id}", response_model=OutboxMessageOut)
def modify_outbox(db: Db, now: Now, user: User, code: str, msg_id: int, body: OutboxInput):
    """Changes a message. One that was already sent keeps its status; any other goes back to waiting."""
    typ, hdr, content = _check(body)
    m = _outbox_row(db, code, msg_id)
    m.type, m.hdr, m.content, m.send_at, m.modified_by, m.modified_at = typ, hdr, content, body.send_at, user, now
    if m.status != "Sent":
        m.status, m.error, m.priority = "Not Sent", _scheduled(body.send_at, now), "Low"
    db.commit()
    return outbox_out(m)


@router.delete("/outbox/{msg_id}", status_code=204)
def delete_outbox(db: Db, code: str, msg_id: int):
    db.delete(_outbox_row(db, code, msg_id))
    db.commit()


@router.post("/outbox/mark-sent", response_model=MarkSentResult)
def mark_sent(db: Db, now: Now, user: User, code: str, body: MarkSent):
    """Marks every message waiting in the outbox (Not Sent) as sent to the GDS, without transmitting anything."""
    _open(db, code, "outbox", now)
    rows = db.scalars(select(FlightOutboxMessage).where(FlightOutboxMessage.flight_code == code, FlightOutboxMessage.status == "Not Sent")).all()
    for m in rows:
        m.status, m.error, m.priority, m.send_at, m.modified_by, m.modified_at = "Sent", "", "None", now, user, now
    db.commit()
    return MarkSentResult(marked=len(rows), test=body.test)


# ---------- OAG files (not tied to one flight) ----------

oag = APIRouter(prefix="/oag-files", tags=["Flight messages"])


class OagInput(ApiModel):
    from_: str = Field(alias="from")
    to: str
    programs: bool = False
    classes: bool = False
    #: Size in bytes of the generated workbook.
    size: int = 0


class OagDelete(ApiModel):
    ids: list[int]


def _oag_name(d: str) -> str:
    y, m, day = d.split("-")
    return f"{y}{MON[int(m) - 1]}{day}"


@oag.get("", response_model=list[OagFileOut])
def list_oag(db: Db):
    gen.ensure_oag(db)
    db.commit()
    return [oag_out(f) for f in db.scalars(select(OagFile).order_by(OagFile.created_at.desc(), OagFile.id.desc()))]


@oag.post("", response_model=OagFileOut, status_code=201)
def create_oag(db: Db, now: Now, user: User, body: OagInput):
    errors: dict[str, str] = {}
    for key, v in (("from", body.from_), ("to", body.to)):
        try:
            if not DATE_RE.match(v or ""):
                raise ValueError
            date.fromisoformat(v)
        except ValueError:
            errors[key] = "Enter the period start and end dates"
    if errors:
        raise ApiError(400, "Validation failed", errors)
    if body.from_ > body.to:
        raise ApiError(400, "Validation failed", {"to": "The period start must be on or before the period end"})
    gen.ensure_oag(db)
    if len(db.scalars(select(OagFile.id)).all()) >= MAX_OAG_FILES:
        raise ApiError(409, "No schedule to publish")
    f = OagFile(name=f"PublishOAG.[{_oag_name(body.from_)}].[{_oag_name(body.to)}].xls", created_at=now, size=max(0, body.size), from_date=body.from_, to_date=body.to, programs=body.programs, classes=body.classes, created_by=user)
    db.add(f)
    db.commit()
    return oag_out(f)


@oag.post("/delete", response_model=dict)
def delete_oag(db: Db, body: OagDelete):
    """Permanently deletes the selected files."""
    n = 0
    for f in db.scalars(select(OagFile).where(OagFile.id.in_(body.ids))):
        db.delete(f)
        n += 1
    db.commit()
    return {"deleted": n}


def routers() -> list[APIRouter]:
    return [router, oag]
