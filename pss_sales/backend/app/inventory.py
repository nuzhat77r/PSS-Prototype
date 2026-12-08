"""The Inventory module, seen from Sales: its flights and seats turned into the shapes the sales screens use.

Inventory owns flights, schedules, aircraft and seat availability per RBD. Sales owns fares, customers,
agencies and PNRs. Every call here goes to the Inventory API (SALES_INVENTORY_API_URL).
"""

import math
import re
import time
from datetime import UTC, date, datetime, timedelta
from typing import Any

import httpx

from app.config import get_settings

# Reference data changes rarely; flights and seat counts are always read live.
REFERENCE_SECONDS = 60
OFFER_SECONDS = 10
# Schedules and connections: short, so a schedule edited in Inventory shows up in the next search or two.
SCHEDULE_SECONDS = 5
NAVS_CAP = 9

_cache: dict[str, tuple[float, Any]] = {}


class InventoryError(Exception):
    def __init__(self, status: int, message: str, errors: dict | None = None):
        super().__init__(message)
        self.status, self.message, self.errors = status, message, errors or {}


def _client() -> httpx.Client:
    s = get_settings()
    return httpx.Client(base_url=s.inventory_api_url.rstrip("/"), timeout=s.inventory_timeout_seconds, headers={"X-User": "PSS Sales"})


def call(method: str, path: str, user: str | None = None, **kwargs) -> Any:
    headers = {"X-User": user} if user else {}
    try:
        with _client() as c:
            r = c.request(method, path, headers=headers, **kwargs)
    except httpx.HTTPError as exc:
        raise InventoryError(503, f"Inventory API unreachable ({get_settings().inventory_api_url}): {exc}") from None
    if r.status_code >= 400:
        body = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
        raise InventoryError(r.status_code, body.get("message") or r.text[:200], body.get("errors"))
    return r.json() if r.content else None


def _cached(key: str, load, seconds: float = REFERENCE_SECONDS) -> Any:
    hit = _cache.get(key)
    if hit and time.monotonic() - hit[0] < seconds:
        return hit[1]
    value = load()
    _cache[key] = (time.monotonic(), value)
    return value


def health() -> dict:
    try:
        call("GET", "/health")
        return {"status": "ok", "url": get_settings().inventory_api_url}
    except InventoryError as e:
        return {"status": "down", "url": get_settings().inventory_api_url, "message": e.message}


# ── reference data ───────────────────────────────────────────────────────────
def airports() -> list[dict]:
    return _cached("airports", lambda: call("GET", "/operating-airports", params={"pageSize": 1000})["items"])


def _airport_view(a: dict) -> dict:
    return {"id": a["iataCode"], "iataCode": a["iataCode"], "code": a["iataCode"], "name": a["name"], "city": a["city"], "country": a["country"],
            "countryCode": a.get("countryCode") or "", "timezone": f"UTC{a['gmtOffsetHours']:+g}", "type": a.get("category") or ""}


def schedules() -> list[dict]:
    return _cached("schedules", lambda: call("GET", "/flight-schedules", params={"pageSize": 1000})["items"], SCHEDULE_SECONDS)


def route_partners() -> dict[str, dict[str, set[str]]]:
    """Per airport, the airports it has routes to: by active City Pairs (either direction, end to end) and by
    active flight schedules (any stop to any later stop)."""
    pairs: dict[str, set[str]] = {}
    for c in city_pairs():
        if c["status"] == "active":
            pairs.setdefault(c["origin"], set()).add(c["destination"])
            pairs.setdefault(c["destination"], set()).add(c["origin"])
    flown: dict[str, set[str]] = {}
    for sc in schedules():
        if sc["status"] != "active":
            continue
        stops = [sc["legs"][0]["origin"]] + [leg["destination"] for leg in sc["legs"]]
        for i, a in enumerate(stops):
            for b in stops[i + 1:]:
                flown.setdefault(a, set()).add(b)
    return {"cityPairs": pairs, "scheduled": flown}


def airport_list(served_only: bool = False) -> list[dict]:
    """Active operating airports, each with its routes: `cityPairPartners` (active City Pairs), `scheduledTo`
    (active schedules), and `hasRoutes`. Airports with routes come first (Bangladesh first), then the rest.
    `served_only` keeps just the airports an active schedule flies from or to."""
    routes = route_partners()
    active = {a["iataCode"] for a in airports() if a["status"] == "active"}
    rows = []
    for a in airports():
        code = a["iataCode"]
        if a["status"] != "active":
            continue
        partners = sorted(routes["cityPairs"].get(code, set()) & active)
        scheduled = sorted(routes["scheduled"].get(code, set()) & active)
        served = bool(scheduled) or any(code in v for v in routes["scheduled"].values())
        if served_only and not served:
            continue
        rows.append(_airport_view(a) | {"cityPairPartners": partners, "scheduledTo": scheduled, "served": served,
                                       "hasRoutes": bool(partners) or served})
    return sorted(rows, key=lambda a: (not a["hasRoutes"], a["countryCode"] != "BD", a["city"]))


def city_pairs() -> list[dict]:
    return _cached("city-pairs", lambda: call("GET", "/city-pairs", params={"pageSize": 1000})["items"])


def connecting_flights() -> list[dict]:
    return _cached("connecting-flights", lambda: call("GET", "/connecting-flights", params={"pageSize": 1000})["items"], SCHEDULE_SECONDS)


def _coord(text: Any) -> float | None:
    """'N 23° 50' 34"' → 23.84 (south and west negative)."""
    m = re.match(r"\s*([NSEW])\s*(\d+)\D+(\d+)\D+(\d+(?:\.\d+)?)", str(text or ""))
    if not m:
        return None
    v = int(m[2]) + int(m[3]) / 60 + float(m[4]) / 3600
    return -v if m[1] in "SW" else v


def _pair(o: str, d: str) -> dict | None:
    """The city pair for a sector flown directly (no connection point), either direction."""
    return next((c for c in city_pairs() if not c.get("connection") and {c["origin"], c["destination"]} == {o, d}), None)


# Latitude/longitude for airports whose Operating Airports record has none (reference geography, not flight data).
KNOWN_COORDS = {
    "DAC": (23.843, 90.398), "CGP": (22.249, 91.813), "CXB": (21.452, 91.964), "ZYL": (24.963, 91.867), "JSR": (23.184, 89.161),
    "SPD": (25.759, 88.909), "RJH": (24.437, 88.617), "BZL": (22.801, 90.301), "IRD": (24.153, 89.049),
    "DOH": (25.273, 51.608), "DXB": (25.253, 55.364), "AUH": (24.433, 54.651), "MCT": (23.593, 58.284), "JED": (21.680, 39.157),
    "RUH": (24.958, 46.699), "KWI": (29.227, 47.969), "BAH": (26.271, 50.634), "KUL": (2.746, 101.710), "SIN": (1.364, 103.991),
    "BKK": (13.690, 100.750), "CCU": (22.655, 88.447), "DEL": (28.556, 77.100), "BOM": (19.089, 72.868), "KTM": (27.697, 85.359),
    "CMB": (7.180, 79.884), "PBH": (27.403, 89.425), "CAN": (23.392, 113.299), "HKG": (22.308, 113.918), "LHR": (51.470, -0.454),
}
# If nothing is known about a route, price it as a typical sector of its market.
DEFAULT_KM = {False: 300, True: 3000}


def _latlon(code: str) -> tuple[float, float] | None:
    a = next((x for x in airports() if x["iataCode"] == code), {})
    la, lo = _coord(a.get("latitude")), _coord(a.get("longitude"))
    return (la, lo) if la is not None and lo is not None else KNOWN_COORDS.get(code)


def distance_km(o: str, d: str) -> int:
    """From City Pairs when defined, otherwise great-circle between the airports' coordinates."""
    if (p := _pair(o, d)) and p.get("distanceKm"):
        return round(p["distanceKm"])
    a, b = _latlon(o), _latlon(d)
    if not a or not b:
        return DEFAULT_KM[_country(o) != _country(d)]
    la1, lo1, la2, lo2 = *a, *b
    la1, lo1, la2, lo2 = map(math.radians, (la1, lo1, la2, lo2))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return round(2 * 6371 * math.asin(math.sqrt(h)))


# Inventory's default when a hub has no DCS configuration for the connection kind (connecting_flights.DEFAULT_MCT).
DEFAULT_MCT = {"min": 45, "max": 1440}
MAX_AUTO_CONNECTIONS = 10


def dcs_airports() -> list[dict]:
    return _cached("dcs-airports", lambda: call("GET", "/dcs-airports", params={"pageSize": 1000})["items"])


def _schedule_on(flight_number: str, day: str) -> dict | None:
    return next((sc for sc in schedules() if sc["flightNumber"] == flight_number and sc["status"] == "active"
                 and sc["startDate"] <= day <= sc["endDate"] and date.fromisoformat(day).isoweekday() in sc["operatingDays"]), None)


def connection_rule(hub: str, inbound: tuple[str, str], outbound: tuple[str, str], second: tuple[str, str] | None = None) -> tuple[str, dict]:
    """Connection kind at `hub` (domDom, domIntl, intlDom, intlIntl, from whether each flight is domestic) and its
    minimum/maximum connection minutes: the departing flight's schedule override (`connectionTimeOverrides`) for
    the minimum when set, else the hub's DCS configuration, else Inventory's default. `second` = (flight number, date)."""
    kind = ("dom" if _country(inbound[0]) == _country(inbound[1]) else "intl") + ("Dom" if _country(outbound[0]) == _country(outbound[1]) else "Intl")
    dcs = next((d for d in dcs_airports() if d.get("airportCode") == hub and d.get("status") == "active"), None)
    rule = dict(((dcs or {}).get("connectionTimes") or {}).get(kind) or DEFAULT_MCT)
    sc = _schedule_on(*second) if second else None
    override = ((sc or {}).get("connectionTimeOverrides") or {}).get(kind)
    if isinstance(override, int) and override > 0:
        rule["min"] = override
    return kind, rule


def _country(code: str) -> str:
    return next((a.get("countryCode") or a["country"] for a in airports() if a["iataCode"] == code), "")


def sector_rules(o: str, d: str) -> dict:
    """Domestic or international, and the travel documents City Pairs asks for."""
    p = _pair(o, d)
    international = (p["market"] == "International") if p else _country(o) != _country(d)
    return {
        "market": "International" if international else "Domestic", "international": international,
        "idDocument": (p or {}).get("displayedIdCard") or ("Passport" if international else "National ID"),
        "dobMandatory": bool((p or {}).get("dobMandatory", international)), "nationalityMandatory": bool((p or {}).get("nationalityMandatory", international)),
    }


def rbd_names() -> dict[str, str]:
    return _cached("rbds", lambda: {r["code"]: r["name"] for r in call("GET", "/rbds", params={"pageSize": 1000})["items"] if r["status"] == "active"}, OFFER_SECONDS)


def _utc_offset(code: str, day: date) -> timedelta:
    a = next((x for x in airports() if x["iataCode"] == code), None)
    if a is None:
        return timedelta(0)
    hours = a.get("gmtOffsetHours") or 0
    if a.get("summerStart") and a.get("summerEnd") and a["summerStart"] <= day.isoformat() <= a["summerEnd"]:
        hours += a.get("summerTimeHours") or 0
    return timedelta(hours=hours)


# ── ancillaries and SSRs ───────────────────────────────────────────────────
def ancillary_categories() -> list[dict]:
    return _cached("ancillary-categories", lambda: call("GET", "/ancillary-categories", params={"pageSize": 1000})["items"])


def ancillary_items() -> list[dict]:
    return _cached("ancillaries", lambda: call("GET", "/ancillaries", params={"pageSize": 1000})["items"])


def _pair_ids(o: str, d: str) -> set[int]:
    """City pairs a sector o→d belongs to (direct, or as either end of a pair with a connection point)."""
    return {c["id"] for c in city_pairs() if (c["origin"], c["destination"]) == (o, d)
            or (c.get("connection") and o in (c["origin"], c["connection"]) and d in (c["connection"], c["destination"]))}


def ancillary_catalog(origin: str = "", destination: str = "", departure: datetime | None = None, pax_type: str = "") -> list[dict]:
    """Active ancillaries by category (sort order), each with whether it can be sold on this sector now.

    Rules from Inventory: a product limited to city pairs only sells on those; one for a passenger type
    (ADT/CHD/INF) only to that type; booking closes `bookingCutoffHours` before departure.
    """
    origin, destination, pax_type = origin.upper(), destination.upper(), pax_type.upper()
    pairs = _pair_ids(origin, destination) if origin and destination else set()
    now = datetime.now(UTC)
    out = []
    for cat in sorted((c for c in ancillary_categories() if c["status"] == "active"), key=lambda c: c.get("sortOrder") or 0):
        items = []
        for a in ancillary_items():
            if a["categoryId"] != cat["id"] or a["status"] != "active":
                continue
            rule = a.get("applicability") or {}
            reasons = []
            if rule.get("cityPairIds") and origin and not pairs & set(rule["cityPairIds"]):
                reasons.append("Not offered on this route")
            if rule.get("passengerType") and pax_type and rule["passengerType"] != pax_type:
                reasons.append({"ADT": "Adults only", "CHD": "Children only", "INF": "Infants only"}.get(rule["passengerType"], f"{rule['passengerType']} only"))
            closes = departure - timedelta(hours=a["bookingCutoffHours"]) if departure and a.get("bookingCutoffHours") else None
            if closes and closes <= now:
                reasons.append(f"Booking closed {a['bookingCutoffHours']}h before departure")
            items.append({
                "id": a["id"], "code": a["code"], "name": a["name"], "description": a.get("description") or "",
                "price": a.get("price") or 0, "currency": a.get("currency") or "BDT", "imageUrl": a.get("imageUrl") or "",
                "tags": a.get("tags") or [], "featured": bool(a.get("featured")), "attributes": a.get("attributes") or {},
                "passengerType": rule.get("passengerType") or "", "routeLimited": bool(rule.get("cityPairIds")),
                "bookingCutoffHours": a.get("bookingCutoffHours"), "closesAt": closes.isoformat().replace("+00:00", "Z") if closes else None,
                "maxPieces": (a.get("attributes") or {}).get("maxPieces"), "bookable": not reasons, "reason": "; ".join(reasons),
            })
        if items:
            items.sort(key=lambda x: (not x["bookable"], not x["featured"], x["name"]))
            out.append({"id": cat["id"], "code": cat["code"], "name": cat["name"], "kind": cat.get("kind") or cat["code"],
                        "groupLabel": cat.get("groupLabel") or cat["name"], "description": cat.get("description") or "", "items": items})
    return out


def departure_utc(origin: str, day: str, hhmm: str = "") -> datetime | None:
    """A local departure (airport's own time zone) in UTC; midnight when the time isn't known."""
    try:
        d = date.fromisoformat(day)
        t = datetime.strptime(hhmm, "%H:%M").time() if re.fullmatch(r"\d{2}:\d{2}", hhmm or "") else datetime.min.time()
    except ValueError:
        return None
    return (datetime.combine(d, t) - _utc_offset(origin.upper(), d)).replace(tzinfo=UTC)


def ssr_catalog() -> dict:
    """SSR groups (as SSR Management sets them up) with each code's description, and every code."""
    codes = _cached("ssr-codes", lambda: call("GET", "/reference/ssr-codes"))
    described = {c["code"]: c["description"] for c in codes}
    groups = _cached("ssr-groups", lambda: call("GET", "/ssr-groups", params={"pageSize": 1000})["items"])
    grouped = [{"id": g["id"], "name": g["name"], "description": g.get("description") or g["name"],
                "codes": [{"code": c, "description": described.get(c, c)} for c in g.get("codes") or []]}
               for g in sorted(groups, key=lambda g: g.get("description") or g["name"])]
    return {"groups": [g for g in grouped if g["codes"]], "codes": [{"code": c["code"], "description": c["description"]} for c in codes]}


# ── flights ──────────────────────────────────────────────────────────────────
def departure_day_offset(leg: dict) -> int:
    """0, or 1 when the (first) leg departs the day after the flight's date."""
    v = leg.get("departureDayOffset")
    return v if isinstance(v, int) and not isinstance(v, bool) else 0


def departs_on(legs: list[dict]) -> str:
    """The local departure date of a flight (legs from _legs_with_times): its first leg's, which is what a search by
    date matches. Usually the flight's date; the day after it for a next-day departure."""
    return legs[0]["dep"].date().isoformat()


def _legs_with_times(flight: dict) -> list[dict]:
    """Each leg with local and UTC departure/arrival datetimes; a later leg that departs before the previous arrival is the next day.
    The first leg departs `departureDayOffset` days after the flight date (Inventory's next-day departure: Monday's flight
    BS141-2026-11-02 retimed to 01:00 (+1) leaves on Tuesday, and keeps its Monday date and id)."""
    day = date.fromisoformat(flight["date"])
    out, prev_arr = [], None
    for n, leg in enumerate(flight["legs"]):
        if n == 0:
            day += timedelta(days=departure_day_offset(leg))
        dep = datetime.combine(day, datetime.strptime(leg["departureTime"], "%H:%M").time())
        dep_utc = dep - _utc_offset(leg["origin"], dep.date())
        while prev_arr and dep_utc < prev_arr:
            dep, dep_utc = dep + timedelta(days=1), dep_utc + timedelta(days=1)
        arr = datetime.combine(dep.date() + timedelta(days=leg.get("arrivalDayOffset") or 0), datetime.strptime(leg["arrivalTime"], "%H:%M").time())
        arr_utc = arr - _utc_offset(leg["destination"], arr.date())
        while arr_utc <= dep_utc:
            arr, arr_utc = arr + timedelta(days=1), arr_utc + timedelta(days=1)
        out.append(leg | {"dep": dep, "arr": arr, "depUtc": dep_utc, "arrUtc": arr_utc})
        prev_arr = arr_utc
        day = dep.date()
    return out


def _duration(delta: timedelta) -> str:
    m = int(delta.total_seconds() // 60)
    return f"{m // 60}h {m % 60:02d}m"


def _slot(hhmm: str) -> str:
    h = int(hhmm[:2])
    return "morning" if h < 12 else "afternoon" if h < 17 else "evening"


def _cabin_of(name: str, cabins: set[str]) -> str | None:
    n = name.lower()
    want = "F" if "first" in n else "J" if "business" in n else "W" if "premium" in n and "W" in cabins else "Y"
    return want if want in cabins else None


def _rbds(item: dict) -> list[dict]:
    """Seats per RBD: from the applied offer template, or (no template) every active RBD against its cabin's free seats."""
    names = rbd_names()  # active RBDs only: one deactivated in RBDs Setup can't be sold, so it isn't offered
    if item["rbds"]:
        return [
            {"rbd": r["rbdCode"], "cabinCode": r["cabinCode"], "group": r["groupName"], "available": 0 if r["closed"] else r["available"], "label": names[r["rbdCode"]]}
            for r in item["rbds"] if r["rbdCode"] in names
        ]
    offer = _cached(f"offer:{item['flight']['id']}", lambda: call("GET", f"/dated-flights/{item['flight']['id']}/offer"), OFFER_SECONDS)
    cabins = {c["cabinCode"]: c["available"] for c in offer["cabins"]}
    out = []
    for code, name in sorted(names.items()):
        if cabin := _cabin_of(name, set(cabins)):
            out.append({"rbd": code, "cabinCode": cabin, "group": "", "available": cabins[cabin], "label": name})
    return out


def _segment(item: dict, legs: list[dict], n: int, label: str) -> dict:
    f = item["flight"]
    rbds = _rbds(item)
    # Sales screens key RBDs by their NAVS code: the letter plus seats left (capped at 9), e.g. "B9", "T0".
    for r in rbds:
        r["code"] = f"{r['rbd']}{min(r['available'], NAVS_CAP)}"
    return {
        "leg": label, "from": legs[0]["origin"], "to": legs[-1]["destination"],
        "depart": legs[0]["departureTime"], "arrive": legs[-1]["arrivalTime"],
        "departDate": legs[0]["dep"].date().isoformat(), "arriveDate": legs[-1]["arr"].date().isoformat(),
        "duration": _duration(legs[-1]["arrUtc"] - legs[0]["depUtc"]),
        "flightNo": f["flightNumber"], "flightNumber": f["flightNumber"], "aircraft": f["aircraftType"], "registration": f["aircraftRegistration"],
        "departureTerminal": legs[0].get("departureTerminal") or "", "arrivalTerminal": legs[-1].get("arrivalTerminal") or "",
        "inventoryFlightId": f["id"], "status": item["status"], "available": f["available"], "capacity": f["capacity"],
        "rbds": rbds, "rbdAvailability": {r["code"]: r["available"] > 0 for r in rbds},
        "distanceKm": distance_km(legs[0]["origin"], legs[-1]["destination"]), **sector_rules(legs[0]["origin"], legs[-1]["destination"]),
        # A multi-leg flight stopping on the way (same flight, no change of plane): where, and for how long.
        "via": [{"airport": a["destination"], "arrive": a["arrivalTime"], "depart": b["departureTime"], "groundTime": _duration(b["depUtc"] - a["arrUtc"])}
                for a, b in zip(legs, legs[1:], strict=False)],
        "_depUtc": legs[0]["depUtc"], "_arrUtc": legs[-1]["arrUtc"], "_n": n,
    }


def _journey(segments: list[dict], origin: str, destination: str, day: str, total: timedelta) -> dict:
    first, last = segments[0], segments[-1]
    if len(segments) > 1:
        stop = {"via": first["to"], "duration": _duration(segments[1]["_depUtc"] - first["_arrUtc"]), "changeOfPlane": True}
    elif first["via"]:
        stop = {"via": first["via"][0]["airport"], "duration": first["via"][0]["groundTime"], "changeOfPlane": False}
    else:
        stop = None
    blocked = [s["status"] for s in segments if s["status"] != "OPEN"]
    for s in segments:
        for k in ("_depUtc", "_arrUtc", "_n"):
            s.pop(k)
    return {
        "id": "-".join(s["flightNo"] for s in segments), "flightNumber": first["flightNo"],
        "depart": first["depart"], "arrive": last["arrive"], "departureTime": first["depart"], "arrivalTime": last["arrive"],
        "duration": _duration(total), "aircraft": first["aircraft"], "aircraftType": first["aircraft"], "cabin": "Economy", "slot": _slot(first["depart"]),
        "stopover": stop, "stops": len(segments) - 1 + sum(len(s["via"]) for s in segments), "segments": segments,
        # DIRECT: one flight, non-stop or with transit stops (no change of plane). CONNECTING: a change of plane.
        "journeyType": "CONNECTING" if len(segments) > 1 else "DIRECT",
        "transits": [t for s in segments for t in s["via"]],
        "connectionAt": {"via": first["to"], "duration": stop["duration"]} if len(segments) > 1 else None, "origin": origin, "destination": destination, "date": day,
        "rbdAvailability": first["rbdAvailability"], "available": min(s["available"] for s in segments), "capacity": min(s["capacity"] for s in segments),
        "status": blocked[0] if blocked else "OPEN", "source": "inventory",
    }


def _covering(timed: list, flight_number: str, day: str, a: str, b: str) -> tuple[dict, list[dict]] | None:
    """The dated flight `flight_number` departing on `day` (local date at its first origin) and its legs from a to b,
    if it flies that way."""
    for item, legs in timed:
        f = item["flight"]
        if f["flightNumber"] != flight_number or departs_on(legs) != day:
            continue
        stops = [legs[0]["origin"]] + [leg["destination"] for leg in legs]
        if a in stops[:-1] and b in stops[1:] and stops.index(a) < stops.index(b, 1):
            return item, legs[stops.index(a) : stops.index(b, 1)]
    return None


def _auto_connections(timed: list, origin: str, destination: str, day: str, known: set) -> list:
    """One-stop journeys built from any two flights: the first leaves `origin` on `day` and arrives at a hub, the
    second leaves that hub (that day or the next) for `destination`. The time at the hub must be within the hub's
    minimum/maximum connection time for the kind of connection (DCS Airports), the rule Inventory's Connecting
    Flights uses. Pairs already offered (`known`) are skipped. The shortest journeys are kept."""
    found = []
    for i1, legs1 in timed:
        f1 = i1["flight"]
        if departs_on(legs1) != day:
            continue
        stops1 = [legs1[0]["origin"]] + [leg["destination"] for leg in legs1]
        if origin not in stops1[:-1] or destination in stops1[stops1.index(origin) + 1:]:
            continue  # doesn't leave from origin, or already flies there (that's a direct flight)
        a = stops1.index(origin)
        for k in range(a, len(legs1)):
            hub = legs1[k]["destination"]
            first = legs1[a : k + 1]
            for i2, legs2 in timed:
                f2 = i2["flight"]
                if f2["flightNumber"] == f1["flightNumber"] or (f1["flightNumber"], f2["flightNumber"]) in known:
                    continue
                stops2 = [legs2[0]["origin"]] + [leg["destination"] for leg in legs2]
                if hub not in stops2[:-1] or destination not in stops2[1:]:
                    continue
                h, b = stops2.index(hub), stops2.index(destination, 1)
                if h >= b or origin in stops2[h + 1 : b + 1]:
                    continue  # wrong direction, or goes back through the origin
                second = legs2[h:b]
                _, rule = connection_rule(hub, (first[-1]["origin"], hub), (hub, second[0]["destination"]), (f2["flightNumber"], f2["date"]))
                wait = second[0]["depUtc"] - first[-1]["arrUtc"]
                if timedelta(minutes=rule["min"]) <= wait <= timedelta(minutes=rule["max"]):
                    segs = [_segment(i1, first, 0, "Leg 1"), _segment(i2, second, 1, "Leg 2")]
                    found.append((segs, second[-1]["arrUtc"] - first[0]["depUtc"], None))
                    known.add((f1["flightNumber"], f2["flightNumber"]))
    found.sort(key=lambda j: j[1])
    return found[:MAX_AUTO_CONNECTIONS]


def search(origin: str, destination: str, day: str, connections: bool = True) -> list[dict]:
    """Journeys from origin to destination departing on `day`.

    Direct: every flight of an active schedule that flies origin → destination that day (including a multi-leg
    flight, with its stops in `via`). Connections: those published in Inventory's Connecting Flights (valid and
    operating that day, within their connection times), plus any other two flights that connect at a hub within
    the hub's minimum/maximum connection time (DCS Airports).
    """
    origin, destination = origin.upper(), destination.upper()
    start = date.fromisoformat(day)
    nxt = (start + timedelta(days=1)).isoformat()
    # From the day before: a flight dated then can depart on `day` (a next-day departure). Flights match by their
    # local departure date, not their date (which stays in their id, used to book them).
    items = call("GET", "/availability", params={"from": (start - timedelta(days=1)).isoformat(), "to": nxt, "pageSize": 1000})["items"]
    timed = [(i, _legs_with_times(i["flight"])) for i in items if i["status"] != "CANCELLED"]

    journeys: list[tuple[list[dict], timedelta, dict | None]] = []
    for item, legs in timed:
        if departs_on(legs) == day and (hit := _covering([(item, legs)], item["flight"]["flightNumber"], day, origin, destination)):
            seg = hit[1]
            journeys.append(([_segment(item, seg, 0, "Leg 1")], seg[-1]["arrUtc"] - seg[0]["depUtc"], None))

    if connections:
        for c in connecting_flights():
            if not (c["published"] and c["origin"] == origin and c["destination"] == destination):
                continue
            first = _covering(timed, c["firstFlightNumber"], day, origin, c["hub"])
            # The connection's dates and days are the first flight's dates (as Inventory checks them).
            flown = first[0]["flight"]["date"] if first else ""
            if not (first and c["validFrom"] <= flown <= c["validTo"] and date.fromisoformat(flown).isoweekday() in c["operatingDays"]):
                continue
            arrive = first[1][-1]["arrUtc"]
            for d in (day, nxt):
                second = _covering(timed, c["secondFlightNumber"], d, c["hub"], destination)
                wait = second[1][0]["depUtc"] - arrive if second else None
                if second and timedelta(minutes=c["minConnectionMinutes"]) <= wait <= timedelta(minutes=c["maxConnectionMinutes"]):
                    segs = [_segment(first[0], first[1], 0, "Leg 1"), _segment(second[0], second[1], 1, "Leg 2")]
                    journeys.append((segs, second[1][-1]["arrUtc"] - first[1][0]["depUtc"], c))
                    break
        journeys += _auto_connections(timed, origin, destination, day, {tuple(s["flightNo"] for s in j[0]) for j in journeys})

    out = []
    for segs, total, conn in journeys:
        j = _journey(segs, origin, destination, day, total)
        j["distanceKm"] = sum(s["distanceKm"] for s in j["segments"])
        j["international"] = any(s["international"] for s in j["segments"])
        if conn:
            j["connection"] = {"id": conn["id"], "hub": conn["hub"], "kind": conn["connectionKind"], "firstSegmentFarePct": conn["firstSegmentFarePct"]}
        out.append(j)
    # Direct first (a multi-leg flight counts as direct: no change of plane), then connections; by departure.
    out.sort(key=lambda j: (len(j["segments"]), j["depart"]))
    return out
