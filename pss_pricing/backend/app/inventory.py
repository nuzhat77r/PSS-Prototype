"""The Inventory module, seen from Pricing (read only, never written).

Reads over HTTP from PRICING_INVENTORY_API_URL (default http://127.0.0.1:8080/api/v1), with a TTL cache:

| Data          | Endpoint                         | Fields used                                                        |
|---------------|----------------------------------|--------------------------------------------------------------------|
| Airports      | GET /operating-airports          | iataCode, city, countryCode, currency, gmtOffsetHours, summer*, lat/long |
| City pairs    | GET /city-pairs                  | origin, connection, destination, market, distanceKm, distanceMiles, mpm, tpm |
| RBDs          | GET /rbds                        | code, name, level, status, timeLimits (per-channel TTL bands)      |
| Dated flights | GET /dated-flights/{id}          | flightNumber, date, legs[{origin, destination, departureTime, arrivalTime, arrivalDayOffset}], aircraftType |
| Ancillaries   | GET /ancillaries, /reference/ssr-codes | code, status (ancillary price codes are validated against them) |
| Seat maps     | GET /seat-maps                   | id (seat-map prices are keyed and validated by it)                  |

A lookup that misses (an RBD, ancillary/SSR code, seat map or airport set up in Inventory a moment ago) asks again with
`fresh=True`, which re-reads Inventory unless the copy is under FRESH_MIN_SECONDS old, so new Inventory set-up is usable
in Pricing at once instead of after the cache expires.

When Inventory is unreachable the last good copy is used, else the bundled snapshot
(app/seed_data/inventory_snapshot.json, made from Inventory's pss.db by scripts/snapshot_inventory.py), and
Inventory is not retried for PRICING_INVENTORY_RETRY_SECONDS. Tests replace `get_inventory` with a fixture.
"""

import json
import logging
import math
import re
import threading
import time
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any

import httpx

from app.config import get_settings

log = logging.getLogger("pricing.inventory")
SNAPSHOT = Path(__file__).resolve().parent / "seed_data" / "inventory_snapshot.json"
KM_TO_MILES = 0.621371

# Coordinates for airports whose Inventory record has none (same table as the Sales adapter).
KNOWN_COORDS = {
    "DAC": (23.843, 90.398), "CGP": (22.249, 91.813), "CXB": (21.452, 91.964), "ZYL": (24.963, 91.867), "JSR": (23.184, 89.161),
    "SPD": (25.759, 88.909), "RJH": (24.437, 88.617), "BZL": (22.801, 90.301), "IRD": (24.153, 89.049),
    "DOH": (25.273, 51.608), "DXB": (25.253, 55.364), "AUH": (24.433, 54.651), "MCT": (23.593, 58.284), "JED": (21.680, 39.157),
    "MED": (24.553, 39.705), "RUH": (24.958, 46.699), "KWI": (29.227, 47.969), "BAH": (26.271, 50.634), "KUL": (2.746, 101.710),
    "SIN": (1.364, 103.991), "BKK": (13.690, 100.750), "CCU": (22.655, 88.447), "DEL": (28.556, 77.100), "BOM": (19.089, 72.868),
    "MAA": (12.990, 80.169), "KTM": (27.697, 85.359), "CMB": (7.180, 79.884), "PBH": (27.403, 89.425), "CAN": (23.392, 113.299),
    "HKG": (22.308, 113.918), "LHR": (51.470, -0.454), "SYD": (-33.946, 151.177), "KMG": (25.102, 102.929),
}
#: When nothing is known about a sector: a typical sector of its market (as the Sales adapter does).
DEFAULT_KM = {False: 300.0, True: 3000.0}


def _coord(text: Any) -> float | None:
    """'N 23° 50' 34"' → 23.84 (south and west negative)."""
    m = re.match(r"\s*([NSEW])\s*(\d+)\D+(\d+)\D+(\d+(?:\.\d+)?)", str(text or ""))
    if not m:
        return None
    v = int(m[2]) + int(m[3]) / 60 + float(m[4]) / 3600
    return -v if m[1] in "SW" else v


#: A missed lookup re-reads Inventory, but not more often than this (seconds).
FRESH_MIN_SECONDS = 5


class Reference:
    """An immutable view of Inventory reference data with the lookups the engine needs (fast, in memory)."""

    def __init__(self, data: dict, source: str) -> None:
        self.source = source
        self.airports: dict[str, dict] = {a["iataCode"]: a for a in data.get("airports", [])}
        self.city_pairs: list[dict] = [c for c in data.get("cityPairs", []) if c.get("status", "active") == "active"]
        self.rbds: dict[str, dict] = {r["code"]: r for r in data.get("rbds", [])}
        self.ancillary_codes: set[str] = {a["code"] for a in data.get("ancillaries", [])}
        self.ssr_codes: set[str] = {s["code"] for s in data.get("ssrCodes", [])}
        self._direct: dict[frozenset, dict] = {}
        self._any: dict[frozenset, dict] = {}
        for c in self.city_pairs:
            key = frozenset((c["origin"], c["destination"]))
            if not c.get("connection"):
                self._direct.setdefault(key, c)
            self._any.setdefault(key, c)
        self._km: dict[tuple[str, str], float] = {}
        self._country_ccy: dict[str, str] = {}
        for a in self.airports.values():
            if a.get("countryCode") and a.get("currency"):
                self._country_ccy.setdefault(a["countryCode"], a["currency"])

    def airport(self, code: str) -> dict | None:
        return self.airports.get(code)

    def country(self, code: str) -> str:
        a = self.airports.get(code)
        return (a.get("countryCode") or "") if a else ""

    def city(self, code: str) -> str:
        return code  # airport-level comparison; multi-airport cities are not configured

    def currency_of_country(self, country: str) -> str | None:
        return self._country_ccy.get(country)

    def city_pair(self, o: str, d: str) -> dict | None:
        key = frozenset((o, d))
        return self._direct.get(key) or self._any.get(key)

    def is_international(self, o: str, d: str) -> bool:
        p = self.city_pair(o, d)
        if p and p.get("market") in ("Domestic", "International"):
            return p["market"] == "International"
        return self.country(o) != self.country(d)

    def _latlon(self, code: str) -> tuple[float, float] | None:
        a = self.airports.get(code) or {}
        la, lo = _coord(a.get("latitude")), _coord(a.get("longitude"))
        return (la, lo) if la is not None and lo is not None else KNOWN_COORDS.get(code)

    def distance_km(self, o: str, d: str) -> float:
        """From City Pairs when defined (a direct pair first), else great-circle, else a typical sector of its market."""
        key = (o, d)
        if key in self._km:
            return self._km[key]
        p = self.city_pair(o, d)
        if p and p.get("distanceKm"):
            km = float(p["distanceKm"])
        else:
            a, b = self._latlon(o), self._latlon(d)
            if a and b:
                la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
                h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
                km = round(2 * 6371 * math.asin(math.sqrt(h)))
            else:
                km = DEFAULT_KM[self.country(o) != self.country(d) or not self.country(o)]
        self._km[key] = self._km[(d, o)] = km
        return km

    def tpm(self, o: str, d: str) -> float:
        p = self.city_pair(o, d)
        if p and not p.get("connection"):
            if p.get("tpm"):
                return float(p["tpm"])
            if p.get("distanceMiles"):
                return float(p["distanceMiles"])
        return self.distance_km(o, d) * KM_TO_MILES

    def mpm(self, o: str, d: str) -> float | None:
        p = self.city_pair(o, d)
        return float(p["mpm"]) if p and p.get("mpm") else None

    def utc_offset(self, code: str, day: date) -> timedelta:
        a = self.airports.get(code)
        if a is None:
            return timedelta(hours=6)  # the airline's home zone (Asia/Dhaka) when the airport is unknown
        hours = a.get("gmtOffsetHours") or 0
        if a.get("summerStart") and a.get("summerEnd") and a["summerStart"] <= day.isoformat() <= a["summerEnd"]:
            hours += a.get("summerTimeHours") or 0
        return timedelta(hours=hours)

    def rbd(self, letter: str) -> dict | None:
        return self.rbds.get(letter)


class InventoryUnavailable(Exception):
    pass


class InventoryClient:
    """HTTP adapter with a TTL cache and an offline fallback."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._ref: Reference | None = None
        self._ref_at = 0.0
        self._down_until = 0.0
        self._last_error: str | None = None
        self._flights: dict[str, tuple[float, dict | None]] = {}

    # -- transport --
    def _get(self, path: str, **params) -> Any:
        s = get_settings()
        if time.monotonic() < self._down_until:
            raise InventoryUnavailable(self._last_error or "Inventory unreachable")
        try:
            with httpx.Client(base_url=s.inventory_api_url.rstrip("/"), timeout=s.inventory_timeout_seconds, headers={"X-User": "PSS Pricing"}) as c:
                r = c.get(path, params=params)
        except httpx.HTTPError as exc:
            self._down_until = time.monotonic() + s.inventory_retry_seconds
            self._last_error = f"Inventory API unreachable ({s.inventory_api_url}): {type(exc).__name__}"
            raise InventoryUnavailable(self._last_error) from None
        if r.status_code == 404:
            return None
        if r.status_code >= 400:
            raise InventoryUnavailable(f"Inventory returned {r.status_code} for {path}")
        return r.json()

    @property
    def reachable(self) -> bool:
        try:
            self._get("/health")
            return True
        except InventoryUnavailable:
            return False

    def health(self) -> dict:
        ok = self.reachable
        ref = self.reference()
        return {"status": "ok" if ok else "down", "url": get_settings().inventory_api_url, "referenceSource": ref.source,
                **({} if ok else {"message": self._last_error})}

    # -- reference data --
    def reference(self, fresh: bool = False) -> Reference:
        """The cached reference data; `fresh` re-reads Inventory unless the copy is under FRESH_MIN_SECONDS old."""
        s = get_settings()
        max_age = min(FRESH_MIN_SECONDS, s.inventory_cache_seconds) if fresh else s.inventory_cache_seconds
        with self._lock:
            if self._ref is not None and time.monotonic() - self._ref_at < max_age:
                return self._ref
            try:
                data = {
                    "airports": self._get("/operating-airports", pageSize=1000)["items"],
                    "cityPairs": self._get("/city-pairs", pageSize=1000)["items"],
                    "rbds": self._get("/rbds", pageSize=1000)["items"],
                }
                try:
                    data["ancillaries"] = self._get("/ancillaries", pageSize=1000)["items"]
                    data["ssrCodes"] = self._get("/reference/ssr-codes") or []
                except (InventoryUnavailable, KeyError, TypeError):
                    snap = load_snapshot()
                    data["ancillaries"], data["ssrCodes"] = snap.get("ancillaries", []), snap.get("ssrCodes", [])
                self._ref, self._ref_at = Reference(data, "inventory"), time.monotonic()
            except (InventoryUnavailable, KeyError, TypeError) as e:
                if self._ref is None or self._ref.source == "snapshot":
                    log.warning("Using the bundled Inventory snapshot: %s", e)
                    self._ref = Reference(load_snapshot(), "snapshot")
                # keep the last good copy (or the snapshot) until the retry window passes
                self._ref_at = time.monotonic() - s.inventory_cache_seconds + s.inventory_retry_seconds
            return self._ref

    def rbd_status(self, letter: str) -> tuple[str | None, bool]:
        """(status of the RBD in Inventory or None if unknown, whether Inventory itself answered)."""
        ref = self.reference()
        r = ref.rbd(letter)
        if (r is None or r["status"] != "active") and ref.source == "inventory":
            ref = self.reference(fresh=True)
            r = ref.rbd(letter)
        return (r["status"] if r else None), ref.source == "inventory"

    def seat_maps(self, fresh: bool = False) -> list[dict] | None:
        """Inventory seat maps (GET /seat-maps: id, name, aircraftCode, decks…), cached like the reference data; None when unreachable."""
        hit = getattr(self, "_seat_maps", None)
        s = get_settings()
        if hit and time.monotonic() - hit[0] < (min(FRESH_MIN_SECONDS, s.inventory_cache_seconds) if fresh else s.inventory_cache_seconds):
            return hit[1]
        try:
            items = (self._get("/seat-maps", pageSize=1000) or {}).get("items")
        except (InventoryUnavailable, AttributeError):
            return hit[1] if hit else None
        if not isinstance(items, list):
            return hit[1] if hit else None
        self._seat_maps = (time.monotonic(), items)
        return items

    def seat_map_ids(self, fresh: bool = False) -> set[int] | None:
        maps = self.seat_maps(fresh)
        return None if maps is None else {int(m["id"]) for m in maps if "id" in m}

    def flights_between(self, start: date, end: date) -> list[dict] | None:
        """Inventory's dated flights with their sale status (GET /availability: [{flight: {id, flightNumber, date, legs, available,
        salesOpen, locked}, status}]) from `start` to `end`, cached for a minute; None when Inventory is unreachable."""
        key = f"between:{start}:{end}"
        hit = self._flights.get(key)
        if hit and time.monotonic() - hit[0] < 60:
            return hit[1]
        items: list[dict] = []
        day = start
        while day <= end:  # Inventory answers at most 31 days per request
            last = min(end, day + timedelta(days=30))
            try:
                part = (self._get("/availability", **{"from": day.isoformat(), "to": last.isoformat(), "pageSize": 1000}) or {}).get("items")
            except (InventoryUnavailable, AttributeError):
                return None
            if not isinstance(part, list):
                return None
            items += part
            day = last + timedelta(days=1)
        self._flights[key] = (time.monotonic(), items)
        return items

    def dated_flight(self, code: str) -> dict | None:
        hit = self._flights.get(code)
        if hit and time.monotonic() - hit[0] < 60:
            return hit[1]
        try:
            v = self._get(f"/dated-flights/{code}")
        except InventoryUnavailable:
            return None
        self._flights[code] = (time.monotonic(), v)
        return v


@lru_cache
def load_snapshot() -> dict:
    return json.loads(SNAPSHOT.read_text(encoding="utf-8")) if SNAPSHOT.exists() else {}


_client = InventoryClient()


def get_inventory() -> InventoryClient:
    """The Inventory adapter in use (tests swap it with `set_inventory(StaticInventory(...))`)."""
    return _client


def set_inventory(client: InventoryClient) -> InventoryClient:
    global _client
    previous, _client = _client, client
    return previous


class StaticInventory(InventoryClient):
    """A fixed dataset in the snapshot's shape, never calling HTTP (tests, offline tools)."""

    def __init__(self, data: dict, flights: dict[str, dict] | None = None, reachable: bool = True) -> None:
        super().__init__()
        self._static = Reference(data, "inventory" if reachable else "snapshot")
        self._static_flights = flights or {}
        self._static_seat_maps: list[dict] = data.get("seatMaps", [])
        self._reachable = reachable

    @property
    def reachable(self) -> bool:
        return self._reachable

    def health(self) -> dict:
        return {"status": "ok" if self._reachable else "down", "url": "fixture", "referenceSource": self._static.source}

    def reference(self, fresh: bool = False) -> Reference:
        return self._static

    def dated_flight(self, code: str) -> dict | None:
        return self._static_flights.get(code)

    def flights_between(self, start: date, end: date) -> list[dict] | None:
        if not self._reachable:
            return None
        return [{"flight": {"id": k, **f, "available": f.get("available", 100), "salesOpen": f.get("salesOpen", True), "locked": False}, "status": f.get("status", "OPEN")}
                for k, f in self._static_flights.items() if start.isoformat() <= str(f.get("date", "")) <= end.isoformat()]

    def seat_maps(self, fresh: bool = False) -> list[dict] | None:
        return self._static_seat_maps if self._reachable else None
