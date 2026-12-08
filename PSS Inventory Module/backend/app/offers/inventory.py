"""Seats per RBD on dated flights, from the offer template applied to each flight, its bookings and seat holds.

For every RBD of the applied template (with the cabin capacities recorded when it was applied):
    authorized = the RBD's offer + its overbook offer
    available  = min(authorized − taken in the RBD's nest,
                     group offer + cabin overbook − taken in the group's RBDs,
                     min(cabin capacity, the aircraft's seats in the cabin) + cabin overbook − taken in the cabin,
                     the RBD's maxAvailability in RBDs Setup, when set)
where "taken" is booked + held. The RBD's nest depends on its group's nesting type:
  - NONE: the RBD alone;
  - CLASSICAL (and the other nested types, which have no distinct rule yet): the RBD and every RBD of the
    group with a higher nestingLevel number (lower fares). Selling T (level 3) uses up L and K above it;
    selling K (level 1) uses up K only.
It's evaluated on every leg (a multi-leg flight sells through all of them), taking the tightest leg;
`booked` and `held` are the busiest leg (in the RBD itself). Force-closed RBDs, RBDs inactive in RBDs Setup
and RBDs of a cabin the flight's aircraft doesn't have offer nothing.
Bookings count as in the Flight List: active (made, not cancelled, by now), infants excluded. Holds count
while active and not expired. Selling (app/reservations/service.py) uses these same rows, so what's shown
is what sells.
"""

from collections import defaultdict
from datetime import datetime

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.models import Booking, DatedFlight, OfferTemplate, Passenger, Rbd, SeatHold, SeatHoldLeg
from app.offers.allocation import group_by_key, group_offer, rbd_offer

#: GDS availability displays cap seat counts at 9.
NAVS_CAP = 9

#: Seats per (cabin, rbd) on one leg.
Counts = dict[tuple[str, str], int]


def leg_counts(db: Session, leg_ids: list[int], now: datetime) -> dict[int, Counts]:
    """Seats booked per leg, keyed by (cabin, rbd)."""
    out: dict[int, Counts] = defaultdict(dict)
    if not leg_ids:
        return out
    active = and_(Booking.created_at <= now, or_(Booking.cancelled_at.is_(None), Booking.cancelled_at > now))
    rows = db.execute(
        select(Passenger.flight_id, Passenger.cabin_code, Passenger.rbd, func.count())
        .join(Booking, Booking.id == Passenger.booking_id)
        .where(Passenger.flight_id.in_(leg_ids), Passenger.pax_type != "INF", active)
        .group_by(Passenger.flight_id, Passenger.cabin_code, Passenger.rbd)
    ).all()
    for leg, cabin, rbd, n in rows:
        out[leg][(cabin, rbd)] = n
    return out


def hold_counts(db: Session, leg_ids: list[int], now: datetime) -> dict[int, Counts]:
    """Seats on active, unexpired holds per leg, keyed by (cabin, rbd)."""
    out: dict[int, Counts] = defaultdict(dict)
    if not leg_ids:
        return out
    rows = db.execute(
        select(SeatHoldLeg.flight_id, SeatHoldLeg.cabin_code, SeatHoldLeg.rbd, func.sum(SeatHoldLeg.seats))
        .join(SeatHold, SeatHold.id == SeatHoldLeg.hold_id)
        .where(SeatHoldLeg.flight_id.in_(leg_ids), SeatHold.status == "active", SeatHold.expires_at > now)
        .group_by(SeatHoldLeg.flight_id, SeatHoldLeg.cabin_code, SeatHoldLeg.rbd)
    ).all()
    for leg, cabin, rbd, n in rows:
        out[leg][(cabin, rbd)] = int(n or 0)
    return out


def taken(leg: Counts, cabin: str | None = None, rbds: set[str] | None = None) -> int:
    return sum(n for (c, x), n in leg.items() if (cabin is None or c == cabin) and (rbds is None or x in rbds))


def effective_allocation(template: OfferTemplate, capacities: dict | None, overrides: dict | None = None) -> dict:
    """The template's allocation with the cabin capacities used when it was applied to the flight."""
    a = template.allocation
    caps = capacities or {}
    out = {**a, "cabins": [{**c, "capacity": caps.get(c["cabinCode"], c["capacity"])} for c in a["cabins"]]}
    if overrides:
        # Availability Tracking: an offer typed in for one RBD of this date (authorized seats, overbook included).
        out["rbds"] = [
            {**r, "mode": "SEATS", "value": max(0, int(overrides[r["rbdCode"]]) - int(r.get("overbookOffer") or 0))} if r["rbdCode"] in overrides else r
            for r in a["rbds"]
        ]
    return out


def rbd_rules(db: Session) -> dict[str, dict]:
    """RBDs Setup per code: {"active": bool, "maxAvailability": int | None}."""
    return {r.code: {"active": r.status == "active", "maxAvailability": r.max_availability} for r in db.scalars(select(Rbd)).all()}


def nest(a: dict, r: dict, g: dict) -> set[str]:
    """The RBDs whose sales use up `r`'s seats: itself, plus (nested groups) the group's RBDs below it.

    NONE counts each RBD on its own. Every other nesting type (CLASSICAL, and MIXED / TOP_DOWN / BOTTOM_UP,
    which the Settings screen offers but defines no separate rule for, and validates like CLASSICAL)
    nests serially: a higher nestingLevel number is a lower fare, and its sales count against every RBD
    above it.
    """
    if g.get("nestingType") == "NONE":
        return {r["rbdCode"]}
    level = r["nestingLevel"] if isinstance(r["nestingLevel"], int | float) else 0
    return {r["rbdCode"]} | {
        x["rbdCode"] for x in a["rbds"]
        if x["groupKey"] == g["key"] and isinstance(x["nestingLevel"], int | float) and x["nestingLevel"] > level
    }


def rbd_rows(a: dict, legs: list[tuple[Counts, Counts]], rules: dict[str, dict] | None = None, seats: dict[str, int] | None = None) -> list[dict]:
    """Seats per RBD of an allocation over the given legs, each given as (booked, held) counts.

    `rules` are RBDs Setup (`rbd_rules`): an RBD that's inactive (or no longer exists) there is closed, and
    `maxAvailability` caps what's available. `seats` are the effective aircraft's seats per cabin: a cabin
    is capped to them (the template's capacities may come from another aircraft) and a cabin the aircraft
    doesn't have is closed. Without them, neither check applies.
    """
    legs = legs or [({}, {})]
    rows = []
    for r in a["rbds"]:
        g = group_by_key(a, r["groupKey"])
        cabin = next((c for c in a["cabins"] if g and c["cabinCode"] == g["cabinCode"]), None)
        if g is None or cabin is None:
            continue
        code, cc = r["rbdCode"], cabin["cabinCode"]
        group_rbds = {x["rbdCode"] for x in a["rbds"] if x["groupKey"] == g["key"]}
        nested = nest(a, r, g)
        authorized = rbd_offer(a, r) + r["overbookOffer"]
        group_seats = group_offer(a, g) + cabin["overbookSeats"]
        capacity = cabin["capacity"] if seats is None else min(cabin["capacity"], seats.get(cc, 0))
        cabin_seats = capacity + cabin["overbookSeats"]
        booked = held = 0
        available: int | None = None
        for b, h in legs:
            booked, held = max(booked, taken(b, rbds={code})), max(held, taken(h, rbds={code}))
            here = min(
                authorized - taken(b, rbds=nested) - taken(h, rbds=nested),
                group_seats - taken(b, cc, group_rbds) - taken(h, cc, group_rbds),
                cabin_seats - taken(b, cc) - taken(h, cc),
            )
            available = here if available is None else min(available, here)
        rule = rules.get(code) if rules is not None else {"active": True, "maxAvailability": None}
        inactive = rule is None or not rule["active"]
        no_cabin = seats is not None and not seats.get(cc)
        available = max(0, available or 0)
        if rule and rule.get("maxAvailability") is not None:
            available = min(available, max(0, int(rule["maxAvailability"])))
        if r["forceClosing"] or inactive or no_cabin:
            available = 0
        rows.append({
            "rbdCode": code, "cabinCode": cc, "groupName": g["name"], "groupKey": g["key"], "nestingType": g.get("nestingType", "NONE"), "nestingLevel": r["nestingLevel"],
            "authorized": authorized, "booked": booked, "held": held, "available": available, "closed": r["forceClosing"] or inactive or no_cabin or available == 0,
        })
    return rows


def flight_offers(db: Session, flights: list[DatedFlight], views: list, now: datetime) -> list[dict]:
    """FlightOffer for each dated flight (`views` are the matching DatedFlightOut)."""
    templates = {t.id: t for t in db.scalars(select(OfferTemplate).where(OfferTemplate.id.in_({df.offer_template_id for df in flights if df.offer_template_id}))).all()}
    leg_ids = [f.id for df in flights if df.status != "cancelled" for f in df.legs]
    booked, held = leg_counts(db, leg_ids, now), hold_counts(db, leg_ids, now)
    rules = rbd_rules(db)
    out = []
    for df, v in zip(flights, views, strict=True):
        legs = [(booked.get(f.id, {}), held.get(f.id, {})) for f in df.legs] if df.status != "cancelled" else [({}, {})]
        cabins = []
        for c in v.cabins:
            on_hold = max(taken(h, c.cabin_code) for _, h in legs)
            cabins.append({"cabinCode": c.cabin_code, "capacity": c.capacity, "booked": c.booked, "held": on_hold, "available": c.available - on_hold})
        template = templates.get(df.offer_template_id) if df.offer_template_id else None
        notes: list[str] = []
        if template is None:
            if df.offer_template_id:
                notes.append(f"Offer template {df.offer_template_id} no longer exists.")
            elif df.schedule.offer_template_id:
                notes.append("The schedule’s template hasn’t been applied to this date (see Background Jobs).")
            else:
                notes.append("No offer template is assigned to this schedule.")
            out.append({"flightId": v.id, "template": None, "notes": notes, "cabins": cabins, "rbds": []})
            continue
        if template.status != "active":
            notes.append(f"Template {template.id} is deactivated; its allocation is shown for reference.")
        # A failed or skipped re-apply leaves the flight selling on the template it had.
        departed = bool(df.legs) and min(f.std for f in df.legs) <= now
        if df.schedule.offer_template_id != template.id and not departed:
            now_uses = f"the schedule now uses {df.schedule.offer_template_id}" if df.schedule.offer_template_id else "the schedule no longer has one"
            notes.append(f"This flight still uses template {template.id}; {now_uses} (re-apply failed or was skipped: see Background Jobs).")
        a = effective_allocation(template, df.offer_capacities, df.rbd_offer_overrides)
        # The aircraft actually flying (a per-date swap may differ from the one the template was applied for).
        seats = {c.cabin_code: c.capacity for c in v.cabins}
        rbds = rbd_rows(a, legs, rules, seats)
        missing = [c["cabinCode"] for c in a["cabins"] if not seats.get(c["cabinCode"])]
        if missing:
            closed = [r["rbdCode"] for r in rbds if r["cabinCode"] in missing]
            notes.append(f"Aircraft {v.aircraft_registration} has no {', '.join(missing)} cabin; {', '.join(closed) or 'its RBDs'} can’t be sold.")
        mapped = {r["rbdCode"] for r in a["rbds"]}
        unmapped = sorted({x for b, _ in legs for (_, x) in b if x not in mapped})
        if unmapped:
            notes.append(f"Bookings in RBD {', '.join(unmapped)} aren’t in this template; they count against their cabin only.")
        out.append({"flightId": v.id, "template": {"id": template.id, "name": template.name}, "notes": notes, "cabins": cabins, "rbds": rbds})
    return out


def navs(rbds: list[dict]) -> str:
    """e.g. "D4 H9 K0": the GDS line, over the availability rows broadcast to GDS (`broadcastToGds`), each
    showing its `navsSeats` (0 unless the flight is OPEN, capped at 9)."""
    return " ".join(r["rbdCode"] + str(r["navsSeats"]) for r in rbds if r.get("broadcastToGds"))


def availability(db: Session, flights: list[DatedFlight], views: list, now: datetime) -> list[dict]:
    """FlightAvailability for each dated flight: sale status, RBD seats (flagged for GDS broadcast) and the NAVS line.

    Only active RBDs flagged `broadcastToGds` in RBDs Setup are broadcast. Each row carries `navsSeats`, what
    the GDS is shown: its seats capped at 9, or 0 when the RBD is closed or the flight isn't OPEN (sales
    closed, sold out, cancelled). /dated-flights/{id}/offer still lists every RBD (the airline's own view).
    """
    gds = set(db.scalars(select(Rbd.code).where(Rbd.broadcast_to_gds.is_(True), Rbd.status == "active")).all())
    # Ticketed seats per RBD (busiest leg), for the Confirmed / Ticketed columns.
    owner = {f.id: i for i, df in enumerate(flights) for f in df.legs}
    ticketed: dict[tuple[int, str], int] = {}
    if owner:
        active = and_(Booking.created_at <= now, or_(Booking.cancelled_at.is_(None), Booking.cancelled_at > now))
        for leg, rbd, n in db.execute(
            select(Passenger.flight_id, Passenger.rbd, func.count()).join(Booking, Booking.id == Passenger.booking_id)
            .where(Passenger.flight_id.in_(list(owner)), Passenger.pax_type != "INF", active, Passenger.ticketed_at <= now)
            .group_by(Passenger.flight_id, Passenger.rbd)
        ).all():
            key = (owner[leg], rbd)
            ticketed[key] = max(ticketed.get(key, 0), n)
    out = []
    for i, (v, offer) in enumerate(zip(views, flight_offers(db, flights, views, now), strict=True)):
        rbds = [r | {"broadcastToGds": r["rbdCode"] in gds, "ticketed": min(ticketed.get((i, r["rbdCode"]), 0), r["booked"]),
                     "confirmed": max(0, r["booked"] - ticketed.get((i, r["rbdCode"]), 0))} for r in offer["rbds"]]
        if v.status == "cancelled":
            status = "CANCELLED"
        elif not v.sales_open or v.locked:
            status = "SALES_CLOSED"
        elif sum(c["available"] for c in offer["cabins"]) <= 0 or (rbds and all(r["closed"] for r in rbds)):
            status = "SOLD_OUT"
        else:
            status = "OPEN"
        for r in rbds:
            r["navsSeats"] = 0 if status != "OPEN" or r["closed"] else min(r["available"], NAVS_CAP)
        flight =v.model_dump(by_alias=True, mode="json", include={
            "id", "flight_number", "date", "legs", "aircraft_registration", "aircraft_type", "capacity", "booked", "ticketed", "available", "load_factor_pct", "sales_open", "locked",
        })
        out.append({"flight": flight, "status": status, "template": offer["template"], "rbds": rbds, "navs": navs(rbds)})
    return out
