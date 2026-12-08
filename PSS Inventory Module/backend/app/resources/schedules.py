"""Flight Schedules: /flight-schedules, plus flags, split and extend. Every change re-syncs the dated flights."""

import copy
import re
from datetime import date, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import String, and_, cast, func, or_, select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.crud import Conflict, Errors, Resource, Tracked, input_model, is_int, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.flights.generation import (
    booked_by_cabin,
    delete_schedule_flights,
    effective_legs,
    flight_code,
    has_cabin_layout,
    retimed,
    sync_schedule,
)
from app.flights.timing import (
    TIME_RE,
    WEEKDAY_NAME,
    chain_timings,
    count_flights,
    days_text,
    departure_day_offset,
    operating_dates,
    to_utc,
)
from app.models import Aircraft, Airport, DatedFlight, FlightSchedule, OfferTemplate
from app.offers import jobs
from app.offers.allocation import check_applicability
from app.schemas import ApiModel

ENTITY = "flight-schedule"
#: Airline designator (2 characters, at least one of them a letter), 1–4 digits, optional suffix letter.
FLIGHT_NO_RE = re.compile(r"^([A-Z0-9]{2})(\d{1,4})([A-Z]?)$")
#: Shortest time an aircraft spends on the ground between two flights (landing → next departure).
MIN_TURN_MINUTES = 30
#: Longest block time of one leg.
MAX_BLOCK_MINUTES = 20 * 60
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
KINDS = ("domDom", "intlDom", "domIntl", "intlIntl")

DEFAULTS: dict[str, Any] = {
    "excess_baggage": {"weightPerAircraftKg": None, "maxPiecesPerCoupon": None, "weightPerCouponKg": None},
    "connection_time_overrides": {k: None for k in KINDS},
    "traffic_restriction": "NONE",
    "offer_template_id": None,
    "offer_options": {"overwriteManualChanges": False, "limitToAircraftCapacity": True},
    "ssr_limits": [],
    "aircraft_change_rules": {"replacePassengerConstraints": True, "replaceSsrSet": True, "allowOverbooking": False, "replaceSeatMapRules": True, "notifyPassengersOnTimeChange": True},
    "comment": {"language": "English", "general": "", "gdsPublication": "", "gdsBooking": "", "displayOn": {"backOffice": False, "frontOffice": True, "extranet": False, "ticket": True, "dcs": True}, "updateComments": False, "updateSalesChannel": False},
    "codeshare_type": "",
    "ssim_status": "missing",
    "partner_flight": "",
    "display_comment_on": [],
    "passenger_config": [],
    "ancillary_config": [],
    "connection_time_max": {},
    "leg_offer_templates": [],
}
CODESHARE_TYPES = ("", "marketing_block", "marketing_free", "operating_block", "operating_free", "wet_lease")
SSIM_STATUSES = ("missing", "accepted", "pending", "rejected")
COMMENT_CHIPS = ("back", "front", "extranet", "passenger", "pnr")
PAX_TYPES = ("Adult", "Child", "Infant")


class ScheduleOut(ApiModel):
    id: int
    flight_number: str
    aircraft_registration: str
    aircraft_type: str
    start_date: date
    end_date: date
    operating_days: list[int]
    legs: list[dict]
    status: str
    sales_open: bool
    web_checkin: bool
    published: bool
    excess_baggage: dict
    connection_time_overrides: dict
    traffic_restriction: str
    ssr_limits: list[dict]
    aircraft_change_rules: dict
    comment: dict
    offer_template_id: int | None
    offer_options: dict
    #: Flight Schedules filters / form fields (additive).
    codeshare_type: str = ""
    ssim_status: str = "missing"
    partner_flight: str = ""
    display_comment_on: list = Field(default_factory=list)
    passenger_config: list = Field(default_factory=list)
    ancillary_config: list = Field(default_factory=list)
    connection_time_max: dict = Field(default_factory=dict)
    leg_offer_templates: list = Field(default_factory=list)
    flight_count: int
    created_at: datetime
    updated_at: datetime
    updated_by: str
    #: On the response of a save (create, update, extend, split, reactivation): the aircraft is already flying other
    #: flights at overlapping times, or a flight departs on the same calendar day as another flight with the same
    #: number (a next-day departure). Not stored, and empty on list and get.
    warnings: list[str] = Field(default_factory=list)


ScheduleIn = input_model(ScheduleOut, "ScheduleIn", frozenset({"id", "aircraft_type", "flight_count", "created_at", "updated_at", "updated_by", "warnings"}))


# ---------- normalisation & validation ----------


def _flight_no_parts(v: str) -> re.Match | None:
    m = FLIGHT_NO_RE.match(v)
    return m if m and any(c.isalpha() for c in m[1]) else None


def normalize_flight_number(v: Any) -> str:
    """Spaces removed, upper-cased, and the number without leading zeros: "bs 0901" → "BS901"."""
    if not isinstance(v, str):
        return ""
    s = re.sub(r"\s+", "", v).upper()
    m = _flight_no_parts(s)
    return f"{m[1]}{int(m[2])}{m[3]}" if m else s


def normalize(i: Any) -> dict[str, Any]:
    """The input as stored: codes upper-cased, days de-duplicated and sorted, missing sections defaulted."""
    d = {k: getattr(i, k) for k in ScheduleIn.model_fields}
    for k, v in DEFAULTS.items():
        if d.get(k) is None and k != "offer_template_id":
            d[k] = copy.deepcopy(v)
    d["flight_number"] = normalize_flight_number(d.get("flight_number"))
    d["aircraft_registration"] = (d.get("aircraft_registration") or "").strip().upper() if isinstance(d.get("aircraft_registration"), str) else ""
    days = d.get("operating_days") if isinstance(d.get("operating_days"), list) else []
    d["operating_days"] = sorted({x for x in days if is_int(x)})
    legs = d.get("legs") if isinstance(d.get("legs"), list) else []
    d["legs"] = [normalize_leg(l) for l in legs if isinstance(l, dict)]
    d["ssr_limits"] = [s | {"ssrCode": str(s.get("ssrCode") or "").upper(), "cabinCode": str(s.get("cabinCode") or "")} for s in (d.get("ssr_limits") or []) if isinstance(s, dict)]
    d["partner_flight"] = re.sub(r"\s+", " ", str(d.get("partner_flight") or "")).strip().upper()
    d["codeshare_type"] = d.get("codeshare_type") if isinstance(d.get("codeshare_type"), str) else ""
    for k in ("passenger_config", "ancillary_config", "display_comment_on", "leg_offer_templates"):
        d[k] = d[k] if isinstance(d.get(k), list) else []
    d["connection_time_max"] = d["connection_time_max"] if isinstance(d.get("connection_time_max"), dict) else {}
    return d


def normalize_leg(l: dict) -> dict:
    """A leg as stored. `departureDayOffset` (a next-day first departure) is kept only when set; anything other than
    0 is kept as given, for validate_values to check."""
    out = {
        "origin": str(l.get("origin") or "").upper(), "destination": str(l.get("destination") or "").upper(),
        "departureTime": str(l.get("departureTime") or ""), "arrivalTime": str(l.get("arrivalTime") or ""),
        "arrivalDayOffset": l.get("arrivalDayOffset") if is_int(l.get("arrivalDayOffset")) else 0,
        "departureTerminal": str(l.get("departureTerminal") or ""), "arrivalTerminal": str(l.get("arrivalTerminal") or ""),
    }
    offset = l.get("departureDayOffset")
    if offset is not None and offset != 0:
        out["departureDayOffset"] = offset
    # Check-in / boarding windows ("Start - End" minutes) and the check-in comment, kept only when given.
    for k in ("checkinMin", "boardingMin", "checkinComment"):
        if isinstance(l.get(k), str) and l[k].strip():
            out[k] = l[k].strip()[:120]
    return out


def time_text(leg: dict) -> str:
    """The leg's departure time, with "(+1)" when it departs the day after the flight date."""
    return leg["departureTime"] + (" (+1)" if departure_day_offset(leg) else "")


def _parse_date(v: Any) -> date | None:
    if isinstance(v, date):
        return v
    if isinstance(v, str) and DATE_RE.match(v):
        try:
            return date.fromisoformat(v)
        except ValueError:
            return None
    return None


def overlaps(a_start: date, a_end: date, a_days: list[int], b_start: date, b_end: date, b_days: list[int]) -> bool:
    """Same flight number on the same date: the shared weekdays must fall inside the shared window."""
    shared = [x for x in a_days if x in b_days]
    return a_start <= b_end and b_start <= a_end and bool(shared) and count_flights(max(a_start, b_start), min(a_end, b_end), shared) > 0


def _utc_window(legs: list[dict], day: date, airports: dict[str, Airport]) -> tuple[datetime, datetime]:
    """First departure → last arrival, in UTC, of the flight operating on `day`."""
    t = chain_timings(legs)
    std = to_utc(day, t[0].departure_day * 1440 + t[0].departure_min, airports.get(legs[0]["origin"]))
    sta = to_utc(day, t[-1].arrival_day * 1440 + t[-1].arrival_min, airports.get(legs[-1]["destination"]))
    return std, sta


#: At most this many clashing flights are listed in the warnings; the rest are counted.
MAX_CLASH_WARNINGS = 5


def tail_clashes(db: Session, d: dict, existing_id: int | None, start: date, end: date, days: list[int]) -> list[str]:
    """Every other flight the schedule's aircraft is already flying at overlapping times between `start` and `end`
    (another active schedule's flight, or a flight swapped onto it for that date), or with less than
    MIN_TURN_MINUTES between the two. One message per clashing flight and times, with its first date and how many
    more dates clash. Not an error: the aircraft can be swapped per date later."""
    reg, legs = d["aircraft_registration"], d["legs"]
    pad = timedelta(days=3)  # legs can land up to a couple of days after the flight date
    lo, hi = start - pad, end + pad
    others = db.scalars(
        select(FlightSchedule).where(
            FlightSchedule.aircraft_registration == reg, FlightSchedule.status == "active", FlightSchedule.id != (existing_id or -1),
            FlightSchedule.start_date <= hi, FlightSchedule.end_date >= lo,
        )
    ).unique().all()
    swapped_on = db.scalars(
        select(DatedFlight).join(FlightSchedule, FlightSchedule.id == DatedFlight.schedule_id).where(
            DatedFlight.aircraft_registration == reg, FlightSchedule.status == "active", DatedFlight.schedule_id != (existing_id or -1),
            DatedFlight.date.between(lo, hi),
        )
    ).unique().all()
    if not others and not swapped_on:
        return []
    ids = [o.id for o in others] + ([existing_id] if existing_id else [])
    dated = {(df.schedule_id, df.date): df for df in db.scalars(select(DatedFlight).where(DatedFlight.schedule_id.in_(ids), DatedFlight.date.between(lo, hi))).unique().all()}
    airports = {a.iata_code: a for a in db.scalars(select(Airport)).all()}

    def flies_reg(df: DatedFlight | None) -> bool:
        return df is None or (df.status != "cancelled" and (df.aircraft_registration or reg) == reg)

    busy: dict[date, list[tuple[datetime, datetime, str, list[dict]]]] = {}
    for o in others:
        for day in operating_dates(max(o.start_date, lo), min(o.end_date, hi), o.operating_days):
            df = dated.get((o.id, day))
            if flies_reg(df):
                flown = effective_legs(o, df) if df is not None else o.legs
                busy.setdefault(day, []).append((*_utc_window(flown, day, airports), o.flight_number, flown))
    other_ids = {o.id for o in others}
    for df in swapped_on:
        if df.status != "cancelled" and df.schedule_id not in other_ids:
            flown = effective_legs(df.schedule, df)
            busy.setdefault(df.date, []).append((*_utc_window(flown, df.date, airports), df.flight_number, flown))

    turn = timedelta(minutes=MIN_TURN_MINUTES)
    #: (flight number, departure, arrival) → the other flight's clashing dates, and whether any really overlaps.
    found: dict[tuple[str, str, str], tuple[set[date], list[bool]]] = {}
    for day in operating_dates(start, end, days):
        own = dated.get((existing_id, day)) if existing_id else None
        if not flies_reg(own):
            continue  # this date has its own aircraft (or doesn't fly)
        mine = legs
        if own is not None and own.leg_times and len(own.leg_times) == len(legs):
            mine = [retimed(leg, t) for leg, t in zip(legs, own.leg_times, strict=True)]
        std, sta = _utc_window(mine, day, airports)
        for k in range(-3, 4):
            other_day = day + timedelta(days=k)
            for o_std, o_sta, number, flown in sorted(busy.get(other_day, []), key=lambda x: x[0]):
                if std < o_sta + turn and o_std < sta + turn:
                    dates, overlap = found.setdefault((number, time_text(flown[0]), flown[-1]["arrivalTime"]), (set(), [False]))
                    dates.add(other_day)
                    overlap[0] = overlap[0] or (std < o_sta and o_std < sta)
    out = []
    for (number, dep, arr), (dates, overlap) in found.items():
        more = len(dates) - 1
        also = f" and {more} more date{'s' if more > 1 else ''}" if more else ""
        why = "the flights overlap" if overlap[0] else f"less than {MIN_TURN_MINUTES} min between landing and the next departure"
        out.append(f"Aircraft {reg} is also flying {number} at {dep}–{arr} on {min(dates)}{also} ({why})")
    return out


def aircraft_warnings(db: Session, d: dict, existing_id: int | None, *, clash_from: date | None = None) -> list[str]:
    """The aircraft clashes of a schedule (as validate_values expects it) being saved, as warnings: at most
    MAX_CLASH_WARNINGS messages, then a count of the rest. `clash_from`: only dates from then on are new (an
    extension), so only those are checked. Inactive schedules don't hold the aircraft."""
    start, end = _parse_date(d.get("start_date")), _parse_date(d.get("end_date"))
    days = [x for x in d.get("operating_days") or [] if is_int(x) and 1 <= x <= 7]
    if d.get("status") != "active" or not (start and end and days and d.get("legs") and d.get("aircraft_registration")):
        return []
    start = max(start, clash_from) if clash_from else start
    if start > end:
        return []
    clashes = tail_clashes(db, d, existing_id, start, end, days)
    if len(clashes) > MAX_CLASH_WARNINGS:
        rest = len(clashes) - MAX_CLASH_WARNINGS
        clashes = [*clashes[:MAX_CLASH_WARNINGS], f"…and {rest} more clashing flight{'s' if rest > 1 else ''} on {d['aircraft_registration']}"]
    return clashes


def _first_departure(legs: list[dict], day: date) -> tuple[date, int]:
    """Local departure date at the origin, and minutes after its midnight, of the flight operating on `day`."""
    t = chain_timings(legs)[0]
    return day + timedelta(days=t.departure_day), t.departure_min


def _hhmm(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def same_day_departures(db: Session, d: dict, existing_id: int | None, start: date, end: date, days: list[int]) -> list[str]:
    """Flights of this schedule (between `start` and `end`) departing on the same calendar day as another operating
    flight with the same number: one departs the day after its flight date (departureDayOffset) onto a day the
    number already flies, e.g. Monday's 21:00 retimed to 01:00 (+1) while Tuesday's 21:00 still operates. Each
    keeps its own flight date and dated-flight code, so it isn't refused. One message per pair of schedules and
    times, with the first date and how many more."""
    number, legs = d["flight_number"], d["legs"]
    lo, hi = start - timedelta(days=1), end + timedelta(days=1)
    others = [
        o for o in db.scalars(
            select(FlightSchedule).where(
                FlightSchedule.flight_number.like(f"{number[:2]}%"), FlightSchedule.status == "active", FlightSchedule.id != (existing_id or -1),
                FlightSchedule.start_date <= hi, FlightSchedule.end_date >= lo,
            )
        ).unique().all()
        if normalize_flight_number(o.flight_number) == number
    ]
    ids = [o.id for o in others] + ([existing_id] if existing_id else [])
    dated = {(df.schedule_id, df.date): df for df in db.scalars(select(DatedFlight).where(DatedFlight.schedule_id.in_(ids), DatedFlight.date.between(lo, hi))).unique().all()} if ids else {}

    #: (schedule key (0: this one), flight number, flight date, departure date, departure minutes, origin)
    mine: list[tuple] = []
    for day in operating_dates(start, end, days):
        own = dated.get((existing_id, day)) if existing_id else None
        if own is not None and own.status == "cancelled":
            continue
        flown = legs
        if own is not None and own.leg_times and len(own.leg_times) == len(legs):
            flown = [retimed(leg, t) for leg, t in zip(legs, own.leg_times, strict=True)]
        mine.append((0, number, day, *_first_departure(flown, day), flown[0]["origin"]))
    theirs: list[tuple] = []
    for o in others:
        for day in operating_dates(max(o.start_date, lo), min(o.end_date, hi), o.operating_days):
            df = dated.get((o.id, day))
            if df is not None and df.status == "cancelled":
                continue
            flown = effective_legs(o, df) if df is not None else o.legs
            theirs.append((o.id, o.flight_number, day, *_first_departure(flown, day), flown[0]["origin"]))
    by_departure: dict[date, list[tuple]] = {}
    for x in mine + theirs:
        by_departure.setdefault(x[3], []).append(x)

    #: (moved flight's schedule and time, other flight's schedule and time) → the pairs, moved flight first.
    found: dict[tuple[int, int, int, int], set[tuple[tuple, tuple]]] = {}
    for a in mine:
        for b in by_departure.get(a[3], []):
            if b[2] == a[2]:
                continue  # the same flight
            moved, other = (a, b) if a[3] > a[2] else (b, a)  # the one departing after its flight date
            if other[3] == other[2]:
                found.setdefault((moved[0], moved[4], other[0], other[4]), set()).add((moved, other))
    out = []
    for pairs in found.values():
        ordered = sorted(pairs, key=lambda p: p[0][2])
        moved, other = ordered[0]
        more = len({p[0][2] for p in ordered}) - 1
        also = f" and {more} more date{'s' if more > 1 else ''}" if more else ""
        out.append(
            f"{moved[1]} of {moved[2]} now departs {moved[5]} on {WEEKDAY_NAME[moved[3].isoweekday()]} {moved[3]} at {_hhmm(moved[4])}, "
            f"the same day as {other[1]} of {other[2]} ({_hhmm(other[4])}){also}"
        )
    return out


def schedule_warnings(db: Session, d: dict, existing_id: int | None, *, clash_from: date | None = None) -> list[str]:
    """Everything about a schedule being saved that is warned about but not refused: its aircraft already flying
    other flights (aircraft_warnings), and its flights departing on the same calendar day as another flight with the
    same number (same_day_departures), each capped at MAX_CLASH_WARNINGS messages."""
    out = aircraft_warnings(db, d, existing_id, clash_from=clash_from)
    start, end = _parse_date(d.get("start_date")), _parse_date(d.get("end_date"))
    days = [x for x in d.get("operating_days") or [] if is_int(x) and 1 <= x <= 7]
    if d.get("status") != "active" or not (start and end and days and d.get("legs") and d.get("flight_number")):
        return out
    start = max(start, clash_from) if clash_from else start
    if start > end:
        return out
    same = same_day_departures(db, d, existing_id, start, end, days)
    if len(same) > MAX_CLASH_WARNINGS:
        rest = len(same) - MAX_CLASH_WARNINGS
        same = [*same[:MAX_CLASH_WARNINGS], f"…and {rest} more same-day departure{'s' if rest > 1 else ''} of {d['flight_number']}"]
    return out + same


def warning_text(warnings: list[str]) -> str:
    """The warnings as written to the activity log."""
    return "Warning: " + "; ".join(warnings)


def validate_values(db: Session, d: dict, existing_id: int | None, *, kept_aircraft: str | None = None, kept_airports: frozenset[str] = frozenset()) -> Errors:
    """`kept_aircraft` / `kept_airports`: the schedule's current choices, which may have been deactivated since
    without blocking unrelated edits. New choices must be active."""
    e: Errors = {}
    if not _flight_no_parts(d["flight_number"]):
        e["flightNumber"] = "Flight number must be an airline code + number, e.g. BS101"
    ac = db.scalar(select(Aircraft).where(Aircraft.registration == d["aircraft_registration"]))
    if ac is None:
        e["aircraftRegistration"] = "Select an aircraft from Aircraft Configuration"
    elif ac.status != "active" and ac.registration != kept_aircraft:
        e["aircraftRegistration"] = f"{ac.registration} is deactivated"
    elif not has_cabin_layout(ac):
        e["aircraftRegistration"] = f"{ac.registration} has no cabin layout; set its cabins in Aircraft Configuration"

    start, end = _parse_date(d.get("start_date")), _parse_date(d.get("end_date"))
    if start is None:
        e["startDate"] = "Start date is required"
    if end is None:
        e["endDate"] = "End date is required"
    elif start and end < start:
        e["endDate"] = "End date must be on or after the start date"
    days = [x for x in d["operating_days"] if 1 <= x <= 7]
    if len(days) != len(d["operating_days"]):
        e["operatingDays"] = "Operating days are 1 (Mon) to 7 (Sun)"
    elif not days:
        e["operatingDays"] = "Select at least one operating day"
    elif start and end and end >= start and count_flights(start, end, days) == 0:
        e["operatingDays"] = "None of the selected days fall within the validity period"

    if not {"flightNumber", "operatingDays", "endDate", "startDate"} & e.keys():
        # Compared without leading zeros, so a BS0901 stored earlier still counts as BS901.
        others = [
            o for o in db.scalars(select(FlightSchedule).where(FlightSchedule.flight_number.like(f"{d['flight_number'][:2]}%"), FlightSchedule.id != (existing_id or -1))).unique().all()
            if normalize_flight_number(o.flight_number) == d["flight_number"]
        ]
        clash = next((o for o in others if overlaps(o.start_date, o.end_date, o.operating_days, start, end, days)), None)
        if clash:
            e["flightNumber"] = Conflict(f"{d['flight_number']} already operates on some of these days ({clash.start_date} → {clash.end_date}, {days_text(clash.operating_days)})")
        else:
            # Dated-flight codes are unique, and another schedule's flight may still carry one of ours.
            codes = {flight_code(d["flight_number"], day) for day in operating_dates(start, end, days)}
            taken = db.execute(
                select(DatedFlight.code, DatedFlight.schedule_id)
                .where(DatedFlight.code.like(f"{d['flight_number']}-%"), DatedFlight.schedule_id != (existing_id or -1))
                .order_by(DatedFlight.date)
            ).all()
            hit = next(((code, sid) for code, sid in taken if code in codes), None)
            if hit:
                e["flightNumber"] = Conflict(f"Dated flight {hit[0]} already exists on schedule #{hit[1]}")

    legs = d["legs"]
    if not legs:
        e["legs"] = "Add at least one leg"
    if len(legs) > 6:
        e["legs"] = "A schedule can have at most 6 legs"
    airports = {a.iata_code: a for a in db.scalars(select(Airport).where(Airport.iata_code.in_({x for l in legs for x in (l["origin"], l["destination"])}))).all()}
    times_ok = True
    visited: set[str] = {legs[0]["origin"]} if legs else set()
    for n, leg in enumerate(legs):
        k = f"legs.{n}"
        for f, code in (("origin", leg["origin"]), ("destination", leg["destination"])):
            ap = airports.get(code)
            if ap is None:
                e[f"{k}.{f}"] = "Select an operating airport"
            elif ap.status != "active" and code not in kept_airports:
                e[f"{k}.{f}"] = f"{code} is deactivated"
        if leg["origin"] and leg["origin"] == leg["destination"]:
            e[f"{k}.destination"] = "Arrival must differ from departure"
        elif leg["destination"] in visited:
            e.setdefault(f"{k}.destination", f"{leg['destination']} is already on this route; a flight can’t call at an airport twice")
        visited.add(leg["destination"])
        if n > 0 and leg["origin"] != legs[n - 1]["destination"]:
            e[f"{k}.origin"] = f"Leg {n + 1} must depart from {legs[n - 1]['destination'] or 'the previous arrival'}"
        if not TIME_RE.match(leg["departureTime"]):
            e[f"{k}.departureTime"] = "Use HH:mm"
            times_ok = False
        if not TIME_RE.match(leg["arrivalTime"]):
            e[f"{k}.arrivalTime"] = "Use HH:mm"
            times_ok = False
        if not (0 <= leg["arrivalDayOffset"] <= 2):
            e[f"{k}.arrivalDayOffset"] = "0–2 days"
        if "departureDayOffset" in leg:
            v = leg["departureDayOffset"]
            if not (is_int(v) and 0 <= v <= 1):
                e[f"{k}.departureDayOffset"] = "Departure day: same day (0) or next day (+1)"
                times_ok = False
            elif n > 0 and v:
                e[f"{k}.departureDayOffset"] = "Only the first leg can depart the next day; later legs follow the previous arrival"
                times_ok = False
    if legs and times_ok:
        prev_arrival = None
        # Block time in UTC, with the airports' GMT offsets and summer time on the start date: a westbound leg
        # can land "before" it departs by the local clocks. Ground time is at one airport, so local is fine.
        ref = start or date.today()
        for n, (leg, t) in enumerate(zip(legs, chain_timings(legs), strict=True)):
            dep, arr = t.departure_day * 1440 + t.departure_min, t.arrival_day * 1440 + t.arrival_min
            block = (to_utc(ref, arr, airports.get(leg["destination"])) - to_utc(ref, dep, airports.get(leg["origin"]))).total_seconds() / 60
            if block <= 0:
                e[f"legs.{n}.arrivalTime"] = "Arrival must be after departure (set +1 day for overnight legs)"
            elif block > MAX_BLOCK_MINUTES:
                e[f"legs.{n}.arrivalTime"] = "Block time over 20 hours; check the times"
            if prev_arrival is not None and dep - prev_arrival < 20:
                e[f"legs.{n}.departureTime"] = "Needs at least 20 min ground time after the previous leg"
            prev_arrival = arr

    for f, v in (d.get("excess_baggage") or {}).items():
        if v is not None and not (is_int(v) and v >= 0):
            e[f"excessBaggage.{f}"] = "Whole number ≥ 0"
    for k in KINDS:
        v = (d.get("connection_time_overrides") or {}).get(k)
        if v is not None and not (is_int(v) and 0 <= v <= 2880):
            e[f"connectionTimeOverrides.{k}"] = "0–2880 min"
    seen: set[str] = set()
    for n, s in enumerate(d["ssr_limits"]):
        key = f"{s['ssrCode']}|{s['cabinCode']}"
        if not s["ssrCode"]:
            e[f"ssrLimits.{n}"] = "Select an SSR code"
        elif key in seen:
            e[f"ssrLimits.{n}"] = f"{s['ssrCode']} is already limited for this cabin"
        elif not (is_int(s.get("maxQuantity")) and s["maxQuantity"] >= 0):
            e[f"ssrLimits.{n}"] = "Max quantity must be a whole number ≥ 0"
        elif not (is_int(s.get("availableUntilMin")) and s["availableUntilMin"] >= 0):
            e[f"ssrLimits.{n}"] = "Availability limit must be whole minutes ≥ 0"
        seen.add(key)
    if len(str((d.get("comment") or {}).get("general") or "")) > 1000:
        e["comment.general"] = "Max 1000 characters"
    if d.get("codeshare_type") not in CODESHARE_TYPES:
        e["codeshareType"] = "Select a codeshare type"
    if d.get("ssim_status") not in SSIM_STATUSES:
        e["ssimStatus"] = "Select an SSIM publication status"
    if d.get("partner_flight") and not re.match(r"^[A-Z0-9]{2} ?\d{1,4}$", d["partner_flight"]):
        e["partnerFlight"] = "Partner flight like UL 200"
    if any(c not in COMMENT_CHIPS for c in d.get("display_comment_on") or []):
        e["displayCommentOn"] = "Unknown display option"
    for k in KINDS:
        v = (d.get("connection_time_max") or {}).get(k)
        if v is not None and not (is_int(v) and 0 <= v <= 2880):
            e[f"connectionTimeMax.{k}"] = "0–2880 min"
    for n, r in enumerate(d.get("passenger_config") or []):
        if not isinstance(r, dict) or r.get("passengerType") not in PAX_TYPES or not (is_int(r.get("seats")) and r["seats"] >= 0):
            e[f"passengerConfig.{n}"] = "Choose a passenger type and a whole number of seats >= 0"
    if d.get("traffic_restriction") not in ("NONE", "GOVERNMENT_APPROVAL"):
        e["trafficRestriction"] = "Select a traffic restriction"
    if d.get("status") not in ("active", "inactive"):
        e["status"] = "Status is required"
    for f in ("sales_open", "web_checkin", "published"):
        if not isinstance(d.get(f), bool):
            e[ScheduleOut.model_fields[f].alias] = "Must be true or false"
    # Offer template: active and allowed by its restrictions for this aircraft / route / flight.
    tpl_id = d.get("offer_template_id")
    tpl = db.get(OfferTemplate, tpl_id) if is_int(tpl_id) and tpl_id > 0 else None
    if tpl_id is not None and tpl is None:
        e["offerTemplateId"] = "Select an existing offer template"
    elif tpl is not None and tpl.status != "active":
        e["offerTemplateId"] = f"Template {tpl.id} is deactivated"
    elif tpl is not None and ac is not None and d["legs"]:
        res = check_applicability(tpl.restrictions, ac.aircraft_code, [d["legs"][0]["origin"], *(l["destination"] for l in d["legs"])], d["flight_number"])
        if not res["applies"]:
            e["offerTemplateId"] = f"Template {tpl.id} can’t be used here: {'; '.join(res['reasons'])}"
    options = d.get("offer_options")
    if not isinstance(options, dict) or not all(isinstance(options.get(k), bool) for k in ("overwriteManualChanges", "limitToAircraftCapacity")):
        e["offerOptions"] = "Offer options must be true or false"
    # The aircraft already flying another flight at the same time isn't an error, only a warning: aircraft_warnings.
    return e


def values_of(s: FlightSchedule, **changes: Any) -> dict[str, Any]:
    """A stored schedule as validate_values expects it, with some values replaced."""
    return {c.key: copy.deepcopy(getattr(s, c.key)) for c in FlightSchedule.__table__.columns} | changes


def kept_choices(s: FlightSchedule) -> dict[str, Any]:
    """The schedule's current aircraft and airports, for validate_values' exemption of since-deactivated ones."""
    return {"kept_aircraft": s.aircraft_registration, "kept_airports": frozenset(x for l in s.legs for x in (l["origin"], l["destination"]))}


def raise_invalid(errors: Errors) -> None:
    """400 with the field errors, or 409 when one of them is a real clash (a Conflict)."""
    if errors:
        raise ApiError(409 if any(isinstance(m, Conflict) for m in errors.values()) else 400, "Validation failed", errors)


def validate(db: Session, i: Any, existing: FlightSchedule | None) -> Errors:
    d = normalize(i)
    # A deactivated aircraft or airport the schedule already uses doesn't block unrelated edits (as for the template below).
    errors = validate_values(db, d, existing.id if existing else None, **(kept_choices(existing) if existing else {}))
    # A template deactivated or restricted since it was chosen doesn't block unrelated edits; it's
    # checked again when the template, aircraft, route or flight number changes.
    if existing is not None and "offerTemplateId" in errors and d.get("offer_template_id") == existing.offer_template_id:
        if (d["aircraft_registration"], d["legs"], d["flight_number"]) == (existing.aircraft_registration, existing.legs, existing.flight_number):
            del errors["offerTemplateId"]
    return errors


def apply(db: Session, row: FlightSchedule, i: Any) -> None:
    d = normalize(i)
    for k, v in d.items():
        setattr(row, k, v)
    row.start_date, row.end_date = _parse_date(d["start_date"]), _parse_date(d["end_date"])
    row.aircraft = db.scalar(select(Aircraft).where(Aircraft.registration == d["aircraft_registration"]))


#: Changes that re-apply the schedule's offer template to its flights.
OFFER_KEYS = ("offer_template_id", "offer_options", "aircraft_registration", "start_date", "end_date", "operating_days", "legs")


def after_save(db: Session, row: FlightSchedule, before: dict | None, user: str, now: datetime) -> None:
    sync_schedule(db, row, now=now)
    # The aircraft already flying another flight at the same time, or a next-day departure on a day the flight number
    # already flies, doesn't refuse the save: it's returned in the response's `warnings` and logged (unless the save
    # changed nothing).
    row.warnings = schedule_warnings(db, values_of(row), row.id)
    after = ScheduleOut.model_validate(row).model_dump()
    if row.warnings and (before is None or any(before.get(k) != v for k, v in after.items() if k not in ("updated_at", "updated_by", "warnings"))):
        log(db, ENTITY, row.id, label(row), "create" if before is None else "update", warning_text(row.warnings), user, now)
    if before is not None and not any(before[k] != after[k] for k in OFFER_KEYS):
        return
    if row.offer_template_id:
        jobs.enqueue(db, row, user, now)
    elif before is not None and before["offer_template_id"]:
        clear_offer(db, row, now)


def clear_offer(db: Session, s: FlightSchedule, now: datetime) -> None:
    """Template removed from the schedule: its flights not yet departed stop offering it."""
    for df in jobs.pending_flights(db, s.id, now):
        df.offer_template_id, df.offer_capacities = None, None


# ---------- listing ----------


def filters(stmt, q):
    fn = normalize_flight_number(q.get("flightNumber") or "")
    days = [d for d in (q.get("days") or "").split(",") if d.strip().isdigit()]
    legs_text = cast(FlightSchedule.legs, String)
    days_json = cast(FlightSchedule.operating_days, String)
    boolean = lambda k, col: (col == (q[k] == "true")) if q.get(k) in ("true", "false") else None
    origin, destination, via = (q.get("origin") or "").upper(), (q.get("destination") or "").upper(), (q.get("connecting") or "").upper()
    multi = q.get("multilegs") == "true"
    first_origin = func.json_extract(FlightSchedule.legs, "$[0].origin")
    last_dest = func.json_extract(FlightSchedule.legs, "$[#-1].destination")
    codes = [c for c in (q.get("aircraftTypes") or "").split(",") if c.strip()]
    partner_code, partner_no = (q.get("partnerCode") or "").strip().upper(), (q.get("partnerNumber") or "").strip()
    return where_all(
        stmt,
        FlightSchedule.flight_number.ilike(f"%{fn}%") if fn else None,
        FlightSchedule.aircraft_registration == q["aircraftRegistration"] if q.get("aircraftRegistration") else None,
        FlightSchedule.aircraft_registration.in_(select(Aircraft.registration).where(Aircraft.aircraft_code.in_(codes))) if codes else None,
        # Legs and days are JSON; matching their text finds a leg airport / weekday. Without "search in multilegs" the
        # route is first departure -> last arrival; with it, any leg's departure / arrival counts.
        (legs_text.like(f'%"origin": "{origin}"%') if multi else first_origin == origin) if origin else None,
        (legs_text.like(f'%"destination": "{destination}"%') if multi else last_dest == destination) if destination else None,
        or_(legs_text.like(f'%"origin": "{via}"%'), legs_text.like(f'%"destination": "{via}"%')) if via else None,
        or_(*(days_json.like(f"%{d.strip()}%") for d in days)) if days else None,
        FlightSchedule.end_date >= _parse_date(q["from"]) if _parse_date(q.get("from")) else None,
        FlightSchedule.start_date <= _parse_date(q["to"]) if _parse_date(q.get("to")) else None,
        FlightSchedule.status == q["status"] if q.get("status") else None,
        FlightSchedule.codeshare_type == q["codeshareType"] if q.get("codeshareType") else None,
        FlightSchedule.ssim_status == q["ssimStatus"] if q.get("ssimStatus") else None,
        FlightSchedule.partner_flight.like(f"{partner_code}%") if partner_code else (FlightSchedule.partner_flight != "" if partner_no else None),
        FlightSchedule.partner_flight.like(f"% %{partner_no}%") if partner_no else None,
        boolean("salesOpen", FlightSchedule.sales_open),
        boolean("published", FlightSchedule.published),
        # "Only publishable": drafts that can be published (active, not published yet); "only draft": not published.
        and_(FlightSchedule.published.is_(False), FlightSchedule.status == "active") if q.get("publishable") == "true" else None,
        FlightSchedule.published.is_(False) if q.get("draft") == "true" else None,
    )


def route_text(legs: list[dict]) -> str:
    return "-".join([legs[0]["origin"], *(l["destination"] for l in legs)]) if legs else ""


def label(s: FlightSchedule) -> str:
    return f"{s.flight_number} {route_text(s.legs)}"


# ---------- flags, split, extend ----------

FLAG_LABEL = {"status": ("Flight", "Active", "Inactive"), "salesOpen": ("Sales", "Open", "Closed"), "webCheckin": ("Web check-in", "On", "Off"), "published": ("Publication", "Published", "Unpublished")}
FLAG_ATTR = {"salesOpen": "sales_open", "webCheckin": "web_checkin", "published": "published"}


class FlagChange(BaseModel):
    flag: str | None = None
    value: bool | None = None
    remarks: str | None = None


class SplitLegTime(BaseModel):
    departureTime: str | None = None
    arrivalTime: str | None = None
    arrivalDayOffset: int | None = None
    #: First leg only: 1 = departs the day after the flight date (e.g. Monday's 21:00 moved to Tuesday 01:00). The
    #: flights keep their dates and codes. None keeps the leg's current value.
    departureDayOffset: Any = None


class SplitRequest(BaseModel):
    mode: Literal["date", "days"] | None = None
    splitDate: str | None = None
    days: list[int] | None = None
    #: Optional new times for the new schedule (one per leg); everything else is copied. Dates of the moved part
    #: that have their own times keep them only with keepDateRetimes; flights already flown keep the times they flew.
    legs: list[SplitLegTime] | None = None
    keepDateRetimes: bool = False


class ExtendRequest(BaseModel):
    endDate: str | None = None
    operatingDays: list[int] | None = None


def _get(db: Session, id_: int) -> FlightSchedule:
    s = db.get(FlightSchedule, id_)
    if s is None:
        raise ApiError(404, "Schedule not found")
    return s


def _set_operating(db: Session, s: FlightSchedule) -> None:
    """Legs of an inactive schedule don't operate (DCS, revenue and inventory ignore them)."""
    for df in db.scalars(select(DatedFlight).where(DatedFlight.schedule_id == s.id)).unique().all():
        for f in df.legs:
            f.cancelled = df.status == "cancelled" or s.status != "active"


def _connection_issues(db: Session, flight_number: str) -> dict[int, dict]:
    """Connecting flights using this flight number, each with what no longer holds against the schedules now."""
    from app.models import ConnectingFlight
    from app.resources.connecting_flights import Network, issues

    net = Network(db)
    rows = db.scalars(select(ConnectingFlight).where(or_(ConnectingFlight.first_flight_number == flight_number,
                                                         ConnectingFlight.second_flight_number == flight_number))).all()
    return {r.id: {"id": r.id, "first": r.first_flight_number, "second": r.second_flight_number, "hub": r.hub,
                   "published": r.published, "issues": issues(net, r)[0]} for r in rows}


def _local(df: DatedFlight) -> dict:
    first, last = df.legs[0], df.legs[-1]
    utc = lambda t: t.replace(tzinfo=None).isoformat() + "Z"  # noqa: E731
    return {"code": df.code, "date": df.date.isoformat(), "departureDate": first.flight_date.isoformat(), "stdUtc": utc(first.std), "staUtc": utc(last.sta),
            "checkInOpensMin": first.check_in_opens_min, "checkInClosesMin": first.check_in_closes_min, "boardingStartsMin": first.boarding_starts_min}


def _split(db: Session, now: datetime, user: str, s: FlightSchedule, body: SplitRequest) -> tuple[FlightSchedule, FlightSchedule, str, dict]:
    """Does the split in the session (the caller commits or rolls back). Returns both schedules, a description and a report."""
    created = _clone(s, now, user)
    if body.mode == "date":
        at = _parse_date(body.splitDate)
        if at is None or not (s.start_date < at <= s.end_date):
            raise ApiError(400, "Validation failed", {"splitDate": f"Split date must be after {s.start_date} and on or before {s.end_date}"})
        s.end_date, created.start_date = at - timedelta(days=1), at
        moves = lambda df: df.date >= at  # noqa: E731
        how, key = f"at {at}", "splitDate"
    elif body.mode == "days":
        bad = [d for d in (body.days or []) if not (is_int(d) and 1 <= d <= 7)]
        if bad:
            raise ApiError(400, "Validation failed", {"days": "Days are 1 (Mon) to 7 (Sun)"})
        moved = [d for d in s.operating_days if d in (body.days or [])]
        kept = [d for d in s.operating_days if d not in (body.days or [])]
        if not moved or not kept:
            raise ApiError(400, "Validation failed", {"days": "Move at least one day and keep at least one day on the original schedule"})
        s.operating_days, created.operating_days = kept, moved
        moves = lambda df: df.date.isoweekday() in moved  # noqa: E731
        how, key = f"moving {days_text(moved)}", "days"
    else:
        raise ApiError(400, "Validation failed", {"mode": "Choose date or days"})
    if s.flight_count == 0 or created.flight_count == 0:
        raise ApiError(400, "Validation failed", {key: "Both parts must contain at least one flight"})

    old_legs = copy.deepcopy(s.legs)
    new_times = None
    if body.legs is not None:
        if len(body.legs) != len(s.legs):
            raise ApiError(400, "Validation failed", {"legs": f"Give times for all {len(s.legs)} leg(s)"})
        new_times = [{"departureTime": t.departureTime, "arrivalTime": t.arrivalTime, "arrivalDayOffset": t.arrivalDayOffset if t.arrivalDayOffset is not None else leg["arrivalDayOffset"],
                      "departureDayOffset": t.departureDayOffset if t.departureDayOffset is not None else leg.get("departureDayOffset", 0)}
                     for t, leg in zip(body.legs, s.legs, strict=True)]
        created.legs = [normalize_leg(leg | t) for leg, t in zip(old_legs, new_times, strict=True)]
        if created.legs == [normalize_leg(leg) for leg in old_legs]:
            new_times = None  # same times: a plain split
            created.legs = copy.deepcopy(old_legs)
        else:
            how += " with new times " + legs_text(created.legs)

    db.add(created)
    db.flush()
    moved_flights = [df for df in db.scalars(select(DatedFlight).where(DatedFlight.schedule_id == s.id)).unique().all() if moves(df)]
    booked = booked_by_cabin(db, [df.id for df in moved_flights])
    report = {
        "kept": {"startDate": s.start_date.isoformat(), "endDate": s.end_date.isoformat(), "days": s.operating_days, "flights": s.flight_count, "legs": old_legs},
        "moved": {"startDate": created.start_date.isoformat(), "endDate": created.end_date.isoformat(), "days": created.operating_days, "flights": created.flight_count,
                  "legs": created.legs, "bookedFlights": sum(1 for df in moved_flights if any(booked.get(df.id, {}).values())),
                  "passengers": sum(sum(booked.get(df.id, {}).values()) for df in moved_flights), "departedKeptTimes": 0, "dateRetimesCleared": 0, "dateRetimesKept": 0},
    }
    for df in moved_flights:
        df.schedule_id = created.id
        if new_times is None:
            continue
        flown = bool(df.legs) and df.legs[0].std <= now
        if flown and not df.leg_times:
            # Already flown: keep the times it flew instead of rewriting history.
            df.leg_times = [{k: leg[k] for k in ("departureTime", "arrivalTime", "arrivalDayOffset", "departureDayOffset") if k in leg} for leg in old_legs]
            report["moved"]["departedKeptTimes"] += 1
        elif df.leg_times and not flown:
            if body.keepDateRetimes:
                report["moved"]["dateRetimesKept"] += 1
            else:
                df.leg_times = None
                report["moved"]["dateRetimesCleared"] += 1
    s.updated_at, s.updated_by = now, user
    db.flush()

    report["warnings"] = []
    if new_times is not None:
        # The new schedule's own times: every schedule rule (UTC block time, the template still applying...), then
        # its flights re-timed with their check-in and boarding windows. The aircraft already flying another
        # flight at the new times is only a warning.
        raise_invalid(validate_values(db, values_of(created), created.id, **kept_choices(created)))
        sync_schedule(db, created, now=now)
        upcoming = sorted((df for df in moved_flights if df.legs and df.legs[0].std > now), key=lambda df: df.date)
        report["moved"]["firstUpcoming"] = _local(upcoming[0]) if upcoming else None
        report["warnings"] = schedule_warnings(db, values_of(created), created.id)
    return s, created, how, report


def _clone(s: FlightSchedule, now: datetime, user: str) -> FlightSchedule:
    fields = {c.key: copy.deepcopy(getattr(s, c.key)) for c in FlightSchedule.__table__.columns if c.key not in ("id", "created_at", "updated_at", "updated_by")}
    return FlightSchedule(**fields, created_at=now, updated_at=now, updated_by=user)


def add_extra_routes(router: APIRouter) -> None:
    @router.patch("/{id_}/flags", response_model=ScheduleOut, response_model_by_alias=True)
    def set_flag(db: Db, now: Now, user: User, id_: int, body: FlagChange):
        """Toggle status, sales, web check-in or publication, with mandatory remarks."""
        s = _get(db, id_)
        if body.flag not in FLAG_LABEL or body.value is None:
            raise ApiError(400, "Unknown flag")
        if not (body.remarks or "").strip():
            raise ApiError(400, "Validation failed", {"remarks": "Remarks are required for status changes"})
        name, on, off = FLAG_LABEL[body.flag]
        before = s.status == "active" if body.flag == "status" else getattr(s, FLAG_ATTR[body.flag])
        if body.flag == "status" and body.value and not before:
            # Reactivating chooses everything the schedule uses again: active aircraft and airports, and no clash
            # with active schedules on the same flight number. The aircraft being busy is only a warning.
            raise_invalid(validate_values(db, values_of(s, status="active"), s.id))
            warnings = schedule_warnings(db, values_of(s, status="active"), s.id)
        else:
            warnings = []
        if body.flag == "status":
            s.status = "active" if body.value else "inactive"
            _set_operating(db, s)
        else:
            setattr(s, FLAG_ATTR[body.flag], body.value)
        s.updated_at, s.updated_by = now, user
        details = f"{name}: {on if before else off} → {on if body.value else off}. Remarks: {body.remarks.strip()}"
        log(db, ENTITY, s.id, label(s), "status", details + (f". {warning_text(warnings)}" if warnings else ""), user, now)
        db.commit()
        s.warnings = warnings
        return s

    @router.post("/{id_}/split", response_model=list[ScheduleOut], response_model_by_alias=True)
    def split(db: Db, now: Now, user: User, id_: int, body: SplitRequest):
        """Split at a date, or move some weekdays to a new schedule, optionally with new times (`legs`). Existing
        flights (and their bookings) move with it; the new schedule is validated and its flights re-timed."""
        s, created, how, report = _split(db, now, user, _get(db, id_), body)
        warnings = report["warnings"]
        log(db, ENTITY, s.id, label(s), "update", f"Split {how}; this schedule now {s.start_date} → {s.end_date}, {days_text(s.operating_days)}", user, now)
        log(db, ENTITY, created.id, label(created), "create", f"Created by splitting schedule #{s.id} {how}" + (f". {warning_text(warnings)}" if warnings else ""), user, now)
        jobs.enqueue(db, created, user, now)
        db.commit()
        db.refresh(s)
        db.refresh(created)
        s.warnings, created.warnings = [], warnings
        return [s, created]

    @router.post("/{id_}/split/preview")
    def split_preview(db: Db, now: Now, user: User, id_: int, body: SplitRequest):
        """What a split would do, without doing it: both parts, the flights and bookings that move or change time,
        and the connections it would break. `errors` holds what would refuse it; `warnings` what doesn't (the
        aircraft already flying another flight at the new times), so `ok` stays true."""
        s = _get(db, id_)
        before = _connection_issues(db, s.flight_number)
        try:
            _, _created, how, report = _split(db, now, user, s, body)
            after = _connection_issues(db, s.flight_number)
            report["connections"] = [
                {**c, "issuesBefore": before.get(c["id"], {}).get("issues", []), "issuesAfter": c["issues"]}
                for c in after.values() if c["issues"] != before.get(c["id"], {}).get("issues", [])
            ]
            for c in report["connections"]:
                c.pop("issues")
            return {"ok": True, "message": f"Split {how}", "errors": {}, **report}
        except ApiError as e:
            return {"ok": False, "message": e.message, "errors": {k: str(v) for k, v in (e.errors or {}).items()}, "warnings": []}
        finally:
            db.rollback()

    @router.post("/{id_}/extend", response_model=ScheduleOut, response_model_by_alias=True)
    def extend(db: Db, now: Now, user: User, id_: int, body: ExtendRequest):
        """Move the end date later and generate the new flights. The days stay the schedule's own (other days would
        change the existing period too); to fly different days from a date, extend and then split by days."""
        s = _get(db, id_)
        e: Errors = {}
        end = _parse_date(body.endDate)
        if end is None or end <= s.end_date:
            e["endDate"] = f"New end date must be after {s.end_date}"
        days = sorted(set(s.operating_days if body.operatingDays is None else body.operatingDays))
        if not days:
            e["operatingDays"] = "Select at least one operating day"
        elif any(not 1 <= x <= 7 for x in days):
            e["operatingDays"] = "Operating days are 1 (Mon) to 7 (Sun)"
        elif days != sorted(set(s.operating_days)):
            e["operatingDays"] = f"Extend keeps the schedule's days ({days_text(s.operating_days)}). To fly different days from a date, extend first and then split by days."
        if e:
            raise ApiError(400, "Validation failed", e)
        values = values_of(s, end_date=end.isoformat(), start_date=s.start_date.isoformat(), operating_days=days)
        # 400 for plain validation errors, 409 for a flight-number clash. The schedule's own aircraft and airports,
        # even if deactivated since, don't block it, as for any other edit.
        raise_invalid(validate_values(db, values, s.id, **kept_choices(s)))
        added_from = s.end_date + timedelta(days=1)
        added = count_flights(added_from, end, days)
        s.end_date, s.operating_days, s.updated_at, s.updated_by = end, days, now, user
        sync_schedule(db, s, now=now)
        # The aircraft already flying another flight on the added dates is only a warning.
        warnings = schedule_warnings(db, values_of(s), s.id, clash_from=added_from)
        details = f"Extended to {s.end_date} ({days_text(s.operating_days)}): +{added} flights"
        log(db, ENTITY, s.id, label(s), "update", details + (f". {warning_text(warnings)}" if warnings else ""), user, now)
        jobs.enqueue(db, s, user, now)
        db.commit()
        db.refresh(s)
        s.warnings = warnings
        return s


def legs_text(legs: list[dict]) -> str:
    return ", ".join(f"{l['origin']}-{l['destination']} {time_text(l)}-{l['arrivalTime']}" for l in legs)


resource = Resource(
    path="/flight-schedules",
    entity_type=ENTITY,
    tag="Flight Schedules",
    model=FlightSchedule,
    out=ScheduleOut,
    inp=ScheduleIn,
    label=label,
    validate=validate,
    apply=apply,
    after_save=after_save,
    filters=filters,
    # Numeric-aware: BS99 before BS101.
    order_by=lambda q: (func.length(FlightSchedule.flight_number), FlightSchedule.flight_number, FlightSchedule.start_date),
    tracked=[
        Tracked("flight_number", "Flight"),
        Tracked("aircraft_registration", "Aircraft"),
        Tracked("start_date", "Start"),
        Tracked("end_date", "End"),
        Tracked("operating_days", "Days", days_text),
        Tracked("legs", "Legs", legs_text),
        Tracked("ssr_limits", "SSR limits", lambda v: str(len(v))),
        Tracked("traffic_restriction", "Traffic restriction"),
        Tracked("offer_template_id", "Offer template"),
    ],
    describe_create=lambda r: f"{r.start_date} → {r.end_date}, {days_text(r.operating_days)}, {r.aircraft_registration}: {r.flight_count} flights",
    before_delete=delete_schedule_flights,
    # Status changes go through /flags (they need remarks).
    operations=frozenset({"list", "get", "create", "update", "delete"}),
    not_found="Schedule not found",
    extra=[add_extra_routes],
)
