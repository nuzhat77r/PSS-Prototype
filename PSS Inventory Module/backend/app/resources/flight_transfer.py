"""Flight List: Transfer Pax booking cards and Booking in Progress (additive endpoints, nothing existing changes).

    GET /dated-flights/{code}/transfer-pnrs?includeCancelled=   PNR cards of the flight with the passenger details the
                                                                Passenger Transfer screen shows (DOB, passport, agency, coupon state...)
    GET /dated-flights/{code}/bookings-in-progress              Sales seat holds still open on the flight, and bookings
                                                                made but not yet ticketed (the seats Sales has set aside)
"""

from collections import defaultdict
from datetime import datetime

from fastapi import APIRouter, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.deps import Db, Now
from app.models import Booking, DatedFlight, Flight, Passenger, SeatHold, SeatHoldLeg
from app.resources.dated_flights import CHANNEL_LABEL, active, find
from app.resources.flight_passengers import build_manifest, display_name
from app.schemas import ApiModel

router = APIRouter(prefix="/dated-flights", tags=["Flight transfer"])
BY_ALIAS = {"response_model_by_alias": True}


class TransferPax(ApiModel):
    title: str
    kind: str
    name: str
    dob: str
    passport: str
    agency: str
    #: Departure Flight | Return Flight
    flight: str
    ticket: str
    coupon: int
    #: Issued (HK) | Option (HK) | Booked (HK) | Cancelled (XX) ...
    state: str
    #: "AD : KCAN6M"
    type_line: str
    cabin_code: str
    rbd: str


class TransferPnr(ApiModel):
    locator: str
    gds_locator: str
    cabin_code: str
    status: str
    cancelled: bool
    booked_by: str
    passengers: list[TransferPax]


@router.get("/{code}/transfer-pnrs", response_model=list[TransferPnr], **BY_ALIAS)
def transfer_pnrs(db: Db, now: Now, code: str, include_cancelled: bool = Query(False, alias="includeCancelled")):
    df = find(db, code)
    if df.status == "cancelled":
        return []
    manifest = build_manifest(db, df, now)
    # A multi-leg flight lists a passenger once per leg; the cards show each passenger once.
    grouped: dict[str, dict] = {}
    seen: set[tuple[str, str, str]] = set()
    channel = {b.pnr: b.channel for b in db.scalars(select(Booking).where(Booking.pnr.in_({r.pnr for r in manifest.rows}))).all()} if manifest.rows else {}
    for r in manifest.rows:
        if r.cancelled and not include_cancelled:
            continue
        g = grouped.setdefault(r.pnr, {"gds": r.gds_locator, "cabin": r.cabin, "cancelled": r.cancelled, "direction": r.direction, "pax": []})
        key = (r.pnr, r.name, r.passport)
        if key in seen:
            continue
        seen.add(key)
        fare = r.fare_class or ""
        g["pax"].append(
            TransferPax(
                title=r.title, kind=r.kind, name=r.name, dob=r.dob, passport=r.passport, agency=r.issuing_agency, flight="Return Flight" if r.direction == "Inbound" else "Departure Flight",
                ticket=r.ticket, coupon=1, state=r.status, type_line=f"{r.code} : {fare}", cabin_code=r.cabin, rbd=r.rbd,
            )
        )
    return [
        TransferPnr(
            locator=loc, gds_locator=g["gds"], cabin_code=g["cabin"], status="Cancelled" if g["cancelled"] else ("Return Flight" if g["direction"] == "Inbound" else "Departure Flight"),
            cancelled=g["cancelled"], booked_by=CHANNEL_LABEL.get(channel.get(loc, ""), channel.get(loc, "")), passengers=g["pax"],
        )
        for loc, g in grouped.items()
    ]


# ---------- Booking in Progress ----------


class ProgressItem(ApiModel):
    #: hold | booking
    kind: str
    #: The hold reference (H7K2M9QXA) or the PNR.
    reference: str
    channel: str
    channel_label: str
    created_at: datetime
    created_by: str | None
    #: Holds: when the seats are released. Bookings: the ticketing time limit (null = none set).
    expires_at: datetime | None
    seats: int
    cabin_code: str
    rbd: str
    #: Seat hold | Awaiting ticketing
    status: str
    origin: str
    destination: str
    passengers: list[str]


class ProgressCabin(ApiModel):
    cabin_code: str
    held: int
    awaiting_ticketing: int


class ProgressOut(ApiModel):
    flight_id: str
    held_seats: int
    awaiting_ticketing_seats: int
    cabins: list[ProgressCabin]
    items: list[ProgressItem]


@router.get("/{code}/bookings-in-progress", response_model=ProgressOut, **BY_ALIAS)
def bookings_in_progress(db: Db, now: Now, code: str):
    df = find(db, code)
    legs = {f.id: f for f in df.legs}
    items: list[ProgressItem] = []
    if legs and df.status != "cancelled":
        items += _holds(db, df, legs, now)
        items += _unticketed(db, legs, now)
    items.sort(key=lambda i: i.created_at, reverse=True)
    per: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for i in items:
        per[i.cabin_code][0 if i.kind == "hold" else 1] += i.seats
    return ProgressOut(
        flight_id=df.code, held_seats=sum(i.seats for i in items if i.kind == "hold"), awaiting_ticketing_seats=sum(i.seats for i in items if i.kind == "booking"),
        cabins=[ProgressCabin(cabin_code=c, held=v[0], awaiting_ticketing=v[1]) for c, v in sorted(per.items())], items=items,
    )


def _holds(db: Session, df: DatedFlight, legs: dict[int, Flight], now: datetime) -> list[ProgressItem]:
    rows = db.execute(
        select(SeatHold, SeatHoldLeg).join(SeatHoldLeg, SeatHoldLeg.hold_id == SeatHold.id).where(SeatHoldLeg.flight_id.in_(list(legs)), SeatHold.status == "active", SeatHold.expires_at > now)
    ).all()
    per_hold: dict[str, list] = {}
    for h, leg in rows:
        per_hold.setdefault(h.id, [h, []])[1].append(leg)
    out = []
    for h, hl in per_hold.values():
        first = min(hl, key=lambda x: legs[x.flight_id].leg_index)
        last = max(hl, key=lambda x: legs[x.flight_id].leg_index)
        out.append(
            ProgressItem(
                kind="hold", reference=h.id, channel=h.channel, channel_label=CHANNEL_LABEL.get(h.channel, h.channel), created_at=h.created_at, created_by=h.created_by, expires_at=h.expires_at,
                seats=max(x.seats for x in hl), cabin_code=first.cabin_code, rbd=first.rbd, status="Seat hold",
                origin=legs[first.flight_id].route.origin, destination=legs[last.flight_id].route.destination, passengers=[],
            )
        )
    return out


def _unticketed(db: Session, legs: dict[int, Flight], now: datetime) -> list[ProgressItem]:
    """Bookings with a passenger on the flight who isn't ticketed yet, whose time limit hasn't passed."""
    rows = db.execute(
        select(Booking, Passenger)
        .join(Passenger, Passenger.booking_id == Booking.id)
        .where(
            Passenger.flight_id.in_(list(legs)), active(now), or_(Passenger.ticketed_at.is_(None), Passenger.ticketed_at > now),
            or_(Booking.ticket_time_limit.is_(None), Booking.ticket_time_limit > now),
        )
        .order_by(Booking.created_at, Passenger.id)
    ).all()
    grouped: dict[int, tuple[Booking, list[Passenger]]] = {}
    for b, p in rows:
        grouped.setdefault(b.id, (b, []))[1].append(p)
    out = []
    for b, ps in grouped.values():
        on = sorted({legs[p.flight_id].leg_index for p in ps})
        first, last = legs[next(p.flight_id for p in ps if legs[p.flight_id].leg_index == on[0])], legs[next(p.flight_id for p in ps if legs[p.flight_id].leg_index == on[-1])]
        seats = sum(1 for p in ps if p.pax_type != "INF" and legs[p.flight_id].leg_index == on[0])
        names = []
        for p in ps:
            n = display_name(p.name or "") or "UNKNOWN"
            if n not in names:
                names.append(n)
        out.append(
            ProgressItem(
                kind="booking", reference=b.pnr, channel=b.channel, channel_label=CHANNEL_LABEL.get(b.channel, b.channel), created_at=b.created_at, created_by=b.created_by, expires_at=b.ticket_time_limit,
                seats=seats, cabin_code=ps[0].cabin_code, rbd=ps[0].rbd, status="Awaiting ticketing", origin=first.route.origin, destination=last.route.destination, passengers=names,
            )
        )
    return out
