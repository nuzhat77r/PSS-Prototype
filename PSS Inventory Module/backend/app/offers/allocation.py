"""Offer-template rules: seats per group and RBD, allocation validation and where a template may be
applied. A port of frontend/src/utils/allocation.ts (the Settings screen's live feedback), so both agree.

Allocation shape (camelCase, as in the API):
    cabins: [{cabinCode, capacity, ignoreForLeg, overbookSeats, waitlistSeats}]
    groups: [{key, cabinCode, name, mode: PERCENT|SEATS, value, nestingType, transferSeats, transferMinutes, transferAvailable}]
    rbds:   [{rbdCode, groupKey, nestingLevel, mode, value, limitToLegAvailability, forceClosing, overbookOffer, waitlistOffer}]
"""

import math
import re
from typing import Any

NESTING_TYPES = ("NONE", "CLASSICAL", "MIXED", "TOP_DOWN", "BOTTOM_UP")
MODES = ("PERCENT", "SEATS")
CODESHARE_TYPES = (
    "Code share marketing block seat",
    "Code share marketing free flow",
    "Code share operating block seat",
    "Code share operating free flow",
    "Wet Lease",
)
FLIGHT_NO_RE = re.compile(r"^[A-Z0-9]{2}\d{1,4}[A-Z]?$")
AIRLINE_RE = re.compile(r"^[A-Z0-9]{2,3}$")

Errors = dict[str, str]


def empty_allocation() -> dict:
    return {"cabins": [], "groups": [], "rbds": []}


def empty_restrictions() -> dict:
    return {"aircraftTypes": [], "cityPairs": [], "flightNumbers": [], "flightDetails": [], "partners": [], "codeshareTypes": []}


def js_round(x: float) -> int:
    """Math.round: halves round up (Python's round() rounds half to even)."""
    return math.floor(x + 0.5)


def whole(v: Any, lo: int = 0) -> bool:
    """A whole number ≥ lo (JSON 5.0 counts, as in JavaScript)."""
    if isinstance(v, bool) or not isinstance(v, int | float):
        return False
    return float(v).is_integer() and v >= lo


def _num(v: Any) -> float:
    return v if isinstance(v, int | float) and not isinstance(v, bool) else 0


def cabin_of(a: dict, code: str) -> dict | None:
    return next((c for c in a["cabins"] if c["cabinCode"] == code), None)


def groups_of(a: dict, cabin_code: str) -> list[dict]:
    return [g for g in a["groups"] if g["cabinCode"] == cabin_code]


def group_by_key(a: dict, key: str) -> dict | None:
    return next((g for g in a["groups"] if g["key"] == key), None)


def group_offer(a: dict, g: dict) -> int:
    """Seats offered to a group. A cabin's first group absorbs whatever the other groups leave."""
    cabin = cabin_of(a, g["cabinCode"])
    if cabin is None:
        return 0

    def explicit(x: dict) -> int:
        return js_round(_num(cabin["capacity"]) * _num(x["value"]) / 100) if x["mode"] == "PERCENT" else int(_num(x["value"]))

    siblings = groups_of(a, g["cabinCode"])
    if siblings and siblings[0]["key"] == g["key"]:
        return int(_num(cabin["capacity"])) - sum(explicit(x) for x in siblings[1:])
    return explicit(g)


def rbd_offer(a: dict, r: dict) -> int:
    g = group_by_key(a, r["groupKey"])
    if g is None:
        return 0
    return js_round(group_offer(a, g) * _num(r["value"]) / 100) if r["mode"] == "PERCENT" else int(_num(r["value"]))


# ---------- normalising request bodies ----------


def _str(v: Any, upper: bool = False) -> str:
    s = v.strip() if isinstance(v, str) else ""
    return s.upper() if upper else s


def _bool(v: Any, default: bool = False) -> bool:
    return v if isinstance(v, bool) else default


def _int_like(v: Any) -> Any:
    """Whole floats become ints; other scalars are kept for the validator to reject (containers become None)."""
    if isinstance(v, float) and v.is_integer():
        return int(v)
    return v if isinstance(v, int | float | str | bool) else None


def _extra(v: Any) -> dict:
    """The Settings screen's other RBD columns (GDS, overbooking, constraints, simulation): free-form scalars."""
    return {str(k): x for k, x in v.items() if isinstance(x, str | int | float | bool) or x is None} if isinstance(v, dict) else {}


def normalize_allocation(raw: Any) -> dict:
    """The stored shape, with codes upper-cased and unknown keys dropped. Values are validated separately."""
    raw = raw if isinstance(raw, dict) else {}
    rows = lambda k: [x for x in (raw.get(k) or []) if isinstance(x, dict)] if isinstance(raw.get(k), list) else []  # noqa: E731
    return {
        "cabins": [
            {"cabinCode": _str(c.get("cabinCode"), True), "capacity": _int_like(c.get("capacity")), "ignoreForLeg": _bool(c.get("ignoreForLeg")),
             "overbookSeats": _int_like(c.get("overbookSeats", 0)), "waitlistSeats": _int_like(c.get("waitlistSeats", 0)),
             "bookedSeats": _int_like(c.get("bookedSeats", 0))}
            for c in rows("cabins")
        ],
        "groups": [
            {"key": _str(g.get("key")), "cabinCode": _str(g.get("cabinCode"), True), "name": _str(g.get("name")),
             "mode": g.get("mode") if g.get("mode") in MODES else "PERCENT", "value": _int_like(g.get("value", 0)),
             "nestingType": g.get("nestingType") if g.get("nestingType") in NESTING_TYPES else "CLASSICAL",
             "transferSeats": _int_like(g.get("transferSeats", 0)), "transferMinutes": _int_like(g.get("transferMinutes", 0)), "transferAvailable": _bool(g.get("transferAvailable")),
             "offerPercent": _str(g.get("offerPercent")), "uiMode": g.get("uiMode") if g.get("uiMode") in ("%", "#") else "%"}
            for g in rows("groups")
        ],
        "rbds": [
            {"rbdCode": _str(r.get("rbdCode"), True), "groupKey": _str(r.get("groupKey")), "nestingLevel": _int_like(r.get("nestingLevel")),
             "mode": r.get("mode") if r.get("mode") in MODES else "PERCENT", "value": _int_like(r.get("value", 0)),
             "limitToLegAvailability": _bool(r.get("limitToLegAvailability"), True), "forceClosing": _bool(r.get("forceClosing")),
             "overbookOffer": _int_like(r.get("overbookOffer", 0)), "waitlistOffer": _int_like(r.get("waitlistOffer", 0)),
             "extra": _extra(r.get("extra"))}
            for r in rows("rbds")
        ],
        **({"allEconomy": raw["allEconomy"]} if isinstance(raw.get("allEconomy"), dict) else {}),
    }


def normalize_flight_number(v: Any) -> str:
    """As schedules store flight numbers: "bs 0901" → "BS901" (see normalize_flight_number in
    app/resources/schedules.py, imported here at call time because that module imports this one)."""
    from app.resources.schedules import (
        normalize_flight_number as schedule_flight_number,
    )

    return schedule_flight_number(v)


def normalize_restrictions(raw: Any) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    rows = lambda k: [x for x in (raw.get(k) or []) if isinstance(x, dict)] if isinstance(raw.get(k), list) else []  # noqa: E731
    status = lambda x: x.get("status") if x.get("status") in ("authorized", "unauthorized") else "authorized"  # noqa: E731
    # Flight numbers with their routing (departure / optional connection / arrival); `flightNumbers` stays the plain allow-list.
    details = [
        {"flightNumber": normalize_flight_number(f.get("flightNumber")), "departure": _str(f.get("departure"), True), "connecting": _str(f.get("connecting"), True), "arrival": _str(f.get("arrival"), True)}
        for f in rows("flightDetails")
    ]
    flights = [normalize_flight_number(f) for f in (raw.get("flightNumbers") or []) if isinstance(f, str)] if isinstance(raw.get("flightNumbers"), list) else []
    for d in details:
        if d["flightNumber"] and d["flightNumber"] not in flights:
            flights.append(d["flightNumber"])
    return {
        "aircraftTypes": [{"aircraftCode": _str(a.get("aircraftCode"), True), "status": status(a)} for a in rows("aircraftTypes")],
        "cityPairs": [
            {"origin": _str(c.get("origin"), True), "connection": _str(c.get("connection"), True) or None, "destination": _str(c.get("destination"), True), "status": status(c)}
            for c in rows("cityPairs")
        ],
        "flightNumbers": flights,
        "flightDetails": details,
        "partners": [{"airlineCode": _str(p.get("airlineCode"), True), "name": _str(p.get("name")), "status": status(p), "description": _str(p.get("description"))} for p in rows("partners")],
        "codeshareTypes": [{"type": _str(c.get("type")), "status": status(c), "description": _str(c.get("description"))} for c in rows("codeshareTypes")],
    }


# ---------- validation ----------


def validate_allocation(a: dict, active_cabins: set[str], active_rbds: set[str]) -> Errors:
    """Field errors keyed like `cabins.0.capacity`, `groups.2.value`, `rbds.1.value`."""
    e: Errors = {}
    seen_cabin: set[str] = set()
    for i, c in enumerate(a["cabins"]):
        if c["cabinCode"] not in active_cabins:
            e[f"cabins.{i}.cabinCode"] = f"{c['cabinCode'] or 'Cabin'} isn’t an active cabin in Aircraft Cabins"
        elif c["cabinCode"] in seen_cabin:
            e[f"cabins.{i}.cabinCode"] = f"Cabin {c['cabinCode']} is listed twice"
        seen_cabin.add(c["cabinCode"])
        # A cabin may be emptied (0) only while an All Economy declaration merges it into Y.
        if not whole(c["capacity"], 0 if a.get("allEconomy") else 1) or c["capacity"] > 900:
            e[f"cabins.{i}.capacity"] = "Capacity must be 0–900" if a.get("allEconomy") else "Capacity must be 1–900"
        if not whole(c["overbookSeats"]):
            e[f"cabins.{i}.overbookSeats"] = "Whole number ≥ 0"
        if not whole(c["waitlistSeats"]):
            e[f"cabins.{i}.waitlistSeats"] = "Whole number ≥ 0"

    seen_key: set[str] = set()
    for i, g in enumerate(a["groups"]):
        if g["key"] in seen_key or not g["key"]:
            e[f"groups.{i}.key"] = "Duplicate group" if g["key"] else "Group key is required"
        seen_key.add(g["key"])
        if cabin_of(a, g["cabinCode"]) is None:
            e[f"groups.{i}.cabinCode"] = f"Group refers to cabin {g['cabinCode']}, which isn’t configured"
        if not g["name"]:
            e[f"groups.{i}.name"] = "Name is required"
        siblings = groups_of(a, g["cabinCode"])
        first = bool(siblings) and siblings[0]["key"] == g["key"]
        if not first:
            v = g["value"]
            if g["mode"] == "PERCENT":
                if not (isinstance(v, int | float) and not isinstance(v, bool) and 0 <= v <= 100):
                    e[f"groups.{i}.value"] = "0–100 %"
            elif not whole(v):
                e[f"groups.{i}.value"] = "Whole seats ≥ 0"
        if not whole(g["transferSeats"]) or not whole(g["transferMinutes"]):
            e[f"groups.{i}.transfer"] = "Transfer seats and minutes must be whole numbers ≥ 0"
    # Groups can't over-allocate a cabin: the first group's remainder must stay ≥ 0.
    for c in a["cabins"]:
        gs = groups_of(a, c["cabinCode"])
        if gs and group_offer(a, gs[0]) < 0:
            idx = next(i for i, g in enumerate(a["groups"]) if g["key"] == gs[-1]["key"])
            e[f"groups.{idx}.value"] = f"Groups in {c['cabinCode']} offer more than its {c['capacity']} seats"

    seen_rbd: set[str] = set()
    for i, r in enumerate(a["rbds"]):
        if r["rbdCode"] not in active_rbds:
            e[f"rbds.{i}.rbdCode"] = f"{r['rbdCode'] or 'RBD'} isn’t active in RBDs Setup"
        elif r["rbdCode"] in seen_rbd:
            e[f"rbds.{i}.rbdCode"] = f"RBD {r['rbdCode']} is already used in this template"
        seen_rbd.add(r["rbdCode"])
        if group_by_key(a, r["groupKey"]) is None:
            e[f"rbds.{i}.groupKey"] = "RBD refers to a group that doesn’t exist"
        v = r["value"]
        if r["mode"] == "PERCENT":
            if not (isinstance(v, int | float) and not isinstance(v, bool) and 0 <= v <= 100):
                e[f"rbds.{i}.value"] = "0–100 %"
        elif not whole(v):
            e[f"rbds.{i}.value"] = "Whole seats ≥ 0"
        if not whole(r["nestingLevel"], 1):
            e[f"rbds.{i}.nestingLevel"] = "Nesting level must be 1 or more"
        if not whole(r["overbookOffer"]):
            e[f"rbds.{i}.overbookOffer"] = "Whole number ≥ 0"
        if not whole(r["waitlistOffer"]):
            e[f"rbds.{i}.waitlistOffer"] = "Whole number ≥ 0"

    # Per group: offers within the group's seats (+ the cabin's overbook pool).
    indexed = list(enumerate(a["rbds"]))
    for g in a["groups"]:
        cabin = cabin_of(a, g["cabinCode"])
        if cabin is None:
            continue
        members = [(i, r) for i, r in indexed if r["groupKey"] == g["key"]]
        offer = group_offer(a, g)
        cap = offer + int(_num(cabin["overbookSeats"]))
        if g["nestingType"] == "NONE":
            used = 0
            for i, r in members:
                used += rbd_offer(a, r)
                if used > cap and f"rbds.{i}.value" not in e:
                    e[f"rbds.{i}.value"] = f"Group “{g['name']}” RBDs offer {used} seats; max is {cap} (group {offer} + overbook {cabin['overbookSeats']})"
        else:
            levels: set[int] = set()
            for i, r in members:
                if rbd_offer(a, r) > cap and f"rbds.{i}.value" not in e:
                    e[f"rbds.{i}.value"] = f"Max {cap} seats (group {offer} + overbook {cabin['overbookSeats']})"
                if r["nestingLevel"] in levels and f"rbds.{i}.nestingLevel" not in e:
                    e[f"rbds.{i}.nestingLevel"] = f"Nesting level {r['nestingLevel']} is already used in this group"
                levels.add(r["nestingLevel"])
    # Per cabin: RBD overbook / waitlist offers within the cabin's pools.
    for c in a["cabins"]:
        ob = wl = 0
        for i, r in indexed:
            g = group_by_key(a, r["groupKey"])
            if g is None or g["cabinCode"] != c["cabinCode"]:
                continue
            ob += _num(r["overbookOffer"])
            wl += _num(r["waitlistOffer"])
            if ob > _num(c["overbookSeats"]) and f"rbds.{i}.overbookOffer" not in e:
                e[f"rbds.{i}.overbookOffer"] = f"Cabin {c['cabinCode']} overbook pool is {c['overbookSeats']}; RBDs use {ob}"
            if wl > _num(c["waitlistSeats"]) and f"rbds.{i}.waitlistOffer" not in e:
                e[f"rbds.{i}.waitlistOffer"] = f"Cabin {c['cabinCode']} waitlist is {c['waitlistSeats']}; RBDs use {wl}"
    return e


def validate_restrictions(r: dict, aircraft_models: set[str], airports: set[str]) -> Errors:
    e: Errors = {}
    seen: set[str] = set()
    for i, a in enumerate(r["aircraftTypes"]):
        if a["aircraftCode"] not in aircraft_models:
            e[f"aircraftTypes.{i}"] = f"{a['aircraftCode']} isn’t an IATA aircraft type"
        elif a["aircraftCode"] in seen:
            e[f"aircraftTypes.{i}"] = f"{a['aircraftCode']} is listed twice"
        seen.add(a["aircraftCode"])
    seen_cp: set[str] = set()
    for i, c in enumerate(r["cityPairs"]):
        key = f"{c['origin']}-{c['connection'] or ''}-{c['destination']}"
        codes = [c["origin"], c["destination"], *([c["connection"]] if c["connection"] else [])]
        # "ALL" as origin or destination matches any airport (e.g. CGP → ALL: every route from CGP).
        unknown = [x for x in codes if x not in airports and not (x == ANY_AIRPORT and x != c["connection"])]
        if unknown:
            e[f"cityPairs.{i}"] = f"Unknown airport: {', '.join(x or '—' for x in unknown)}"
        elif c["origin"] == c["destination"] == ANY_AIRPORT:
            e[f"cityPairs.{i}"] = "Origin and destination can't both be ALL"
        elif c["origin"] == c["destination"] or c["connection"] in (c["origin"], c["destination"]):
            e[f"cityPairs.{i}"] = "Airports must all differ"
        elif key in seen_cp:
            e[f"cityPairs.{i}"] = "City pair listed twice"
        seen_cp.add(key)
    for i, f in enumerate(r["flightNumbers"]):
        if not FLIGHT_NO_RE.match(f):
            e[f"flightNumbers.{i}"] = f"{f} isn’t a valid flight number"
        elif r["flightNumbers"].index(f) != i:
            e[f"flightNumbers.{i}"] = f"{f} is listed twice"
    codes = [p["airlineCode"] for p in r["partners"]]
    for i, p in enumerate(r["partners"]):
        if not AIRLINE_RE.match(p["airlineCode"]):
            e[f"partners.{i}"] = "Airline code must be 2–3 characters"
        elif codes.index(p["airlineCode"]) != i:
            e[f"partners.{i}"] = f"{p['airlineCode']} is listed twice"
    for i, c in enumerate(r["codeshareTypes"]):
        if not c["type"] or len(c["type"]) > 80:
            e[f"codeshareTypes.{i}"] = "Enter a codeshare type (up to 80 characters)"
        elif [x["type"].lower() for x in r["codeshareTypes"]].index(c["type"].lower()) != i:
            e[f"codeshareTypes.{i}"] = f"{c['type']} is listed twice"
    return e


# ---------- applicability ----------


#: A city-pair origin or destination matching any airport.
ANY_AIRPORT = "ALL"


def _allowed_by(items: list[dict], match, exact=None) -> bool | None:
    """A listed entry decides (an `exact` match before a wildcard one); otherwise any "authorized" entry makes the
    list an allow-list; empty allows all."""
    hit = next((x for x in items if exact and exact(x)), None) or next((x for x in items if match(x)), None)
    if hit is not None:
        return hit["status"] == "authorized"
    return False if any(x["status"] == "authorized" for x in items) else None


def check_applicability(r: dict, aircraft_code: str, route: list[str], flight_number: str) -> dict:
    """Can a template with these restrictions be applied to this aircraft / route (airports in order) / flight?"""
    reasons = []
    if _allowed_by(r["aircraftTypes"], lambda x: x["aircraftCode"] == aircraft_code) is False:
        reasons.append(f"Aircraft type {aircraft_code} is not authorized")
    origin, destination = (route[0], route[-1]) if route else ("", "")
    connection = route[1] if len(route) > 2 else None
    exact = lambda x: x["origin"] == origin and x["destination"] == destination and (x.get("connection") or None) == connection  # noqa: E731
    wild = lambda x: (x["origin"] in (origin, ANY_AIRPORT) and x["destination"] in (destination, ANY_AIRPORT)  # noqa: E731
                      and ANY_AIRPORT in (x["origin"], x["destination"]) and (x.get("connection") or None) in (None, connection))
    if _allowed_by(r["cityPairs"], wild, exact) is False:
        reasons.append(f"City pair {'-'.join(route)} is not authorized")
    # Both sides normalized as schedules are ("BS0901" is BS901), also for restrictions saved before that rule.
    if r["flightNumbers"] and normalize_flight_number(flight_number) not in {normalize_flight_number(f) for f in r["flightNumbers"]}:
        reasons.append(f"Flight {flight_number} is not in the allowed flight numbers")
    return {"applies": not reasons, "reasons": reasons}


# ---------- log text ----------


def summary(a: dict) -> str:
    """e.g. "J12 [Business 12: J D] · Y150 [Flex 82: B H | Saver 68: K L T]"."""
    if not a["cabins"]:
        return "empty"
    parts = []
    for c in a["cabins"]:
        gs = [
            f"{g['name'] or g['key']} {group_offer(a, g)}: {' '.join(r['rbdCode'] for r in a['rbds'] if r['groupKey'] == g['key']) or '—'}"
            for g in groups_of(a, c["cabinCode"])
        ]
        parts.append(f"{c['cabinCode']}{c['capacity']}" + (f" [{' | '.join(gs)}]" if gs else ""))
    return " · ".join(parts)


def restrictions_text(r: dict) -> str:
    return f"{len(r['aircraftTypes'])} aircraft, {len(r['cityPairs'])} city pairs, {len(r['flightNumbers'])} flights, {len(r['partners'])} partners"


def _fmt(v: Any, mode: str | None = None) -> str:
    if isinstance(v, bool):
        return "on" if v else "off"
    return f"{v}%" if mode == "PERCENT" else str(v)


def changes(before: dict, after: dict, limit: int = 8) -> list[str]:
    """What changed per cabin, group and RBD, e.g. "D offer 50% → 60%", "Y capacity 150 → 144", "RBD Q added"."""
    out: list[str] = []
    sections = (
        ("cabins", "cabinCode", lambda x: x["cabinCode"], (("capacity", "capacity"), ("overbookSeats", "overbook"), ("waitlistSeats", "waitlist"), ("ignoreForLeg", "ignore for leg"))),
        ("groups", "key", lambda x: f"{x['cabinCode']} {x['name'] or x['key']}", (("name", "name"), ("value", "offer"), ("nestingType", "nesting"), ("transferSeats", "transfer seats"), ("transferMinutes", "transfer minutes"))),
        ("rbds", "rbdCode", lambda x: x["rbdCode"], (("groupKey", "group"), ("nestingLevel", "nesting level"), ("value", "offer"), ("overbookOffer", "overbook"), ("waitlistOffer", "waitlist"), ("forceClosing", "force close"), ("limitToLegAvailability", "leg limit"))),
    )
    for section, key, name, fields in sections:
        old = {x[key]: x for x in before.get(section, [])}
        new = {x[key]: x for x in after.get(section, [])}
        noun = {"cabins": "Cabin", "groups": "Group", "rbds": "RBD"}[section]
        for k, x in new.items():
            if k not in old:
                out.append(f"{noun} {name(x)} added")
                continue
            o = old[k]
            for f, label in fields:
                if f == "value" and (o["value"], o["mode"]) != (x["value"], x["mode"]):
                    out.append(f"{name(x)} {label} {_fmt(o['value'], o['mode'])} → {_fmt(x['value'], x['mode'])}")
                elif f != "value" and o.get(f) != x.get(f):
                    out.append(f"{name(x)} {label} {_fmt(o.get(f))} → {_fmt(x.get(f))}")
        out += [f"{noun} {name(x)} removed" for k, x in old.items() if k not in new]
    return out[:limit] + ([f"and {len(out) - limit} more"] if len(out) > limit else [])
