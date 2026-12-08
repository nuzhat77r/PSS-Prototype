"""Turns Sales' priced flight search into what the booking engine shows: one row per journey with a price for
each of the website's five fare families, plus the website's own price lists (seats, bags, extras).

Sales sells booking classes (RBDs). The website groups them into fare families by the class's label in Inventory:

    Economy Saver / Economy Light  -> eco-light       ("Economy Light")
    Economy Value                  -> eco-essential   ("Economy Value")
    Economy Flex                   -> eco-flex        ("Economy Flex")
    Business Saver                 -> biz-essential   ("Business Saver")
    Business Flex                  -> biz-flex        ("Business Flex")

Other classes (ID class, FFP award classes, Premium Economy) aren't sold on the website. Within a family the
cheapest class with a filed fare and enough seats for the party is offered.
"""

from __future__ import annotations

import hashlib
import math
import re
from typing import Any

FAMILY_BY_GROUP = {
    "economy saver": "eco-light", "economy light": "eco-light",
    "economy value": "eco-essential",
    "economy flex": "eco-flex",
    "business saver": "biz-essential",
    "business flex": "biz-flex",
}
FAMILIES = ("eco-light", "eco-essential", "eco-flex", "biz-essential", "biz-flex")
CABIN_OF = {k: ("business" if k.startswith("biz") else "economy") for k in FAMILIES}
#: Show "n seats left" only when the class is nearly sold out.
FEW_SEATS = 9


def family_of(label: str) -> str | None:
    """'B - Economy Flex' -> 'eco-flex'."""
    group = label.split(" - ", 1)[-1].strip().lower()
    return FAMILY_BY_GROUP.get(group)


def minutes(duration: str | None) -> int:
    m = re.match(r"\s*(\d+)h\s*(\d+)m", duration or "")
    return int(m.group(1)) * 60 + int(m.group(2)) if m else 0


def _pax_part(per: dict, ptc: str) -> dict | None:
    row = per.get(ptc)
    if not row:
        return None
    return {"base": float(row.get("base") or 0), "taxes": float(row.get("surcharges") or 0) + float(row.get("taxes") or 0), "total": float(row.get("total") or 0)}


def _seats_by_rbd(segments: list[dict]) -> dict[str, int]:
    """Seats a class has across every leg of the journey: the smallest leg decides."""
    seats: dict[str, int] = {}
    for i, s in enumerate(segments):
        here = {r["rbd"]: int(r.get("available") or 0) for r in s.get("rbds") or []}
        seats = here if i == 0 else {k: min(v, here.get(k, 0)) for k, v in seats.items()}
    return seats


def journey(j: dict, party: dict[str, int]) -> dict:
    """One Sales journey -> one website flight row."""
    segs = j.get("segments") or []
    first, last = segs[0], segs[-1]
    seats = _seats_by_rbd(segs)
    labels = {r["rbd"]: r.get("label") or "" for s in segs for r in s.get("rbds") or []}
    # Connections are priced as a through fare on the journey; a direct flight carries the price on its leg too.
    prices: dict[str, dict] = dict(j.get("prices") or {})
    for r in first.get("rbds") or []:
        if len(segs) == 1 and r["rbd"] not in prices and r.get("price"):
            prices[r["rbd"]] = r["price"]
    need = party.get("ADT", 0) + party.get("CHD", 0)
    fares: dict[str, dict] = {}
    for rbd, p in prices.items():
        key = family_of(labels.get(rbd, ""))
        if not key or not p or not p.get("available") or p.get("fallback") or seats.get(rbd, 0) < need:
            continue
        per = p.get("perPax") or {}
        adult = _pax_part(per, "ADT")
        if not adult or (party.get("CHD") and not per.get("CHD")) or (party.get("INF") and not per.get("INF")):
            continue  # every passenger in the party needs a price
        offer = {
            "family": key, "rbd": rbd, "fareBasis": p.get("fareBasis"), "currency": p.get("currency") or "BDT",
            "adult": adult, "child": _pax_part(per, "CHD"), "infant": _pax_part(per, "INF"),
            "total": float(p.get("total") or 0),
            "baggageKg": (p.get("baggage") or {}).get("allowance"),
            "refundable": bool(p.get("refundable")), "changeable": bool(p.get("changeable")),
            "seats": seats.get(rbd, 0),
        }
        if key not in fares or offer["adult"]["total"] < fares[key]["adult"]["total"]:
            fares[key] = offer
    low = {c: min((f["adult"]["total"] for k, f in fares.items() if CABIN_OF[k] == c), default=None) for c in ("economy", "business")}
    few = {c: min((f["seats"] for k, f in fares.items() if CABIN_OF[k] == c), default=None) for c in ("economy", "business")}
    return {
        "id": j.get("id") or j.get("flightNumber"),
        "no": " ".join(re.match(r"([A-Z0-9]{2})(\d+)", j.get("flightNumber") or "BS0").groups()) if re.match(r"[A-Z0-9]{2}\d+", j.get("flightNumber") or "") else j.get("flightNumber"),
        "from": first.get("from"), "to": last.get("to"),
        "date": first.get("departDate"), "arrDate": last.get("arriveDate"),
        "dep": first.get("depart"), "arr": last.get("arrive"),
        "mins": minutes(j.get("duration")),
        "stop": first.get("to") if len(segs) > 1 else None,
        "aircraft": j.get("aircraft") or first.get("aircraft") or "",
        "segments": [{
            "no": s.get("flightNumber"), "from": s.get("from"), "to": s.get("to"), "dep": s.get("depart"), "arr": s.get("arrive"),
            "departDate": s.get("departDate"), "arriveDate": s.get("arriveDate"), "inventoryFlightId": s.get("inventoryFlightId"),
            "aircraft": s.get("aircraft"), "departureTerminal": s.get("departureTerminal") or "", "arrivalTerminal": s.get("arrivalTerminal") or "",
            "mins": minutes(s.get("duration")),
        } for s in segs],
        "fares": fares,
        "base": low,
        "seats": {c: (n if n is not None and n <= FEW_SEATS else None) for c, n in few.items()},
    }


def party_of(adults: int, children: int, infants: int) -> dict[str, int]:
    return {"ADT": adults, "CHD": children, "INF": infants}


# ── Seats ─────────────────────────────────────────────────────────────────────
SEAT_PRICE = {"business": 0, "extra": 3500, "preferred": 1800, "standard": 1200}


def layout(aircraft: str, cabin: str) -> dict:
    """Cabin layout by aircraft type: seat columns split by aisles, and the rows of each zone."""
    r = lambda a, b: list(range(a, b + 1))  # noqa: E731
    if aircraft.upper().startswith("ATR"):
        return {"groups": [["A", "C"], ["D", "F"]], "rows": r(1, 18), "extra": [1], "preferred": r(2, 6), "bassinet": [], "exit": []}
    if "737" in aircraft:
        return ({"groups": [["A", "C"], ["D", "F"]], "rows": r(1, 3), "extra": [], "preferred": [], "bassinet": [], "exit": []} if cabin == "business"
                else {"groups": [["A", "B", "C"], ["D", "E", "F"]], "rows": r(11, 32), "extra": [11, 20], "preferred": r(12, 16), "bassinet": [11], "exit": [20]})
    return ({"groups": [["A", "C"], ["D", "G"], ["H", "K"]], "rows": r(1, 6), "extra": [], "preferred": [], "bassinet": [], "exit": []} if cabin == "business"
            else {"groups": [["A", "B", "C"], ["D", "E", "G"], ["H", "J", "K"]], "rows": r(20, 45), "extra": [20, 33], "preferred": r(21, 28), "bassinet": [20], "exit": [33]})


def seat_type(lay: dict, cabin: str, row: int) -> str:
    if cabin == "business":
        return "business"
    return "extra" if row in lay["extra"] else "preferred" if row in lay["preferred"] else "standard"


def seat_price(kind: str, family: str) -> int:
    """Business and Economy Flex choose any seat free; Economy Value gets standard seats free."""
    if CABIN_OF.get(family) == "business" or family == "eco-flex":
        return 0
    if family == "eco-essential" and kind == "standard":
        return 0
    return SEAT_PRICE[kind]


def _held(flight_id: str, seat: str, load: float) -> bool:
    """Seats already sold by other channels: the plane's load factor, spread the same way on every call."""
    h = int(hashlib.sha1(f"{flight_id}-{seat}".encode()).hexdigest()[:8], 16)
    return (h % 1000) / 1000 < load


def seat_map(flight_id: str, aircraft: str, cabin: str, family: str, taken: set[str], load: float) -> dict:
    lay = layout(aircraft, cabin)
    seats = []
    for row in lay["rows"]:
        for g in lay["groups"]:
            for col in g:
                sid = f"{row}{col}"
                kind = seat_type(lay, cabin, row)
                bassinet = row in lay["bassinet"] and len(g) == 3 and col == g[1]
                seats.append({"id": sid, "row": row, "col": col, "type": kind, "bassinet": bassinet,
                              "taken": bassinet or sid in taken or _held(flight_id, sid, load), "price": seat_price(kind, family)})
    return {"aircraft": aircraft, "cabin": cabin, "groups": lay["groups"], "exit": lay["exit"], "seats": seats}


def seat_quote(aircraft: str, cabin: str, family: str, seat: str) -> int | None:
    """Price of one seat, or None when the seat doesn't exist on the aircraft."""
    m = re.fullmatch(r"(\d{1,2})([A-K])", seat or "")
    if not m:
        return None
    lay = layout(aircraft, cabin)
    row, col = int(m.group(1)), m.group(2)
    if row not in lay["rows"] or not any(col in g for g in lay["groups"]):
        return None
    return seat_price(seat_type(lay, cabin, row), family)


# ── Other extras ──────────────────────────────────────────────────────────────
SPORTS_PRICE = 3500
CO2_PRICE_PER_TONNE = 1250
STOPOVER_PER_NIGHT = 6500
#: Extra baggage when the route has no priced catalogue in Sales: BDT per 5 kg.
BAG_FALLBACK_PER_5KG = 2500


def co2_tonnes(mins: int) -> float:
    return round(mins * 0.0021, 2)


def bag_prices(catalogue: list[dict]) -> dict[int, float]:
    """Sales' baggage items (XBAG05, XBAG10, ...) -> {kg: price}."""
    out: dict[int, float] = {}
    for cat in catalogue or []:
        if str(cat.get("kind") or cat.get("code") or "").lower() != "baggage":
            continue
        for it in cat.get("items") or []:
            kg = (it.get("attributes") or {}).get("weightKg")
            if kg and it.get("price") is not None:
                out[int(kg)] = float(it["price"])
    return out


def bag_price(prices: dict[int, float], kg: int) -> float:
    if kg <= 0:
        return 0
    if kg in prices:
        return prices[kg]
    if prices:  # larger than the biggest item: buy the biggest, then the rest
        top = max(prices)
        if kg > top:
            return prices[top] + bag_price(prices, kg - top)
    return math.ceil(kg / 5) * BAG_FALLBACK_PER_5KG
