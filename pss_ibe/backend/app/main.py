"""US-Bangla booking engine (IBE) API.

The website's backend: it searches and prices through Sales (which asks Inventory and Pricing), books real
Sales PNRs on the WEB channel, takes the payment and tickets the PNR, and checks or enrols SkyStar members
in FFP. Every price the traveller pays is worked out here, never taken from the browser.

    GET  /ibe/api/v1/health
    GET  /ibe/api/v1/airports                      where we fly, with the destinations from each airport
    GET  /ibe/api/v1/operating-days                days a route flies (date picker)
    GET  /ibe/api/v1/flights                       priced flights for a day
    GET  /ibe/api/v1/lowest-fares                  lowest fare per day (date picker, fare calendar)
    GET  /ibe/api/v1/offers                        lowest fare per destination from an airport (home page)
    GET  /ibe/api/v1/extras                        price list for bags, sports equipment, carbon, stopover
    GET  /ibe/api/v1/seat-map                      seats of a flight with prices for a fare
    POST /ibe/api/v1/quote                         the full price of a trip as chosen
    POST /ibe/api/v1/bookings                      book (Sales PNR, on hold until paid)
    GET  /ibe/api/v1/bookings/{pnr}?lastName=      look up a booking
    POST /ibe/api/v1/bookings/{pnr}/payment        pay and ticket
    POST /ibe/api/v1/bookings/{pnr}/cancel         cancel an unpaid booking
    GET  /ibe/api/v1/members/verify                check a SkyStar number against a last name
    POST /ibe/api/v1/members/sign-in               SkyStar member sign-in for reward (miles) bookings
    GET  /ibe/api/v1/members/me                    the signed-in member and their miles balance

Reward bookings: a trip quoted or booked with "award": true has its fare paid in SkyStar Miles (each fare's
base price at the programme's mile value, from FFP settings) and its taxes, fees and extras in cash. The miles
are redeemed in FFP when the booking is paid, by the signed-in member.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import math
import re
import string
import secrets
import threading
import time
from collections import defaultdict, deque
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Any, Literal

from fastapi import APIRouter, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from app import demo, fares, store
from app.config import get_settings
from app.upstream import Upstream, ffp, inventory, sales

log = logging.getLogger("ibe")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

PREFIX = "/ibe/api/v1"
@asynccontextmanager
async def lifespan(_: FastAPI):
    _start()
    yield


app = FastAPI(lifespan=lifespan, title="US-Bangla booking engine API", version="1.0.0", docs_url=f"{PREFIX}/docs", openapi_url=f"{PREFIX}/openapi.json", redoc_url=None)
app.add_middleware(CORSMiddleware, allow_origins=get_settings().cors_origins, allow_methods=["GET", "POST"], allow_headers=["Content-Type", "Authorization"])
api = APIRouter(prefix=PREFIX)


@app.exception_handler(Upstream)
def upstream_error(_: Request, e: Upstream) -> JSONResponse:
    return JSONResponse(status_code=e.status, content={"message": e.message, "source": e.service})


@app.exception_handler(HTTPException)
def http_error(_: Request, e: HTTPException) -> JSONResponse:
    body = e.detail if isinstance(e.detail, dict) else {"message": str(e.detail)}
    return JSONResponse(status_code=e.status_code, content=body)


def refuse(status: int, message: str, **extra) -> None:
    raise HTTPException(status, {"message": message, **extra})


# ── small caches and a rate limit ──────────────────────────────────────────────
_cache: dict[str, tuple[float, Any]] = {}
_cache_lock = threading.Lock()


def cached(key: str, seconds: float, load):
    with _cache_lock:
        hit = _cache.get(key)
        if hit and time.time() - hit[0] < seconds:
            return hit[1]
    value = load()
    with _cache_lock:
        _cache[key] = (time.time(), value)
    return value


_hits: dict[str, deque] = defaultdict(deque)


def limit(request: Request) -> None:
    """Booking and payment calls per client address per minute."""
    who = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "?")).split(",")[0].strip()
    q, now = _hits[who], time.time()
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= get_settings().rate_limit:
        refuse(429, "Too many attempts. Please wait a minute and try again.")
    q.append(now)


# ── reference data ────────────────────────────────────────────────────────────
CODE = r"^[A-Z]{3}$"


@api.get("/health", tags=["Service"])
def health() -> dict:
    checks = {}
    for name, call in (("sales", lambda: sales("GET", "/health")), ("inventory", lambda: inventory("/health")), ("ffp", lambda: ffp("GET", "/health"))):
        try:
            call()
            checks[name] = "up"
        except Upstream as e:
            checks[name] = f"down: {e.message}"
    return {"status": "ok", "service": "ibe-api", "paymentMode": get_settings().payment_mode, "demoFlights": get_settings().demo_flights, "upstream": checks}


def _airports() -> list[dict]:
    rows = sales("GET", "/inventory/airports")
    out = [{"code": a["code"], "city": a.get("city") or a["code"], "name": string.capwords((a.get("name") or "").lower()), "country": a.get("country") or "",
            "domestic": (a.get("countryCode") or "") == "BD", "destinations": sorted(set(a.get("scheduledTo") or []))}
           for a in rows if a.get("served") and a.get("hasRoutes")]
    if get_settings().demo_flights:  # every airport of the website's network, each to every other (sample flights fill the gaps)
        real = {a["code"]: a for a in out}
        for code, (city, country, name) in demo.NETWORK.items():
            a = real.get(code) or {"code": code, "city": city, "name": name, "country": country, "domestic": code in demo.DOMESTIC, "destinations": []}
            a["city"], a["name"] = city, name
            a["destinations"] = sorted(set(a["destinations"]) | (set(demo.NETWORK) - {code}))
            real[code] = a
        out = list(real.values())
    return sorted(out, key=lambda a: (not a["domestic"], a["city"]))


@api.get("/airports", tags=["Reference"], summary="Airports we fly from, each with the airports it flies to")
def airports() -> list[dict]:
    return cached("airports", 600, _airports)


def _dated(start: date, end: date) -> list[dict]:
    return inventory("/dated-flights", **{"from": start.isoformat(), "to": end.isoformat(), "pageSize": 5000}).get("items", [])


@api.get("/operating-days", tags=["Reference"], summary="Days a route has a flight open for sale")
def operating_days(origin: str = Query(pattern=CODE), destination: str = Query(pattern=CODE),
                   start: date = Query(alias="from"), end: date = Query(alias="to")) -> dict:
    if end < start or (end - start).days > 400:
        refuse(400, "Choose a range of up to 400 days.")
    if get_settings().demo_flights:  # sample flights run every day where nobody flies yet
        first = max(start, date.today())
        return {"origin": origin, "destination": destination, "days": [(first + timedelta(days=i)).isoformat() for i in range((end - first).days + 1)]}
    items = cached(f"dated:{start}:{end}", 300, lambda: _dated(start, end))
    days = set()
    for it in items:
        legs = it.get("legs") or []
        if not legs or not it.get("salesOpen", True) or it.get("locked") or str(it.get("status", "")).lower() in ("cancelled", "canceled", "closed"):
            continue
        stops = [legs[0]["origin"]] + [leg["destination"] for leg in legs]
        if origin in stops and destination in stops and stops.index(origin) < stops.index(destination):
            days.add(it["date"])
    return {"origin": origin, "destination": destination, "days": sorted(days)}


# ── reward (miles) prices ─────────────────────────────────────────────────────
DEFAULT_MILE_VALUE = 0.85  # BDT a mile, used if FFP's settings can't be read


def _mile_value() -> float:
    """What one SkyStar Mile is worth in the selling currency, from the programme settings in FFP."""
    def load():
        try:
            v = float((ffp("GET", "/settings") or {}).get("mileValue") or 0)
        except (Upstream, TypeError, ValueError):
            v = 0
        return v if v > 0 else DEFAULT_MILE_VALUE
    return cached("mile-value", 600, load)


def award_miles(base: float, mile_value: float) -> int:
    """Miles for a fare: its base price (before taxes) at the mile value, rounded up to 500."""
    return 0 if base <= 0 else max(500, int(math.ceil(base / mile_value / 500) * 500))


def _with_miles(rows: list[dict], party: dict[str, int]) -> list[dict]:
    """Put the reward price beside every cash fare: miles per passenger type, for the party, and the lowest per cabin."""
    mv = _mile_value()
    for r in rows:
        for o in r["fares"].values():
            for k in ("adult", "child", "infant"):
                if o.get(k):
                    o[k]["miles"] = award_miles(o[k]["base"], mv)
            per = {"ADT": o["adult"]["miles"], "CHD": (o.get("child") or o["adult"])["miles"], "INF": (o.get("infant") or {"miles": 0})["miles"]}
            o["miles"] = sum(per[k] * party.get(k, 0) for k in per)
        r["miles"] = {c: min((o["adult"]["miles"] for f, o in r["fares"].items() if f.startswith("eco" if c == "economy" else "biz")), default=None)
                      for c in ("economy", "business")}
    return rows


# ── search ────────────────────────────────────────────────────────────────────
def _search(origin: str, destination: str, day: str, adults: int, children: int, infants: int) -> list[dict]:
    def load():
        raw = sales("GET", "/inventory/flights", params={"origin": origin, "destination": destination, "date": day, "adults": adults,
                                                          "children": children, "infants": infants, "channel": "WEB", "currency": get_settings().currency})
        party = fares.party_of(adults, children, infants)
        rows = [fares.journey(j, party) for j in raw or [] if j.get("segments")]
        if get_settings().demo_flights and not any(r["fares"] for r in rows):
            # Nothing on sale yet: the real flights with sample fares, or sample flights where nobody flies.
            rows = [demo.priced_real(r, party) for r in rows] if rows else demo.flights(origin, destination, day, party)
        return _with_miles(rows, party)
    return cached(f"search:{origin}:{destination}:{day}:{adults}:{children}:{infants}", 60, load)


def _party_ok(adults: int, children: int, infants: int) -> None:
    if adults < 1 or adults + children > 9 or infants > adults:
        refuse(400, "Book 1 to 9 passengers with at least one adult, and no more infants than adults.")


@api.get("/flights", tags=["Search"], summary="Priced flights on a day, with a fare for each fare family")
def flights(origin: str = Query(pattern=CODE), destination: str = Query(pattern=CODE), day: date = Query(alias="date"),
            adults: int = Query(1, ge=0, le=9), children: int = Query(0, ge=0, le=8), infants: int = Query(0, ge=0, le=9),
            cabin: Literal["economy", "business", ""] = "") -> dict:
    _party_ok(adults, children, infants)
    if origin == destination:
        refuse(400, "Choose different departure and arrival airports.")
    if day < date.today():
        refuse(400, "This date has passed. Please choose another.")
    rows = _search(origin, destination, day.isoformat(), adults, children, infants)
    if cabin:
        rows = [r for r in rows if r["base"][cabin] is not None]
    return {"origin": origin, "destination": destination, "date": day.isoformat(), "currency": get_settings().currency,
            "flights": sorted(rows, key=lambda r: (r["dep"] or "", r["mins"]))}


def _lowest(origin: str, destination: str, day: str, cabin: str, award: bool = False) -> float | None:
    try:
        rows = _search(origin, destination, day, 1, 0, 0)
    except Upstream:
        return None
    key = "miles" if award else "base"
    vals = [r[key][cabin] for r in rows if r[key].get(cabin) is not None]
    return min(vals) if vals else None


_pool = ThreadPoolExecutor(max_workers=6)


@api.get("/lowest-fares", tags=["Search"], summary="Lowest one-adult fare (taxes included, or in miles with award=true) for each day a route flies")
def lowest_fares(origin: str = Query(pattern=CODE), destination: str = Query(pattern=CODE),
                 start: date = Query(alias="from"), end: date = Query(alias="to"), cabin: Literal["economy", "business"] = "economy",
                 award: bool = False) -> dict:
    start = max(start, date.today())
    if end < start or (end - start).days > 45:
        refuse(400, "Ask for up to 45 days at a time.")
    days = [d for d in operating_days(origin, destination, start, end)["days"]]
    prices = dict(zip(days, _pool.map(lambda d: cached(f"low:{origin}:{destination}:{d}:{cabin}:{award}", 900, lambda: _lowest(origin, destination, d, cabin, award)), days)))
    return {"origin": origin, "destination": destination, "cabin": cabin, "currency": "MILES" if award else get_settings().currency,
            "fares": {d: p for d, p in prices.items() if p is not None}}


@api.get("/offers", tags=["Search"], summary="Lowest fares from an airport to each destination over the next weeks")
def offers(origin: str = Query("DAC", pattern=CODE), days: int = Query(21, ge=7, le=45)) -> dict:
    here = next((a for a in airports() if a["code"] == origin), None)
    if not here:
        refuse(404, f"We don't fly from {origin}.")

    def best(dest: str) -> dict:
        start = date.today() + timedelta(days=7)
        out = {"to": dest}
        open_days = operating_days(origin, dest, start, start + timedelta(days=days))["days"][:4]
        for cabin in ("economy", "business"):
            found = [(d, p) for d in open_days if (p := cached(f"low:{origin}:{dest}:{d}:{cabin}", 900, lambda d=d, c=cabin: _lowest(origin, dest, d, c))) is not None]
            out[cabin] = min(found, key=lambda x: x[1]) if found else None
        return {"to": dest, "date": (out["economy"] or out["business"] or (None,))[0],
                "economy": out["economy"][1] if out["economy"] else None, "business": out["business"][1] if out["business"] else None}

    rows = cached(f"offers:{origin}:{days}", 900, lambda: list(_pool.map(best, here["destinations"])))
    return {"origin": origin, "currency": get_settings().currency, "offers": [r for r in rows if r["economy"] or r["business"]]}


# ── extras and seats ──────────────────────────────────────────────────────────
def _catalogue(origin: str, destination: str, day: str) -> list[dict]:
    return cached(f"anc:{origin}:{destination}:{day}", 600, lambda: sales("GET", "/inventory/ancillaries", params={
        "origin": origin, "destination": destination, "date": day, "channel": "WEB"}) or [])


@api.get("/extras", tags=["Extras"], summary="Prices of the website's add-ons for a flight")
def extras(origin: str = Query(pattern=CODE), destination: str = Query(pattern=CODE), day: date = Query(alias="date")) -> dict:
    bags = fares.bag_prices(_catalogue(origin, destination, day.isoformat()))
    return {"currency": get_settings().currency,
            "bags": [{"kg": kg, "price": fares.bag_price(bags, kg)} for kg in (5, 10, 15, 20, 25, 30)],
            "sports": fares.SPORTS_PRICE, "co2PerTonne": fares.CO2_PRICE_PER_TONNE, "stopoverPerNight": fares.STOPOVER_PER_NIGHT,
            "seats": fares.SEAT_PRICE}


def _load_factor(flight_id: str) -> float:
    """Share of the cabin already sold, from Inventory's seats left."""
    try:
        it = cached(f"dfl:{flight_id}", 120, lambda: inventory(f"/dated-flights/{flight_id}"))
        cap = sum(int(c.get("capacity") or 0) for c in it.get("cabins") or []) or int(it.get("capacity") or 0)
        left = int(it.get("available") or 0)
        return max(0.0, min(0.85, 1 - left / cap)) if cap else 0.3
    except Upstream:
        return 0.3


@api.get("/seat-map", tags=["Extras"], summary="Seats of one flight, with the price on the chosen fare")
def seat_map(flight: str = Query(description="Inventory dated flight, e.g. BS101-2026-12-20"), aircraft: str = "",
             fare: str = Query("eco-light")) -> dict:
    if fare not in fares.FAMILIES:
        refuse(400, "Unknown fare.")
    return fares.seat_map(flight, aircraft, fares.CABIN_OF[fare], fare, store.taken_seats(flight), _load_factor(flight))


# ── quote ─────────────────────────────────────────────────────────────────────
class LegIn(BaseModel):
    origin: str = Field(pattern=CODE)
    destination: str = Field(pattern=CODE)
    date: date
    flightId: str
    fare: str

    @field_validator("fare")
    @classmethod
    def known(cls, v: str) -> str:
        if v not in fares.FAMILIES:
            raise ValueError("unknown fare family")
        return v


class PaxIn(BaseModel):
    type: Literal["Adult", "Child", "Infant"]
    title: str = Field(default="", max_length=10)
    first: str = Field(min_length=1, max_length=40)
    last: str = Field(min_length=1, max_length=40)
    dob: str = Field(default="", max_length=10)
    nationality: str = Field(default="", max_length=40)
    passport: str = Field(default="", max_length=20)
    ffp: str = Field(default="", max_length=12)

    @field_validator("first", "last")
    @classmethod
    def name(cls, v: str) -> str:
        v = v.strip()
        if not re.fullmatch(r"[A-Za-z][A-Za-z .'-]*", v):
            raise ValueError("use letters only, as in the passport")
        return v


class ContactIn(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    code: str = Field(default="+880", max_length=5)
    phone: str = Field(pattern=r"^[0-9 -]{6,15}$")
    join: bool = False


class MealIn(BaseModel):
    order: Literal["now", "none"] = "none"
    first: str | None = Field(default=None, max_length=20)
    second: str | None = Field(default=None, max_length=20)


class ExtrasIn(BaseModel):
    #: leg ("out"/"back") -> passenger index -> seat, e.g. {"out": {"0": "12A"}}
    seats: dict[Literal["out", "back"], dict[int, str]] = {}
    #: "out-0" -> extra kg (multiple of 5)
    bags: dict[str, int] = {}
    meals: dict[str, MealIn] = {}
    sports: int = Field(default=0, ge=0, le=9)
    wheelchair: list[int] = []
    carbon: bool = False


class TripIn(BaseModel):
    legs: list[LegIn] = Field(min_length=1, max_length=2)
    passengers: list[PaxIn] = Field(min_length=1, max_length=18)
    extras: ExtrasIn = ExtrasIn()
    stopover: int = Field(default=0, ge=0, le=7)
    promo: str = Field(default="", max_length=20)
    #: A reward booking: the fare is paid in SkyStar Miles, taxes, fees and extras in cash.
    award: bool = False


class BookingIn(TripIn):
    contact: ContactIn


def _promos() -> dict[str, float]:
    import os
    out = {}
    for part in os.getenv("IBE_PROMO_CODES", "WELCOME5=5,SKYSTAR10=10").split(","):
        if "=" in part:
            code, pct = part.split("=", 1)
            out[code.strip().upper()] = float(pct)
    return out


PTC = {"Adult": "ADT", "Child": "CHD", "Infant": "INF"}


def _itinerary_price(picked: list, passengers: list[PaxIn]) -> tuple[float, float, dict]:
    segments = [{"origin": s["from"], "destination": s["to"], "departDate": s["departDate"], "depart": s["dep"], "arriveDate": s["arriveDate"], "arrive": s["arr"],
                 "flightNumber": s["no"], "inventoryFlightId": s["inventoryFlightId"], "rbd": offer["rbd"]}
                for _, _, row, offer in picked for s in row["segments"]]
    pax = [{"id": f"P{i + 1}", "type": PTC[p.type], **({"dob": p.dob} if p.dob else {})} for i, p in enumerate(passengers)]
    key = "itin:" + repr((segments, pax))
    q = cached(key, 60, lambda: sales("POST", "/pricing/quote", json={"segments": segments, "passengers": pax, "channel": "WEB", "currency": get_settings().currency}))
    tot = q.get("totals") or {}
    if q.get("indicative") or not tot.get("grand"):
        refuse(503, "We can't confirm the price of this trip right now. Please try again in a few minutes.", code="PRICING")
    fare = float(tot.get("base") or 0) - float(tot.get("discounts") or 0)
    taxes = float(tot.get("surcharges") or 0) + float(tot.get("taxes") or 0) + float(tot.get("fees") or 0)
    return fare, taxes, {"quoteId": q.get("quoteId"), "grand": float(tot["grand"]), "journeyType": q.get("journeyType"), "ticketingTimeLimit": q.get("ticketingTimeLimit")}


def quote_trip(t: TripIn) -> dict:
    """Price a trip from fresh fares: the website shows this and the payment takes exactly this."""
    count = {k: sum(p.type == k for p in t.passengers) for k in ("Adult", "Child", "Infant")}
    _party_ok(count["Adult"], count["Child"], count["Infant"])
    keys = ["out", "back"][: len(t.legs)]
    picked = []
    for key, leg in zip(keys, t.legs):
        rows = _search(leg.origin, leg.destination, leg.date.isoformat(), count["Adult"], count["Child"], count["Infant"])
        row = next((r for r in rows if r["id"] == leg.flightId), None)
        offer = row and row["fares"].get(leg.fare)
        if not offer:
            refuse(409, f"The {fares.CABIN_OF[leg.fare]} fare you chose on {leg.flightId} ({leg.origin}-{leg.destination}, {leg.date}) is no longer available. Please choose again.",
                   code="FARE_GONE", leg=key)
        picked.append((key, leg, row, offer))

    legs_out = []
    for key, leg, row, offer in picked:
        per = {"Adult": offer["adult"], "Child": offer["child"] or offer["adult"], "Infant": offer["infant"] or {"base": 0, "taxes": 0, "total": 0}}
        legs_out.append({"leg": key, "flight": row, "fare": offer, "amount": sum(per[k]["total"] * n for k, n in count.items())})
    is_demo = any(row.get("demo") for _, _, row, _ in picked)
    if is_demo:  # a sample trip: priced from its sample fares, never sent to Sales
        fare = sum((offer["adult"] if p.type == "Adult" else offer["child"] if p.type == "Child" else offer["infant"])["base"] for _, _, _, offer in picked for p in t.passengers)
        taxes = sum((offer["adult"] if p.type == "Adult" else offer["child"] if p.type == "Child" else offer["infant"])["taxes"] for _, _, _, offer in picked for p in t.passengers)
        pricing_ref = {"demo": True}
    else:
        # The trip is priced as one by Sales (Pricing on the WEB channel): a round trip can cost less than two one-ways.
        fare, taxes, pricing_ref = _itinerary_price(picked, t.passengers)

    seated = [i for i, p in enumerate(t.passengers) if p.type != "Infant"]
    seat_total, seat_lines = 0.0, []
    for key, leg, row, offer in picked:
        chosen = t.extras.seats.get(key, {})
        if len(set(chosen.values())) != len(chosen):
            refuse(400, "Two passengers can't have the same seat.")
        for i, seat in chosen.items():
            if i not in seated:
                refuse(400, "Seats are for adults and children only.")
            for seg in row["segments"][:1]:  # seats are chosen on the first flight of a journey
                price = fares.seat_quote(seg["aircraft"] or row["aircraft"], fares.CABIN_OF[leg.fare], leg.fare, seat)
                if price is None:
                    refuse(400, f"Seat {seat} doesn't exist on this aircraft.")
                seat_total += price
                seat_lines.append({"leg": key, "passenger": i, "seat": seat, "flightId": seg["inventoryFlightId"], "price": price})

    bag_total, bag_lines = 0.0, []
    for k, kg in t.extras.bags.items():
        m = re.fullmatch(r"(out|back)-(\d+)", k)
        if not m or m.group(1) not in keys or int(m.group(2)) not in seated or kg < 0 or kg > 50 or kg % 5:
            refuse(400, "Extra baggage is bought in 5 kg steps, up to 50 kg per passenger and flight.")
        if kg:
            leg = t.legs[keys.index(m.group(1))]
            price = fares.bag_price(fares.bag_prices(_catalogue(leg.origin, leg.destination, leg.date.isoformat())), kg)
            bag_total += price
            bag_lines.append({"leg": m.group(1), "passenger": int(m.group(2)), "kg": kg, "price": price})

    people = count["Adult"] + count["Child"]
    co2 = round(sum(fares.co2_tonnes(row["mins"]) for _, _, row, _ in picked) * people, 2)
    carbon_cost = round(co2 * fares.CO2_PRICE_PER_TONNE)
    sports = t.extras.sports * fares.SPORTS_PRICE
    stopover = t.stopover * fares.STOPOVER_PER_NIGHT * max(1, math.ceil(people / 2))
    if t.award and t.promo.strip():
        refuse(400, "Promo codes can't be used on reward flights.", code="PROMO")
    pct = _promos().get(t.promo.strip().upper(), 0) if t.promo.strip() else 0
    if t.promo.strip() and not pct:
        refuse(400, "This promo code isn't valid.", code="PROMO")
    discount = round(fare * pct / 100)
    carbon = carbon_cost if t.extras.carbon else 0
    total = round(fare + taxes + seat_total + bag_total + sports + carbon + stopover - discount)
    award_total = 0
    if t.award:  # the fare is paid in miles: the cash total is taxes, fees and extras
        pax_offer = lambda offer, p: offer["adult"] if p.type == "Adult" else (offer["child"] or offer["adult"]) if p.type == "Child" else (offer["infant"] or {"miles": 0})  # noqa: E731
        award_total = sum(pax_offer(offer, p)["miles"] for _, _, _, offer in picked for p in t.passengers)
        total = round(total - fare)
    miles = 0 if t.award else sum(round(row["mins"] * 8 * {"eco-light": 50, "eco-essential": 100, "eco-flex": 125, "biz-essential": 150, "biz-flex": 200}[leg.fare] / 100)
                for _, leg, row, _ in picked) * people
    return {"currency": get_settings().currency, "legs": legs_out, "passengers": count,
            "fare": round(fare), "taxes": round(taxes), "seats": round(seat_total), "seatLines": seat_lines, "bags": round(bag_total), "bagLines": bag_lines,
            "sports": sports, "carbon": carbon, "co2": co2, "carbonCost": carbon_cost, "stopover": stopover, "promo": t.promo.strip().upper() or None,
            "discount": discount, "total": total, "pricing": pricing_ref, "demo": is_demo, "award": t.award, "miles": award_total,
            "mileValue": _mile_value() if t.award else None, "milesEarned": miles, "milesNeeded": round(total / 1.6 / 100) * 100}


@api.post("/quote", tags=["Booking"], summary="Full price of a trip as chosen, from current fares")
def quote(body: TripIn) -> dict:
    return quote_trip(body)


# ── members ───────────────────────────────────────────────────────────────────
def _member(number: str, last: str) -> dict | None:
    try:
        m = ffp("GET", f"/members/{number.strip().upper()}")
    except Upstream as e:
        if e.status == 404:
            return None
        raise
    if (m.get("last") or "").strip().lower() != last.strip().lower() or m.get("status") != "Active":
        return None
    return m


@api.get("/members/verify", tags=["Members"], summary="Check a SkyStar number belongs to the passenger")
def verify_member(number: str = Query(pattern=r"^[A-Za-z]{3}\d{3,8}$"), lastName: str = Query(min_length=1, max_length=40)) -> dict:
    m = _member(number, lastName)
    if not m:
        return {"valid": False, "message": "We couldn't match this SkyStar number to the last name."}
    return {"valid": True, "number": m["id"], "tier": m.get("tier"), "first": m.get("first")}


def _sign(number: str, exp: int) -> str:
    return hmac.new(get_settings().secret.encode(), f"{number}.{exp}".encode(), hashlib.sha256).hexdigest()[:40]


def _session(authorization: str) -> dict:
    """The signed-in SkyStar member, fresh from FFP (balance included), or 401."""
    token = authorization.removeprefix("Bearer ").strip()
    try:
        number, exp_s, sig = token.split(".")
        exp = int(exp_s)
    except ValueError:
        refuse(401, "Please sign in to SkyStar to book with miles.", code="SIGN_IN")
    if exp < time.time() or not hmac.compare_digest(sig, _sign(number, exp)):
        refuse(401, "Your SkyStar session has ended. Please sign in again.", code="SIGN_IN")
    try:
        m = ffp("GET", f"/members/{number}")
    except Upstream as e:
        if e.status == 404:
            refuse(401, "Please sign in to SkyStar again.", code="SIGN_IN")
        raise
    if m.get("status") != "Active":
        refuse(403, "This SkyStar account can't be used right now. Please contact us.", code="SIGN_IN")
    return m


def _profile(m: dict) -> dict:
    return {"number": m["id"], "first": m.get("first", ""), "last": m.get("last", ""), "tier": m.get("tier"), "miles": int(m.get("miles") or 0),
            "email": m.get("email", ""), "phone": m.get("phone", ""), "dob": m.get("dob", ""), "nationality": m.get("nationality", ""),
            "passport": m.get("passport", "")}


class SignInIn(BaseModel):
    number: str = Field(pattern=r"^[A-Za-z]{3}\d{3,8}$")
    lastName: str = Field(min_length=1, max_length=40)


@api.post("/members/sign-in", tags=["Members"], summary="Sign a SkyStar member in (number and last name) for reward bookings")
def member_sign_in(body: SignInIn, request: Request) -> dict:
    limit(request)
    m = _member(body.number, body.lastName)
    if not m:
        refuse(401, "We couldn't match this SkyStar number to the last name.", code="SIGN_IN")
    minutes = get_settings().member_session_minutes
    exp = int(time.time()) + minutes * 60
    return {"token": f"{m['id']}.{exp}.{_sign(m['id'], exp)}", "expiresInMinutes": minutes, "member": _profile(m)}


@api.get("/members/me", tags=["Members"], summary="The signed-in member and their miles balance")
def member_me(authorization: str = Header(default="")) -> dict:
    return {"member": _profile(_session(authorization))}


def _redeem(number: str, miles: int, item: str) -> dict:
    """Take the miles in FFP (a redemption on the member's account)."""
    try:
        res = ffp("POST", f"/members/{number}/redemptions", json={"item": item, "miles": miles})
    except Upstream as e:
        if e.status and e.status < 500:
            refuse(402, e.message, code="MILES")
        raise
    r = res.get("result") or {}
    return {"miles": miles, "milesRef": r.get("ref"), "milesBalance": r.get("balance"), "milesMember": number}


def _unredeem(number: str, ref: str | None) -> None:
    """Give the miles back when the cash part of a reward booking fails."""
    try:
        tx = next(t for t in ffp("GET", f"/members/{number}/transactions") if t.get("ref") == ref)
        ffp("POST", f"/transactions/{tx['id']}/reverse")
    except (Upstream, StopIteration):
        log.error("miles redemption %s for %s couldn't be reversed; reverse it in FFP", ref, number)


# ── bookings ──────────────────────────────────────────────────────────────────
LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _locator() -> str:
    for _ in range(20):
        code = "".join(secrets.choice(LETTERS) for _ in range(6))
        if not store.exists(code):
            return code
    raise RuntimeError("no free booking reference")


def _sales_pnr(pnr: str, b: BookingIn, q: dict) -> dict:
    adults = [i for i, p in enumerate(b.passengers) if p.type == "Adult"]
    pax = []
    for i, p in enumerate(b.passengers):
        row = {"firstName": p.first.upper(), "lastName": p.last.upper(), "type": p.type, "title": p.title.upper(), "dob": p.dob,
               "nationality": p.nationality, "passport": p.passport.upper(), "ffp": p.ffp.upper()}
        if p.type == "Infant":  # an infant travels on an adult's lap: the n-th infant with the n-th adult
            row["linkedAdultIndex"] = adults[sum(x.type == "Infant" for x in b.passengers[:i]) % len(adults)]
        pax.append(row)
    segments = []
    for leg in q["legs"]:
        for s in leg["flight"]["segments"]:
            segments.append({"id": f"SEG{len(segments) + 1}", "origin": s["from"], "destination": s["to"], "date": s["departDate"], "time": s["dep"],
                             "flightNumber": s["no"], "class": leg["fare"]["rbd"], "inventoryFlightId": s["inventoryFlightId"],
                             "arriveDate": s["arriveDate"], "arrive": s["arr"], "route": f"{s['from']}-{s['to']}"})
    first = q["legs"][0]["flight"]
    route = f"{first['from']}-{first['to']}" + (f"-{q['legs'][1]['flight']['to']}" if len(q["legs"]) > 1 else "")
    lead = b.passengers[0]
    ssrs = [{"id": f"ssr-wchr-{i}", "code": "WCHR", "segment": segments[0]["route"], "passenger": f"{b.passengers[i].first} {b.passengers[i].last} ({b.passengers[i].type})",
             "status": "HK", "remarks": "Requested on the website"} for i in b.extras.wheelchair if 0 <= i < len(b.passengers)]
    meals = [f"{k}: {', '.join(x for x in (m.first, m.second) if x)}" for k, m in b.extras.meals.items() if m.order == "now" and (m.first or m.second)]
    return {
        "pnr": pnr, "status": "BOOKED", "salesChannel": "WEB", "createdByRole": "WEB", "bookingSource": "Website",
        "passengers": pax, "route": route, "date": segments[0]["date"], "currency": q["currency"], "createdAt": store.now(),
        "segments": segments, "ssrs": ssrs,
        "contactInfo": {"name": f"{lead.first} {lead.last}".upper(), "mobile": f"{b.contact.code} {b.contact.phone}", "email": b.contact.email},
        "remarks": ["Booked on the website"] + ([f"Meal pre-order {x}" for x in meals]) + ([f"Promo {q['promo']}"] if q["promo"] else [])
                   + ([f"Reward booking: fare paid with {q['miles']:,} SkyStar Miles ({q.get('awardMember')})"] if q.get("award") else []),
    }


@api.post("/bookings", tags=["Booking"], status_code=201, summary="Book the trip: a Sales PNR held until it is paid")
def create_booking(body: BookingIn, request: Request, authorization: str = Header(default="")) -> dict:
    limit(request)
    q = quote_trip(body)
    if body.award:  # a reward booking: only for a signed-in member with the miles
        m = _session(authorization)
        if int(m.get("miles") or 0) < q["miles"]:
            refuse(402, f"This trip needs {q['miles']:,} miles and you have {int(m.get('miles') or 0):,}.", code="MILES")
        q = {**q, "awardMember": m["id"]}
    for p in body.passengers:
        if p.ffp and not _member(p.ffp, p.last):
            refuse(400, f"SkyStar number {p.ffp.upper()} doesn't match {p.first} {p.last}.", code="FFP")
    clash = store.seats_free([(x["flightId"], x["seat"]) for x in q["seatLines"]])
    if clash:
        refuse(409, f"Seat {', '.join(clash)} was just taken. Please choose another.", code="SEAT_TAKEN")
    pnr = _locator()
    if q.get("demo"):  # a sample trip: kept here only
        store.add(pnr, DEMO, body.passengers[0].last.upper(), body.contact.email.lower(), q, body.model_dump(mode="json"),
                  [(x["flightId"], x["seat"]) for x in q["seatLines"]])
        log.info("sample booking %s, %s %s", pnr, q["currency"], q["total"])
        return {"pnr": pnr, "status": "HELD", "quote": q, "timeLimit": None, "demo": True}
    doc = sales("POST", "/pnrs", json=_sales_pnr(pnr, body, q))
    # Sales prices the PNR itself on the WEB channel; its price must be ours, or something changed in between.
    tot = (doc.get("pricing") or {}).get("totals") or {}
    if tot.get("grand") is not None and abs(float(tot["grand"]) - (q["fare"] + q["taxes"])) > 1:
        # The fare changed in the moment between the quote and the booking: the PNR's price is the one that counts.
        log.warning("PNR %s: Sales priced %s, the quote said %s", pnr, tot["grand"], q["fare"] + q["taxes"])
        fare = round(float(tot.get("base") or 0) - float(tot.get("discounts") or 0))
        taxes = round(float(tot.get("surcharges") or 0) + float(tot.get("taxes") or 0) + float(tot.get("fees") or 0))
        pct = _promos().get(q["promo"] or "", 0)
        discount = round(fare * pct / 100)
        cash = round(q["total"] - q["taxes"] + taxes) if q.get("award") else round(q["total"] - q["fare"] - q["taxes"] + q["discount"] + fare + taxes - discount)
        q = {**q, "fare": fare, "taxes": taxes, "discount": discount, "total": cash, "priceChanged": True}
    flight_part = q["fare"] + q["taxes"] - q["discount"]
    try:
        store.add(pnr, str(doc["id"]), body.passengers[0].last.upper(), body.contact.email.lower(), q,
                  body.model_dump(mode="json"), [(x["flightId"], x["seat"]) for x in q["seatLines"]])
    except Exception:
        sales("DELETE", f"/pnrs/{doc['id']}")
        raise
    log.info("PNR %s booked (Sales %s), %s %s, flight part %s", pnr, doc["id"], q["currency"], q["total"], flight_part)
    return {"pnr": pnr, "status": "HELD", "quote": q, "timeLimit": ((doc.get("pricing") or {}).get("ticketingTimeLimit") or (doc.get("timeLimits") or {}))}


def _own(pnr: str, last: str) -> dict:
    rec = store.get(pnr)
    if not rec or rec["last_name"].lower() != last.strip().lower():
        refuse(404, "We can't find a booking with this reference and last name.")
    return rec


DEMO = "DEMO"  # sales_id of a sample booking


def _view(rec: dict) -> dict:
    doc: dict = {}
    if rec["sales_id"] != DEMO:
        try:
            doc = sales("GET", f"/pnrs/{rec['sales_id']}")
        except Upstream as e:
            if e.status != 404:
                raise
    et = doc.get("eticket") or {"ticketNumbers": (rec["payment"] or {}).get("tickets")}
    return {"pnr": rec["pnr"], "status": rec["status"], "createdAt": rec["created_at"], "quote": rec["quote"],
            "passengers": rec["request"]["passengers"], "legs": rec["request"]["legs"], "extras": rec["request"]["extras"],
            "contact": {"email": rec["email"]}, "tickets": et.get("ticketNumbers") or [],
            "payment": {k: v for k, v in (rec["payment"] or {}).items() if k in ("method", "reference", "amount", "currency", "paidAt", "miles", "milesRef", "milesBalance")} or None,
            "salesStatus": doc.get("status"), "inventoryStatus": (doc.get("inventorySync") or {}).get("inventoryStatus"), "demo": rec["sales_id"] == DEMO}


@api.get("/bookings/{pnr}", tags=["Booking"], summary="Look up a booking by reference and the lead passenger's last name")
def get_booking(pnr: str, lastName: str = Query(min_length=1, max_length=40)) -> dict:
    return _view(_own(pnr.upper(), lastName))


class PaymentIn(BaseModel):
    lastName: str = Field(min_length=1, max_length=40)
    method: Literal["card", "bkash", "nagad", "bank", "miles", "voucher"]
    amount: float = Field(gt=0, description="What the traveller saw; refused if it differs from the booking's price")
    #: Card details go to the gateway only and are never stored. Only the last four digits are kept.
    cardNumber: str = Field(default="", max_length=19)
    voucher: str = Field(default="", max_length=20)
    memberNumber: str = Field(default="", max_length=12)
    displayCurrency: str = Field(default="BDT", max_length=3)


WALLET_DISCOUNT = {"bkash": 200, "nagad": 200}


def _charge(p: PaymentIn, amount: float) -> dict:
    """The payment gateway. In "simulated" mode every payment is approved except test card 4000 0000 0000 0002."""
    mode = get_settings().payment_mode
    digits = re.sub(r"\D", "", p.cardNumber)
    if p.method == "card" and len(digits) < 12:
        refuse(400, "Please enter the card number.", code="PAYMENT")
    if p.method == "voucher" and len(p.voucher.strip()) < 6:
        refuse(400, "Please enter the voucher code.", code="PAYMENT")
    if mode != "simulated":
        refuse(503, "Online payment isn't connected yet. Please call 13605 to pay.", code="PAYMENT")
    if p.method == "card" and digits == "4000000000000002":
        refuse(402, "Your card was declined. Please try another card or payment method.", code="DECLINED")
    return {"method": p.method, "reference": "SIM-" + secrets.token_hex(5).upper(), "amount": amount, "currency": get_settings().currency,
            "paidAt": store.now(), "cardLast4": digits[-4:] if digits else None, "gateway": mode}


def _ticket(n: int) -> str:
    return "176" + "".join(secrets.choice("0123456789") for _ in range(10))


@api.post("/bookings/{pnr}/payment", tags=["Booking"], summary="Pay for a held booking and issue the tickets")
def pay(pnr: str, body: PaymentIn, request: Request, authorization: str = Header(default="")) -> dict:
    limit(request)
    rec = _own(pnr.upper(), body.lastName)
    if rec["status"] == "TICKETED":
        return {**_view(rec), "message": "This booking is already paid."}
    if rec["status"] != "HELD":
        refuse(409, "This booking was cancelled. Please book again.")
    q = rec["quote"]
    amount = q["total"] - WALLET_DISCOUNT.get(body.method, 0)
    if abs(body.amount - amount) > 1:
        refuse(409, f"The price is now {q['currency']} {amount:,.0f}. Please check it and pay again.", code="PRICE_CHANGED", amount=amount)
    member = None
    if q.get("award"):
        member = _session(authorization)
        if member["id"] != q.get("awardMember"):
            refuse(403, "Sign in as the SkyStar member who made this booking to pay with their miles.", code="SIGN_IN")
        if body.method == "miles":
            refuse(400, "The fare is paid in miles: choose how to pay the taxes and fees.", code="PAYMENT")
        if int(member.get("miles") or 0) < q["miles"]:
            refuse(402, f"This trip needs {q['miles']:,} miles and you have {int(member.get('miles') or 0):,}.", code="MILES")
    elif body.method == "miles":
        req = rec["request"]
        if not body.memberNumber or not _member(body.memberNumber, req["passengers"][0]["last"]):
            refuse(400, "Log in to SkyStar as the lead passenger to pay with miles.", code="PAYMENT")
    taken = None
    if member:  # miles first: if the cash part then fails, they are given back
        legs = rec["quote"]["legs"]
        route = f"{legs[0]['flight']['from']}-{legs[0]['flight']['to']}" + (f"-{legs[1]['flight']['to']}" if len(legs) > 1 else "")
        taken = _redeem(member["id"], q["miles"], f"Reward flight {rec['pnr']} {route}")
    try:
        paid = _charge(body, amount)
    except HTTPException:
        if taken:
            _unredeem(member["id"], taken["milesRef"])
        raise
    if taken:
        paid.update(taken)
    if rec["sales_id"] == DEMO:  # a sample booking: tickets issued here, nothing sent to Sales
        paid["tickets"] = [_ticket(i) for i in range(len(rec["request"]["passengers"]))]
        store.set_status(rec["pnr"], "TICKETED", paid)
        return {**_view(store.get(rec["pnr"])), "enrolled": _enrol(rec)}

    doc = sales("GET", f"/pnrs/{rec['sales_id']}")
    req = rec["request"]
    pax = doc.get("passengers") or []
    tickets = [_ticket(i) for i in range(len(pax))]
    coupons = []
    for s_i, seg in enumerate(doc.get("segments") or []):
        for p_i, p in enumerate(pax):
            coupons.append({"id": f"C-{p_i}-{s_i}-{tickets[p_i]}", "ticketNumber": tickets[p_i], "couponNumber": f"{secrets.randbelow(9000) + 1000}{s_i + 1}",
                            "passengerIndex": p_i, "passengerName": f"{p.get('firstName', '')} {p.get('lastName', '')}".strip(),
                            "passengerType": p.get("type"), "segmentKey": seg.get("id"), "route": seg.get("route") or f"{seg.get('origin')}-{seg.get('destination')}", "status": "OPEN"})
    anc, emd = [], []

    def add(kind: str, passenger: int | None, segment: str, amount_: float, **more):
        if amount_ <= 0 and kind != "Seat":
            return
        name = f"{pax[passenger]['firstName']} {pax[passenger]['lastName']}" if passenger is not None and passenger < len(pax) else "All passengers"
        aid = f"anc-web-{len(anc) + 1}-{pnr}"
        anc.append({"id": aid, "type": kind, "segment": segment, "quantity": 1, "unitPrice": amount_, "amount": amount_, "passenger": name,
                    "passengerIndex": passenger, "currency": q["currency"], "paymentMethod": body.method.upper(), "transactionId": paid["reference"],
                    "paidAt": paid["paidAt"], "bookingId": pnr, **more})
        if amount_ > 0:
            emd.append({"id": f"emd-web-{len(emd) + 1}-{pnr}", "code": "EMD" + "".join(secrets.choice("0123456789") for _ in range(6)), "status": "ISSUED",
                        "type": kind, "passenger": name, "passengerIndex": passenger, "segment": segment, "amount": amount_, "currency": q["currency"],
                        "paymentMethod": body.method.upper(), "transactionId": paid["reference"], "ancillaryId": aid, "bookingId": pnr,
                        "issuedOn": paid["paidAt"][:10]})

    route = {leg["leg"]: f"{leg['flight']['from']}-{leg['flight']['to']}" for leg in q["legs"]}
    for x in q["seatLines"]:
        add("Seat", x["passenger"], route[x["leg"]], x["price"], seat=x["seat"])
    for x in q["bagLines"]:
        add("Excess Baggage", x["passenger"], route[x["leg"]], x["price"], remarks=f"{x['kg']} kg")
    add("Sports Equipment", None, route["out"], q["sports"], remarks=f"{req['extras'].get('sports', 0)} item(s)")
    add("Carbon Offset", None, route["out"], q["carbon"], remarks=f"{q['co2']} t CO2")
    add("Dhaka Stopover", None, route["out"], q["stopover"], remarks=f"{req.get('stopover', 0)} night(s)")

    flight_amount = q["fare"] + q["taxes"] - q["discount"] - WALLET_DISCOUNT.get(body.method, 0)
    patch = {
        "status": "TICKETED",
        "eticket": {"ticketNumber": tickets[0] if tickets else None, "ticketNumbers": tickets, "status": "Issued", "issuedOn": paid["paidAt"][:10], "bookingId": pnr},
        "coupons": coupons,
        "payment": {"method": f"MILES + {body.method.upper()}" if taken else body.method.upper(), "issuedOn": paid["paidAt"][:10], "place": "Website",
                    "referenceNo": paid["reference"], "currency": q["currency"], "amountCollected": amount,
                    "totalFare": q["fare"] + q["taxes"] - WALLET_DISCOUNT.get(body.method, 0) if taken else flight_amount,
                    **({"miles": taken["miles"], "milesReference": taken["milesRef"], "ffpNumber": taken["milesMember"]} if taken else {})},
        "payments": ([{"method": "MILES", "miles": taken["miles"], "amount": q["fare"], "currency": q["currency"], "reference": taken["milesRef"],
                       "paidAt": paid["paidAt"], "channel": "WEB"}] if taken else [])
                    + [{"method": body.method.upper(), "amount": amount, "currency": q["currency"], "reference": paid["reference"], "paidAt": paid["paidAt"], "channel": "WEB"}],
        "ancillaries": (doc.get("ancillaries") or []) + anc,
        "emdRecords": (doc.get("emdRecords") or []) + emd,
    }
    try:
        sales("PATCH", f"/pnrs/{rec['sales_id']}", json=patch)
    except Upstream:
        # The money was taken but the ticket wasn't issued: keep the payment so it can be issued or refunded by an agent.
        store.set_status(rec["pnr"], "HELD", {**paid, "ticketing": "failed"})
        log.error("PNR %s paid (%s) but Sales didn't ticket it", rec["pnr"], paid["reference"])
        refuse(502, f"Your payment was received (reference {paid['reference']}) but the ticket couldn't be issued yet. Our team will issue it shortly; you don't need to pay again.")
    store.set_status(rec["pnr"], "TICKETED", paid)

    enrolled = _enrol(rec)
    out = _view(store.get(rec["pnr"]))
    return {**out, "enrolled": enrolled}


def _enrol(rec: dict):
    """Join SkyStar if the traveller asked to: the lead passenger becomes a member, and a Sales booking gets the number."""
    enrolled = None
    req = rec["request"]
    contact_join = (req.get("contact") or {}).get("join")
    lead = req["passengers"][0]
    if contact_join and not lead.get("ffp"):
        try:
            res = ffp("POST", "/members", json={"first": lead["first"], "last": lead["last"], "email": req["contact"]["email"],
                                                "phone": f"{req['contact'].get('code', '')} {req['contact'].get('phone', '')}".strip(),
                                                "dob": lead.get("dob", ""), "nationality": lead.get("nationality", ""), "passport": lead.get("passport", "")})
            enrolled = (res.get("result") or res).get("id")
        except Upstream as e:
            log.warning("PNR %s: SkyStar enrolment failed: %s", rec["pnr"], e.message)
            return {"error": e.message}
        if enrolled and rec["sales_id"] != DEMO:
            try:  # put the new number on the booking, so the trip earns miles once flown
                doc = sales("GET", f"/pnrs/{rec['sales_id']}")
                pax = [dict(p) for p in doc.get("passengers") or []]
                if pax:
                    pax[0]["ffp"] = enrolled
                    sales("PATCH", f"/pnrs/{rec['sales_id']}", json={"passengers": pax})
            except Upstream as e:
                log.warning("PNR %s: member %s created but not added to the booking: %s", rec["pnr"], enrolled, e.message)
    return enrolled


class CancelIn(BaseModel):
    lastName: str = Field(min_length=1, max_length=40)


@api.post("/bookings/{pnr}/cancel", tags=["Booking"], summary="Cancel an unpaid booking and release its seats")
def cancel(pnr: str, body: CancelIn) -> dict:
    rec = _own(pnr.upper(), body.lastName)
    if rec["status"] == "TICKETED":
        refuse(409, "This booking is paid. Please use Manage booking to request a refund.")
    if rec["status"] == "HELD":
        if rec["sales_id"] != DEMO:
            sales("PATCH", f"/pnrs/{rec['sales_id']}", json={"status": "CANCELLED"})
        store.set_status(rec["pnr"], "CANCELLED")
    return {"pnr": rec["pnr"], "status": "CANCELLED"}


def release_unpaid(minutes: int = 30) -> int:
    """Cancel bookings that were never paid, so their seats go back on sale. Run every few minutes."""
    before = (datetime.now(timezone.utc) - timedelta(minutes=minutes)).isoformat(timespec="seconds")
    n = 0
    for rec in store.stale_holds(before):
        if (rec.get("payment") or {}).get("ticketing") == "failed":
            continue  # paid: an agent issues the ticket
        try:
            if rec["sales_id"] != DEMO:
                sales("PATCH", f"/pnrs/{rec['sales_id']}", json={"status": "CANCELLED"})
            store.set_status(rec["pnr"], "CANCELLED")
            n += 1
        except Upstream as e:
            log.warning("couldn't release %s: %s", rec["pnr"], e.message)
    return n


def _sweeper() -> None:
    while True:
        time.sleep(300)
        try:
            if (n := release_unpaid()):
                log.info("released %s unpaid booking(s)", n)
        except Exception:  # noqa: BLE001 - keep the sweeper alive
            log.exception("release_unpaid failed")


def _start() -> None:
    store.db()
    import os
    if os.getenv("IBE_RELEASE_UNPAID", "true").lower() != "false":
        threading.Thread(target=_sweeper, daemon=True).start()
    # Fill the home page's offers in the background so the first visitor doesn't wait for them.
    threading.Thread(target=lambda: _quietly(lambda: offers("DAC", 21)), daemon=True).start()


def _quietly(fn) -> None:
    try:
        fn()
    except Exception as e:  # noqa: BLE001 - a warm-up failing is not an error
        log.info("warm-up skipped: %s", e)


app.include_router(api)
