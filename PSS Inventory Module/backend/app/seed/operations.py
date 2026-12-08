"""Operational demo data: the frontend's flight schedules, the dated flights they generate, and bookings,
tickets, ancillary sales and DCS events on flights from `past` days ago to `future` days ahead.

Only bookings already made by now are created, so future flights fill up along a booking curve.
Check-in, boarding and departure events are generated at their real times, including later today;
the API only counts events that have happened, so today's DCS figures progress through the day.
Deterministic for a given start day. A shorter `future` window undercounts recent sales, since
many of them are for flights further out.
"""

import copy
import json
import math
import random
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

from sqlalchemy import delete, func, insert, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.flights.generation import Context, sync_schedule
from app.models import (
    Aircraft, AncillarySale, BackgroundJob, Booking, ConnectingFlight, DatedFlight, Flight, FlightSchedule, OfferTemplate, Passenger, Rbd, Route, SeatHold, SeatHoldLeg,
    TimetablePublication,
)
from app.offers import jobs
from app.offers.allocation import group_by_key, group_offer, rbd_offer
from app.offers.inventory import effective_allocation
from app.resources.connecting_flights import Network, evaluate
from app.resources.schedules import DEFAULTS

DATA = Path(__file__).resolve().parent.parent / "seed_data"
OPERATIONS_TABLES = (ConnectingFlight, TimetablePublication, SeatHoldLeg, SeatHold, BackgroundJob, AncillarySale, Passenger, Booking, Flight, DatedFlight, FlightSchedule, Route)

# Generic templates from the Offer Templates seed: 102 "CGP-Domestic BOEING" (737-800), 107 "CGP 2024" (ATR).
SEED_TEMPLATE_BY_AIRCRAFT = {"738": 102, "ATT": 107}
CHANNELS = [("WEB", 0.31), ("AGENCY", 0.27), ("GDS", 0.14), ("MOBILE", 0.12), ("FO", 0.10), ("BO", 0.06)]
GROUP_SIZES = [(1, 0.55), (2, 0.25), (3, 0.12), (4, 0.08)]
#: Booking classes per cabin (letters from RBDs Setup), cheapest last.
RBD_BY_CABIN = {"F": ["F", "A"], "J": ["J", "C", "D"], "W": ["W", "E"], "Y": ["Y", "B", "H", "K", "M", "L", "Q", "T"]}
CABIN_FARE = {"F": 5.0, "J": 3.0, "W": 1.6, "Y": 1.0}
DOMESTIC_EXTRAS = [("XBAG10", 2200), ("STD-CHK", 650), ("VGML-PNR", 600), ("SEAT-WIN", 500), ("SEAT-LEG", 1500), ("PRI-BRD", 800)]
INTL_EXTRAS = [("XBAG20", 3800), ("XBAG25", 4500), ("SEAT-LEG", 1500), ("PRI-IMM", 2500), ("STD-CHK", 650), ("WIFI-FF", 1200)]
FIRST = ["RAHMAN", "FARHANA", "KARIM", "NUSRAT", "ARIF", "SADIA", "TANVIR", "NADIA", "HASAN", "MIM", "RAFI", "SHIRIN", "IMRAN", "TASNIM", "JAMAL", "RUMANA"]
LAST = ["KHAN", "AHMED", "HOSSAIN", "ISLAM", "CHOWDHURY", "SARKAR", "UDDIN", "BEGUM", "MIAH", "ROY", "DAS", "TALUKDER"]
PNR_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _pick(rng: random.Random, weighted: list[tuple]) -> object:
    return rng.choices([w[0] for w in weighted], weights=[w[1] for w in weighted])[0]


def _pnr(n: int) -> str:
    # Bijective scramble of the booking number into 6 characters.
    x = (n * 7_919_117) % (len(PNR_ALPHABET) ** 6)
    out = ""
    for _ in range(6):
        x, r = divmod(x, len(PNR_ALPHABET))
        out += PNR_ALPHABET[r]
    return out


def clear_operations(db: Session) -> None:
    for model in OPERATIONS_TABLES:
        db.execute(delete(model))


def seed_schedules(db: Session, now: datetime) -> list[FlightSchedule]:
    """The 34 schedules the frontend mocks start from, each with its dated flights."""
    models = dict(db.execute(select(Aircraft.registration, Aircraft.aircraft_code)).all())
    ts = datetime(2026, 3, 1, 9, tzinfo=UTC)
    schedules = []
    codeshare = ["", "marketing_block", "", "operating_free", "marketing_free", "", "operating_block", "wet_lease"]
    ssim = ["accepted", "pending", "missing", "rejected"]
    partners = ["UL", "EK", "AI", "SQ"]
    for i, raw in enumerate(json.loads((DATA / "flight_schedules.json").read_text(encoding="utf-8"))):
        cs = codeshare[i % len(codeshare)]
        fields = copy.deepcopy(DEFAULTS) | {
            "codeshare_type": cs, "ssim_status": ssim[i % len(ssim)], "partner_flight": f"{partners[i % len(partners)]} {200 + i * 7}" if cs else "",
            "display_comment_on": ["back", "front", "extranet", "passenger", "pnr"][: (i % 5) + 1],
            "flight_number": raw["flightNumber"], "aircraft_registration": raw["aircraftRegistration"],
            "start_date": datetime.fromisoformat(raw["startDate"]).date(), "end_date": datetime.fromisoformat(raw["endDate"]).date(),
            "operating_days": sorted(raw["operatingDays"]), "legs": raw["legs"], "status": raw["status"],
            "sales_open": raw["salesOpen"], "web_checkin": raw["webCheckin"], "published": raw["published"],
            "offer_template_id": SEED_TEMPLATE_BY_AIRCRAFT.get(models.get(raw["aircraftRegistration"], "")),
        }
        s = FlightSchedule(**fields, created_at=ts, updated_at=ts, updated_by="Admin")
        db.add(s)
        schedules.append(s)
    db.flush()
    ctx = Context(db)
    for s in schedules:
        sync_schedule(db, s, ctx)
    # Each schedule's template was applied when it was set up, so every flight carries it.
    for s in schedules:
        jobs.enqueue(db, s, "System", ts, inline=True)
    return schedules


class SeatPlan:
    """Booking classes on one leg's cabin: the applied template's RBDs (dearest first) and what each may still sell."""

    def __init__(self, alloc: dict, cabin: str) -> None:
        c = next(x for x in alloc["cabins"] if x["cabinCode"] == cabin)
        rbds = [r for g in alloc["groups"] if g["cabinCode"] == cabin for r in sorted((r for r in alloc["rbds"] if r["groupKey"] == g["key"]), key=lambda r: r["nestingLevel"])]
        self.codes = [r["rbdCode"] for r in rbds]
        self.rbd_left = {r["rbdCode"]: rbd_offer(alloc, r) + r["overbookOffer"] for r in rbds}
        self.group_of = {r["rbdCode"]: r["groupKey"] for r in rbds}
        self.group_left = {g["key"]: group_offer(alloc, g) + c["overbookSeats"] for g in alloc["groups"] if g["cabinCode"] == cabin}

    def take(self, preferred: int, seats: int) -> str:
        """The preferred class if it has room, else the nearest dearer one, else the nearest cheaper one."""
        order = [*range(preferred, -1, -1), *range(preferred + 1, len(self.codes))]
        code = next((self.codes[i] for i in order if self.rbd_left[self.codes[i]] >= seats and self.group_left[self.group_of[self.codes[i]]] >= seats), self.codes[preferred])
        self.rbd_left[code] -= seats
        self.group_left[self.group_of[code]] -= seats
        return code


def base_fare(km: int) -> float:
    """BDT one-way economy fare for a route length."""
    return 3000 + km * 9


def seed_operations(db: Session, now: datetime, past_days: int = 30, future_days: int = 45) -> dict[str, int]:
    settings = get_settings()
    today = now.astimezone(settings.tz).date()
    rng = random.Random(f"pss-{today.isoformat()}")
    schedules = seed_schedules(db, now)
    connections = seed_connections(db)
    rbds = set(db.scalars(select(Rbd.code).where(Rbd.status == "active")).all())
    templates = {t.id: t for t in db.scalars(select(OfferTemplate)).all()}
    layouts = {a.registration: ([(c["cabinCode"], c["seats"]) for c in a.cabins] or [("Y", a.total_seats)]) for a in db.scalars(select(Aircraft)).all()}

    window = (
        db.scalars(
            select(Flight)
            .join(DatedFlight, DatedFlight.id == Flight.dated_flight_id)
            .join(FlightSchedule, FlightSchedule.id == DatedFlight.schedule_id)
            .where(Flight.flight_date >= today - timedelta(days=past_days), Flight.flight_date <= today + timedelta(days=future_days), FlightSchedule.status == "active")
            .order_by(Flight.std)
        )
        .unique()
        .all()
    )
    bookings, passengers, extras = [], [], []
    booking_id = passenger_id = sale_id = 0
    ticket_no = 7792_000_000_000
    for f in window:
        std = f.std
        international = f.check_in_opens_min >= 180 or f.route.distance_km > 1000
        # A few past flights were cancelled with no bookings on them.
        if std < now and rng.random() < 0.01:
            f.dated_flight.status = "cancelled"
            f.cancelled = True
            continue
        delay = rng.uniform(16, 75) if rng.random() < 0.12 else rng.uniform(0, 12)
        f.actual_departure_at = std + timedelta(minutes=delay)
        f.estimated_departure_at = f.actual_departure_at if delay > 15 else None
        fare = base_fare(f.route.distance_km)
        for cabin, seats in layouts.get(f.aircraft_reg, [("Y", f.capacity)]):
            target = round(seats * rng.uniform(0.55, 0.95) * (1 if cabin == "Y" else 0.8))
            classes = [r for r in RBD_BY_CABIN.get(cabin, ["Y"]) if r in rbds] or [cabin]
            df = f.dated_flight
            tpl = templates.get(df.offer_template_id) if df.offer_template_id else None
            alloc = effective_allocation(tpl, df.offer_capacities) if tpl else None
            plan = SeatPlan(alloc, cabin) if alloc and any(c["cabinCode"] == cabin for c in alloc["cabins"]) and any(group_by_key(alloc, r["groupKey"]) and group_by_key(alloc, r["groupKey"])["cabinCode"] == cabin for r in alloc["rbds"]) else None
            if plan:
                classes = plan.codes
            seated = 0
            while seated < target:
                size = min(int(_pick(rng, GROUP_SIZES)), target - seated)
                seated += size
                lead_days = min(90, rng.expovariate(1 / 18)) + 0.05
                created = std - timedelta(days=lead_days)
                if created > now:
                    continue
                booking_id += 1
                cancel_at = None
                if rng.random() < 0.035:
                    latest = min(std, now)
                    if latest > created:
                        cancel_at = created + (latest - created) * rng.random()
                bookings.append(dict(id=booking_id, pnr=_pnr(booking_id), channel=_pick(rng, CHANNELS), created_at=created, cancelled_at=cancel_at, currency=settings.currency))
                ticketed = created + timedelta(hours=rng.uniform(0, 24)) if rng.random() < 0.95 else None
                if ticketed and ticketed > std - timedelta(hours=1):
                    ticketed = std - timedelta(hours=1)
                if ticketed and ticketed > now:
                    ticketed = None
                # Later bookings pay more, and in higher booking classes.
                factor = 0.72 + 0.65 * math.exp(-lead_days / 20) + rng.uniform(-0.08, 0.08)
                preferred = min(len(classes) - 1, int(len(classes) * min(0.999, lead_days / 45)))
                # Cancelled bookings gave their seats back, so they don't use up the class.
                rbd = plan.take(preferred, size) if plan and cancel_at is None else classes[preferred]
                surname = rng.choice(LAST)
                types = ["ADT"] + [("CHD" if rng.random() < 0.2 else "ADT") for _ in range(size - 1)] + (["INF"] if rng.random() < 0.05 else [])
                for pax_type in types:
                    passenger_id += 1
                    share = {"ADT": 1.0, "CHD": 0.75, "INF": 0.1}[pax_type]
                    checked = boarded = None
                    if cancel_at is None and rng.random() < 0.97:
                        checked = std - timedelta(minutes=rng.uniform(f.check_in_closes_min, f.check_in_opens_min))
                        if rng.random() < 0.99:
                            boarded = std - timedelta(minutes=rng.uniform(10, f.boarding_starts_min))
                    ticket = None
                    if ticketed:
                        ticket_no += 1
                        ticket = str(ticket_no)
                    passengers.append(dict(
                        id=passenger_id, booking_id=booking_id, flight_id=f.id, name=f"{surname}/{rng.choice(FIRST)}", pax_type=pax_type, cabin_code=cabin, rbd=rbd,
                        fare_amount=Decimal(round(fare * CABIN_FARE.get(cabin, 1) * factor * share, -1)), ticket_number=ticket, ticketed_at=ticketed,
                        checked_in_at=checked, boarded_at=boarded,
                    ))
                    if pax_type != "INF" and rng.random() < 0.22:
                        code, price = rng.choice(INTL_EXTRAS if international else DOMESTIC_EXTRAS)
                        sale_id += 1
                        extras.append(dict(id=sale_id, passenger_id=passenger_id, product_code=code, amount=Decimal(price), sold_at=created + (std - created) * rng.random() ** 2))
    db.flush()
    for model, rows in ((Booking, bookings), (Passenger, passengers), (AncillarySale, extras)):
        for i in range(0, len(rows), 5000):
            db.execute(insert(model), rows[i : i + 5000])
    flights = sum(1 for _ in db.scalars(select(DatedFlight.id)))
    return {"schedules": len(schedules), "connectingFlights": connections, "offerJobs": db.scalar(select(func.count()).select_from(BackgroundJob)) or 0, "datedFlights": flights, "legsWithBookings": len(window), "bookings": len(bookings), "passengers": len(passengers), "ancillarySales": len(extras)}


def seed_connections(db: Session) -> int:
    """Pairs of seeded schedules that genuinely connect (same rules as the mock: within 4 hours, not back to
    the origin, at most 10), every third one unpublished."""
    net = Network(db)
    ts = datetime(2026, 3, 5, 9, tzinfo=UTC)
    made: list[ConnectingFlight] = []
    for a in net.schedules:
        for b in net.schedules:
            if len(made) >= 10 or a.id == b.id:
                continue
            if a.legs[-1]["destination"] != b.legs[0]["origin"] or a.legs[0]["origin"] == b.legs[-1]["destination"]:
                continue
            start, end = max(a.start_date, b.start_date), min(a.end_date, b.end_date)
            days = [d for d in a.operating_days if d in b.operating_days]
            if start > end or not days:
                continue
            d = {"first_flight_number": a.flight_number, "second_flight_number": b.flight_number, "valid_from": start.isoformat(), "valid_to": end.isoformat(),
                 "operating_days": days, "first_segment_fare_pct": 50, "published": len(made) % 3 != 2, "mode": "auto" if len(made) % 3 == 2 else "manual"}
            errors, derived = evaluate(net, d, made)
            if errors or derived is None or derived["transit_minutes"] > 240:
                continue
            c = ConnectingFlight(**(d | {"valid_from": start, "valid_to": end}), **derived, created_at=ts, updated_at=ts, updated_by="Admin")
            db.add(c)
            made.append(c)
    db.flush()
    return len(made)
