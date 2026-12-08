"""Connecting Flights: /connecting-flights, plus POST /connecting-flights/preview (a dry run for the form).

A connection sells the arriving flight and the departing flight at their shared hub as one journey.
Checked against the Flight Schedules (same rules and messages as the frontend mock):
  - the second flight departs where the first arrives, and doesn't return to the origin;
  - both operate on every selected date (the second on the connection day, which may be the next day);
  - the time at the hub is within its minimum / maximum connection time (from the hub's DCS
    configuration for the connection kind, e.g. domestic → international; 45–1440 min by default);
  - the same pair isn't already defined for overlapping dates and days.
Every date is checked against the schedules operating that day (the second flight's schedule's
connectionTimeOverrides, when set, gives the minimum). Reads re-check stored connections and return
`issues` (empty = still valid) with the current derived fields.
"""

import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any

from fastapi import APIRouter, Body, Request
from sqlalchemy import String, and_, cast, func, or_, select
from sqlalchemy.orm import Session

from app.crud import (
    Conflict,
    Errors,
    Resource,
    Tracked,
    input_model,
    is_int,
    page_params,
    where_all,
    yes_no,
)
from app.deps import Db
from app.errors import ApiError
from app.flights.timing import chain_timings, days_text
from app.models import Airport, ConnectingFlight, DcsAirport, FlightSchedule
from app.schemas import ApiModel, Paginated

ENTITY = "connecting-flight"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
DEFAULT_MCT = {"min": 45, "max": 1440}
DERIVED = ("origin", "hub", "destination", "transit_minutes", "overnight", "connection_kind", "min_connection_minutes", "max_connection_minutes", "connection_count")


class ConnectingFlightOut(ApiModel):
    id: int
    first_flight_number: str
    second_flight_number: str
    valid_from: date
    valid_to: date
    operating_days: list[int]
    first_segment_fare_pct: int
    published: bool
    #: "manual" (typed in the form) or "auto" (generated).
    mode: str = "manual"
    origin: str
    hub: str
    destination: str
    transit_minutes: int
    overnight: bool
    connection_kind: str
    min_connection_minutes: int
    max_connection_minutes: int
    connection_count: int
    #: Read endpoints only: what no longer holds against the current schedules (empty = still valid).
    issues: list[str] = []
    #: Read endpoints only: both flights as scheduled now ({flightNumber, origin, destination, departureTime, arrivalTime, arrivalDayOffset}).
    segments: list[dict] = []
    created_at: datetime
    updated_at: datetime
    updated_by: str


ConnectingFlightIn = input_model(ConnectingFlightOut, "ConnectingFlightIn", frozenset({"id", *DERIVED, "issues", "segments", "created_at", "updated_at", "updated_by"}))


class Network:
    """Active schedules, airport countries and hub connection times, loaded once per request."""

    def __init__(self, db: Session) -> None:
        self.schedules = list(db.scalars(select(FlightSchedule).where(FlightSchedule.status == "active").order_by(FlightSchedule.id)).unique().all())
        self.by_number: dict[str, list[FlightSchedule]] = {}
        for s in self.schedules:
            self.by_number.setdefault(s.flight_number, []).append(s)
        self.country = dict(db.execute(select(Airport.iata_code, Airport.country_code)).all())
        self.mct = {d.airport_code: d.connection_times for d in db.scalars(select(DcsAirport).where(DcsAirport.status == "active")).all()}

    def on(self, flight_number: str, day: date) -> FlightSchedule | None:
        """The active schedule operating `flight_number` on `day`."""
        return next((s for s in self.by_number.get(flight_number, ()) if s.start_date <= day <= s.end_date and day.isoweekday() in s.operating_days), None)

    def any(self, flight_number: str) -> FlightSchedule | None:
        return next(iter(self.by_number.get(flight_number, ())), None)

    def domestic(self, a: str, b: str) -> bool:
        return self.country.get(a) is not None and self.country.get(a) == self.country.get(b)

    def limits(self, hub: str, kind: str, second: FlightSchedule) -> dict:
        """Minimum / maximum connection time for `kind` at `hub`. The departing flight's schedule override
        (connectionTimeOverrides[kind]) sets the minimum when given; otherwise the hub's DCS configuration,
        then DEFAULT_MCT. The maximum always comes from the DCS configuration or the default."""
        dcs = (self.mct.get(hub) or {}).get(kind) or DEFAULT_MCT
        override = (second.connection_time_overrides or {}).get(kind)
        return {"min": override if is_int(override) else dcs["min"], "max": dcs["max"]}


def _departs(s: FlightSchedule) -> int:
    """First departure, in minutes from midnight of the operating date (a next-day departure is over 1440)."""
    t = chain_timings(s.legs)[0]
    return t.departure_day * 1440 + t.departure_min


def arrival(first: FlightSchedule) -> int:
    """Arrival of `first` at its last stop, in minutes from midnight of its operating date."""
    t = chain_timings(first.legs)[-1]
    return t.arrival_day * 1440 + t.arrival_min


@dataclass(frozen=True)
class Pair:
    """One dated connection: `first` departs on `day`, `second` `offset` days later."""

    day: date
    first: FlightSchedule
    second: FlightSchedule
    offset: int
    transit: int
    kind: str
    hub: str
    mct: dict


def pair(net: Network, day: date, first: FlightSchedule, second: FlightSchedule, offset: int | None = None) -> Pair:
    arr = arrival(first)
    if offset is None:  # the second's next departure after the arrival
        offset = max(0, -((_departs(second) - arr) // 1440))
    last, onward = first.legs[-1], second.legs[0]
    kind = ("dom" if net.domestic(last["origin"], last["destination"]) else "intl") + ("Dom" if net.domestic(onward["origin"], onward["destination"]) else "Intl")
    hub = last["destination"]
    return Pair(day, first, second, offset, offset * 1440 + _departs(second) - arr, kind, hub, net.limits(hub, kind, second))


def onward(net: Network, b: str, day: date, first: FlightSchedule) -> tuple[FlightSchedule | None, int]:
    """The schedule of `b` taking the passengers of `first` (departing `day`) onward, and its day offset;
    (None, offset) when `b` doesn't operate on the connection day `day + offset`."""
    arr = arrival(first)
    k = arr // 1440
    dep = lambda s, j: j * 1440 + _departs(s)  # departure of `s` operating `j` days after `day`
    # A flight of the previous operating date that departs the next day (departureDayOffset) can be the onward one.
    prev = net.on(b, day + timedelta(k - 1))
    if prev is not None and dep(prev, k - 1) >= arr:
        return prev, k - 1
    same = net.on(b, day + timedelta(k))
    if same is not None and dep(same, k) >= arr:
        return same, k
    nxt = net.on(b, day + timedelta(k + 1))
    if nxt is not None and (same is not None or dep(nxt, k + 1) < arr + 1440):
        return nxt, k + 1
    ref = same or nxt or net.any(b)
    return None, k if ref is not None and dep(ref, k) >= arr else k + 1


@dataclass
class Check:
    """Every dated connection of a → b over `dates`, checked against the current schedules."""

    dates: list[date]
    pairs: list[Pair]  # the dates on which both flights operate
    missing_first: list[date]  # dates the first flight doesn't operate
    missing_second: list[date]  # connection days the second flight doesn't operate
    ref: Pair  # the pair the route is derived from (the first dated one, or the schedules' patterns)
    short: list[Pair]  # below the minimum connection time
    long: list[Pair]  # above the maximum

    @property
    def uniform(self) -> bool:
        """All dated connections have the same transit and limits (e.g. a single schedule each)."""
        return len({(p.transit, p.mct["min"], p.mct["max"], p.hub) for p in self.pairs}) <= 1

    def derived(self) -> dict:
        """Derived fields (snake_case), from the worst (shortest) dated connection."""
        w = min(self.pairs, key=lambda p: p.transit) if self.pairs else self.ref
        return {
            "origin": self.ref.first.legs[0]["origin"], "hub": w.hub, "destination": self.ref.second.legs[-1]["destination"],
            "transit_minutes": w.transit, "overnight": (w.offset * 1440 + _departs(w.second)) // 1440 > _departs(w.first) // 1440, "connection_kind": w.kind,
            "min_connection_minutes": w.mct["min"], "max_connection_minutes": w.mct["max"],
            "connection_count": len(self.dates) - len(self.missing_first),
        }


def check(net: Network, a: str, b: str, dates: list[date]) -> Check | Errors:
    """Checks every date (field errors when the flights don't exist or don't form a connection)."""
    if net.any(a) is None:
        return {"firstFlightNumber": f"{a} has no active schedule"}
    if net.any(b) is None:
        return {"secondFlightNumber": f"{b} has no active schedule"}
    pairs: list[Pair] = []
    missing_first: list[date] = []
    missing_second: list[date] = []
    for d in dates:
        first = net.on(a, d)
        if first is None:
            missing_first.append(d)
            continue
        second, k = onward(net, b, d, first)
        if second is None:
            missing_second.append(d + timedelta(k))
            continue
        pairs.append(pair(net, d, first, second, k))
    if pairs:
        candidates = pairs
    else:
        first = next((s for s in (net.on(a, d) for d in dates) if s is not None), None) or net.any(a)
        candidates = [pair(net, dates[0], first, net.any(b))]
    for p in candidates:
        if p.second.legs[0]["origin"] != p.hub:
            return {"secondFlightNumber": f"{b} departs {p.second.legs[0]['origin']}, but {a} arrives at {p.hub}"}
    for p in candidates:
        if p.first.legs[0]["origin"] == p.second.legs[-1]["destination"]:
            return {"secondFlightNumber": f"The connection would return to {p.first.legs[0]['origin']}"}
    return Check(
        dates, pairs, missing_first, missing_second, candidates[0],
        [p for p in pairs if p.transit < p.mct["min"]], [p for p in pairs if p.transit > p.mct["max"]],
    )


def connection_dates(start: date, end: date, days: list[int]) -> list[date]:
    return [start + timedelta(n) for n in range((end - start).days + 1) if (start + timedelta(n)).isoweekday() in days]


def normalize(i: Any) -> dict:
    up = lambda v: re.sub(r"\s", "", v).upper() if isinstance(v, str) else ""
    days = i.operating_days if isinstance(i.operating_days, list) else []
    return {
        "first_flight_number": up(i.first_flight_number), "second_flight_number": up(i.second_flight_number),
        "valid_from": i.valid_from if isinstance(i.valid_from, str) else "", "valid_to": i.valid_to if isinstance(i.valid_to, str) else "",
        "operating_days": sorted({d for d in days if is_int(d) and 1 <= d <= 7}), "first_segment_fare_pct": i.first_segment_fare_pct, "published": bool(i.published),
        "mode": i.mode if i.mode in ("manual", "auto") else "manual",
    }


def evaluate(net: Network, d: dict, others: list[ConnectingFlight]) -> tuple[Errors, dict | None]:
    """Field errors and the derived fields (snake_case) of a normalised connection."""
    e: Errors = {}
    a, b = d["first_flight_number"], d["second_flight_number"]
    if not a:
        e["firstFlightNumber"] = "Select the arriving flight"
    if not b:
        e["secondFlightNumber"] = "Select the departing flight"
    if a and a == b:
        e["secondFlightNumber"] = "Choose a different flight"
    start = end = None
    try:
        start = date.fromisoformat(d["valid_from"]) if DATE_RE.match(d["valid_from"]) else None
    except ValueError:
        pass
    try:
        end = date.fromisoformat(d["valid_to"]) if DATE_RE.match(d["valid_to"]) else None
    except ValueError:
        pass
    if start is None:
        e["validFrom"] = "Start date is required"
    if end is None:
        e["validTo"] = "End date is required"
    elif start is not None and end < start:
        e["validTo"] = "End must be on or after start"
    days = d["operating_days"]
    if not days:
        e["operatingDays"] = "Select at least one day"
    pct = d["first_segment_fare_pct"]
    if not (is_int(pct) and 0 <= pct <= 100):
        e["firstSegmentFarePct"] = "Enter a whole percentage 0–100 (segment 2 gets the rest)"
    if e:
        return e, None

    dates = connection_dates(start, end, days)
    if not dates:
        return {"operatingDays": "None of the selected days fall within the validity dates"}, None
    c = check(net, a, b, dates)
    if not isinstance(c, Check):
        return c, None
    if c.missing_first:
        e["operatingDays"] = f"{a} doesn’t operate on {len(c.missing_first)} of the {len(dates)} dates (first: {c.missing_first[0]})"
    elif c.missing_second:
        e["operatingDays"] = f"{b} doesn’t operate on {len(c.missing_second)} of the connection dates (first: {c.missing_second[0]})"
    if c.short:
        p = c.short[0]
        e["secondFlightNumber"] = f"Only {p.transit} min at {p.hub}{_when(c, c.short)}; minimum connection time is {p.mct['min']} min"
    elif c.long:
        p = c.long[0]
        e["secondFlightNumber"] = f"{p.transit} min at {p.hub}{_when(c, c.long)} exceeds the {p.mct['max']} min maximum"
    clash = next((o for o in others if o.first_flight_number == a and o.second_flight_number == b and o.valid_from <= end and start <= o.valid_to and set(o.operating_days) & set(days)), None)
    if clash and "firstFlightNumber" not in e:
        e["firstFlightNumber"] = Conflict(f"{a} → {b} already exists for {clash.valid_from} – {clash.valid_to} ({days_text(clash.operating_days)})")
    return e, c.derived()


def _when(c: Check, failing: list[Pair]) -> str:
    """" on <first failing date> (n of m dates)" when the dated connections differ; nothing for a uniform one."""
    if c.uniform:
        return ""
    return f" on {failing[0].day}" + (f" ({len(failing)} of {len(c.pairs)} dates)" if len(failing) > 1 else "")


def _more(found: list) -> str:
    return f" (and {len(found) - 1} more date{'s' if len(found) > 2 else ''})" if len(found) > 1 else ""


def issues(net: Network, row: ConnectingFlight) -> tuple[list[str], dict | None]:
    """Re-checks a stored connection against the current schedules: what no longer holds (empty when it's
    still valid), and the current derived fields (None when the flights no longer form a connection)."""
    a, b = row.first_flight_number, row.second_flight_number
    dates = connection_dates(row.valid_from, row.valid_to, row.operating_days or [])
    if not dates:
        return ["None of the selected days fall within the validity dates"], None
    for fn in (a, b):
        if net.any(fn) is None:
            return [f"{fn} no longer has an active schedule"], None
    c = check(net, a, b, dates)
    if not isinstance(c, Check):
        return list(c.values()), None
    found = []
    if c.missing_first:
        found.append(f"{a} no longer operates on {c.missing_first[0]}{_more(c.missing_first)}")
    if c.missing_second:
        found.append(f"{b} no longer operates on {c.missing_second[0]}{_more(c.missing_second)}")
    if c.short:
        p = c.short[0]
        found.append(f"Transit {p.transit} min on {p.day} is below the {p.mct['min']} min minimum{_more(c.short)}")
    if c.long:
        p = c.long[0]
        found.append(f"Transit {p.transit} min on {p.day} exceeds the {p.mct['max']} min maximum{_more(c.long)}")
    return found, c.derived()


def current(net: Network, row: ConnectingFlight) -> "ConnectingFlightOut":
    """The stored connection with its current derived fields and `issues`."""
    found, derived = issues(net, row)
    segments = []
    for fn in (row.first_flight_number, row.second_flight_number):
        s = net.any(fn)
        if s is not None and s.legs:
            first, last = s.legs[0], s.legs[-1]
            segments.append({"flightNumber": fn, "origin": first["origin"], "destination": last["destination"], "departureTime": first["departureTime"],
                             "arrivalTime": last["arrivalTime"], "arrivalDayOffset": last.get("arrivalDayOffset", 0)})
    return ConnectingFlightOut.model_validate(row).model_copy(update=(derived or {}) | {"issues": found, "segments": segments})


def validate(db: Session, i: Any, existing: ConnectingFlight | None) -> Errors:
    others = [o for o in db.scalars(select(ConnectingFlight)).all() if existing is None or o.id != existing.id]
    return evaluate(Network(db), normalize(i), others)[0]


def apply(db: Session, row: ConnectingFlight, i: Any) -> None:
    d = normalize(i)
    _, derived = evaluate(Network(db), d, [])
    d["valid_from"], d["valid_to"] = date.fromisoformat(d["valid_from"]), date.fromisoformat(d["valid_to"])
    for k, v in (d | (derived or {})).items():
        setattr(row, k, v)


def filters(stmt, q):
    s = (q.get("search") or "").strip().upper()
    like = f"%{s}%"
    boolean = q.get("published")
    parse = lambda k: date.fromisoformat(q[k]) if DATE_RE.match(q.get(k) or "") else None
    num = lambda k: int(q[k]) if (q.get(k) or "").strip().lstrip("-").isdigit() else None
    C = ConnectingFlight
    dep, arr = (q.get("origin") or "").upper(), (q.get("destination") or "").upper()
    # "Departure / Arrival airport" mean where a passenger can travel between on the connection: origin, hub, destination.
    stops_ok = None
    if q.get("departure") and q.get("arrival"):
        d, a = q["departure"].upper(), q["arrival"].upper()
        stops_ok = or_(and_(C.origin == d, or_(C.hub == a, C.destination == a)), and_(C.hub == d, C.destination == a))
    elif q.get("departure"):
        stops_ok = or_(C.origin == q["departure"].upper(), C.hub == q["departure"].upper())
    elif q.get("arrival"):
        stops_ok = or_(C.hub == q["arrival"].upper(), C.destination == q["arrival"].upper())
    airline, number = (q.get("airline") or "").strip().upper(), re.sub(r"\D", "", q.get("flightNo") or "")
    days = [d for d in (q.get("days") or "").split(",") if d.strip().isdigit()]
    lo = max(x for x in (num("minTransit"), num("genMin"), 0) if x is not None)
    his = [x for x in (num("maxTransit"), num("genMax")) if x is not None]
    stmt = where_all(
        stmt,
        or_(*(c.ilike(like) for c in (C.first_flight_number, C.second_flight_number, C.origin, C.hub, C.destination)), cast(C.id, String).like(f"%{s}%")) if s else None,
        C.origin == dep if dep else None,
        C.hub == q["hub"] if q.get("hub") else None,
        C.hub == q["transit"].upper() if q.get("transit") else None,
        C.destination == arr if arr else None,
        stops_ok,
        C.published == (boolean == "true") if boolean in ("true", "false") else None,
        C.mode == q["mode"] if q.get("mode") in ("manual", "auto") else None,
        C.valid_to >= parse("from") if parse("from") else None,
        C.valid_from <= parse("to") if parse("to") else None,
        or_(C.first_flight_number.like(f"{airline}%"), C.second_flight_number.like(f"{airline}%")) if airline else None,
        or_(C.first_flight_number.like(f"%{number}%"), C.second_flight_number.like(f"%{number}%")) if number else None,
        C.transit_minutes >= lo if lo else None,
        C.transit_minutes <= min(his) if his else None,
    )
    for d in days:  # every chosen weekday must operate
        stmt = stmt.where(cast(C.operating_days, String).like(f"%{d.strip()}%"))
    return stmt


def label(c: ConnectingFlight) -> str:
    return f"{c.first_flight_number} → {c.second_flight_number}"


resource = Resource(
    path="/connecting-flights",
    entity_type=ENTITY,
    tag="Connecting Flights",
    model=ConnectingFlight,
    out=ConnectingFlightOut,
    inp=ConnectingFlightIn,
    label=label,
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: (ConnectingFlight.origin, ConnectingFlight.destination, ConnectingFlight.first_flight_number),
    # list and get are add_reads below: they re-check each connection against the current schedules.
    operations=frozenset({"create", "update", "delete"}),
    not_found="Connecting flight not found",
    tracked=[
        Tracked("valid_from", "From"), Tracked("valid_to", "To"), Tracked("operating_days", "Days", days_text),
        Tracked("first_segment_fare_pct", "Fare split", lambda v: f"{v}/{100 - v}"), Tracked("published", "Published", yes_no), Tracked("mode", "Mode"),
        Tracked("transit_minutes", "Transit (min)"), Tracked("connection_count", "Connections"),
    ],
    describe_create=lambda c: f"{c.origin}-{c.hub}-{c.destination}, {c.transit_minutes} min at {c.hub}, fare split {c.first_segment_fare_pct}/{100 - c.first_segment_fare_pct}",
)


def camel(derived: dict | None) -> dict | None:
    return None if derived is None else {ConnectingFlightOut.model_fields[k].alias: v for k, v in derived.items()}


def add_preview(router: APIRouter) -> None:
    @router.post("/preview")
    def preview(db: Db, body: Any = Body(None)):
        """Dry run for the form's live preview: {errors, derived}; never saves. Send `id` when editing."""
        body = body if isinstance(body, dict) else {}
        i = ConnectingFlightIn.model_validate(body)
        others = [o for o in db.scalars(select(ConnectingFlight)).all() if o.id != body.get("id")]
        errors, derived = evaluate(Network(db), normalize(i), others)
        return {"errors": errors, "derived": camel(derived)}


def add_reads(router: APIRouter) -> None:
    by_alias = {"response_model_by_alias": True}

    @router.get("", response_model=Paginated[ConnectingFlightOut], summary=f"List {ENTITY} records", **by_alias)
    def list_rows(db: Db, request: Request):
        """Each connection with its current derived fields and `issues`, re-checked against the schedules."""
        page, size = page_params(request)
        stmt = filters(select(ConnectingFlight), request.query_params)
        total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
        rows = db.scalars(stmt.order_by(*resource.order_by(request.query_params)).offset((page - 1) * size).limit(size)).all()
        net = Network(db) if rows else None
        return Paginated[ConnectingFlightOut](items=[current(net, r) for r in rows], total=total, page=page, page_size=size)

    @router.get("/{id_}", response_model=ConnectingFlightOut, **by_alias)
    def get_row(db: Db, id_: int):
        row = db.get(ConnectingFlight, id_)
        if row is None:
            raise ApiError(404, resource.not_found)
        return current(Network(db), row)


resource.extra += [add_preview, add_reads]
