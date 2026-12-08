"""PSS Sales API.

  /inventory/*   live data from the Inventory module (flights with seats per RBD, airports, RBDs), priced by Pricing
  /pricing/*     the Pricing module: itinerary quotes, exchange rates, reprice / refund / reissue quotes of a PNR
  /{collection}  the sales data (users, agencies, corporates, pnrs, customers, cashboxes, waitlist, ...),
                 served exactly like json-server did, so the frontend is unchanged
"""

import json
import logging
import threading
from contextlib import asynccontextmanager
from datetime import date, timedelta
from typing import Any

from fastapi import Body, FastAPI, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import booking_sync, flight_board, inventory, pricing
from app.config import get_settings
from app.inventory import InventoryError
from app.store import Store, query

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("sales")

settings = get_settings()
store = Store(settings.database)

# db.json's demo flights, fares and bookings on made-up flights. Flights now come from Inventory, so these
# start empty (set SALES_SEED_DEMO_DATA=true to copy them anyway). Users, agencies and customers are kept.
DEMO_COLLECTIONS = ("pnrs", "flights", "schedules", "fares", "routes", "airports", "airlines", "waitlist",
                    "messages", "cashboxData", "transfer_audits")


def reconcile_all() -> int:
    """Pick up what Inventory did to sold PNRs on its own (cancelled past the ticketing time limit, ticketed)."""
    changed = 0
    for pnr in store.all("pnrs"):
        if (new := booking_sync.reconcile(pnr)) is not None:
            store.replace("pnrs", pnr["id"], new)
            changed += 1
    return changed


def _reconciler(stop: threading.Event) -> None:
    while not stop.wait(settings.reconcile_seconds):
        try:
            reconcile_all()
        except Exception:
            log.exception("Reconciling PNRs with Inventory failed")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if store.is_empty() and settings.seed_file.exists():
        n = store.seed(settings.seed_file, skip=() if settings.seed_demo_data else DEMO_COLLECTIONS)
        log.warning("Empty database; copied %d records from %s", n, settings.seed_file)
    status = inventory.health()
    log.info("Inventory API %s: %s", status["url"], status["status"])
    status = pricing.health()
    log.info("Pricing API %s: %s", status["url"], status["status"])
    stop = threading.Event()
    if settings.sync_bookings and settings.reconcile_seconds > 0:
        threading.Thread(target=_reconciler, args=(stop,), daemon=True, name="reconcile").start()
    yield
    stop.set()


app = FastAPI(title="PSS Sales API", version="1.0.0", lifespan=lifespan, description=__doc__)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
                   allow_methods=["*"], allow_headers=["*"], expose_headers=["X-Total-Count"])


@app.exception_handler(InventoryError)
def inventory_error(_: Request, e: InventoryError):
    return JSONResponse({"message": e.message, "errors": e.errors, "source": "inventory"}, status_code=e.status)


@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok", "inventory": inventory.health(), "pricing": pricing.health()}


def _pax(adults: int, children: int, infants: int) -> dict[str, int]:
    return {"ADT": max(adults, 0), "CHD": max(children, 0), "INF": max(infants, 0)}


def _role_of(doc: dict) -> str | None:
    """The role of the user who made the PNR (users collection), for the sales channel."""
    if doc.get("createdByRole"):
        return str(doc["createdByRole"])
    user = store.get("users", str(doc.get("createdByUserId") or "")) if doc.get("createdByUserId") else None
    return (user or {}).get("role")


# ── Inventory ────────────────────────────────────────────────────────────────
@app.get("/inventory/health", tags=["Inventory"])
def inventory_health():
    return inventory.health()


@app.get("/inventory/airports", tags=["Inventory"])
def inventory_airports(served: bool = False):
    """Active operating airports with their City Pairs and scheduled routes (`served=true`: only airports an active schedule flies)."""
    return inventory.airport_list(served_only=served)


@app.get("/inventory/ancillaries", tags=["Inventory"])
def inventory_ancillaries(origin: str = "", destination: str = "", date_: str = Query("", alias="date"), time: str = "", passengerType: str = "",
                          currency: str = "BDT", channel: str = "BO", priced: bool = True):
    """Ancillary catalogue by category, for a sector (origin, destination, local departure date/time) and passenger type:
    each item says whether it can be sold (`bookable`) and why not (`reason`). Items come from Inventory; prices from
    Pricing `/ancillary-prices` (`priceSource: pricing`), else the catalogue price (`priceSource: catalogue`, `priceNote`)."""
    departure = inventory.departure_utc(origin, date_, time) if origin and date_ else None
    categories = inventory.ancillary_catalog(origin, destination, departure, passengerType)
    return pricing.price_catalog(categories, origin, destination, passengerType.upper(), channel.upper(), currency.upper()) if priced else categories


@app.get("/inventory/ssrs", tags=["Inventory"])
def inventory_ssrs(origin: str = "", destination: str = "", currency: str = "BDT", channel: str = "BO", priced: bool = True):
    """SSR codes with descriptions, grouped as in Inventory's SSR Management; each code with its Pricing price (`price`, `priced`)."""
    catalog = inventory.ssr_catalog()
    return pricing.price_ssrs(catalog, origin, destination, channel.upper(), currency.upper()) if priced else catalog


@app.post("/inventory/reconcile", tags=["Inventory"])
def inventory_reconcile():
    """Pull Inventory's changes to sold PNRs now (also runs every SALES_RECONCILE_SECONDS)."""
    return {"updated": reconcile_all()}


@app.get("/inventory/rbds", tags=["Inventory"])
def inventory_rbds():
    """Active RBDs: {code: name}."""
    return inventory.rbd_names()


@app.get("/inventory/flights", tags=["Inventory"])
def inventory_flights(origin: str, destination: str, date_: date = Query(alias="date"), connections: bool = True,
                      adults: int = Query(1, ge=0, le=9), children: int = Query(0, ge=0, le=9), infants: int = Query(0, ge=0, le=9),
                      channel: str = "BO", currency: str = "BDT", priced: bool = True):
    """Journeys for sale on a day: direct and 1-stop, each segment with its seats per RBD (NAVS codes like "B9").

    Priced by Pricing `/shop` for the passenger mix, channel (BO, WEB, AGENCY) and currency: `journey.prices[rbd]`
    (the RBD on every segment, one itinerary) and `segments[].rbds[].price` (that segment alone), each
    {adult, child, infant, taxPerPax, perPax, total, fareBasis, fallback, currency}; `journey.pricing` says whether
    the fares are indicative (`fallback`, `pricingUnavailable`: Pricing was down and DUMMY_V1 was used)."""
    journeys = inventory.search(origin, destination, date_.isoformat(), connections)
    return pricing.price_journeys(journeys, _pax(adults, children, infants), channel.upper(), currency.upper()) if priced else journeys


@app.get("/inventory/calendar", tags=["Inventory"])
def inventory_calendar(origin: str, destination: str, from_: date = Query(alias="from"), days: int = Query(7, ge=1, le=14),
                       adults: int = Query(1, ge=0, le=9), children: int = Query(0, ge=0, le=9), infants: int = Query(0, ge=0, le=9),
                       channel: str = "BO", currency: str = "BDT", priced: bool = True):
    """Per day: how many journeys there are, the most seats left on one of them and (`priced`) the lowest fare
    for the passenger mix (`lowestFare`, `currency`, `fallback`), from one Pricing `/shop` call."""
    out, all_journeys = [], []
    for n in range(days):
        d = date.fromordinal(from_.toordinal() + n).isoformat()
        js = inventory.search(origin, destination, d)
        all_journeys.append([j for j in js if j["status"] == "OPEN" and j["available"] > 0])
        out.append({"date": d, "flights": len(js), "maxAvailable": max((j["available"] for j in js), default=0)})
    if priced:
        pricing.price_journeys([j for js in all_journeys for j in js], _pax(adults, children, infants), channel.upper(), currency.upper())
        for row, js in zip(out, all_journeys, strict=True):
            fares = [(j["lowestPrice"], j["pricing"]) for j in js if j.get("lowestPrice") is not None]
            low = min(fares, key=lambda f: f[0]) if fares else None
            row |= {"lowestFare": low[0] if low else None, "currency": low[1]["currency"] if low else currency.upper(),
                    "fallback": bool(low and low[1]["fallback"]), "pricingUnavailable": bool(low and low[1]["pricingUnavailable"])}
    return out


# ── Pricing ─────────────────────────────────────────────────────────────────
@app.get("/pricing/health", tags=["Pricing"])
def pricing_health():
    return pricing.health()


@app.get("/pricing/exchange-rates", tags=["Pricing"])
def pricing_exchange_rates():
    """Pricing's exchange rates: {base: "BDT", rates: {USD: {rate (BDT per 1 unit), decimals, name}}, source: pricing | cache | unavailable}."""
    return pricing.exchange_rates()


@app.post("/pricing/quote", tags=["Pricing"])
def pricing_quote(body: dict[str, Any] = Body(...)):
    """Price a whole itinerary as one (round trip, multi-city), for the passenger screen's total.

    Body: {segments: [{origin|from, destination|to, departDate|date, depart|time, flightNumber, inventoryFlightId, rbd|class}],
    passengers: {adults, children, infants} or [{id, type, dob}], channel, currency}. Never fails for pricing: an
    indicative (DUMMY_V1) result with `fallback` and `pricingUnavailable` when Pricing can't answer."""
    q = pricing.quote_itinerary(body.get("segments") or [], body.get("passengers") or {"adults": 1}, str(body.get("channel") or "BO").upper(),
                                str(body.get("currency") or "BDT").upper())
    return pricing.quote_summary(q)


def _pnr_or_404(id_: str) -> dict | JSONResponse:
    doc = store.get("pnrs", id_) or next((p for p in store.all("pnrs") if p.get("pnr") == id_), None)
    return doc if doc is not None else _not_found()


@app.post("/pricing/pnrs/{id_}/reprice", tags=["Pricing"])
def pricing_reprice_pnr(id_: str):
    """Before payment: re-quote the PNR if it changed since it was priced (or was priced while Pricing was down),
    reprice it if the quote expired. Saves and returns {pnr, diff}."""
    doc = _pnr_or_404(id_)
    if isinstance(doc, JSONResponse):
        return doc
    if str(doc.get("status") or "").upper() in pricing.TICKETED:
        return {"pnr": doc, "diff": None}
    new, diff = pricing.ensure_fresh(json.loads(json.dumps(doc)), _role_of(doc))
    if diff is None:
        return {"pnr": doc, "diff": None}
    saved = _save("pnrs", doc["id"], doc, new)
    return saved if isinstance(saved, JSONResponse) else {"pnr": saved, "diff": diff}


@app.post("/pricing/pnrs/{id_}/refund-quote", tags=["Pricing"])
def pricing_refund_quote(id_: str, body: dict[str, Any] = Body(...)):
    """Refund amounts of coupons [{id, passengerIndex, segmentKey, route}] from Pricing `/refund-quote` (`available: false`
    with a `reason` when the engine can't be used; the cart then shows its indicative amount)."""
    doc = _pnr_or_404(id_)
    if isinstance(doc, JSONResponse):
        return doc
    return pricing.refund_quote(doc, body.get("coupons") or [], bool(body.get("void")))


@app.post("/pricing/pnrs/{id_}/reissue-quote", tags=["Pricing"])
def pricing_reissue_quote(id_: str, body: dict[str, Any] = Body(...)):
    """What changing to `segments` (the whole new PNR itinerary) costs, from Pricing `/reissue-quote`: totalToCollect,
    additional fare and taxes, penalty, residual."""
    doc = _pnr_or_404(id_)
    if isinstance(doc, JSONResponse):
        return doc
    return pricing.reissue_quote(doc, body.get("segments") or [])


# ── Flights module ──────────────────────────────────────────────────────────
@app.get("/flight-board", tags=["Flights"])
def flight_board_list(from_: date | None = Query(None, alias="from"), to: date | None = None, origin: str = "", destination: str = "", flightNumber: str = ""):
    """Every flight from Inventory in [from, to] (default today → +13 days, at most 92) with seats, sale status, check-in
    progress and what Sales sold on it, plus a summary (totals, by day, by route)."""
    start = from_ or date.today()
    return flight_board.board(store.all("pnrs"), start, to or start + timedelta(days=13), origin, destination, flightNumber)


@app.get("/flight-board/{flight_id}", tags=["Flights"])
def flight_board_detail(flight_id: str):
    """One flight: seats per cabin and RBD, the passenger list, Sales PNRs and revenue, check-in and boarding windows."""
    return flight_board.detail(store.all("pnrs"), flight_id.upper())


# ── Sales data (json-server compatible) ──────────────────────────────────────
@app.get("/db", tags=["Sales data"])
def export_all():
    return store.export()


def _not_found() -> JSONResponse:
    return JSONResponse({}, status_code=404)


@app.get("/{collection}", tags=["Sales data"])
def list_docs(collection: str, request: Request, response: Response):
    if not store.has(collection):
        return _not_found()
    rows, total = query(store.all(collection), list(request.query_params.multi_items()))
    response.headers["X-Total-Count"] = str(total)
    return rows


@app.get("/{collection}/{id_}", tags=["Sales data"])
def get_doc(collection: str, id_: str):
    doc = store.get(collection, id_)
    return doc if doc is not None else _not_found()


@app.post("/{collection}", status_code=201, tags=["Sales data"])
def create_doc(collection: str, doc: dict[str, Any] = Body(...)):
    if doc.get("id") not in (None, "") and store.get(collection, doc["id"]) is not None:
        return JSONResponse({"message": f"{collection} {doc['id']} already exists"}, status_code=409)
    if collection == "pnrs":
        # Every amount on the PNR comes from a Pricing quote (fareBreakdown, fareRules, totalAmount, currency).
        pricing.on_pnr_saved(None, doc, _role_of(doc))
    if collection == "pnrs" and settings.sync_bookings:
        try:
            doc["inventorySync"] = sync = booking_sync.on_create(doc)
        except booking_sync.SaleRefused as e:
            return JSONResponse({"message": e.message, "errors": e.errors, "source": "inventory"}, status_code=409)
        # Inventory kept its own ticketing time limit (RBDs Setup): show that one, so both modules agree.
        if sync.get("timeLimitSource") == "inventory" and sync.get("ticketTimeLimit") and sync.get("inventoryStatus") == "booked":
            doc["timeLimits"] = [booking_sync.inventory_time_limit_entry(sync["ticketTimeLimit"])]
    if collection == "pnrs":
        pricing.commit(doc)
    return store.insert(collection, doc)


def _save(collection: str, id_: str, old: dict, new: dict) -> dict | JSONResponse:
    new["id"] = old["id"]
    if collection == "pnrs":
        pricing.on_pnr_saved(old, new, _role_of(new))
    if collection == "pnrs" and settings.sync_bookings:
        synced_before = old.get("inventorySync")
        # The frontend doesn't know about inventorySync; keep ours unless the update sends one.
        new.setdefault("inventorySync", synced_before)
        try:
            sync = booking_sync.on_update(old, new)
        except booking_sync.SaleRefused as e:
            if old.get("inventorySync") is not synced_before:
                store.replace(collection, id_, old)  # the old seats were re-sold under a new Inventory PNR
            return JSONResponse({"message": e.message, "errors": e.errors, "source": "inventory"}, status_code=409)
        if sync is not None:
            new["inventorySync"] = sync
        if new["inventorySync"] is None:
            new.pop("inventorySync")
    if collection == "pnrs":
        pricing.commit(new)
    return store.replace(collection, id_, new)


@app.put("/{collection}/{id_}", tags=["Sales data"])
def replace_doc(collection: str, id_: str, doc: dict[str, Any] = Body(...)):
    old = store.get(collection, id_)
    return _save(collection, id_, old, doc) if old is not None else _not_found()


@app.patch("/{collection}/{id_}", tags=["Sales data"])
def patch_doc(collection: str, id_: str, changes: dict[str, Any] = Body(...)):
    old = store.get(collection, id_)
    return _save(collection, id_, old, old | changes) if old is not None else _not_found()


@app.delete("/{collection}/{id_}", tags=["Sales data"])
def delete_doc(collection: str, id_: str):
    return {} if store.delete(collection, id_) else _not_found()
