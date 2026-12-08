"""Keep Inventory's seat counts in step with Sales PNRs.

A new PNR holds its seats in Inventory and confirms them into an Inventory booking, so the seats are sold for
real. A cancelled or refunded PNR cancels that booking, and a ticketed one issues its tickets there. The result
is kept on the PNR as `inventorySync`.

Only seat problems block a sale (Inventory answers 409: sold out, sales closed, flight locked). PNRs on flights
Inventory doesn't know (the old demo data) are saved as before, with `inventorySync.status = "skipped"`.
"""

import logging
import re
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo
from typing import Any

from app import inventory, pricing
from app.config import get_settings
from app.inventory import InventoryError

log = logging.getLogger("sales.sync")

PAX_TYPE = {"adult": "ADT", "adt": "ADT", "child": "CHD", "chd": "CHD", "infant": "INF", "inf": "INF"}
CANCELLED = {"CANCELLED", "REFUNDED"}
# Status codes of a segment that is no longer flown (cancelled, unconfirmed, removed).
DEAD_SEGMENT = {"XX", "HX", "UN", "UC", "NO", "CANCELLED"}
TICKETED = {"TICKETED"}
MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


class SaleRefused(Exception):
    def __init__(self, message: str, errors: dict):
        super().__init__(message)
        self.message, self.errors = message, errors


def _iso(raw: Any) -> str | None:
    """PNR dates come as 2026-09-28, 28 Sep 2026, 28 Sep 26 or 28/09/2026."""
    s = str(raw or "").strip()
    if m := re.match(r"^(\d{4})-(\d{2})-(\d{2})", s):
        return m.group(0)
    if m := re.match(r"^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{2,4})$", s):
        d, mon, y = int(m[1]), MONTHS.get(m[2].lower()), int(m[3])
    elif m := re.match(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$", s):
        d, mon, y = int(m[1]), int(m[2]), int(m[3])
    else:
        return None
    try:
        return date(y + 2000 if y < 100 else y, mon, d).isoformat() if mon else None
    except ValueError:
        return None


def _name(p: dict, i: int) -> str:
    clean = lambda v: re.sub(r"[^A-Z '\-]", "", str(v or "").upper()).strip()  # noqa: E731
    last, first = clean(p.get("lastName")) or "PASSENGER", clean(p.get("firstName")) or f"PAX {chr(65 + i % 26)}"
    return f"{last}/{first}"[:60]


def _pax_type(p: dict) -> str:
    return PAX_TYPE.get(str(p.get("type") or "adult").lower(), "ADT")


def _leg(src: int, share: float, leg: dict, fallback_day: str | None) -> dict | None:
    day = _iso(leg.get("departDate") or leg.get("date")) or fallback_day
    fn = re.sub(r"\s", "", str(leg.get("flightNumber") or leg.get("flightNo") or "")).upper()
    flight_id = leg.get("inventoryFlightId") or (f"{fn}-{day}" if fn and day else None)
    if not flight_id:
        return None
    seg = {"flightId": flight_id, "origin": str(leg.get("origin") or leg.get("from") or "").upper() or None,
           "destination": str(leg.get("destination") or leg.get("to") or "").upper() or None,
           "rbd": str(leg.get("class") or leg.get("rbd") or "").strip().upper()[:1], "_src": src, "_share": share}
    if leg.get("cabinCode"):
        seg["cabinCode"] = leg["cabinCode"]
    return seg


def _segments(pnr: dict) -> list[dict]:
    """Inventory segments (one per flown flight) for the PNR's live segments.

    A PNR segment may stand for a whole journey (reroute / add flight) and then carries its flights in `legs`.
    `_src` is the PNR segment it came from and `_share` its part of that segment's fare.
    """
    out = []
    for i, s in enumerate(pnr.get("segments") or []):
        if str(s.get("status") or "").upper() in DEAD_SEGMENT:
            continue
        day = _iso(s.get("date") or pnr.get("date"))
        legs = [leg for leg in (s.get("legs") or []) if isinstance(leg, dict)] or [s]
        out += [x for leg in legs if (x := _leg(i, 1 / len(legs), leg, day))]
    return out


def _public(segments: list[dict]) -> list[dict]:
    return [{k: v for k, v in s.items() if not k.startswith("_")} for s in segments]


def _fares(pnr: dict, segments: list[dict], types: set[str]) -> list[dict]:
    """One {ADT, CHD, INF} fare per Inventory segment: its PNR segment's fare + tax (fare breakdown), else the total split evenly.

    Inventory keeps fares in BDT: amounts in another currency are sent as their BDT equivalent at the quote's rate (G24)."""
    breakdown = (pnr.get("fareBreakdown") or {}).get("segments") or []
    rate = float((pnr.get("pricing") or {}).get("bdtRate") or 1) if str(pnr.get("currency") or "BDT").upper() != "BDT" else 1.0
    total = float(re.sub(r"[^\d.]", "", str(pnr.get("totalAmount") or "0")) or 0)
    seats = max(sum(1 for p in pnr.get("passengers") or [] if _pax_type(p) != "INF"), 1)
    n_src = max(len({s["_src"] for s in segments}), 1)
    out = []
    for seg in segments:
        src = seg["_src"]
        row: dict[str, float] = {}
        for p in (breakdown[src].get("passengers") or []) if src < len(breakdown) else []:
            t = PAX_TYPE.get(str(p.get("type") or "").lower())
            if t and t not in row:
                row[t] = float(p.get("fare") or 0) + float(p.get("tax") or 0)
        if not row:
            each = total / seats / n_src
            row = {"ADT": each, "CHD": each, "INF": 0}
        out.append({t: round(row.get(t, row.get("ADT", 0)) * seg["_share"] * rate, 2) for t in types})
    return out


def _stamp(**kw) -> dict:
    return {"at": datetime.now(timezone.utc).isoformat(timespec="seconds"), **kw}


def _cabin_for(seg: dict) -> str | None:
    """No-template flights sell by cabin: find the cabin sales was shown for this RBD."""
    try:
        for j in inventory.search(seg["origin"], seg["destination"], seg["flightId"][-10:], connections=False):
            for s in j["segments"]:
                if s["inventoryFlightId"] == seg["flightId"]:
                    return next((r["cabinCode"] for r in s["rbds"] if r["rbd"] == seg["rbd"]), None)
    except (InventoryError, ValueError, KeyError):
        pass
    return None


def _passengers(pnr: dict) -> list[dict]:
    return [{"name": _name(p, i), "type": _pax_type(p)} for i, p in enumerate(pnr.get("passengers") or [])]


def signature(pnr: dict) -> list:
    """What Inventory sells for this PNR: flights (with RBD) and seated passengers. A change means re-selling."""
    return [sorted(f"{s['flightId']}/{s['origin']}-{s['destination']}/{s['rbd']}" for s in _segments(pnr)),
            sum(1 for p in _passengers(pnr) if p["type"] != "INF")]


def on_create(pnr: dict) -> dict:
    """Sell the PNR's seats in Inventory. Raises SaleRefused when Inventory has no seats for it."""
    segments = _segments(pnr)
    pax = _passengers(pnr)
    seats = sum(1 for p in pax if p["type"] != "INF")
    if not segments or not seats:
        return _stamp(status="skipped", reason="No flight segments or seated passengers")
    for s in segments:
        s["seats"] = seats
    channel = pricing.channel_of(pnr)  # WEB for the IBE, AGENCY for agencies, BO for staff
    user = f"Sales {pnr.get('createdByUserId') or 'user'}"

    def hold_once():
        return inventory.call("POST", "/holds", user=user, json={"channel": channel, "segments": _public(segments), "ttlMinutes": 15})

    try:
        hold = hold_once()
    except InventoryError as e:
        missing_cabin = [k for k, v in e.errors.items() if k.endswith(".cabinCode") and "Choose a cabin" in str(v)]
        if not missing_cabin:
            return _handle_refusal(e)
        for k in missing_cabin:
            i = int(k.split(".")[1])
            segments[i]["cabinCode"] = _cabin_for(segments[i]) or "Y"
        try:
            hold = hold_once()
        except InventoryError as e2:
            return _handle_refusal(e2)

    # The PNR's own time limit (the screen's payment window, or one the agent set) replaces the one from
    # Inventory's RBDs Setup, if Inventory accepts it (in the future, not after departure).
    body = {"passengers": pax, "fares": _fares(pnr, segments, {p["type"] for p in pax})}
    wanted = time_limit_of(pnr)
    if wanted and wanted > datetime.now(timezone.utc):
        body["ticketTimeLimit"] = wanted.isoformat().replace("+00:00", "Z")
    try:
        try:
            booking = inventory.call("POST", f"/holds/{hold['id']}/confirm", user=user, json=body)
        except InventoryError as e:
            if "ticketTimeLimit" not in (e.errors or {}):
                raise
            log.info("PNR %s: Inventory kept its own time limit (%s)", pnr.get("pnr"), e.errors["ticketTimeLimit"])
            body.pop("ticketTimeLimit")
            booking = inventory.call("POST", f"/holds/{hold['id']}/confirm", user=user, json=body)
    except InventoryError as e:
        if e.status != 503:
            _try("DELETE", f"/holds/{hold['id']}", user)
        return _handle_refusal(e)

    if str(pnr.get("status") or "").upper() in TICKETED:
        booking = _try("POST", f"/bookings/{booking['pnr']}/tickets", user) or booking
    log.info("PNR %s sold in Inventory as %s", pnr.get("pnr"), booking["pnr"])
    return _stamp(status="synced", inventoryPnr=booking["pnr"], inventoryStatus=booking["status"], ticketTimeLimit=booking.get("ticketTimeLimit"),
                  timeLimitSource="sales" if "ticketTimeLimit" in body else "inventory",
                  segments=[s["flightId"] for s in segments], signature=signature(pnr))


def _handle_refusal(e: InventoryError) -> dict:
    """Inventory refused the seats. Only flights it doesn't know (old demo data) or an outage let the PNR be saved
    without them; any other refusal (no seats, sales closed, an RBD that isn't active or offered...) stops the sale."""
    if e.status == 503:
        log.warning("Inventory unreachable; PNR saved without selling seats")
        return _stamp(status="pending", reason=e.message)
    unknown = e.errors and all("Unknown flight" in str(v) for v in e.errors.values())
    if unknown:
        return _stamp(status="skipped", reason=e.message, errors=e.errors)
    raise SaleRefused(e.message if not e.errors else "; ".join(str(v) for v in e.errors.values()), e.errors)


def _try(method: str, path: str, user: str, body: dict | None = None) -> dict | None:
    try:
        return inventory.call(method, path, user=user, json=body)
    except InventoryError as e:
        log.warning("%s %s failed: %s", method, path, e.message)
        return None


def _cancel(ipnr: str, user: str, reason: str) -> dict | None:
    return _try("POST", f"/bookings/{ipnr}/cancel", user, {"reason": reason})


# ── Ticketing time limit ────────────────────────────────────────────────────
def _parse_time(raw: Any) -> datetime | None:
    """A PNR time limit: ISO with offset/Z, or a datetime-local value (the business time zone)."""
    try:
        t = datetime.fromisoformat(str(raw or "").strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return (t if t.tzinfo else t.replace(tzinfo=ZoneInfo(get_settings().timezone))).astimezone(timezone.utc)


def time_limit_of(pnr: dict) -> datetime | None:
    """The PNR's time limit: the latest of its time-limit entries (as Booking Management shows it)."""
    times = [t for tl in pnr.get("timeLimits") or [] if (t := _parse_time(tl.get("dateTime")))]
    return max(times) if times else None


def inventory_time_limit_entry(ttl: str) -> dict:
    return {"id": f"tl-inv-{int(datetime.now().timestamp())}", "city": "Ticketing", "dateTime": ttl, "remarks": "Ticketing time limit (Inventory)", "source": "inventory"}


def _push_time_limit(new: dict, sync: dict, user: str) -> dict:
    """Move Inventory's ticketing time limit to the PNR's. Raises SaleRefused when Inventory won't (past, after departure...)."""
    wanted = time_limit_of(new)
    current = _parse_time(sync.get("ticketTimeLimit"))
    if not wanted or wanted == current or sync.get("inventoryStatus") != "booked":
        return sync
    try:
        b = inventory.call("PUT", f"/bookings/{sync['inventoryPnr']}/ticket-time-limit", user=user, json={"ticketTimeLimit": wanted.isoformat().replace("+00:00", "Z")})
    except InventoryError as e:
        if e.status == 503:
            raise SaleRefused("Inventory can't be reached, so the time limit can't be changed now", {}) from None
        raise SaleRefused(e.message, e.errors) from None
    return sync | _stamp(ticketTimeLimit=b["ticketTimeLimit"], lastAction="time limit")


def on_update(old: dict, new: dict) -> dict | None:
    """Follow a PNR change into Inventory; returns the new inventorySync, or None when nothing changed.

    Raises SaleRefused when Inventory refuses it (no seats for new flights or passengers, or a time limit it
    can't take); the change is then not saved and the PNR keeps its old seats.
    """
    sync = _on_update(old, new)
    base = sync or old.get("inventorySync") or {}
    if base.get("status") == "synced" and str(new.get("status") or "").upper() not in CANCELLED | TICKETED:
        user = f"Sales {new.get('createdByUserId') or 'user'}"
        moved = _push_time_limit(new, base, user)
        if moved is not base:
            return moved
    return sync


def _on_update(old: dict, new: dict) -> dict | None:
    sync = old.get("inventorySync") or {}
    after = str(new.get("status") or "").upper()
    before = str(old.get("status") or "").upper()
    user = f"Sales {new.get('createdByUserId') or 'user'}"
    ipnr = sync.get("inventoryPnr") if sync.get("status") == "synced" else None

    if after in CANCELLED:
        if ipnr and before not in CANCELLED:
            b = _cancel(ipnr, user, f"Sales PNR {new.get('pnr')} {after.lower()}")
            return sync | _stamp(inventoryStatus=b["status"] if b else sync.get("inventoryStatus"), lastAction=f"cancel{'' if b else ' failed'}")
        return None

    # Not sold yet (Inventory was down) or reinstated after a cancellation: sell it now.
    if not ipnr or sync.get("inventoryStatus") == "cancelled":
        if sync.get("status") in ("pending", "failed") or before in CANCELLED:
            return on_create(new)
        return None

    # Flights, RBDs or passengers changed (reroute, add/remove passenger, split): sell the new itinerary.
    if signature(new) != sync.get("signature", signature(old)):
        cancelled = _cancel(ipnr, user, f"Sales PNR {new.get('pnr')} changed")
        try:
            fresh = on_create(new)
        except SaleRefused:
            if cancelled:
                # Put the old seats back so the PNR stays as it was (if Inventory still sells them).
                try:
                    restored = on_create(old)
                except SaleRefused as again:
                    restored = sync | _stamp(status="failed", inventoryStatus="cancelled", reason=f"Change refused and the old seats can't be re-sold: {again.message}")
                old["inventorySync"] = restored
                log.warning("PNR %s change refused; old itinerary re-sold as %s", new.get("pnr"), restored.get("inventoryPnr"))
            raise
        return fresh | {"previous": [ipnr, *sync.get("previous", [])]}

    if after in TICKETED and before not in TICKETED:
        b = _try("POST", f"/bookings/{ipnr}/tickets", user)
        return sync | _stamp(inventoryStatus=b["status"] if b else sync.get("inventoryStatus"), lastAction=f"ticket{'' if b else ' failed'}")
    return None


def _flight_times(flight_id: str, origin: str, destination: str) -> tuple[str, str, str] | None:
    """Inventory's current local departure (at origin) and arrival (at destination) of a dated flight, and the local
    departure date (the day after the flight's date for a next-day departure)."""
    try:
        f = inventory._cached(f"dated:{flight_id}", lambda: inventory.call("GET", f"/dated-flights/{flight_id}"), 20)
    except InventoryError:
        return None
    try:
        legs = inventory._legs_with_times(f) if f.get("legs") else []
    except (KeyError, TypeError, ValueError):
        return None
    dep = next((leg for leg in legs if leg["origin"] == origin), None)
    arr = next((leg["arrivalTime"] for leg in legs if leg["destination"] == destination), None)
    return (dep["departureTime"], arr, dep["dep"].date().isoformat()) if dep and arr else None


def schedule_changes(pnr: dict) -> tuple[list[dict], list[str]]:
    """The PNR's segments with Inventory's current times (a schedule split, retime or edit), and what changed."""
    segments, changes = [], []
    for seg in pnr.get("segments") or []:
        seg = dict(seg)
        legs = [dict(leg) for leg in (seg.get("legs") or []) if isinstance(leg, dict)]
        flights = legs or [seg]
        for leg in flights:
            fid = leg.get("inventoryFlightId")
            if not fid or str(leg.get("status") or seg.get("status") or "").upper() in DEAD_SEGMENT:
                continue
            now_times = _flight_times(fid, str(leg.get("origin") or ""), str(leg.get("destination") or ""))
            if not now_times:
                continue
            dep, arr, dep_day = now_times
            was_dep = str(leg.get("time") or "").split(" - ")[0].strip()[:5]
            was_arr = str(leg.get("arrivalTime") or (str(leg.get("time") or "").split(" - ")[1] if " - " in str(leg.get("time") or "") else "")).strip()[:5]
            # A next-day departure also moves the departure date (the flight id keeps its date).
            day_key = "departDate" if leg.get("departDate") else "date"
            was_day = _iso(leg.get(day_key))
            moved_day = bool(was_day) and was_day != dep_day
            if ((was_dep, was_arr) != (dep, arr) or moved_day) and was_dep not in ("", "TBD"):
                on = f" on {dep_day}" if moved_day else ""
                changes.append(f"{leg.get('flightNumber') or fid} {leg.get('origin')}-{leg.get('destination')}: {was_dep}-{was_arr or '?'} → {dep}-{arr}{on}")
                leg["time"], leg["arrivalTime"] = dep, arr
                if moved_day:
                    leg[day_key] = dep_day
        if legs:
            seg["legs"] = flights
            # A journey segment shows "first departure - last arrival".
            if " - " in str(seg.get("time") or ""):
                seg["time"] = f"{flights[0].get('time', '')} - {flights[-1].get('arrivalTime', '')}"
        segments.append(seg)
    return segments, changes


def reconcile(pnr: dict) -> dict | None:
    """Inventory's view of a sold PNR. Returns the PNR updated when Inventory changed it on its own
    (cancelled for missing the ticketing time limit, ticketed, or its flights re-timed), else None."""
    sync = pnr.get("inventorySync") or {}
    if sync.get("status") != "synced" or str(pnr.get("status") or "").upper() in CANCELLED:
        return None
    try:
        b = inventory.call("GET", f"/bookings/{sync['inventoryPnr']}")
    except InventoryError:
        return None
    new = None
    if b["status"] != "cancelled":
        segments, changes = schedule_changes(pnr)
        if changes:
            new = pnr | {"segments": segments, "bookingHistory": [*(pnr.get("bookingHistory") or []), {
                "type": "SCHEDULE_CHANGE", "action": "Schedule change", "description": "Flight times changed in Inventory: " + "; ".join(changes),
                "timestamp": datetime.now(timezone.utc).isoformat(), "performedBy": "Inventory", "role": "SYSTEM",
                "details": {"Inventory PNR": sync["inventoryPnr"], **{f"Change {i + 1}": c for i, c in enumerate(changes)}},
            }]}
            log.info("PNR %s: schedule change %s", pnr.get("pnr"), "; ".join(changes))
    if b["status"] == sync.get("inventoryStatus"):
        return new
    new = (new or pnr) | {"inventorySync": sync | _stamp(inventoryStatus=b["status"], lastAction="reconciled")}
    if b["status"] == "cancelled":
        reason = b.get("cancelReason") or "Cancelled in Inventory"
        new["status"] = "CANCELLED"
        new["bookingHistory"] = [*(pnr.get("bookingHistory") or []), {
            "type": "PNR_CANCELLED", "action": "Cancelled by Inventory", "description": f"Seats released by Inventory: {reason}",
            "timestamp": datetime.now(timezone.utc).isoformat(), "performedBy": "Inventory", "role": "SYSTEM",
            "details": {"Inventory PNR": sync["inventoryPnr"], "Reason": reason},
        }]
        log.info("PNR %s cancelled by Inventory (%s)", pnr.get("pnr"), reason)
    return new
