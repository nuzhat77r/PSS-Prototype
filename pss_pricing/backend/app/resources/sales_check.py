"""Where a filed fare shows in Sales (GET /fares/{id}/sales-check).

Sales offers Inventory's open flights and prices each RBD through this API, so a fare is shown when Inventory flies its
route with seats and the engine selects it (rule passes and no cheaper fare in the same RBD). The check runs that same
quote — channel BO (Sales staff), POS BD, BDT, one adult, no DUMMY_V1 — on the next open flights inside the fare's
validity, in both directions unless the fare class is directional, and says where to search or why the fare is not shown.
"""

from datetime import date, datetime, timedelta

from sqlalchemy.orm import Session

from app.engine.api import run_quote
from app.engine.schemas import QuoteRequest
from app.errors import ApiError
from app.inventory import get_inventory
from app.models import Fare
from app.schemas import ApiModel

#: How far ahead flights are looked for, and how many of them are priced per direction.
WINDOW_DAYS = 60
MAX_FLIGHTS = 6


class SalesMatch(ApiModel):
    date: date
    flight_number: str
    departure_time: str | None = None
    rbd: str
    total: float
    currency: str


class DirectionCheck(ApiModel):
    origin: str
    destination: str
    visible: bool
    match: SalesMatch | None = None
    flights_checked: int = 0
    reasons: list[str] = []


class SalesCheckOut(ApiModel):
    fare_id: int
    fare_basis: str
    rbd: str
    visible: bool
    window_from: date | None = None
    window_to: date | None = None
    directions: list[DirectionCheck] = []
    reasons: list[str] = []


def _legs_between(flight: dict, origin: str, dest: str) -> list[dict] | None:
    """The flight's consecutive legs from `origin` to `dest`, or None if it doesn't fly that way."""
    legs = flight.get("legs") or []
    for i, leg in enumerate(legs):
        if leg.get("origin") != origin:
            continue
        for j in range(i, len(legs)):
            if legs[j].get("destination") == dest:
                return legs[i : j + 1]
    return None


def _fail_reasons(trace: list, fare_id: int) -> list[str]:
    return [t["reason"] for t in trace or [] if t.get("fareId") == fare_id and t.get("result") == "FAIL" and t.get("reason")]


def _summary(seen: dict[str, list[str]], rule_code: str | None) -> list[str]:
    """One line per reason, with the flights it was seen on: "Rule X: … (BS381 23 Nov – 28 Nov, 6 flights)"."""
    out = []
    for reason, labels in seen.items():
        where = labels[0] if len(labels) == 1 else f"{labels[0]} – {labels[-1].split(' ', 1)[1]}, {len(labels)} flights"
        text = f"Rule {rule_code}: {reason}" if rule_code and "rule" in reason.lower() and rule_code not in reason else reason
        out.append(f"{text} ({where})")
    return out


def check_direction(db: Session, now: datetime, fare: Fare, origin: str, dest: str, start: date, end: date, flights: list[dict]) -> DirectionCheck:
    fc = fare.fare_class
    out = DirectionCheck(origin=origin, destination=dest, visible=False)
    candidates = []
    for item in flights:
        f = item.get("flight") or {}
        legs = _legs_between(f, origin, dest)
        if not legs:
            continue
        if item.get("status") != "OPEN" or not f.get("salesOpen", True) or f.get("locked") or (f.get("available") or 0) <= 0:
            continue
        candidates.append((str(f.get("date")), legs[0].get("departureTime") or "", f, legs))
    candidates.sort(key=lambda c: (c[0], c[1]))
    if not candidates:
        out.reasons.append(f"No open Inventory flight {origin} → {dest} between {start:%d %b %Y} and {end:%d %b %Y}: create a schedule in Inventory")
        return out
    seen: dict[str, list[str]] = {}
    for day, dep, f, legs in candidates[:MAX_FLIGHTS]:
        out.flights_checked += 1
        label = f"{f.get('flightNumber')} {date.fromisoformat(day):%d %b}"
        segs = [{"origin": leg["origin"], "destination": leg["destination"], "departureDate": day, "departureTime": leg.get("departureTime"),
                 "flightNumber": f.get("flightNumber"), "rbd": fc.rbd_code} for leg in legs]
        req = QuoteRequest.model_validate({"segments": segs, "passengers": [{"id": "P1", "type": "ADT"}], "channel": "BO", "pos": "BD",
                                           "currency": "BDT", "allowFallback": False, "includeTrace": True})
        try:
            q = run_quote(db, now, req, "sales-check", store=False)
        except ApiError as e:
            reasons = _fail_reasons(e.extra.get("trace") or [], fare.id) or [
                r.get("reason") if isinstance(r, dict) else str(r) for r in (e.extra.get("reasons") or []) if (r.get("fareBasis") if isinstance(r, dict) else None) in (None, fc.code)]
            for r in reasons or [e.message]:
                seen.setdefault(r, []).append(label)
            continue
        if fc.code in str(q.get("fareBasis") or "").split("/"):
            t = q.get("totals") or {}
            out.visible = True
            out.match = SalesMatch(date=date.fromisoformat(day), flight_number=f.get("flightNumber"), departure_time=dep or None, rbd=fc.rbd_code,
                                   total=float(t.get("grand") or 0), currency=t.get("currency") or "BDT")
            return out
        fails = _fail_reasons(q.get("trace") or [], fare.id)
        for r in fails or [f"Fare {q.get('fareBasis')} is cheaper in RBD {fc.rbd_code}, so Sales shows it instead "
                           f"(lower this fare or move fare class {fc.code} to an RBD without another fare)"]:
            seen.setdefault(r, []).append(label)
    out.reasons = _summary(seen, fare.rule_code or fc.rule_code)
    return out


def sales_check(db: Session, now: datetime, fare: Fare, today: date | None = None) -> SalesCheckOut:
    fc = fare.fare_class
    out = SalesCheckOut(fare_id=fare.id, fare_basis=fc.code, rbd=fc.rbd_code, visible=False)
    if fare.status != "ACTIVE":
        out.reasons.append("The fare is not active")
    if fc.status != "ACTIVE":
        out.reasons.append(f"Fare class {fc.code} is not active")
    if fare.ptc != "ADT":
        out.reasons.append(f"Checked for adults only: this is a {fare.ptc} fare, priced from the adult fare of the class")
    today = today or (now + timedelta(hours=6)).date()  # Dhaka business day
    start = max(d for d in (today, fare.effective_from, fare.season.start_date if fare.season else None) if d)
    end = min(d for d in (start + timedelta(days=WINDOW_DAYS), fare.effective_to, fare.season.end_date if fare.season else None) if d)
    out.window_from, out.window_to = start, end
    if end < start:
        out.reasons.append("The fare's validity (season / effective dates) has already ended")
    if fare.status != "ACTIVE" or fc.status != "ACTIVE" or end < start:
        return out
    flights = get_inventory().flights_between(start, end)
    if flights is None:
        out.reasons.append("Inventory is unreachable: flights could not be checked")
        return out
    directions = [(fare.origin, fare.destination)] + ([] if fc.directional else [(fare.destination, fare.origin)])
    out.directions = [check_direction(db, now, fare, o, d, start, end, flights) for o, d in directions]
    out.visible = any(d.visible for d in out.directions)
    return out
