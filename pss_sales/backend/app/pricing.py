"""The Pricing module, seen from Sales: every amount Sales shows or stores comes from the Pricing API.

Pricing (SALES_PRICING_API_URL, default http://127.0.0.1:8081/api/v1) owns fares, taxes, surcharges, penalties,
ancillary prices and exchange rates. Sales calls it

  - on search: `POST /shop` for every journey and RBD with seats (`price_journeys`),
  - for a round trip / multi-city once both directions are chosen: `POST /quote` (`quote_itinerary`),
  - on PNR create and change: `POST /quote` with the real passengers (`price_pnr`),
  - on ticketing: `POST /reprice` when the quote expired, then `POST /transactions` ISSUE (`on_pnr_saved`),
  - from the cart: `POST /refund-quote`, `POST /reissue-quote`, then `POST /transactions` REFUND / REISSUE,
  - `GET /ancillary-prices` and `GET /exchange-rates`.

Nothing here raises to the caller for a Pricing outage: search and booking fall back to the old Sales formula
(DUMMY_V1, computed here) and the result is marked `fallback` + `pricingUnavailable`, which the screens show as an
"Indicative fare". Mirrors app/inventory.py (httpx, short caches).
"""

import copy
import logging
import math
import re
import time
from datetime import UTC, date, datetime
from typing import Any

import httpx

from app.config import get_settings

log = logging.getLogger("sales.pricing")

PAX_TYPE = {"adult": "ADT", "adt": "ADT", "child": "CHD", "chd": "CHD", "infant": "INF", "inf": "INF"}
DEAD_SEGMENT = {"XX", "HX", "UN", "UC", "NO", "CANCELLED"}
FLOWN_SEGMENT = re.compile(r"flown|checked.?in|boarded", re.I)
TICKETED = {"TICKETED", "ISSUED"}
MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
UNAVAILABLE_NOTE = "Pricing is unavailable: indicative fare (DUMMY_V1), confirmed when Pricing is back"

_cache: dict[str, tuple[float, Any]] = {}
_down_until = 0.0  # after a connection failure, don't wait on Pricing again for a few seconds
DOWN_SECONDS = 10


class PricingError(Exception):
    def __init__(self, status: int, message: str, code: str | None = None, errors: dict | None = None, body: dict | None = None):
        super().__init__(message)
        self.status, self.message, self.code, self.errors, self.body = status, message, code, errors or {}, body or {}

    @property
    def unavailable(self) -> bool:
        return self.status == 503


def _client() -> httpx.Client:
    s = get_settings()
    return httpx.Client(base_url=s.pricing_api_url.rstrip("/"), timeout=s.pricing_timeout_seconds, headers={"X-User": "PSS Sales"})


def call(method: str, path: str, user: str | None = None, **kwargs) -> Any:
    global _down_until
    url = get_settings().pricing_api_url
    if time.monotonic() < _down_until:
        raise PricingError(503, f"Pricing API unreachable ({url})")
    headers = {"X-User": user} if user else {}
    try:
        with _client() as c:
            r = c.request(method, path, headers=headers, **kwargs)
    except httpx.HTTPError as exc:
        _down_until = time.monotonic() + DOWN_SECONDS
        raise PricingError(503, f"Pricing API unreachable ({url}): {exc}") from None
    if r.status_code >= 400:
        body = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
        raise PricingError(r.status_code, body.get("message") or r.text[:200], body.get("code"), body.get("errors"), body)
    return r.json() if r.content else None


def _cached(key: str, load, seconds: float) -> Any:
    hit = _cache.get(key)
    if hit and time.monotonic() - hit[0] < seconds:
        return hit[1]
    value = load()
    _cache[key] = (time.monotonic(), value)
    return value


def health() -> dict:
    url = get_settings().pricing_api_url
    try:
        h = call("GET", "/health")
        return {"status": "ok", "url": url, "pricingDataVersion": h.get("pricingDataVersion"), "inventory": (h.get("inventory") or {}).get("status")}
    except PricingError as e:
        return {"status": "down", "url": url, "message": e.message}


def data_version() -> int | None:
    """Pricing's pricingDataVersion (bumped by every master-data change), checked at most every 5 s."""
    try:
        return _cached("version", lambda: call("GET", "/health").get("pricingDataVersion"), 5)
    except PricingError:
        return None


def now_iso() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def _parse_dt(raw: Any) -> datetime | None:
    try:
        t = datetime.fromisoformat(str(raw or "").strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=UTC)


def _iso_day(raw: Any) -> str | None:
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


def _hhmm(raw: Any) -> str | None:
    m = re.match(r"^\s*([01]\d|2[0-3]):([0-5]\d)", str(raw or ""))
    return f"{m[1]}:{m[2]}" if m else None


def _num(v: Any) -> float:
    try:
        return float(re.sub(r"[^\d.\-]", "", str(v))) if v not in (None, "") else 0.0
    except ValueError:
        return 0.0


# ── exchange rates ──────────────────────────────────────────────────────────
def exchange_rates() -> dict:
    """{base: BDT, rates: {code: {rate (BDT per 1 unit), decimals, name}}, source}. The last rates Pricing gave are kept
    for an outage; with none, only BDT is known (amounts then stay in BDT)."""
    try:
        def load():
            items = call("GET", "/exchange-rates", params={"pageSize": 500})["items"]
            return {i["code"]: {"rate": i["rate"], "decimals": i.get("decimals", 2), "name": i.get("name") or i["code"]} for i in items if i.get("status") == "ACTIVE"}
        rates = _cached("rates", load, 300)
        _cache["rates-last"] = (time.monotonic(), rates)
        return {"base": "BDT", "rates": rates, "source": "pricing"}
    except PricingError as e:
        last = _cache.get("rates-last")
        if last:
            return {"base": "BDT", "rates": last[1], "source": "cache", "message": f"Pricing unavailable, last known rates: {e.message}"}
        return {"base": "BDT", "rates": {"BDT": {"rate": 1.0, "decimals": 0, "name": "Bangladeshi Taka"}}, "source": "unavailable", "message": e.message}


def _decimals(ccy: str, rates: dict) -> int:
    return int((rates.get(ccy) or {}).get("decimals", 0 if ccy == "BDT" else 2))


def convert(amount: float, src: str, dst: str, rates: dict | None = None) -> float | None:
    """Through BDT (rates are BDT per 1 unit). None when a rate is unknown."""
    if src == dst:
        return amount
    rates = rates if rates is not None else exchange_rates()["rates"]
    a, b = (rates.get(src) or {}).get("rate"), (rates.get(dst) or {}).get("rate")
    if not a or not b:
        return None
    return round(amount * a / b, _decimals(dst, rates))


def bdt_rate(ccy: str) -> float | None:
    return 1.0 if ccy == "BDT" else (exchange_rates()["rates"].get(ccy) or {}).get("rate")


def money_text(amount: float, ccy: str) -> str:
    """The PNR's totalAmount, as the screens wrote it ("12,265" / "143.43")."""
    d = 0 if ccy in ("BDT", "INR", "NPR", "LKR") else 2
    return f"{amount:,.{d}f}"


# ── DUMMY_V1: the old Sales formula (utils/routePricing.js), used when Pricing can't answer ─────────────────
DUMMY_TIERS = [(500, 2800), (1500, 9500), (2600, 13500), (4200, 19000), (math.inf, 42000)]
# First entry per letter of routePricing.js RBD_CLASS_MULTIPLIER (spec 05 §6.4).
DUMMY_MULTIPLIER = {"F": 3.750, "A": 3.500, "P": 3.333, "C": 3.250, "D": 3.167, "J": 3.083, "I": 3.000, "H": 2.917, "Y": 2.750, "K": 2.667,
                    "M": 2.583, "B": 2.500, "Q": 2.167, "L": 1.833, "G": 2.083, "V": 2.000, "S": 1.917, "N": 1.750, "T": 1.667, "O": 1.583,
                    "E": 1.500, "U": 1.333, "W": 1.250, "Z": 1.083, "X": 1.000}


def _r10(x: float) -> float:
    return float(round(x / 10) * 10)


def dummy_coupon(rbd: str, km: float | None) -> dict:
    """One sector, BDT: {ADT, CHD, INF base, tax} as Sales computed it before Pricing (tax 12 % of ADT for every passenger)."""
    base = next(b for limit, b in DUMMY_TIERS if (km or 1200) <= limit)
    adult = _r10(base * DUMMY_MULTIPLIER.get((rbd or "Y")[:1].upper(), 1.0))
    return {"ADT": adult, "CHD": _r10(adult * 0.8), "INF": _r10(adult * 0.1), "tax": _r10(adult * 0.12)}


def _km(seg: dict) -> float | None:
    if seg.get("distanceKm"):
        return seg["distanceKm"]
    try:
        from app import inventory

        return inventory.distance_km(seg.get("origin") or seg.get("from"), seg.get("destination") or seg.get("to"))
    except Exception:  # noqa: BLE001 - Inventory may be down too; the formula has a default
        return None


def _dummy_ccy(currency: str) -> tuple[str, dict]:
    rates = exchange_rates()["rates"]
    return (currency if currency in rates else "BDT"), rates


def dummy_shop_price(rbd: str, segments: list[dict], pax: dict[str, int], currency: str, note: str = UNAVAILABLE_NOTE) -> dict:
    """A /shop price ({adult, child, infant, taxPerPax, perPax, total, ...}) from DUMMY_V1, summed over the segments."""
    ccy, rates = _dummy_ccy(currency)
    sums = {"ADT": 0.0, "CHD": 0.0, "INF": 0.0, "tax": 0.0}
    for s in segments:
        for k, v in dummy_coupon(rbd, _km(s)).items():
            sums[k] += v
    cv = lambda v: convert(v, "BDT", ccy, rates)  # noqa: E731
    per = {t: {"base": cv(sums[t]), "surcharges": 0.0, "taxes": cv(sums["tax"]), "total": cv(sums[t] + sums["tax"])} for t in ("ADT", "CHD", "INF")}
    total = sum(per[t]["total"] * n for t, n in pax.items() if t in per)
    return {"rbd": rbd, "available": True, "fareBasis": f"{rbd}DUMMY", "fallback": True, "pricingUnavailable": True, "note": note, "currency": ccy,
            "adult": per["ADT"]["base"], "child": per["CHD"]["base"], "infant": per["INF"]["base"], "taxPerPax": per["ADT"]["taxes"],
            "perPax": {t: v for t, v in per.items() if pax.get(t)} or {"ADT": per["ADT"]}, "total": round(total, _decimals(ccy, rates)), "journeyType": "OW"}


# ── search: /shop ───────────────────────────────────────────────────────────
def _shop_segment(s: dict) -> dict:
    out = {"origin": s["from"], "destination": s["to"], "departureDate": s.get("departDate"), "departureTime": _hhmm(s.get("depart")),
           "flightNumber": s.get("flightNumber") or s.get("flightNo"), "datedFlightId": s.get("inventoryFlightId")}
    if s.get("arriveDate") and _hhmm(s.get("arrive")):
        out |= {"arrivalDate": s["arriveDate"], "arrivalTime": _hhmm(s["arrive"])}
    return out


def _letters(seg: dict) -> set[str]:
    # RBD letters with seats: `rbds[].rbd`, never the NAVS `code` ("K9").
    return {r["rbd"] for r in seg.get("rbds") or [] if (r.get("available") or 0) > 0 and r.get("rbd")}


def _shop(requests: list[tuple[str, list[dict], list[str]]], pax: dict[str, int], channel: str, currency: str) -> tuple[dict[str, dict], int | None, str]:
    """{requestId: {letter: price}} for (id, segments, letters); cached per journey+rbds+pax+channel+currency+pricingDataVersion."""
    s = get_settings()
    version = data_version()
    pax_key = tuple(sorted((k, v) for k, v in pax.items() if v))
    out: dict[str, dict] = {}
    todo = []
    for rid, segs, letters in requests:
        body_segs = [_shop_segment(x) for x in segs]
        key = f"shop:{version}:{channel}:{currency}:{pax_key}:{body_segs}:{letters}"
        hit = _cache.get(key)
        if version is not None and hit and time.monotonic() - hit[0] < s.pricing_shop_cache_seconds:
            out[rid] = hit[1]
        else:
            todo.append((rid, body_segs, letters, key))
    ccy = currency
    for i in range(0, len(todo), 200):
        chunk = todo[i : i + 200]
        res = call("POST", "/shop", json={"journeys": [{"journeyId": rid, "segments": segs, "rbds": letters} for rid, segs, letters, _ in chunk],
                                          "passengers": dict(pax_key) or {"ADT": 1}, "channel": channel, "pos": s.pricing_pos, "currency": currency})
        version, ccy = res.get("pricingDataVersion", version), res.get("currency") or currency
        by_id = {j["journeyId"]: j["prices"] for j in res["journeys"]}
        for rid, _, _, key in chunk:
            prices = by_id.get(rid) or {}
            out[rid] = prices
            _cache[f"shop:{version}:{key.split(':', 2)[2]}"] = (time.monotonic(), prices)
    return out, version, ccy


def _compact(p: dict | None) -> dict | None:
    if not p:
        return None
    keep = ("rbd", "available", "fareBasis", "fallback", "pricingUnavailable", "note", "currency", "adult", "child", "infant", "taxPerPax", "perPax", "total", "journeyType",
            "baggage", "refundable", "changeable", "error")
    out = {k: p[k] for k in keep if k in p}
    out["fallback"] = bool(p.get("fallback"))
    return out


def price_journeys(journeys: list[dict], pax: dict[str, int], channel: str = "BO", currency: str = "BDT") -> list[dict]:
    """Attach Pricing's prices to search results, in place: `journey.prices[rbd]` (the RBD on every segment, priced as one
    itinerary) and `segment.rbds[].price` (that segment alone; = the journey price on a one-segment journey), plus
    `journey.pricing` {currency, pricingDataVersion, fallback, pricingUnavailable, message} and `journey.lowestPrice`.
    A Pricing outage gives DUMMY_V1 prices marked fallback + pricingUnavailable; search never fails for pricing."""
    requests = []
    for n, j in enumerate(journeys):
        segs = j.get("segments") or []
        per_seg = [_letters(x) for x in segs]
        common = sorted(set.intersection(*per_seg)) if per_seg else []
        if common:
            requests.append((f"J{n}", segs, common))
        if len(segs) > 1:
            requests += [(f"J{n}S{i}", [x], sorted(per_seg[i])) for i, x in enumerate(segs) if per_seg[i]]
    if not requests:
        return journeys
    message, unavailable, version, ccy = None, False, None, currency
    try:
        priced, version, ccy = _shop(requests, pax, channel, currency)
    except PricingError as e:
        log.warning("Pricing /shop failed (%s): search uses DUMMY_V1", e.message)
        unavailable, message = e.unavailable, (UNAVAILABLE_NOTE if e.unavailable else f"Pricing refused the search ({e.message}): indicative fares")
        priced = {rid: {r: dummy_shop_price(r, segs, pax, currency, message) for r in letters} for rid, segs, letters in requests}
        ccy = next((p["currency"] for v in priced.values() for p in v.values()), currency)
    for n, j in enumerate(journeys):
        segs = j.get("segments") or []
        prices = {k: _compact(v) for k, v in (priced.get(f"J{n}") or {}).items()}
        j["prices"] = prices
        for i, s in enumerate(segs):
            own = prices if len(segs) == 1 else {k: _compact(v) for k, v in (priced.get(f"J{n}S{i}") or {}).items()}
            for r in s.get("rbds") or []:
                r["price"] = own.get(r.get("rbd"))
        ok = [p for p in prices.values() if p and p.get("available")]
        seg_ok = [r["price"] for s in segs for r in s.get("rbds") or [] if r.get("price") and r["price"].get("available")]
        j["lowestPrice"] = min((p["total"] for p in ok if p.get("total") is not None), default=None)
        j["pricing"] = {"currency": ccy, "pricingDataVersion": version, "fallback": any(p["fallback"] for p in ok + seg_ok),
                        "pricingUnavailable": unavailable, "message": message}
    return journeys


# ── a whole itinerary: /quote ───────────────────────────────────────────────
def _quote_segments(items: list[dict]) -> tuple[list[dict], list[int]]:
    """Pricing segments in travel order, a SURFACE segment filling each gap; and, for each air segment, its index in `items`."""
    air = []
    for i, x in enumerate(items):
        if not x.get("origin") or not x.get("destination"):
            continue
        seg = {"origin": x["origin"].upper(), "destination": x["destination"].upper(), "departureDate": x.get("departureDate"), "departureTime": x.get("departureTime"),
               "flightNumber": x.get("flightNumber") or None, "datedFlightId": x.get("datedFlightId") or None, "rbd": x.get("rbd") or None}
        if x.get("arrivalDate") and x.get("arrivalTime"):
            seg |= {"arrivalDate": x["arrivalDate"], "arrivalTime": x["arrivalTime"]}
        if x.get("cabin"):
            seg["cabin"] = x["cabin"]
        air.append((f"{seg['departureDate'] or '9999'}T{seg['departureTime'] or '12:00'}", i, seg))
    air.sort(key=lambda t: t[0])
    out, index = [], []
    for _, i, seg in air:
        if out and out[-1]["destination"] != seg["origin"]:
            out.append({"type": "SURFACE", "origin": out[-1]["destination"], "destination": seg["origin"]})
        out.append({k: v for k, v in seg.items() if v is not None})
        index.append(i)
    return out, index


def _with_km(body_segments: list[dict], items: list[dict], index: list[int]) -> list[dict]:
    """Body segments with each air segment's distance (for the DUMMY_V1 tiers)."""
    out, k = [], 0
    for seg in body_segments:
        if seg.get("type", "AIR") == "AIR":
            out.append(seg | {"distanceKm": items[index[k]].get("distanceKm")})
            k += 1
        else:
            out.append(seg)
    return out


def _air_segnos(body_segments: list[dict]) -> list[int]:
    return [n for n, s in enumerate(body_segments, 1) if s.get("type", "AIR") == "AIR"]


def _passengers(pax: list[dict] | dict) -> list[dict]:
    if isinstance(pax, dict):  # counts {adults, children, infants} or {ADT, CHD, INF}
        n = {"ADT": int(pax.get("ADT", pax.get("adults", 0)) or 0), "CHD": int(pax.get("CHD", pax.get("children", 0)) or 0), "INF": int(pax.get("INF", pax.get("infants", 0)) or 0)}
        out = [{"id": f"P{i + 1}", "type": t} for i, t in enumerate([t for t in ("ADT", "CHD", "INF") for _ in range(n[t])])]
        return out or [{"id": "P1", "type": "ADT"}]
    return pax


def _run_quote(body: dict) -> tuple[dict, list[str]]:
    """POST /quote, retrying without what Pricing refused when a simpler request can still be priced
    (date of birth vs type, a currency the POS doesn't sell in). Raises PricingError."""
    warnings = []
    try:
        return call("POST", "/quote", json=body), warnings
    except PricingError as e:
        if e.code in ("PTC_AGE_MISMATCH", "PTC_NOT_ELIGIBLE") and any("dob" in p for p in body["passengers"]):
            warnings.append(f"{e.message}: priced by passenger type")
            body = body | {"passengers": [{k: v for k, v in p.items() if k != "dob"} for p in body["passengers"]]}
        elif e.code in ("CURRENCY_NOT_ALLOWED", "CURRENCY_CONVERSION_RESTRICTED", "RATE_NOT_FOUND") and body.get("currency") not in (None, "BDT"):
            warnings.append(f"{e.message}: priced in BDT")
            body = body | {"currency": "BDT"}
        else:
            raise
    q, more = _run_quote(body)
    return q, warnings + more


def dummy_quote(segments: list[dict], passengers: list[dict], currency: str, note: str, channel: str = "BO") -> dict:
    """A /quote-shaped result from DUMMY_V1 (Pricing down or refusing), so PNRs keep the same structure."""
    ccy, rates = _dummy_ccy(currency)
    cv = lambda v: convert(v, "BDT", ccy, rates)  # noqa: E731
    per_seg, per_pax = [], []
    totals = {"base": 0.0, "surcharges": 0.0, "taxes": 0.0, "grand": 0.0}
    by_ptc: dict[str, dict] = {}
    air = [s for s in segments if s.get("type", "AIR") == "AIR"]
    for n, s in enumerate(segments, 1):
        if s.get("type", "AIR") != "AIR":
            continue
        c = dummy_coupon(s.get("rbd") or "Y", _km(s))
        per_seg.append({"segNo": n, "origin": s["origin"], "destination": s["destination"], "flightNumber": s.get("flightNumber"), "datedFlightId": s.get("datedFlightId"),
                        "departureDate": s.get("departureDate"), "rbd": (s.get("rbd") or "Y")[:1], "fareBasis": f"{(s.get('rbd') or 'Y')[:1]}DUMMY", "compNo": n, "fallback": True,
                        "byPtc": {t: {"base": cv(c[t]), "surcharges": 0.0, "taxes": cv(c["tax"]), "total": cv(c[t] + c["tax"]), "taxLines": [{"code": "XT", "amount": cv(c["tax"])}]}
                                  for t in ("ADT", "CHD", "INF")}})
    for i, p in enumerate(passengers):
        t = p.get("type") or "ADT"
        base = sum(x["byPtc"][t]["base"] for x in per_seg)
        tax = sum(x["byPtc"][t]["taxes"] for x in per_seg)
        per_pax.append({"paxId": p.get("id") or f"P{i + 1}", "ptc": t, "baseFare": base, "fare": base, "surcharges": [], "total": base + tax, "fallback": True,
                        "taxes": [{"code": "XT", "name": "Taxes (indicative)", "amount": tax, "refundable": True}]})
        totals["base"] += base
        totals["taxes"] += tax
        totals["grand"] += base + tax
        b = by_ptc.setdefault(t, {"count": 0, "fare": base, "base": base, "surcharges": 0.0, "taxes": tax, "unit": base + tax, "subtotal": 0.0})
        b["count"] += 1
        b["subtotal"] += base + tax
    pen = convert(2500, "BDT", ccy, rates) if ccy == "BDT" or ccy not in ("USD",) else 50.0
    return {"quoteId": None, "pricingDataVersion": None, "channel": channel, "journeyType": "OW" if len(air) == 1 else "CT", "paymentCurrency": ccy, "pricingCurrency": ccy,
            "ratesUsed": [], "perSegment": per_seg, "perPassenger": per_pax, "fareBasis": "/".join(x["fareBasis"] for x in per_seg),
            "totals": {"currency": ccy, "pricingCurrency": ccy, "fareTotal": totals["base"], "base": totals["base"], "surcharges": 0.0, "taxes": totals["taxes"], "fees": 0.0,
                       "discounts": 0.0, "grand": round(totals["grand"], _decimals(ccy, rates)), "byPtc": by_ptc},
            "fareCalcLine": "", "rules": {"refundable": True, "changeable": True}, "penalties": [{"compNo": x["compNo"], "segNos": [x["segNo"]], "fareBasis": x["fareBasis"], "ptc": "ADT", "filed": False,
                                                                                               "reissue": {"currency": ccy, "rows": [{"whenValue": 0, "unit": "AMOUNT", "amountAdt": pen, "amountChd": pen, "amountInf": 0}]},
                                                                                               "refund": {"currency": ccy, "rows": [{"whenValue": 0, "unit": "AMOUNT", "amountAdt": pen, "amountChd": pen, "amountInf": 0}]}} for x in per_seg],
            "ticketingTimeLimit": None, "expiresAt": None, "fallback": {"formula": "DUMMY_V1", "reason": [note]}, "pricingUnavailable": True, "warnings": [note], "webClass": None, "baggage": None}


def _selection_items(segments: list[dict]) -> list[dict]:
    """Selection-screen / PNR segments → quote items {origin, destination, departureDate, departureTime, flightNumber, datedFlightId, rbd}."""
    out = []
    for s in segments:
        fn = re.sub(r"\s", "", str(s.get("flightNumber") or s.get("flightNo") or "")).upper() or None
        out.append({"origin": str(s.get("origin") or s.get("from") or "").upper(), "destination": str(s.get("destination") or s.get("to") or "").upper(),
                    "departureDate": _iso_day(s.get("departDate") or s.get("departureDate") or s.get("date")),
                    "departureTime": _hhmm(s.get("depart") or s.get("departureTime") or s.get("time")),
                    "arrivalDate": _iso_day(s.get("arriveDate") or s.get("arrivalDate")), "arrivalTime": _hhmm(s.get("arrive") or s.get("arrivalTime")),
                    "flightNumber": fn, "datedFlightId": s.get("inventoryFlightId") or s.get("datedFlightId"),
                    "rbd": (re.sub(r"[^A-Za-z]", "", str(s.get("rbd") or s.get("class") or ""))[:1].upper() or None) if len(str(s.get("rbd") or s.get("class") or "")) <= 4 else None,
                    "distanceKm": s.get("distanceKm")})
    return out


def quote_itinerary(segments: list[dict], passengers: list[dict] | dict, channel: str = "BO", currency: str = "BDT", user: str | None = None) -> dict:
    """Price a whole itinerary (round trip / multi-city as one: spec 05 §6.3). Never raises: a DUMMY_V1 result on failure."""
    items = _selection_items(segments)
    body_segments, index = _quote_segments(items)
    pax = _passengers(passengers)
    body = {"segments": body_segments, "passengers": pax, "channel": channel, "pos": get_settings().pricing_pos, "currency": currency, "includeTrace": False}
    try:
        q, warnings = _run_quote(body)
        q["warnings"] = [*(q.get("warnings") or []), *warnings]
        q["pricingUnavailable"] = False
        return q
    except PricingError as e:
        note = UNAVAILABLE_NOTE if e.unavailable else f"Pricing could not price this itinerary ({e.message}): indicative fare"
        log.warning("Pricing /quote failed (%s): DUMMY_V1", e.message)
        dq = dummy_quote(_with_km(body_segments, items, index), pax, currency, note, channel)
        dq["pricingUnavailable"] = e.unavailable
        dq["error"] = {"status": e.status, "code": e.code, "message": e.message}
        return dq


def quote_summary(q: dict) -> dict:
    """What the passenger screen needs from a quote."""
    return {k: q.get(k) for k in ("quoteId", "pricingDataVersion", "journeyType", "paymentCurrency", "totals", "perPassenger", "perSegment", "fareBasis", "fareCalcLine",
                                   "ticketingTimeLimit", "expiresAt", "warnings", "webClass", "baggage", "rules", "error")} | {
        "currency": q.get("paymentCurrency"), "fallback": bool(q.get("fallback")), "fallbackDetail": q.get("fallback") or None, "pricingUnavailable": bool(q.get("pricingUnavailable")),
        "indicative": bool(q.get("fallback")) or bool(q.get("pricingUnavailable"))}


# ── PNRs ────────────────────────────────────────────────────────────────────
def pax_type(p: dict) -> str:
    return PAX_TYPE.get(str(p.get("type") or "adult").lower(), "ADT")


def channel_of(pnr: dict, role: str | None = None) -> str:
    """WEB for the IBE, AGENCY for agencies, BO for staff (spec 05 §6.3)."""
    explicit = str(pnr.get("salesChannel") or "").upper()
    if explicit in ("WEB", "IBE", "FO", "MOBILE"):
        return "WEB"
    if explicit in ("AGENCY", "EXTRANET") or pnr.get("agencyId") or str(role or "").upper() in ("AGENCY", "CORPORATE"):
        return "AGENCY"
    return "BO"


def _live_items(pnr: dict) -> list[dict]:
    """One quote item per flown leg of the PNR's live segments, with `_src` = the PNR segment index."""
    out = []
    for i, s in enumerate(pnr.get("segments") or []):
        if str(s.get("status") or "").upper() in DEAD_SEGMENT:
            continue
        legs = [leg for leg in (s.get("legs") or []) if isinstance(leg, dict)] or [s]
        for leg in legs:
            item = _selection_items([leg | {"date": leg.get("date") or leg.get("departDate") or s.get("date") or pnr.get("date")}])[0]
            if not item["rbd"] and (s.get("class") or ""):
                item["rbd"] = _selection_items([{"class": s.get("class")}])[0]["rbd"]
            item["_src"] = i
            item["_flown"] = bool(FLOWN_SEGMENT.search(str(s.get("status") or "")))
            out.append(item)
    return out


def signature(pnr: dict) -> list:
    """What the price depends on: the live flights (with RBD letter), passenger types and currency."""
    return [[f"{x['origin']}-{x['destination']}/{x['datedFlightId'] or x['flightNumber']}/{x['departureDate']}/{x['rbd']}" for x in _live_items(pnr)],
            [pax_type(p) for p in pnr.get("passengers") or []], str(pnr.get("currency") or "BDT").upper()]


def _pax_list(pnr: dict) -> list[dict]:
    out, seen = [], set()
    for i, p in enumerate(pnr.get("passengers") or []):
        pid = str(p.get("id") or f"P{i + 1}")
        if pid in seen:
            pid = f"P{i + 1}"
        seen.add(pid)
        row = {"id": pid, "type": pax_type(p)}
        if dob := _iso_day(p.get("dob")):
            row["dob"] = dob
        out.append(row)
    return out or [{"id": "P1", "type": "ADT"}]


def _quote_for_pnr(pnr: dict, channel: str) -> tuple[dict, list[dict], list[dict], list[int]]:
    """(quote or DUMMY_V1 quote, items, body segments, item index of each air segment)."""
    items = _live_items(pnr)
    body_segments, index = _quote_segments(items)
    pax = _pax_list(pnr)
    currency = str(pnr.get("currency") or "BDT").upper()
    if not body_segments:
        raise ValueError("no live segments")
    body = {"segments": body_segments, "passengers": pax, "channel": channel, "pos": get_settings().pricing_pos, "currency": currency, "includeTrace": False,
            "requestId": pnr.get("pnr")}
    try:
        q, warnings = _run_quote(body)
        q["warnings"] = [*(q.get("warnings") or []), *warnings]
        q["pricingUnavailable"] = False
    except PricingError as e:
        note = UNAVAILABLE_NOTE if e.unavailable else f"Pricing could not price this booking ({e.message}): indicative fare"
        log.warning("PNR %s: Pricing /quote failed (%s); DUMMY_V1", pnr.get("pnr"), e.message)
        for it in items:
            it["distanceKm"] = it.get("distanceKm") or (pnr.get("segments") or [{}])[it["_src"]].get("distanceKm")
        q = dummy_quote(_with_km(body_segments, items, index), pax, currency, note, channel)
        q["pricingUnavailable"] = e.unavailable
        q["error"] = {"status": e.status, "code": e.code, "message": e.message}
    return q, items, body_segments, index


def _segment_map(pnr: dict, items: list[dict], body_segments: list[dict], index: list[int]) -> list[dict]:
    """For every PNR segment, the quote segNos of its flights."""
    segnos = _air_segnos(body_segments)
    by_src: dict[int, list[int]] = {}
    for k, item_i in enumerate(index):
        by_src.setdefault(items[item_i]["_src"], []).append(segnos[k])
    return [{"segmentId": s.get("id") or s.get("segmentId") or f"SEG{i + 1}", "route": s.get("route") or f"{s.get('origin', '')} - {s.get('destination', '')}",
             "segNos": by_src.get(i, [])} for i, s in enumerate(pnr.get("segments") or [])]


def _pick_row(rows: list[dict], hours: float) -> dict | None:
    def when(r):
        v = float(r.get("whenValue") or 0)
        unit = str(r.get("timeUnit") or "HOURS").upper()
        v = v * 24 if unit.startswith("DAY") else v / 60 if unit.startswith("MIN") else v
        return -v if str(r.get("timing") or "BEFORE_FLIGHT").upper().startswith("AFTER") else v
    if not rows:
        return None
    ok = [r for r in rows if when(r) <= hours]
    return max(ok, key=when) if ok else min(rows, key=when)


def _row_amount(row: dict | None, ptc: str, base: float) -> float:
    if not row:
        return 0.0
    v = float(row.get({"ADT": "amountAdt", "CHD": "amountChd", "INF": "amountInf"}.get(ptc, "amountAdt")) or 0)
    return round(base * v / 100, 2) if str(row.get("unit")).upper() == "PERCENTAGE" else v


def _fare_rules(q: dict, seg_map: list[dict], pax: list[dict], ccy: str) -> dict:
    """PNR `fareRules` from the quote's penalties: per PNR segment the refund / reissue penalty for its passengers now
    (the filed row for the hours to departure), in the PNR currency. Cart screens use it when the engine can't be asked."""
    rates = exchange_rates()["rates"]
    per_seg = {s["segNo"]: s for s in q.get("perSegment") or []}
    rows = []
    for m in seg_map:
        if not m["segNos"]:
            continue
        first = per_seg.get(m["segNos"][0]) or {}
        dep = _parse_dt(first.get("departureAt")) or (_parse_dt(f"{first.get('departureDate')}T00:00:00Z") if first.get("departureDate") else None)
        hours = (dep - datetime.now(UTC)).total_seconds() / 3600 if dep else 999
        amounts = {"refund": 0.0, "reissue": 0.0}
        filed = True
        for p in pax:
            ptc = p["type"]
            pen = next((x for x in q.get("penalties") or [] if set(m["segNos"]) & set(x.get("segNos") or []) and x.get("ptc") == ptc), None) \
                or next((x for x in q.get("penalties") or [] if set(m["segNos"]) & set(x.get("segNos") or []) and x.get("ptc") == "ADT"), None)
            if not pen:
                continue
            filed = filed and pen.get("filed", True)
            base = sum((per_seg.get(n, {}).get("byPtc", {}).get(ptc) or {}).get("base", 0) for n in m["segNos"])
            for kind in amounts:
                sec = pen.get(kind) or {}
                amt = _row_amount(_pick_row(sec.get("rows") or [], hours), ptc, base)
                if str((_pick_row(sec.get("rows") or [], hours) or {}).get("unit")).upper() != "PERCENTAGE":
                    amt = convert(amt, sec.get("currency") or ccy, ccy, rates) or amt
                amounts[kind] += amt
        rows.append({"segmentId": m["segmentId"], "route": m["route"], "penaltyType": "amount", "penaltyValue": round(amounts["refund"], 2),
                     "refundPenalty": round(amounts["refund"], 2), "reissuePenalty": round(amounts["reissue"], 2), "currency": ccy,
                     "fareBasis": first.get("fareBasis"), "filed": filed, "source": "pricing"})
    return {"source": "pricing", "quoteId": q.get("quoteId"), "currency": ccy, "segments": rows, "refundable": (q.get("rules") or {}).get("refundable"),
            "changeable": (q.get("rules") or {}).get("changeable")}


def _fare_breakdown(pnr: dict, q: dict, seg_map: list[dict], pax: list[dict], previous: dict | None) -> dict:
    """`fareBreakdown` in the shape the screens use ({segmentId, route, passengers:[{passengerId, name, type, fare, tax}]}),
    amounts from quote.perSegment in the quote currency. `tax` = taxes + surcharges (so fare + tax = the coupon total);
    `surcharges` and `taxes[]` give the detail. A segment the quote didn't price (cancelled) keeps its old entry."""
    per_seg = {s["segNo"]: s for s in q.get("perSegment") or []}
    old = {(s.get("segmentId") or s.get("id")): s for s in (previous or {}).get("segments") or []}
    people = pnr.get("passengers") or []
    segments = []
    for m in seg_map:
        if not m["segNos"]:
            segments.append(old.get(m["segmentId"]) or {"segmentId": m["segmentId"], "route": m["route"], "passengers": []})
            continue
        rows = []
        for i, p in enumerate(pax):
            ptc = p["type"]
            base = surch = taxes = 0.0
            lines: dict[str, float] = {}
            for n in m["segNos"]:
                b = (per_seg.get(n, {}).get("byPtc") or {}).get(ptc) or {}
                base, surch, taxes = base + b.get("base", 0), surch + b.get("surcharges", 0), taxes + b.get("taxes", 0)
                for t in b.get("taxLines") or []:
                    lines[t["code"]] = round(lines.get(t["code"], 0) + t["amount"], 2)
            src = people[i] if i < len(people) else {}
            rows.append({"passengerId": p["id"], "name": f"{src.get('firstName') or 'Passenger'} {src.get('lastName') or ''}".strip(), "type": src.get("type") or {"ADT": "Adult", "CHD": "Child", "INF": "Infant"}[ptc],
                         "ptc": ptc, "fare": round(base, 2), "tax": round(taxes + surch, 2), "surcharges": round(surch, 2), "taxOnly": round(taxes, 2),
                         "taxes": [{"code": k, "amount": v} for k, v in lines.items()], "total": round(base + taxes + surch, 2),
                         "fareBasis": "/".join(dict.fromkeys(per_seg.get(n, {}).get("fareBasis", "") for n in m["segNos"]))})
        fbs = list(dict.fromkeys(per_seg.get(n, {}).get("fareBasis", "") for n in m["segNos"]))
        segments.append({"segmentId": m["segmentId"], "route": m["route"], "fareBasis": "/".join(fbs), "rbd": per_seg.get(m["segNos"][0], {}).get("rbd"),
                         "fallback": any(per_seg.get(n, {}).get("fallback") for n in m["segNos"]), "passengers": rows})
    ccy = q.get("paymentCurrency") or "BDT"
    return {"currency": ccy, "source": "pricing" if q.get("quoteId") else "fallback", "quoteId": q.get("quoteId"), "fallback": bool(q.get("fallback")), "segments": segments}


def _compact_penalties(q: dict) -> list[dict]:
    return [{k: p.get(k) for k in ("compNo", "segNos", "fareBasis", "ptc", "filed", "noPenalty", "reissue", "refund", "void")} for p in q.get("penalties") or []]


def _record(q: dict, seg_map: list[dict], pax: list[dict], pnr: dict, channel: str) -> dict:
    ccy = q.get("paymentCurrency") or "BDT"
    rate = next((r["rate"] for r in q.get("ratesUsed") or [] if r.get("currency") == ccy), None) or bdt_rate(ccy) or 1.0
    t = q.get("totals") or {}
    return {
        "quoteId": q.get("quoteId"), "pricingDataVersion": q.get("pricingDataVersion"), "fareCalcLine": q.get("fareCalcLine"), "fareBasis": q.get("fareBasis"),
        "currency": ccy, "bdtRate": rate, "journeyType": q.get("journeyType"), "channel": channel,
        "totals": {k: t.get(k) for k in ("base", "surcharges", "taxes", "fees", "discounts", "grand", "byPtc")},
        "fallback": q.get("fallback") or False, "indicative": bool(q.get("fallback")) or bool(q.get("pricingUnavailable")), "pricingUnavailable": bool(q.get("pricingUnavailable")),
        "ticketingTimeLimit": q.get("ticketingTimeLimit"), "expiresAt": q.get("expiresAt"), "penalties": _compact_penalties(q), "rules": q.get("rules"),
        "webClass": q.get("webClass"), "baggage": q.get("baggage"), "warnings": q.get("warnings") or [], "error": q.get("error"),
        "pricedAt": now_iso(), "signature": signature(pnr), "segmentMap": seg_map,
        "paxMap": [{"passengerIndex": i, "paxId": p["id"], "ptc": p["type"]} for i, p in enumerate(pax)],
    }


def _cap_time_limit(pnr: dict, ttl: str | None) -> None:
    """Ticket time limit = min(the PNR's own, the fare's): entries later than the fare's TTL are brought forward."""
    limit = _parse_dt(ttl)
    if not limit:
        return
    entries = pnr.get("timeLimits") or []
    from app.booking_sync import _parse_time

    if not entries:
        pnr["timeLimits"] = [{"id": f"tl-fare-{int(time.time())}", "city": "Ticketing", "dateTime": ttl, "remarks": "Ticketing time limit (fare)", "source": "pricing"}]
        return
    for e in entries:
        t = _parse_time(e.get("dateTime"))
        if t and t > limit:
            e["dateTime"] = limit.isoformat().replace("+00:00", "Z")
            e["remarks"] = f"{e.get('remarks') or 'Time limit'} (fare time limit)".strip()


def apply_quote(pnr: dict, q: dict, items, body_segments, index, channel: str, keep: dict | None = None) -> dict:
    """Write a quote onto the PNR: pricing, fareBreakdown, fareRules, totalAmount and currency (all in the quote currency, G24)."""
    pax = _pax_list(pnr)
    seg_map = _segment_map(pnr, items, body_segments, index)
    ccy = q.get("paymentCurrency") or "BDT"
    record = _record(q, seg_map, pax, pnr | {"currency": ccy}, channel)
    for k in ("transactions", "reissueCount", "ticketedAt", "history"):
        if keep and keep.get(k) is not None:
            record[k] = keep[k]
    pnr["pricing"] = record
    pnr["currency"] = ccy
    pnr["fareBreakdown"] = _fare_breakdown(pnr, q, seg_map, pax, pnr.get("fareBreakdown"))
    pnr["fareRules"] = _fare_rules(q, seg_map, pax, ccy)
    grand = (q.get("totals") or {}).get("grand")
    if grand is not None:
        pnr["totalAmount"] = money_text(float(grand), ccy)
    return pnr


def price_pnr(pnr: dict, role: str | None = None, keep: dict | None = None) -> dict:
    """Quote the PNR as booked (real passenger types and dates of birth) and store the result on it. In place; never raises."""
    channel = channel_of(pnr, role)
    pnr["salesChannel"] = channel
    try:
        q, items, body_segments, index = _quote_for_pnr(pnr, channel)
    except ValueError:
        return pnr  # nothing to price (no live segments)
    apply_quote(pnr, q, items, body_segments, index, channel, keep)
    if not str(pnr.get("status") or "").upper() in TICKETED:
        _cap_time_limit(pnr, q.get("ticketingTimeLimit"))
    return pnr


# ── ticketing, refund, reissue ──────────────────────────────────────────────
def _expired(pr: dict) -> bool:
    t = _parse_dt(pr.get("expiresAt"))
    return bool(t and t <= datetime.now(UTC))


def ensure_fresh(pnr: dict, role: str | None = None) -> tuple[dict, dict | None]:
    """Before ticketing: re-quote when the PNR changed since it was priced (or was priced by the fallback), reprice when the
    quote expired. Returns (pnr, diff or None). In place; never raises."""
    pr = pnr.get("pricing") or {}
    keep = pr
    if not pr.get("quoteId") or pr.get("signature") != signature(pnr):
        before = pr.get("totals", {}).get("grand")
        price_pnr(pnr, role, keep)
        after = (pnr.get("pricing") or {}).get("totals", {}).get("grand")
        return pnr, {"reason": "requoted", "totalBefore": before, "totalAfter": after, "changed": before != after}
    if not _expired(pr):
        return pnr, None
    try:
        res = call("POST", "/reprice", json={"quoteId": pr["quoteId"]})
    except PricingError as e:
        log.warning("PNR %s: reprice failed (%s); keeping quote %s", pnr.get("pnr"), e.message, pr["quoteId"])
        pr["warnings"] = [*pr.get("warnings", []), f"Reprice failed: {e.message}"]
        return pnr, {"reason": "reprice failed", "message": e.message}
    q = res["quote"]
    items = _live_items(pnr)
    body_segments, index = _quote_segments(items)
    apply_quote(pnr, q, items, body_segments, index, pr.get("channel") or channel_of(pnr, role), keep)
    pnr["pricing"]["repricedFrom"] = pr["quoteId"]
    return pnr, res.get("diff")


def _ticket_numbers(pnr: dict) -> list[str | None]:
    et = pnr.get("eticket") or {}
    nums = list(et.get("ticketNumbers") or [])
    out = []
    for i, _ in enumerate(pnr.get("passengers") or []):
        n = nums[i] if i < len(nums) else None
        n = n or next((c.get("ticketNumber") for c in pnr.get("coupons") or [] if c.get("passengerIndex") == i), None)
        out.append(n or (et.get("ticketNumber") if i == 0 else None))
    return out


def _fop(pnr: dict) -> dict:
    method = str((pnr.get("payment") or {}).get("method") or "CASH").upper()
    return {"type": "CC" if "CARD" in method or method == "CC" else "INV" if "INV" in method or "CREDIT" in method or "AGENT" in method else "CASH"}


def _txn(pnr: dict, body: dict) -> None:
    """Queue a ledger row; `commit` posts it once the PNR change went through (Inventory accepted it)."""
    pnr.setdefault("_pricingPending", []).append(body)


def commit(pnr: dict) -> dict:
    """Post the queued ledger rows. A failure is recorded on the PNR (ticketing is never blocked by Pricing). In place."""
    pending = pnr.pop("_pricingPending", None) or []
    pr = pnr.get("pricing")
    if pr is not None and pending is not None:
        # Rows that failed before (Pricing was down) are sent again with the next change of the PNR.
        retry = [t for t in pr.get("transactions") or [] if t.get("status") == "failed" and t.get("request")]
        if retry:
            pr["transactions"] = [t for t in pr["transactions"] if t not in retry]
            pending = [t["request"] for t in retry] + pending
    for body in pending:
        try:
            row = call("POST", "/transactions", json=body, user=f"Sales {pnr.get('createdByUserId') or 'user'}")
            entry = {"type": body["type"], "id": row.get("id"), "quoteId": body.get("quoteId"), "ticketNumber": body["ticketNumber"], "paxId": body.get("paxId"),
                     "currency": row.get("currency"), "amount": row.get("refundAmount") if body["type"] == "REFUND" else row.get("additionalCollection") if body["type"] == "REISSUE" else row.get("fare"),
                     "netRevenue": row.get("netRevenue"), "at": now_iso(), "status": "committed"}
        except PricingError as e:
            log.warning("PNR %s: %s transaction not recorded in Pricing (%s)", pnr.get("pnr"), body["type"], e.message)
            entry = {"type": body["type"], "quoteId": body.get("quoteId"), "ticketNumber": body["ticketNumber"], "paxId": body.get("paxId"), "at": now_iso(),
                     "status": "failed", "message": e.message, "request": body}
        if pr is not None:
            pr.setdefault("transactions", []).append(entry)
    return pnr


def _committed(pr: dict, kind: str, quote_id: str | None) -> bool:
    return any(t["type"] == kind and t.get("quoteId") == quote_id for t in pr.get("transactions") or [])


def on_pnr_saved(old: dict | None, new: dict, role: str | None = None) -> dict:
    """Pricing side of a PNR create/update, before it is sold in Inventory and saved (in place, never raises; the
    ledger rows it queues are posted by `commit` after the save):
    - a new PNR, or an unticketed one whose flights/passengers changed: quote it;
    - a cart reissue (`pricingReissue`): REISSUE ledger row, the new quote becomes the PNR's;
    - status → TICKETED: reprice if needed, then one ISSUE row per passenger;
    - a cart refund (`refund.pricingQuoteId`): REFUND row."""
    if new.get("pricing"):
        new["pricing"] = copy.deepcopy(new["pricing"])  # never change the stored PNR's own record in place
    try:
        return _on_pnr_saved(old, new, role)
    except Exception:  # noqa: BLE001 - pricing must never break a PNR save
        log.exception("Pricing follow-up of PNR %s failed", new.get("pnr"))
        return new


def _inherit_split(new: dict) -> bool:
    """A PNR split off a ticketed one keeps the parent's quote (same tickets): no new quote, no ISSUE rows."""
    pr = new.get("pricing") or {}
    if not (new.get("parentPnr") and pr.get("quoteId") and str(new.get("status") or "").upper() in TICKETED):
        return False
    ids = {str(p.get("id") or ""): i for i, p in enumerate(new.get("passengers") or [])}
    pax_map = [m | {"passengerIndex": ids[m["paxId"]]} for m in pr.get("paxMap") or [] if m["paxId"] in ids]
    new["pricing"] = pr | {"splitFrom": new["parentPnr"], "transactions": [], "paxMap": pax_map or pr.get("paxMap") or [], "signature": signature(new)}
    return True


def _on_pnr_saved(old: dict | None, new: dict, role: str | None) -> dict:
    was_ticketed = bool(old) and str(old.get("status") or "").upper() in TICKETED
    is_ticketed = str(new.get("status") or "").upper() in TICKETED
    if old is None:
        if _inherit_split(new):
            return new
        new.pop("pricing", None)  # a copy from another PNR (its quote and ledger rows aren't this one's)
        price_pnr(new, role)
    elif "pricing" not in new and old.get("pricing"):
        new["pricing"] = old["pricing"]
    pr = new.get("pricing") or {}

    # Cart reroute / reissue: adopt the new quote (and record the REISSUE when a ticket was issued).
    reissue = new.pop("pricingReissue", None)
    if old is not None and reissue and reissue.get("quoteId") and not _committed(pr, "REISSUE", reissue["quoteId"]):
        try:
            nq = call("GET", f"/quotes/{reissue['newQuoteId']}") if reissue.get("newQuoteId") else None
        except PricingError:
            nq = None
        items = _live_items(new)
        body_segments, index = _quote_segments(items)
        if nq and len(_air_segnos(body_segments)) == len(nq.get("perSegment") or []):
            apply_quote(new, nq, items, body_segments, index, pr.get("channel") or channel_of(new, role), pr)
        else:
            price_pnr(new, role, pr)
        pr = new["pricing"]
        pr["reissueCount"] = int(pr.get("reissueCount") or 0) + (1 if was_ticketed else 0)
        if was_ticketed:
            nums, old_nums = _ticket_numbers(new), _ticket_numbers(old)
            _txn(new, {"type": "REISSUE", "quoteId": reissue["quoteId"], "ticketNumber": nums[0] or old_nums[0] or new.get("pnr"),
                       "originalTicketNumber": old_nums[0], "pnr": new.get("pnr") or "", "fop": _fop(new), "channel": pr.get("channel")})
    elif old is not None and not was_ticketed and not is_ticketed and (not pr or pr.get("pricingUnavailable") or pr.get("signature") != signature(new)):
        # Not ticketed yet: flights, RBDs, passengers or currency changed (or it was priced while Pricing was down).
        price_pnr(new, role, pr)
    pr = new.get("pricing") or {}

    # Ticketing: fresh quote, then one ISSUE row per passenger.
    if is_ticketed and not was_ticketed:
        new, diff = ensure_fresh(new, role)
        pr = new.get("pricing") or {}
        if diff and diff.get("changed"):
            new["bookingHistory"] = [*(new.get("bookingHistory") or []), {
                "type": "REPRICED", "action": "Repriced at ticketing", "timestamp": datetime.now(UTC).isoformat(), "performedBy": "Pricing", "role": "SYSTEM",
                "description": f"Fare repriced at ticketing: {pr.get('currency')} {diff.get('totalBefore')} → {diff.get('totalAfter')}",
                "details": {"Previous quote": diff.get("previousQuoteId") or "-", "Quote": pr.get("quoteId") or "-"}}]
        pr["ticketedAt"] = now_iso()
        if pr.get("quoteId") and not _committed(pr, "ISSUE", pr["quoteId"]):
            for num, m in zip(_ticket_numbers(new), pr.get("paxMap") or [], strict=False):
                _txn(new, {"type": "ISSUE", "quoteId": pr["quoteId"], "ticketNumber": num or f"{new.get('pnr')}-{m['paxId']}", "pnr": new.get("pnr") or "",
                           "paxId": m["paxId"], "fop": _fop(new), "channel": pr.get("channel"), "agencyId": str(new.get("agencyId") or "")})
        elif not pr.get("quoteId"):
            pr["ledgerNote"] = "Ticketed on an indicative (fallback) fare: no Pricing ledger row"

    # Cart refund: the REFUND row for the refund quote the cart used.
    refund = new.get("refund") or {}
    if refund.get("pricingQuoteId") and pr and not _committed(pr, "REFUND", refund["pricingQuoteId"]):
        nums = _ticket_numbers(new)
        idx = [m["passengerIndex"] for m in pr.get("paxMap") or [] if m["paxId"] in (refund.get("pricingPaxIds") or [])] or [0]
        tickets = [nums[i] for i in idx if i < len(nums) and nums[i]]
        _txn(new, {"type": "REFUND", "quoteId": refund["pricingQuoteId"], "ticketNumber": (tickets or [new.get("pnr")])[0], "conjunctionNumbers": tickets[1:],
                   "originalTicketNumber": (tickets or [None])[0], "pnr": new.get("pnr") or "", "fop": _fop(new), "channel": pr.get("channel")})
    return new


def _coupons_for(pnr: dict, pr: dict) -> list[dict]:
    """Coupon statuses of the issued ticket (by quote segNo): flown segments FLOWN, the rest OPEN."""
    out = []
    segs = pnr.get("segments") or []
    for m, s in zip(pr.get("segmentMap") or [], segs, strict=False):
        status = "FLOWN" if FLOWN_SEGMENT.search(str(s.get("status") or "")) else "OPEN"
        out += [{"segNo": n, "status": status} for n in m["segNos"]]
    return out


def _quote(quote_id: str) -> dict:
    return _cached(f"quote:{quote_id}", lambda: call("GET", f"/quotes/{quote_id}"), 600)


def refund_quote(pnr: dict, coupons: list[dict], void: bool = False) -> dict:
    """The refund of the selected coupons ({id, passengerIndex, segmentKey}) from Pricing /refund-quote.

    Pricing refunds a ticket's unused coupons as a whole (spec 05 §4.4). When the selection is a passenger's whole
    remaining ticket the engine amounts are used as they are; for part of it (one leg of a round trip) the fare of the
    selected coupons less the engine's per-ticket penalty, plus their refundable taxes (`prorated`)."""
    pr = pnr.get("pricing") or {}
    if not pr.get("quoteId"):
        return {"available": False, "reason": "This booking was priced by the fallback formula: indicative refund"}
    try:
        orig = _quote(pr["quoteId"])
        res = call("POST", "/refund-quote", json={"originalQuoteId": pr["quoteId"], "coupons": _coupons_for(pnr, pr), "void": void,
                                                  **({"issuedAt": pr["ticketedAt"]} if pr.get("ticketedAt") else {})})
    except PricingError as e:
        return {"available": False, "reason": f"Pricing can't quote the refund: {e.message}", "pricingUnavailable": e.unavailable, "code": e.code}
    per_seg = {s["segNo"]: s for s in orig.get("perSegment") or []}
    seg_of = {m["segmentId"]: m for m in pr.get("segmentMap") or []}
    seg_of |= {m["route"]: m for m in pr.get("segmentMap") or [] if m["route"] not in seg_of}
    pax_of = {m["passengerIndex"]: m for m in pr.get("paxMap") or []}
    eng = {p["paxId"]: p for p in res.get("passengers") or []}
    unused = {u["segNo"] for u in res.get("couponUpdates") or [] if u.get("to") in ("REFUNDED", "VOID")}
    orig_pax = {p["paxId"]: p for p in orig.get("perPassenger") or []}

    chosen: dict[str, list[tuple[dict, list[int]]]] = {}
    for c in coupons:
        m = seg_of.get(c.get("segmentKey")) or seg_of.get(c.get("route"))
        pm = pax_of.get(int(c.get("passengerIndex") or 0))
        if m and pm:
            chosen.setdefault(pm["paxId"], []).append((c, [n for n in m["segNos"] if n in unused]))
    segments: dict[str, dict] = {}
    totals = {"baseFareTotal": 0.0, "taxTotal": 0.0, "penaltyTotal": 0.0, "refundableTotal": 0.0, "retainedTax": 0.0}
    prorated = False
    for pid, picks in chosen.items():
        e = eng.get(pid)
        if not e:
            continue
        ptc = e["ptc"]
        flags = {t["code"]: t.get("refundable", True) for t in (orig_pax.get(pid) or {}).get("taxes") or []}
        sel = [n for _, nos in picks for n in nos]
        whole = set(sel) >= unused
        prorated = prorated or not whole
        coupon_fare = {n: (per_seg[n]["byPtc"].get(ptc) or {}).get("base", 0) + (per_seg[n]["byPtc"].get(ptc) or {}).get("surcharges", 0) for n in sel}
        coupon_tax = {n: sum(t["amount"] for t in (per_seg[n]["byPtc"].get(ptc) or {}).get("taxLines", []) if void or flags.get(t["code"], True)) for n in sel}
        coupon_all_tax = {n: (per_seg[n]["byPtc"].get(ptc) or {}).get("taxes", 0) for n in sel}
        fare_sel = sum(coupon_fare.values())
        penalty = float((e.get("penalty") or {}).get("amount") or 0)
        if whole:
            fare_refund, tax_refund = float(e["fareRefund"]), float(e["taxRefund"])
        else:
            fare_refund, tax_refund = max(0.0, fare_sel - penalty), sum(coupon_tax.values())
        for c, nos in picks:
            share = (sum(coupon_fare[n] for n in nos) / fare_sel) if fare_sel else (1 / len(picks))
            base = sum(coupon_fare[n] for n in nos)
            tax = sum(coupon_tax[n] for n in nos) if not whole else (tax_refund * (sum(coupon_tax[n] for n in nos) / (sum(coupon_tax.values()) or 1)))
            row = {"couponId": c.get("id"), "name": c.get("passengerName"), "type": c.get("passengerType") or ptc, "baseFare": round(base, 2), "tax": round(tax, 2),
                   "retainedTax": round(sum(coupon_all_tax[n] for n in nos) - sum(coupon_tax[n] for n in nos), 2),
                   "penalty": round(penalty * share, 2), "refundable": round(fare_refund * share + tax, 2)}
            key = c.get("segmentKey") or c.get("route")
            seg = segments.setdefault(key, {"key": key, "route": c.get("route") or key, "baseFare": 0.0, "tax": 0.0, "penalty": 0.0, "refundable": 0.0, "passengers": []})
            seg["passengers"].append(row)
            for k in ("baseFare", "tax", "penalty", "refundable"):
                seg[k] = round(seg[k] + row[k], 2)
            totals["retainedTax"] += row["retainedTax"]
        totals["baseFareTotal"] += fare_sel
        totals["taxTotal"] += tax_refund
        totals["penaltyTotal"] += penalty
        totals["refundableTotal"] += fare_refund + tax_refund
    return {"available": True, "quoteId": res["quoteId"], "kind": res.get("kind"), "usage": res.get("usage"), "currency": res.get("currency"),
            **{k: round(v, 2) for k, v in totals.items()}, "segments": list(segments.values()), "paxIds": list(chosen), "prorated": prorated,
            "engineRefundAmount": res.get("refundAmount"), "taxesRetained": res.get("taxesRetained"), "fallbackPriced": bool(pr.get("fallback")),
            "note": "Part of the ticket: fare of the selected coupons less the ticket penalty (Pricing quotes whole tickets)" if prorated else None}


def reissue_quote(pnr: dict, new_segments: list[dict]) -> dict:
    """What a reroute / date change costs (Pricing /reissue-quote, SRS 7.5): the new itinerary priced at today's fares,
    `totalToCollect` = additional fare + taxes + penalty (residual recorded, not refunded)."""
    pr = pnr.get("pricing") or {}
    if not pr.get("quoteId"):
        return {"available": False, "reason": "This booking was priced by the fallback formula: indicative change fee"}
    new_pnr = pnr | {"segments": new_segments}
    items = [x for x in _live_items(new_pnr) if not x["_flown"]]
    body_segments, _ = _quote_segments(items)
    if not body_segments:
        return {"available": False, "reason": "No new flights to price"}
    nums = _ticket_numbers(pnr)
    try:
        res = call("POST", "/reissue-quote", json={"originalQuoteId": pr["quoteId"], "coupons": _coupons_for(pnr, pr), "newSegments": body_segments,
                                                   "reissueCount": int(pr.get("reissueCount") or 0), "channel": pr.get("channel") or "BO",
                                                   **({"ticketNumber": nums[0]} if nums and nums[0] else {}), **({"issuedAt": pr["ticketedAt"]} if pr.get("ticketedAt") else {})})
    except PricingError as e:
        return {"available": False, "reason": f"Pricing can't quote the change: {e.message}", "pricingUnavailable": e.unavailable, "code": e.code}
    nq = res.get("newQuote") or {}
    return {"available": True, "quoteId": res["quoteId"], "newQuoteId": res.get("newQuoteId"), "currency": res.get("currency"), "usage": res.get("usage"),
            "additionalFare": res.get("additionalFare"), "additionalSurcharges": res.get("additionalSurcharges"),
            "additionalTaxes": round(sum(t["amount"] for t in res.get("additionalTaxes") or []), 2), "additionalTaxLines": res.get("additionalTaxes"),
            "penalty": (res.get("penalty") or {}).get("amount"), "penaltyWaived": (res.get("penalty") or {}).get("waived"),
            "firstChangeFree": (res.get("penalty") or {}).get("firstChangeFree"), "residualValue": res.get("residualValue"), "residualNote": res.get("residualNote"),
            "totalToCollect": res.get("totalToCollect"), "newTotal": (nq.get("totals") or {}).get("grand"), "oldTotal": (pr.get("totals") or {}).get("grand"),
            "newFareBasis": nq.get("fareBasis"), "newFareCalcLine": res.get("newFareCalcLine"), "fallback": bool(nq.get("fallback")),
            "passengers": [{k: p.get(k) for k in ("paxId", "ptc", "originalFare", "newFare", "additionalFare", "residualValue", "totalToCollect")} | {"penalty": (p.get("penalty") or {}).get("amount")}
                           for p in res.get("passengers") or []]}


# ── ancillaries and SSRs ────────────────────────────────────────────────────
def ancillary_prices(codes: list[str], origin: str = "", destination: str = "", channel: str = "BO", currency: str = "BDT", fare_basis: str | None = None) -> dict:
    """{code: priced item} from Pricing /ancillary-prices (cached 60 s); raises PricingError."""
    codes = sorted({c.upper() for c in codes if c})
    if not codes:
        return {}
    params = {"codes": ",".join(codes), "channel": channel, "currency": currency}
    if origin and destination:
        params |= {"origin": origin.upper(), "destination": destination.upper()}
    if fare_basis:
        params["fareBasis"] = fare_basis
    res = _cached(f"anc:{sorted(params.items())}", lambda: call("GET", "/ancillary-prices", params=params), 60)
    return {i["code"]: i for i in res.get("items") or []}


def price_catalog(categories: list[dict], origin: str, destination: str, pax_type_code: str, channel: str, currency: str) -> list[dict]:
    """Inventory's ancillary catalogue with Pricing's prices (Inventory stays the item source). In place.
    Each item gets `price`/`currency` from Pricing and `priceSource: pricing`; an item Pricing doesn't price, or a
    Pricing outage, keeps the catalogue price with `priceSource: catalogue` and a `priceNote`."""
    codes = [i["code"] for c in categories for i in c.get("items") or []]
    ptc = pax_type_code if pax_type_code in ("ADT", "CHD", "INF") else "ADT"
    try:
        priced = ancillary_prices(codes, origin, destination, channel, currency)
        note = None
    except PricingError as e:
        priced, note = {}, ("Pricing unavailable: catalogue price" if e.unavailable else f"Pricing: {e.message}; catalogue price")
    for c in categories:
        for i in c.get("items") or []:
            p = priced.get(str(i["code"]).upper())
            i["catalogPrice"], i["catalogCurrency"] = i.get("price"), i.get("currency")
            if p and p.get("priced"):
                i["price"], i["currency"] = (p.get("totals") or p.get("prices") or {}).get(ptc, 0), p["currency"]
                i["prices"], i["priceSource"], i["pricingUnit"] = p.get("totals") or p.get("prices"), "pricing", p.get("pricingUnit")
                i["refundable"] = p.get("refundable")
            else:
                i["priceSource"] = "catalogue"
                i["priceNote"] = note or "Not priced in Pricing: catalogue price"
    return categories


def price_ssrs(catalog: dict, origin: str, destination: str, channel: str, currency: str) -> dict:
    """SSR codes with their Pricing price (most are free): `price`, `currency`, `priced`. In place."""
    codes = [c["code"] for c in catalog.get("codes") or []]
    try:
        priced, note = ancillary_prices(codes, origin, destination, channel, currency), None
    except PricingError as e:
        priced, note = {}, ("Pricing unavailable: SSR prices not shown" if e.unavailable else e.message)
    for c in [*(catalog.get("codes") or []), *[x for g in catalog.get("groups") or [] for x in g.get("codes") or []]]:
        p = priced.get(str(c["code"]).upper())
        c["priced"] = bool(p and p.get("priced"))
        c["price"] = (p.get("totals") or {}).get("ADT", 0) if c["priced"] else 0
        c["prices"] = p.get("totals") if c["priced"] else None
        c["currency"] = p["currency"] if c["priced"] else currency
    catalog["pricingNote"] = note
    return catalog
