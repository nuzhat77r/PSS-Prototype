"""Selling seats: holds, bookings, tickets and cancellations against live RBD availability.

A segment is one dated flight from `origin` to `destination` (default: its whole route), in one RBD.
Seats are checked on every leg the segment covers:
  - flights with an applied offer template sell by RBD (see app/offers/inventory.py);
  - flights without one sell by cabin, up to the aircraft's seats.
Checks and writes happen under one lock (plus row locks on PostgreSQL), so two requests can't sell the
same last seat. The lock is per process: run a single API process until the store moves to PostgreSQL.
"""

import re
import secrets
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, is_int, is_number
from app.flights.generation import cabin_layout, effective_aircraft
from app.models import Aircraft, Booking, DatedFlight, Flight, FlightSchedule, OfferTemplate, Passenger, Rbd, SeatHold, SeatHoldLeg
from app.offers.inventory import effective_allocation, hold_counts, leg_counts, rbd_rows, rbd_rules, taken

#: Booking channels, and the RBD time-limit channel each follows.
CHANNELS = ("BO", "FO", "AGENCY", "GDS", "WEB", "MOBILE")
TIME_LIMIT_CHANNEL = {"BO": "backOffice", "FO": "frontOffice", "WEB": "frontOffice", "MOBILE": "frontOffice", "AGENCY": "extranetAgency", "GDS": "gds"}
PAX_TYPES = ("ADT", "CHD", "INF")
MAX_SEATS = 9
DEFAULT_HOLD_MINUTES, MAX_HOLD_MINUTES = 15, 60
NAME_RE = re.compile(r"^[A-Z][A-Z '\-]*/[A-Z][A-Z '\-]*$")
PNR_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
FIRST_TICKET = 7792_500_000_000
OVERDUE_REASON = "Ticketing time limit passed"

_lock = threading.Lock()


@contextmanager
def selling(db: Session, flight_ids: list[int] = ()) -> Iterator[None]:
    """Serialise availability checks and the writes that follow (commit inside the block)."""
    with _lock:
        if flight_ids and db.get_bind().dialect.name == "postgresql":
            db.execute(select(DatedFlight.id).where(DatedFlight.id.in_(flight_ids)).order_by(DatedFlight.id).with_for_update())
        yield


def new_id(prefix: str = "H", n: int = 8) -> str:
    return prefix + "".join(secrets.choice(PNR_ALPHABET) for _ in range(n))


def new_pnr(db: Session) -> str:
    while True:
        pnr = new_id("", 6)
        if db.scalar(select(Booking.id).where(Booking.pnr == pnr)) is None:
            return pnr


def route(legs: list[Flight]) -> list[str]:
    return [legs[0].route.origin, *(f.route.destination for f in legs)] if legs else []


def sales_open(df: DatedFlight) -> bool:
    return df.sales_open if df.sales_open is not None else df.schedule.sales_open


# ---------- segments ----------


def resolve(db: Session, raw: list[Any], now: datetime) -> tuple[list[dict], Errors]:
    """Check requested segments; returns the resolved segments (with `df` and `legs`) and errors.

    Errors about the flight's state or seats are `Conflict`s (409); malformed requests are 400.
    """
    e: Errors = {}
    out: list[dict] = []
    if not isinstance(raw, list) or not raw:
        return [], {"segments": "Add at least one segment"}
    if len(raw) > 4:
        return [], {"segments": "At most 4 segments per booking"}
    active_rbds = {r.code: r for r in db.scalars(select(Rbd).where(Rbd.status == "active")).all()}
    seen: set[str] = set()
    for i, s in enumerate(raw):
        k = f"segments.{i}"
        s = s if isinstance(s, dict) else {}
        code = str(s.get("flightId") or "").strip().upper()
        df = db.scalar(select(DatedFlight).join(FlightSchedule, FlightSchedule.id == DatedFlight.schedule_id).where(DatedFlight.code == code, FlightSchedule.status == "active"))
        if df is None:
            e[f"{k}.flightId"] = "Unknown flight"
            continue
        if code in seen:
            e[f"{k}.flightId"] = f"{code} is listed twice"
            continue
        seen.add(code)
        stops = route(df.legs)
        origin = str(s.get("origin") or stops[0]).upper()
        destination = str(s.get("destination") or stops[-1]).upper()
        if origin not in stops[:-1] or destination not in stops[1:] or stops.index(origin) >= stops.index(destination, 1):
            e[f"{k}.destination"] = f"{df.flight_number} flies {'-'.join(stops)}"
            continue
        legs = df.legs[stops.index(origin) : stops.index(destination, 1)]
        rbd = str(s.get("rbd") or "").strip().upper()
        seats = s.get("seats")
        cabin = str(s.get("cabinCode") or "").strip().upper() or None
        if rbd not in active_rbds:
            e[f"{k}.rbd"] = f"{rbd or 'RBD'} isn’t active in RBDs Setup"
        if not (is_int(seats) and 1 <= seats <= MAX_SEATS):
            e[f"{k}.seats"] = f"Seats must be 1–{MAX_SEATS}"
        if f"{k}.rbd" in e or f"{k}.seats" in e:
            continue
        label = f"{df.flight_number} {df.date}"
        closes = legs[0].std - timedelta(minutes=legs[0].check_in_closes_min)
        if df.status == "cancelled":
            e[k] = Conflict(f"{label} is cancelled")
        elif df.locked:
            e[k] = Conflict(f"{label} is locked")
        elif not sales_open(df):
            e[k] = Conflict(f"Sales are closed on {label}")
        elif now >= closes:
            e[k] = Conflict(f"Sales on {label} {origin}-{destination} closed with check-in at {closes:%Y-%m-%d %H:%MZ}")
        if k in e:
            continue
        out.append({"index": i, "df": df, "legs": legs, "origin": origin, "destination": destination, "rbd": rbd, "cabin": cabin, "seats": seats, "label": label})
    if e:
        return out, e
    # Seats, with everything already booked or held on each leg.
    leg_ids = [f.id for seg in out for f in seg["legs"]]
    booked, held = leg_counts(db, leg_ids, now), hold_counts(db, leg_ids, now)
    rules = rbd_rules(db)
    for seg in out:
        k = f"segments.{seg['index']}"
        df, legs, rbd = seg["df"], seg["legs"], seg["rbd"]
        counts = [(booked.get(f.id, {}), held.get(f.id, {})) for f in legs]
        template = db.get(OfferTemplate, df.offer_template_id) if df.offer_template_id else None
        # The aircraft flying this date caps every cabin, whatever the template's stored capacities say.
        reg = effective_aircraft(df.schedule, df)
        seats = dict(cabin_layout(db.scalar(select(Aircraft).where(Aircraft.registration == reg))))
        if template is not None:
            # The same rows the RBD Offer screen and /availability show (nesting, maxAvailability, aircraft).
            row = next((r for r in rbd_rows(effective_allocation(template, df.offer_capacities, df.rbd_offer_overrides), counts, rules, seats) if r["rbdCode"] == rbd), None)
            if row is None:
                e[f"{k}.rbd"] = f"RBD {rbd} isn’t offered on {seg['label']} (template {template.id})"
                continue
            if seg["cabin"] and seg["cabin"] != row["cabinCode"]:
                e[f"{k}.cabinCode"] = f"RBD {rbd} sells cabin {row['cabinCode']} on this flight"
                continue
            if not seats.get(row["cabinCode"]):
                e[k] = Conflict(f"RBD {rbd} sells cabin {row['cabinCode']}, which aircraft {reg} on {seg['label']} doesn’t have")
                continue
            seg["cabin"], left = row["cabinCode"], row["available"]
        else:
            if not seg["cabin"]:
                e[f"{k}.cabinCode"] = f"Choose a cabin: {seg['label']} has no offer template"
                continue
            if seg["cabin"] not in seats:
                e[f"{k}.cabinCode"] = f"The aircraft has no {seg['cabin']} cabin"
                continue
            left = max(0, min(seats[seg["cabin"]] - taken(b, seg["cabin"]) - taken(h, seg["cabin"]) for b, h in counts))
        if left < seg["seats"]:
            e[k] = Conflict(f"Only {left} seat(s) left in {rbd} on {seg['label']} {seg['origin']}-{seg['destination']}")
    return out, e


def segment_json(seg: dict) -> dict:
    return {"flightId": seg["df"].code, "flightNumber": seg["df"].flight_number, "date": seg["df"].date.isoformat(), "origin": seg["origin"], "destination": seg["destination"], "cabinCode": seg["cabin"], "rbd": seg["rbd"], "seats": seg["seats"]}


def create_hold(db: Session, channel: str, segments: list[dict], minutes: int, user: str, now: datetime) -> SeatHold:
    hold = SeatHold(id=new_id(), channel=channel, created_at=now, created_by=user, expires_at=now + timedelta(minutes=minutes), status="active", segments=[segment_json(s) for s in segments])
    hold.legs = [SeatHoldLeg(segment_index=n, flight_id=f.id, cabin_code=s["cabin"], rbd=s["rbd"], seats=s["seats"]) for n, s in enumerate(segments) for f in s["legs"]]
    db.add(hold)
    return hold


def hold_status(h: SeatHold, now: datetime) -> str:
    return "expired" if h.status == "active" and h.expires_at <= now else h.status


# ---------- confirming ----------


#: The time to ticket when a band's own fallback would also be "at once" (afterBookingMinutes 0).
MIN_TIME_LIMIT_MINUTES = 15


def time_limit(db: Session, channel: str, segments: list[tuple[str, datetime, datetime]], now: datetime) -> datetime:
    """Ticketing deadline: the earliest over the segments (rbd, departure, check-in close of its first leg) of
    the RBD's band for the channel, min(booking + afterBookingMinutes, departure − beforeFlightMinutes).
    Without a band, the departure.

    Always after now, so a booking is never overdue (and swept) the moment it's made. When a segment's limit
    comes out at or before now (a booking made inside the band's cut-off, e.g. "20 days before departure"
    with 11 days to go), it becomes now + the band's afterBookingMinutes, or now + 15 minutes if that's
    still not in the future. That fallback is capped at the segment's check-in close: sales stop there
    (`resolve`), and a booking only ticketable after check-in has closed couldn't fly anyway, so this keeps
    the "ticket before you can't sell" rule while staying before the departure. If check-in has already
    closed (a hold confirmed late), the cap is the departure itself.
    """
    rbds = {r.code: r for r in db.scalars(select(Rbd).where(Rbd.code.in_({s[0] for s in segments}))).all()}
    limits = []
    for code, std, closes in segments:
        limit, band = std, None
        t = rbds[code].time_limits if code in rbds else {}
        if t.get("enabled"):
            minutes_out = (std - now).total_seconds() / 60
            band = next((b for b in (t.get("channels") or {}).get(TIME_LIMIT_CHANNEL[channel], []) if b["toMinutes"] <= minutes_out <= b["fromMinutes"]), None)
            if band:
                limit = min(std, now + timedelta(minutes=band["afterBookingMinutes"]), std - timedelta(minutes=band["beforeFlightMinutes"]))
        if limit <= now:
            fallback = now + timedelta(minutes=band["afterBookingMinutes"] if band else 0)
            if fallback <= now:
                fallback = now + timedelta(minutes=MIN_TIME_LIMIT_MINUTES)
            limit = min(fallback, closes if closes > now else std)
        limits.append(limit)
    return min(limits)


def check_passengers(raw: Any, seats: list[int]) -> tuple[list[dict], Errors]:
    """Names as SURNAME/GIVEN; seat-taking passengers (not infants) must fill every segment's seats."""
    e: Errors = {}
    pax = []
    for i, p in enumerate(raw if isinstance(raw, list) else []):
        p = p if isinstance(p, dict) else {}
        name = re.sub(r"\s*/\s*", "/", re.sub(r"\s+", " ", str(p.get("name") or ""))).strip().upper()
        kind = p.get("type") if p.get("type") in PAX_TYPES else None
        if not NAME_RE.match(name) or len(name) > 60:
            e[f"passengers.{i}.name"] = "Enter the name as SURNAME/GIVEN NAMES"
        if kind is None:
            e[f"passengers.{i}.type"] = "Type is ADT, CHD or INF"
        pax.append({"name": name, "type": kind})
    if not pax:
        e["passengers"] = "Add the passengers"
    elif not e:
        sitting = sum(1 for p in pax if p["type"] != "INF")
        if any(s != sitting for s in seats):
            e["passengers"] = f"{sitting} passenger(s) need a seat, but the hold has {', '.join(map(str, seats))} seat(s) per segment"
        elif sum(1 for p in pax if p["type"] == "INF") > sum(1 for p in pax if p["type"] == "ADT"):
            e["passengers"] = "Each infant travels on an adult's lap"
    return pax, e


def check_fares(raw: Any, n_segments: int, types: set[str]) -> tuple[list[dict], Errors]:
    """One {ADT, CHD, INF} fare per segment; each type flying needs a fare ≥ 0."""
    e: Errors = {}
    fares = raw if isinstance(raw, list) else []
    if len(fares) != n_segments:
        return [], {"fares": f"Give one fare per segment ({n_segments})"}
    out = []
    for i, f in enumerate(fares):
        f = f if isinstance(f, dict) else {}
        for t in sorted(types):
            if not (is_number(f.get(t)) and f[t] >= 0):
                e[f"fares.{i}.{t}"] = f"Enter the {t} fare"
        out.append({t: Decimal(str(f[t])) for t in types if is_number(f.get(t))})
    return out, e


def prorate(amount: Decimal, legs: list[Flight]) -> list[Decimal]:
    """A through fare split over the legs by distance (evenly if unknown); the last leg takes the rounding."""
    km = [f.route.distance_km or 0 for f in legs]
    weights = km if sum(km) else [1] * len(legs)
    parts = [(amount * w / sum(weights)).quantize(Decimal("0.01")) for w in weights]
    parts[-1] += amount - sum(parts)
    return parts


def confirm(db: Session, hold: SeatHold, pax: list[dict], fares: list[dict], user: str, now: datetime, currency: str) -> Booking:
    legs_by_segment: dict[int, list[Flight]] = {}
    for hl in sorted(hold.legs, key=lambda x: x.id):
        legs_by_segment.setdefault(hl.segment_index, []).append(db.get(Flight, hl.flight_id))
    segments = hold.segments
    booking = Booking(
        pnr=new_pnr(db), channel=hold.channel, created_at=now, currency=currency, created_by=user,
        ticket_time_limit=time_limit(db, hold.channel, [(s["rbd"], leg.std, leg.std - timedelta(minutes=leg.check_in_closes_min)) for n, s in enumerate(segments) for leg in legs_by_segment[n][:1]], now),
    )
    db.add(booking)
    db.flush()
    for n, s in enumerate(segments):
        legs = legs_by_segment[n]
        for p in pax:
            for leg, amount in zip(legs, prorate(fares[n][p["type"]], legs), strict=True):
                db.add(Passenger(booking_id=booking.id, flight_id=leg.id, name=p["name"], pax_type=p["type"], cabin_code=s["cabinCode"], rbd=s["rbd"], fare_amount=amount))
    hold.status, hold.booking_id = "confirmed", booking.id
    db.flush()
    return booking


# ---------- after booking ----------


def issue_tickets(db: Session, booking: Booking, now: datetime) -> int:
    """Ticket numbers for the passengers without one (one per flight coupon)."""
    rows = db.scalars(select(Passenger).where(Passenger.booking_id == booking.id, Passenger.ticketed_at.is_(None)).order_by(Passenger.id)).all()
    last = db.scalar(select(func.max(Passenger.ticket_number)))
    n = max(int(last) if last and last.isdigit() else 0, FIRST_TICKET)
    for p in rows:
        n += 1
        p.ticket_number, p.ticketed_at = str(n), now
    return len(rows)


def cancel_overdue(db: Session, now: datetime) -> list[Booking]:
    """Unticketed bookings past their time limit are cancelled as of that limit.

    No extra "limit > created_at" guard: `time_limit` (and the seller's own limit, which must be in the
    future) always give a limit after the booking was made, so nothing is cancelled at birth. A guard would
    only make a booking that somehow had such a limit immune to the sweep forever, holding its seats.
    """
    unticketed = select(Passenger.id).where(Passenger.booking_id == Booking.id, Passenger.ticketed_at.is_(None)).exists()
    overdue = db.scalars(select(Booking).where(Booking.cancelled_at.is_(None), Booking.ticket_time_limit < now, unticketed)).all()
    for b in overdue:
        b.cancelled_at, b.cancel_reason = b.ticket_time_limit, OVERDUE_REASON
    return list(overdue)


def start_sweeper(bind, seconds: int) -> threading.Event:
    """Every `seconds`, cancel unticketed bookings past their time limit (their seats return to sale). Set the event to stop."""
    import logging

    from app.audit import log
    from app.dates import utc_now

    stop = threading.Event()
    logger = logging.getLogger("pss.reservations")

    def loop() -> None:
        while not stop.wait(seconds):
            try:
                with Session(bind=bind) as db, selling(db):
                    now = utc_now()
                    for b in cancel_overdue(db, now):
                        log(db, "booking", b.pnr, f"PNR {b.pnr}", "status", f"Cancelled: {OVERDUE_REASON} ({b.ticket_time_limit:%Y-%m-%d %H:%MZ})", "System", now)
                    db.commit()
            except Exception:
                logger.exception("Ticketing time-limit sweep failed")

    threading.Thread(target=loop, name="pss-ttl-sweep", daemon=True).start()
    return stop
