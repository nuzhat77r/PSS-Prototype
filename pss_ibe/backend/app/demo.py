"""Sample flights for the website while the PSS has no priced flight on a route.

With IBE_DEMO_FLIGHTS on (the default for the demo package), a search that finds no flight with a filed fare
shows sample flights instead: the real flight's schedule with sample fares when Inventory flies the route but
Pricing has no fare yet, or generated daily departures when nobody flies it. As soon as a fare is filed in
Pricing, the real flight and its real price are shown again, without any change here.

Sample flights are marked `demo: true`. Booking one makes a sample booking in this service only: nothing is
sent to Sales, Inventory or Pricing. Turn IBE_DEMO_FLIGHTS off in production.
"""

from __future__ import annotations

import hashlib

#: Airports the website can show in demo mode: [city, country, airport].
NETWORK: dict[str, tuple[str, str, str]] = {
    "DAC": ("Dhaka", "Bangladesh", "Hazrat Shahjalal International Airport"), "CGP": ("Chattogram", "Bangladesh", "Shah Amanat International Airport"),
    "CXB": ("Cox's Bazar", "Bangladesh", "Cox's Bazar Airport"), "ZYL": ("Sylhet", "Bangladesh", "Osmani International Airport"),
    "JSR": ("Jashore", "Bangladesh", "Jashore Airport"), "SPD": ("Saidpur", "Bangladesh", "Saidpur Airport"),
    "BZL": ("Barishal", "Bangladesh", "Barishal Airport"), "RJH": ("Rajshahi", "Bangladesh", "Shah Makhdum Airport"),
    "CCU": ("Kolkata", "India", "Netaji Subhas Chandra Bose International Airport"), "MAA": ("Chennai", "India", "Chennai International Airport"),
    "KTM": ("Kathmandu", "Nepal", "Tribhuvan International Airport"), "MLE": ("Malé", "Maldives", "Velana International Airport"),
    "DXB": ("Dubai", "United Arab Emirates", "Dubai International Airport"), "SHJ": ("Sharjah", "United Arab Emirates", "Sharjah International Airport"),
    "AUH": ("Abu Dhabi", "United Arab Emirates", "Zayed International Airport"), "MCT": ("Muscat", "Oman", "Muscat International Airport"),
    "DOH": ("Doha", "Qatar", "Hamad International Airport"), "JED": ("Jeddah", "Saudi Arabia", "King Abdulaziz International Airport"),
    "RUH": ("Riyadh", "Saudi Arabia", "King Khalid International Airport"), "DMM": ("Dammam", "Saudi Arabia", "King Fahd International Airport"),
    "SIN": ("Singapore", "Singapore", "Changi Airport"), "KUL": ("Kuala Lumpur", "Malaysia", "Kuala Lumpur International Airport"),
    "BKK": ("Bangkok", "Thailand", "Suvarnabhumi Airport"), "CAN": ("Guangzhou", "China", "Guangzhou Baiyun International Airport"),
}
DOMESTIC = {"DAC", "CGP", "CXB", "ZYL", "JSR", "SPD", "BZL", "RJH"}
_REGION = {**{c: 1 for c in ("CCU", "MAA", "KTM")}, **{c: 2 for c in ("SIN", "KUL", "BKK", "CAN", "MLE")},
           **{c: 3 for c in ("DXB", "SHJ", "AUH", "MCT", "DOH", "JED", "RUH", "DMM")}}
#: Block minutes and economy base fare (BDT, one adult, before taxes) by the farther end's region.
_ROUTE = {0: (55, 4200), 1: (80, 9800), 2: (240, 21800), 3: (330, 38500)}
FACTOR = {"eco-light": 1.0, "eco-essential": 1.12, "eco-flex": 1.28, "biz-essential": 2.6, "biz-flex": 3.07}
RBD = {"eco-light": "K", "eco-essential": "H", "eco-flex": "B", "biz-essential": "D", "biz-flex": "J"}
BAG = {"eco-light": 20, "eco-essential": 25, "eco-flex": 30, "biz-essential": 40, "biz-flex": 40}


def _h(s: str) -> int:
    return int(hashlib.sha1(s.encode()).hexdigest()[:8], 16)


def _r10(x: float) -> float:
    return float(round(x / 10) * 10)


def _route(a: str, b: str) -> tuple[int, int, bool]:
    domestic = a in DOMESTIC and b in DOMESTIC
    region = 0 if domestic else max(_REGION.get(a, 1), _REGION.get(b, 1))
    mins, fare = _ROUTE[region]
    return mins + _h(a + b) % 20, fare, domestic


def _hm(m: int) -> str:
    return f"{m // 60 % 24:02d}:{m % 60:02d}"


def _add_days(day: str, n: int) -> str:
    from datetime import date, timedelta
    return (date.fromisoformat(day) + timedelta(days=n)).isoformat()


def offers(a: str, b: str, day: str, i: int, party: dict[str, int], business: bool) -> dict[str, dict]:
    """A fare per family, as the API's real fares look."""
    _, base, domestic = _route(a, b)
    eco = base * (0.9 + (_h(f"{a}{b}{day}{i}") % 30) / 100)
    tax_adt, tax_inf = (1200.0, 300.0) if domestic else (6800.0, 900.0)
    need = party.get("ADT", 0) + party.get("CHD", 0)
    out = {}
    for fam, k in FACTOR.items():
        if fam.startswith("biz") and not business:
            continue
        adt = _r10(eco * k)
        seats = 4 + _h(f"{a}{b}{day}{i}{fam}") % 30
        if fam.startswith("biz"):
            seats = 2 + seats % 6
        if seats < need:
            continue
        part = lambda b_, t: {"base": b_, "taxes": t, "total": b_ + t}  # noqa: E731
        out[fam] = {"family": fam, "rbd": RBD[fam], "fareBasis": f"{RBD[fam]}DEMO", "currency": "BDT",
                    "adult": part(adt, tax_adt), "child": part(_r10(adt * 0.75), tax_adt), "infant": part(_r10(adt * 0.1), tax_inf),
                    "total": 0.0, "baggageKg": BAG[fam], "refundable": fam != "eco-light", "changeable": True, "seats": seats, "demo": True}
        o = out[fam]
        o["total"] = o["adult"]["total"] * party.get("ADT", 0) + o["child"]["total"] * party.get("CHD", 0) + o["infant"]["total"] * party.get("INF", 0)
    return out


def _summary(row: dict) -> dict:
    fs = row["fares"]
    low = {c: min((f["adult"]["total"] for k, f in fs.items() if k.startswith("eco" if c == "economy" else "biz")), default=None) for c in ("economy", "business")}
    few = {c: min((f["seats"] for k, f in fs.items() if k.startswith("eco" if c == "economy" else "biz")), default=None) for c in ("economy", "business")}
    row["base"] = low
    row["seats"] = {c: (n if n is not None and n <= 9 else None) for c, n in few.items()}
    return row


def priced_real(row: dict, party: dict[str, int]) -> dict:
    """A real flight that has no filed fare yet: its own schedule, sample fares."""
    i = _h(row["id"]) % 7
    business = "737" in row["aircraft"] or "A330" in row["aircraft"] or "787" in row["aircraft"]
    return _summary({**row, "fares": offers(row["from"], row["to"], row["date"], i, party, business), "demo": True})


def flights(a: str, b: str, day: str, party: dict[str, int]) -> list[dict]:
    """Generated daily departures on a route nobody flies yet; via Dhaka when neither end is Dhaka."""
    mins, _, domestic = _route(a, b)
    times = [7 * 60 + 10, 12 * 60, 17 * 60 + 20, 20 * 60 + 45] if domestic else [1 * 60 + 40, 10 * 60 + 50, 16 * 60 + 40, 23 * 60 + 10]
    via = "DAC" if "DAC" not in (a, b) and not domestic else None
    aircraft = "ATR 72-600" if domestic else "Airbus A330-300" if mins > 200 else "Boeing 737-800"
    seed = _h(a + b) % 30
    rows = []
    for i, dep in enumerate(times):
        if via and i % 2:
            continue
        hop = 0 if not via else 95 + _h(f"{a}{b}{day}{i}") % 40
        total = mins + hop + (_h(f"{day}{i}{a}") % 12)
        arr = dep + total
        num = (101 if domestic else 301) + seed * 2 + i * 2
        no = f"BS{num}"
        fid = f"DEMO-{no}-{day}"
        arr_day = _add_days(day, arr // 1440)
        if via:
            m1 = round(total * 0.45)
            segs = [{"no": no, "from": a, "to": via, "dep": _hm(dep), "arr": _hm(dep + m1), "departDate": day, "arriveDate": _add_days(day, (dep + m1) // 1440),
                     "inventoryFlightId": fid, "aircraft": aircraft, "departureTerminal": "", "arrivalTerminal": "", "mins": m1},
                    {"no": f"BS{num + 1}", "from": via, "to": b, "dep": _hm(arr - round(total * 0.4)), "arr": _hm(arr),
                     "departDate": _add_days(day, (arr - round(total * 0.4)) // 1440), "arriveDate": arr_day,
                     "inventoryFlightId": f"DEMO-BS{num + 1}-{day}", "aircraft": aircraft, "departureTerminal": "", "arrivalTerminal": "", "mins": round(total * 0.4)}]
        else:
            segs = [{"no": no, "from": a, "to": b, "dep": _hm(dep), "arr": _hm(arr), "departDate": day, "arriveDate": arr_day,
                     "inventoryFlightId": fid, "aircraft": aircraft, "departureTerminal": "", "arrivalTerminal": "", "mins": total}]
        rows.append(_summary({"id": fid, "no": f"BS {num}", "from": a, "to": b, "date": day, "arrDate": arr_day, "dep": _hm(dep), "arr": _hm(arr),
                              "mins": total, "stop": via, "aircraft": aircraft, "segments": segs, "demo": True,
                              "fares": offers(a, b, day, i, party, business=not domestic)}))
    return rows
