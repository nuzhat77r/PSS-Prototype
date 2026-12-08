"""The Flights module: every flight in Inventory with its seats, sale status and check-in state, and what
Sales sold on it (PNRs, passengers, revenue).

Inventory gives the flights (/dated-flights: seats per cabin, booked / ticketed / unticketed / voided),
their sale status and seats per RBD (/availability), the passenger list (/dated-flights/{id}/pnrs) and
today's check-in progress (/dcs/flights). Sales PNRs are matched to flights by their Inventory flight ids.
"""

import re
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import Any

from app import inventory
from app.inventory import InventoryError, _duration, _legs_with_times, departs_on

MAX_DAYS = 92
AVAILABILITY_CHUNK = 31  # Inventory's /availability window
CANCELLED = {"CANCELLED", "REFUNDED"}


def _money(v: Any) -> float:
    try:
        return float(re.sub(r"[^\d.\-]", "", str(v))) if v not in (None, "") else 0.0
    except ValueError:
        return 0.0


def _pnr_flights(pnr: dict) -> dict[str, float]:
    """Inventory flight id → this PNR's revenue on it (fare + tax of its passengers on that segment)."""
    segs = pnr.get("segments") or []
    breakdown = (pnr.get("fareBreakdown") or {}).get("segments") or []
    out: dict[str, float] = {}
    for i, s in enumerate(segs):
        legs = [leg for leg in (s.get("legs") or []) if isinstance(leg, dict)] or [s]
        ids = [leg.get("inventoryFlightId") for leg in legs if leg.get("inventoryFlightId")]
        if not ids:
            continue
        fare = sum(_money(p.get("fare")) + _money(p.get("tax")) for p in (breakdown[i].get("passengers") or [])) if i < len(breakdown) else 0
        for fid in ids:
            out[fid] = out.get(fid, 0) + fare / len(ids)
    for fid in (pnr.get("inventorySync") or {}).get("segments") or []:
        out.setdefault(fid, 0)
    if out and not any(out.values()):  # no fare breakdown: share the total
        total = _money(pnr.get("totalAmount"))
        out = {fid: total / len(out) for fid in out}
    return out


def sales_by_flight(pnrs: list[dict]) -> dict[str, dict]:
    by: dict[str, dict] = defaultdict(lambda: {"pnrs": [], "passengers": 0, "revenue": 0.0, "active": 0, "ticketed": 0, "cancelled": 0})
    for p in pnrs:
        status = str(p.get("status") or "").upper()
        pax = len(p.get("passengers") or [])
        for fid, revenue in _pnr_flights(p).items():
            row = by[fid]
            row["pnrs"].append(p)
            if status in CANCELLED:
                row["cancelled"] += 1
                continue
            row["active"] += 1
            row["passengers"] += pax
            row["revenue"] += revenue
            if status == "TICKETED":
                row["ticketed"] += 1
    return by


def _sale_rows(start: date, end: date) -> dict[str, dict]:
    """Sale status, NAVS and RBDs per flight id, from /availability in 31-day chunks."""
    out = {}
    d = start
    while d <= end:
        e = min(end, d + timedelta(days=AVAILABILITY_CHUNK - 1))
        for a in inventory.call("GET", "/availability", params={"from": d.isoformat(), "to": e.isoformat(), "pageSize": 500})["items"]:
            out[a["flight"]["id"]] = a
        d = e + timedelta(days=1)
    return out


def _dcs() -> dict[str, dict]:
    """Today's check-in progress by flight number + departure date (UTC date of STD as Inventory reports it)."""
    try:
        rows = inventory.call("GET", "/dcs/flights")
    except InventoryError:
        return {}
    rows = rows if isinstance(rows, list) else rows.get("items", [])
    return {f"{r['flightNumber']}|{r['origin']}": r for r in rows}


def _view(f: dict, sale: dict | None, sales: dict | None, dcs: dict | None, now: datetime) -> dict:
    legs = _legs_with_times(f)
    stops = [legs[0]["origin"]] + [leg["destination"] for leg in legs]
    # Leg times are naive UTC; compare in UTC.
    dep_utc, arr_utc = (legs[0]["depUtc"].replace(tzinfo=UTC), legs[-1]["arrUtc"].replace(tzinfo=UTC))
    if f.get("status") == "cancelled":
        sale_status = "CANCELLED"
    elif sale:
        sale_status = sale["status"]
    else:
        sale_status = "SALES_CLOSED" if not f.get("salesOpen") or f.get("locked") else ("SOLD_OUT" if f["available"] <= 0 else "OPEN")
    if dep_utc <= now < arr_utc:
        phase = "IN_AIR"
    elif arr_utc <= now:
        phase = "ARRIVED"
    else:
        phase = "UPCOMING"
    if phase != "UPCOMING" and sale_status != "CANCELLED":
        sale_status = "DEPARTED"
    s = sales or {}
    return {
        # `date` is the flight's date (in its id); `departDate` the local departure date, the day after it for a
        # next-day departure (Inventory's departureDayOffset). The board groups and filters by departDate.
        "id": f["id"], "flightNumber": f["flightNumber"], "date": f["date"], "weekday": f["weekday"], "departDate": departs_on(legs),
        "route": stops, "origin": stops[0], "destination": stops[-1],
        "journeyType": "DIRECT", "transits": stops[1:-1],
        "depart": legs[0]["departureTime"], "arrive": legs[-1]["arrivalTime"],
        "arriveDate": legs[-1]["arr"].date().isoformat(), "departUtc": dep_utc.isoformat().replace("+00:00", "Z"),
        "duration": _duration(arr_utc - dep_utc), "phase": phase,
        "legs": [{"origin": leg["origin"], "destination": leg["destination"], "depart": leg["departureTime"], "arrive": leg["arrivalTime"],
                  "departDate": leg["dep"].date().isoformat(), "arriveDate": leg["arr"].date().isoformat(),
                  "duration": _duration(leg["arrUtc"] - leg["depUtc"]), "departureTerminal": leg.get("departureTerminal") or "",
                  "arrivalTerminal": leg.get("arrivalTerminal") or ""} for leg in legs],
        "aircraftType": f["aircraftType"], "aircraftRegistration": f["aircraftRegistration"],
        "capacity": f["capacity"], "booked": f["booked"], "ticketed": f["ticketed"], "unticketed": f["unticketed"],
        "voided": f["voided"], "available": f["available"], "loadFactorPct": f["loadFactorPct"], "cabins": f["cabins"],
        "salesOpen": f["salesOpen"], "locked": f["locked"], "status": f["status"], "modified": f.get("modified", False),
        "saleStatus": sale_status, "navs": (sale or {}).get("navs") or "", "template": (sale or {}).get("template"),
        "sales": {"pnrs": s.get("active", 0), "cancelledPnrs": s.get("cancelled", 0), "ticketedPnrs": s.get("ticketed", 0),
                  "passengers": s.get("passengers", 0), "revenue": round(s.get("revenue", 0.0), 2)},
        "dcs": {k: dcs[k] for k in ("status", "gate", "paxBooked", "paxCheckedIn", "paxBoarded") if k in dcs} if dcs else None,
    }


def board(store_pnrs: list[dict], start: date, end: date, origin: str = "", destination: str = "", flight_number: str = "") -> dict:
    if (end - start).days > MAX_DAYS:
        end = start + timedelta(days=MAX_DAYS)
    # From the day before: a flight dated then can depart on `start` (a next-day departure).
    params = {"from": (start - timedelta(days=1)).isoformat(), "to": end.isoformat(), "pageSize": 1000, "includeCancelled": "true"}
    if flight_number:
        params["flightNumber"] = flight_number
    if origin:
        params["origin"] = origin.upper()
    if destination:
        params["destination"] = destination.upper()
    flights = inventory.call("GET", "/dated-flights", params=params)["items"]
    sale = _sale_rows(start - timedelta(days=1), end)
    sold = sales_by_flight(store_pnrs)
    dcs = _dcs()
    now = datetime.now(UTC)
    today = now.date().isoformat()
    rows = [_view(f, sale.get(f["id"]), sold.get(f["id"]), dcs.get(f"{f['flightNumber']}|{f['legs'][0]['origin']}"), now) for f in flights]
    days = (today, (now + timedelta(days=1)).date().isoformat())
    rows = [r | {"dcs": r["dcs"] if r["departDate"] in days else None} for r in rows if start.isoformat() <= r["departDate"] <= end.isoformat()]
    return {"from": start.isoformat(), "to": end.isoformat(), "generatedAt": now.isoformat().replace("+00:00", "Z"),
            "summary": summarize(rows, now), "flights": rows}


def summarize(rows: list[dict], now: datetime) -> dict:
    live = [r for r in rows if r["status"] != "cancelled"]
    seats = sum(r["capacity"] for r in live)
    booked = sum(r["booked"] for r in live)
    by_status = defaultdict(int)
    for r in rows:
        by_status[r["saleStatus"]] += 1
    soon = [r for r in live if r["phase"] == "UPCOMING" and datetime.fromisoformat(r["departUtc"].replace("Z", "+00:00")) - now <= timedelta(hours=24)]
    days: dict[str, dict] = {}
    for r in live:
        d = days.setdefault(r["departDate"], {"date": r["departDate"], "flights": 0, "capacity": 0, "booked": 0, "ticketed": 0, "unticketed": 0, "available": 0})
        d["flights"] += 1
        for k in ("capacity", "booked", "ticketed", "unticketed"):
            d[k] += r[k]
        d["available"] += max(r["available"], 0)
    routes: dict[str, dict] = {}
    for r in live:
        key = f"{r['origin']}-{r['destination']}"
        x = routes.setdefault(key, {"route": key, "flights": 0, "capacity": 0, "booked": 0})
        x["flights"] += 1
        x["capacity"] += r["capacity"]
        x["booked"] += r["booked"]
    for x in routes.values():
        x["loadFactorPct"] = round(100 * x["booked"] / x["capacity"], 1) if x["capacity"] else 0
    return {
        "flights": len(rows), "operating": len(live), "cancelled": len(rows) - len(live),
        "today": sum(1 for r in live if r["departDate"] == now.date().isoformat()),
        "departingIn24h": len(soon), "inAir": sum(1 for r in live if r["phase"] == "IN_AIR"),
        "capacity": seats, "booked": booked, "ticketed": sum(r["ticketed"] for r in live),
        "unticketed": sum(r["unticketed"] for r in live), "voided": sum(r["voided"] for r in live),
        "available": sum(max(r["available"], 0) for r in live), "overbooked": sum(1 for r in live if r["available"] < 0),
        "loadFactorPct": round(100 * booked / seats, 1) if seats else 0,
        "byStatus": dict(by_status), "locked": sum(1 for r in live if r["locked"]),
        "pendingTicketingFlights": sum(1 for r in live if r["unticketed"] > 0),
        "sales": {"pnrs": sum(r["sales"]["pnrs"] for r in rows), "passengers": sum(r["sales"]["passengers"] for r in rows),
                  "revenue": round(sum(r["sales"]["revenue"] for r in rows), 2)},
        "byDay": sorted(days.values(), key=lambda d: d["date"]),
        "routes": sorted(routes.values(), key=lambda x: -x["loadFactorPct"]),
    }


def detail(store_pnrs: list[dict], flight_id: str) -> dict:
    f = inventory.call("GET", f"/dated-flights/{flight_id}")
    day = date.fromisoformat(f["date"])
    sale = _sale_rows(day, day).get(flight_id)
    sold = sales_by_flight(store_pnrs).get(flight_id)
    now = datetime.now(UTC)
    view = _view(f, sale, sold, _dcs().get(f"{f['flightNumber']}|{f['legs'][0]['origin']}"), now)
    try:
        offer = inventory.call("GET", f"/dated-flights/{flight_id}/offer")
    except InventoryError:
        offer = {"cabins": [], "rbds": [], "template": None, "notes": []}
    names = inventory.rbd_names()
    rbds = (sale or {}).get("rbds") or offer.get("rbds") or []
    manifest = inventory.call("GET", f"/dated-flights/{flight_id}/pnrs")
    sales_pnrs = []
    for p in (sold or {}).get("pnrs", []):
        sales_pnrs.append({
            "id": p.get("id"), "pnr": p.get("pnr"), "status": p.get("status"), "passengers": [
                f"{x.get('lastName', '')}/{x.get('firstName', '')}".strip("/") for x in p.get("passengers") or []],
            "agencyId": p.get("agencyId"), "createdAt": p.get("createdAt"), "currency": p.get("currency") or "BDT",
            "amount": round(_pnr_flights(p).get(flight_id, 0), 2), "inventoryPnr": (p.get("inventorySync") or {}).get("inventoryPnr"),
            "ticketTimeLimit": (p.get("inventorySync") or {}).get("ticketTimeLimit"),
        })
    dcs_cfg = next((d for d in inventory.dcs_airports() if d.get("airportCode") == view["origin"]), None)
    dep = datetime.fromisoformat(view["departUtc"].replace("Z", "+00:00"))
    windows = None
    if dcs_cfg:
        at = lambda minutes: (dep - timedelta(minutes=minutes)).isoformat().replace("+00:00", "Z")  # noqa: E731
        windows = {"checkInOpens": at(dcs_cfg.get("startCheckinMin") or 0), "checkInCloses": at(dcs_cfg.get("endCheckinMin") or 0),
                   "boardingStarts": at(dcs_cfg.get("startBoardingMin") or 0), "boardingEnds": at(dcs_cfg.get("endBoardingMin") or 0)}
    return {
        **view,
        "offer": {"template": offer.get("template"), "notes": offer.get("notes") or [], "cabins": offer.get("cabins") or [],
                  "rbds": [r | {"label": names.get(r["rbdCode"], r["rbdCode"])} for r in rbds]},
        "manifest": manifest, "salesPnrs": sorted(sales_pnrs, key=lambda x: x.get("createdAt") or "", reverse=True),
        "windows": windows,
        "passengerTotals": {"pnrs": len(manifest), "passengers": sum(len(p["passengers"]) for p in manifest),
                            "ticketed": sum(1 for p in manifest for x in p["passengers"] if x.get("ticketNumber")),
                            "byChannel": _count(p.get("bookedBy") or "Other" for p in manifest)},
    }


def _count(values) -> dict[str, int]:
    out: dict[str, int] = defaultdict(int)
    for v in values:
        out[v] += 1
    return dict(sorted(out.items(), key=lambda kv: -kv[1]))
