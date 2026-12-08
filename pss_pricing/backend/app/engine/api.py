"""Engine endpoints: /shop, /quote, /reprice, /reissue-quote, /refund-quote, /quotes/{id}, /taxes/simulate,
/transactions, /sales-report, /ancillary-prices."""

from __future__ import annotations

import json
import time as clock
import uuid
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from typing import Annotated, Any

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.crud import page_params
from app.deps import Db, Now
from app.engine import aftersales, core
from app.engine.core import Ctx, Pax, Seg, fail, final
from app.engine.data import Snapshot, effective, snapshot
from app.engine.schemas import (
    QuoteRequest, QuoteResponse, RefundRequest, ReissueRequest, RepriceRequest, SegmentIn, ShopRequest, ShopResponse, TaxSimRequest, TransactionIn,
)
from app.errors import ApiError
from app.history import User
from app.inventory import get_inventory
from app.models import Quote, TourCode, Transaction
from app.money import D, ZERO, num
from app.schemas import ApiModel

router = APIRouter(tags=["Engine"])
ADULT_TYPES = core.ADULT_KINDS


def _json(o: Any) -> Any:
    if isinstance(o, Decimal):
        return float(o)
    if isinstance(o, datetime):
        return o.astimezone(UTC).isoformat().replace("+00:00", "Z")
    if isinstance(o, date):
        return o.isoformat()
    raise TypeError(type(o))


def jsonable(o: Any) -> Any:
    return json.loads(json.dumps(o, default=_json))


def respond(o: Any, status: int = 200) -> JSONResponse:
    return JSONResponse(content=jsonable(o), status_code=status)


def aware(dt: datetime | None, default: datetime) -> datetime:
    if dt is None:
        return default
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


# ---------------------------------------------------------------- normalisation (§2.2)


def build_segments(ctx_ref, inv, segments: list[SegmentIn], carrier: str, resolve_flights: bool) -> list[Seg]:
    segs: list[Seg] = []
    for n, s in enumerate(segments, 1):
        seg = Seg(no=s.seg_no or n, type=s.type, origin=s.origin, dest=s.destination, flight_number=(s.flight_number or "").replace(" ", "").upper(),
                  rbd=s.rbd or "", cabin=s.cabin, aircraft=s.aircraft_type, dated_flight_id=s.dated_flight_id)
        if s.type == "AIR":
            dep_date, dep_time, arr_date, arr_time = s.departure_date, s.departure_time, s.arrival_date, s.arrival_time
            if s.dated_flight_id and resolve_flights and (dep_date is None or dep_time is None):
                f = inv.dated_flight(s.dated_flight_id)
                if f:
                    legs = f.get("legs") or []
                    first = next((l for l in legs if l["origin"] == s.origin), None)
                    last = next((l for l in legs if l["destination"] == s.destination), None)
                    day = date.fromisoformat(f["date"])
                    dep_date = dep_date or day
                    if first:
                        dep_time = dep_time or first.get("departureTime")
                    if last and arr_time is None:
                        arr_time = last.get("arrivalTime")
                        arr_date = day + timedelta(days=last.get("arrivalDayOffset") or 0)
                    seg.flight_number = seg.flight_number or f.get("flightNumber", "")
                    seg.aircraft = seg.aircraft or f.get("aircraftType")
            if dep_date is None:
                raise fail("INVALID_ITINERARY", f"Segment {seg.no} {s.origin}-{s.destination}: departureDate is required", status=400)
            if not seg.rbd:
                raise fail("INVALID_ITINERARY", f"Segment {seg.no} {s.origin}-{s.destination}: rbd is required", status=400)
            h, m = (int(x) for x in (dep_time or "12:00").split(":"))
            seg.dep_local = datetime.combine(dep_date, time(h, m))
            seg.dep_utc = (seg.dep_local - ctx_ref.utc_offset(s.origin, dep_date)).replace(tzinfo=UTC)
            if arr_time:
                ah, am = (int(x) for x in arr_time.split(":"))
                ad = arr_date or dep_date
                arr_local = datetime.combine(ad, time(ah, am))
                seg.arr_utc = (arr_local - ctx_ref.utc_offset(s.destination, ad)).replace(tzinfo=UTC)
                if seg.arr_utc < seg.dep_utc:  # arrival next day without arrivalDate
                    seg.arr_utc += timedelta(days=1)
            else:
                km = ctx_ref.distance_km(s.origin, s.destination)
                seg.arr_utc = seg.dep_utc + timedelta(hours=0.5 + km / 750)
            fn = seg.flight_number
            seg.carrier = (s.marketing_carrier or (fn[:2] if len(fn) > 2 and not fn[:2].isdigit() else carrier)).upper()
        segs.append(seg)
    for a, b in zip(segs, segs[1:]):
        if a.dest != b.origin:
            raise fail("INVALID_ITINERARY", f"Segments are not contiguous: {a.origin}-{a.dest} then {b.origin}-{b.dest} (add a SURFACE segment {a.dest}-{b.origin})", status=400)
    if not any(s.air for s in segs):
        raise fail("INVALID_ITINERARY", "At least one AIR segment is required", status=400)
    # travel order
    air = [s for s in segs if s.air]
    for a, b in zip(air, air[1:]):
        if b.dep_utc < a.dep_utc:
            raise fail("INVALID_ITINERARY", f"Segment {b.no} departs before segment {a.no}", status=400)
    return segs


def age_on(dob: date, day: date) -> int:
    return day.year - dob.year - ((day.month, day.day) < (dob.month, dob.day))


def build_pax(snap: Snapshot, passengers, first_day: date) -> list[Pax]:
    out = []
    for n, p in enumerate(passengers, 1):
        ptc = p.type
        if p.dob is not None:
            age = age_on(p.dob, first_day)
            by_age = "ADT" if age >= 12 else "CHD" if age >= 2 else "INF"
            if ptc in ("ADT", "CHD", "INF") and ptc != by_age:
                raise fail("PTC_AGE_MISMATCH", f"Passenger {p.id or n}: type {ptc} does not match age {age} at the first departure ({by_age})", paxId=p.id or str(n))
            ptc = ptc or by_age
            pt = snap.pax_types.get(ptc)
            if pt is not None and ptc not in ("ADT", "CHD", "INF") and ((pt.min_age is not None and age < pt.min_age) or (pt.max_age is not None and age > pt.max_age)):
                raise fail("PTC_AGE_MISMATCH", f"Passenger {p.id or n}: age {age} is outside {ptc} {pt.min_age}–{pt.max_age}", paxId=p.id or str(n))
        if not ptc:
            raise fail("INVALID_PASSENGER", f"Passenger {p.id or n}: give a type or a date of birth", status=400)
        if ptc not in snap.pax_types:
            raise fail("PTC_NOT_ELIGIBLE", f"Passenger type {ptc} is not an active passenger type")
        out.append(Pax(id=p.id or f"P{n}", ptc=ptc, with_seat=ptc != "INF" or bool(p.infant_with_seat)))
    adults = sum(1 for x in out if snap.pax_types[x.ptc].type in ADULT_TYPES)
    minors = [x for x in out if snap.pax_types[x.ptc].type in ("CHILD", "INFANT")]
    lap = sum(1 for x in out if x.ptc == "INF" and not x.with_seat)
    if minors and adults == 0:
        raise fail("ACCOMPANIED_TRAVEL", "Children and infants must travel with an adult (step 18)")
    if lap > adults:
        raise fail("ACCOMPANIED_TRAVEL", f"{lap} infants without a seat need {lap} adults (step 18)")
    return out


def check_tour(snap: Snapshot, code: str, ctx: Ctx) -> TourCode:
    t = snap.tour_codes.get(code)

    def bad(reason: str, msg: str):
        return fail("TOUR_CODE_INVALID", msg, reason=reason)

    if t is None or t.status != "ACTIVE":
        raise bad("NOT_FOUND", f"Tour code {code} is not valid")
    sd = ctx.sale_at
    if not (t.booking_date_from <= sd.date() <= t.booking_date_to):
        raise bad("EXPIRED", f"Tour code {code} is not valid on {sd.date()}")
    if not core.in_window(sd.time(), t.time_from, t.time_to):
        raise bad("TIME_RANGE", f"Tour code {code} is only valid {t.time_from}–{t.time_to} GMT")
    if t.max_usage is not None and t.usage_count >= t.max_usage:
        raise bad("USAGE_LIMIT", "Tour code usage limit reached")
    if t.booking_only and ctx.reissue:
        raise bad("BOOKING_ONLY", f"Tour code {code} cannot be applied on a reissue")
    seats = sum(1 for p in ctx.pax if p.ptc != "INF" or p.with_seat)
    if t.min_pax and seats < t.min_pax or t.max_pax and seats > t.max_pax:
        raise bad("PAX_COUNT", f"Tour code {code} needs {t.min_pax}–{t.max_pax or '∞'} passengers")
    if t.flight_numbers and not all(s.flight_number in t.flight_numbers for s in ctx.segs if s.air):
        raise bad("FLIGHT", f"Tour code {code} is not valid on these flights")
    first = next(s for s in ctx.segs if s.air)
    if t.first_airports and first.origin not in t.first_airports:
        raise bad("FIRST_AIRPORT", f"Tour code {code} is not valid from {first.origin}")
    # POS entries are countries (older codes) or airports (TourCodeCreate.html): an airport matches the POS country it is in
    if t.points_of_sale and ctx.pos not in t.points_of_sale and not any(len(p) == 3 and ctx.ref.country(p) == ctx.pos for p in t.points_of_sale):
        raise bad("POINT_OF_SALE", f"Tour code {code} is not valid at POS {ctx.pos}")
    if t.channels and ctx.channel not in t.channels:
        raise bad("CHANNEL", f"Tour code {code} is not valid in channel {ctx.channel}")
    if t.agencies and ctx.agency_id not in t.agencies:
        raise bad("AGENCY", f"Tour code {code} is not authorised for this agency")
    return t


def check_promo(snap: Snapshot, code: str, ctx: Ctx):
    p = snap.promo_codes.get(code)
    if p is None or not effective(ctx.sale_at.date(), p.effective_from, p.effective_to) or (p.channels and ctx.channel not in p.channels):
        raise fail("PROMO_CODE_INVALID", f"Promo code {code} is not valid")
    linked = [w for w in snap.web_classes if code in (w.promo_codes or [])]
    if linked and not any(effective(ctx.sale_at.date(), w.promo_valid_from, w.promo_valid_to) for w in linked):
        raise fail("PROMO_CODE_INVALID", f"Promo code {code} is not valid")  # outside every web class's promo validity
    return p


def make_ctx(db: Session, now: datetime, *, segments, passengers, channel, pos, currency, sale_at, booking_at=None, tour_code=None, promo_code=None, agency_id=None,
             ticketing_country=None, allow_fallback=True, trace=True, detail=True, reissue=False, resolve_flights=True, snap=None, ref=None, segs=None, pax=None) -> Ctx:
    s = get_settings()
    snap = snap or snapshot(db, s.carrier)
    inv = get_inventory()
    ref = ref or inv.reference()
    segs = segs or build_segments(ref, inv, segments, s.carrier, resolve_flights)
    first_day = next(x for x in segs if x.air).dep_local.date()
    pax = pax or build_pax(snap, passengers, first_day)
    pay = currency
    allowed = snap.pos_currencies.get(pos)
    if pay is None:
        pay = allowed[1] if allowed else (ref.currency_of_country(pos) or "BDT")
        if pay not in snap.currencies:
            pay = "BDT"
    if pay not in snap.currencies:
        raise fail("RATE_NOT_FOUND", f"Currency {pay} has no active exchange rate")
    if allowed and pay not in allowed[0]:
        raise fail("CURRENCY_NOT_ALLOWED", f"{pay} is not a sale currency at POS {pos} (allowed: {', '.join(allowed[0])})")
    sale = aware(sale_at, now)
    fb = allow_fallback and s.fallback_enabled and channel not in s.fallback_disabled_channels
    ctx = Ctx(snap=snap, ref=ref, segs=segs, pax=pax, channel=channel, pos=pos, ticketing_country=ticketing_country or pos, payment_ccy=pay, sale_at=sale,
              booking_at=aware(booking_at, sale), now=now, allow_fallback=fb, tour_code=tour_code, promo_code=promo_code, agency_id=agency_id, reissue=reissue,
              detail=detail, trace=[] if trace else None)
    for p in pax:
        if p.ptc not in ctx.counts:
            ctx.ptcs.append(p.ptc)
        ctx.counts[p.ptc] = ctx.counts.get(p.ptc, 0) + 1
    ctx.ptcs.sort(key=lambda x: ("ADT", "CHD", "INF").index(x) if x in ("ADT", "CHD", "INF") else 3)
    if tour_code:
        ctx.tour = check_tour(snap, tour_code, ctx)
    if promo_code:
        ctx.promo = check_promo(snap, promo_code, ctx)
    return ctx


# ---------------------------------------------------------------- output (§2.14)


def sale_indicator(ctx: Ctx) -> str:
    origin_country = ctx.ref.country(ctx.segs[0].origin)
    return ("SI" if ctx.pos == origin_country else "SO") + ("TI" if ctx.ticketing_country == origin_country else "TO")


def fare_calc(ctx: Ctx, r: dict) -> str:
    comps = {i: c for c in r["comps"] for i in c.idx}
    parts = [ctx.segs[0].origin]
    for n, s in enumerate(ctx.segs):
        if not s.air:
            parts[-1] = parts[-1] + "//" + s.dest if n else s.origin
            continue
        c = comps[n]
        transfer = n != c.idx[-1] and ctx.kinds.get(n) == "TRANSFER"
        parts.append(f"{s.carrier} {'X/' if transfer else ''}{s.dest}")
        if n == c.idx[-1]:
            a = c.ptc_amounts.get("ADT") or next(iter(c.ptc_amounts.values()))
            for point, amt, ccy in a["q"]:
                parts.append(f"Q{point}{ccy}{amt:.2f}")
            parts.append(f"{'' if c.ccy == r['pricingCurrency'] else c.ccy}{a['base']:.2f} {c.fare_basis}")
    first = ctx.ptcs[0]
    parts.append(f"{r['pricingCurrency']}{r['totalsBy'][first]['fare']}END")
    roe = [f"{k}{v.normalize():f}" for k, v in sorted(ctx.rates_used.items())]
    if roe:
        parts.append("ROE " + " ".join(roe) + " BDT")
    return " ".join(parts)


def penalties_out(ctx: Ctx, comps, journey_od, at: date) -> list[dict]:
    out = []
    for c in comps:
        for ptc in ctx.ptcs:
            ptc_key = "INS" if ptc == "INF" and not core._inf_with_seat(ctx) else ptc
            if c.fallback:
                p = None
                sec = core.fallback_penalty(ctx.payment_ccy)
            else:
                p = core.find_penalty(ctx.snap, c.fc.code, ptc_key, (c.origin, c.dest), journey_od, at)
                sec = {"reissue": p.reissue, "refund": p.refund, "void": p.void} if p else core.fallback_penalty(ctx.payment_ccy)
            out.append({"compNo": c.no, "segNos": [ctx.segs[i].no for i in c.idx], "fareBasis": c.fare_basis, "ptc": ptc, "penaltyId": p.id if p else None,
                        "filed": p is not None, "noPenalty": ptc_key == "INS", **sec})
        ctx.t(19, c.key, c.row, "ATTACHED", "")
        ctx.t(20, c.key, c.row, "ATTACHED", "")
    return out


def quote_output(ctx: Ctx, r: dict, quote_id: str, created: datetime, version: int, request_id: str | None) -> dict:
    pay, pricing = r["paymentCurrency"], r["pricingCurrency"]
    comps = r["comps"]
    comp_of = {i: c for c in comps for i in c.idx}

    def comp_out(c) -> dict:
        return {
            "compNo": c.no, "from": c.origin, "to": c.dest, "segNos": [ctx.segs[i].no for i in c.idx], "direction": c.direction, "half": c.half,
            "market": {"from": c.market[0], "to": c.market[1]}, "viaPoints": c.via, "fareBasis": c.fare_basis, "rbd": c.rbd, "cabin": c.fc.cabin if c.fc else ctx.segs[c.idx[0]].cabin,
            "ruleCode": c.row.rule_code if c.row else None, "fareId": c.row.id if c.row else None, "source": c.source, "construction": c.construction,
            "filedCurrency": c.ccy, "fallback": c.fallback,
            "perPtc": {p: {"fare": a["base"], "yq": a["yq"], "yr": a["yr"], "q": sum((x[1] for x in a["q"]), ZERO), "source": a["source"], "discounts": a["discounts"]}
                       for p, a in c.ptc_amounts.items()},
        }

    per_pax = []
    for p in ctx.pax:
        t = r["totalsBy"][p.ptc]
        per_pax.append({
            "paxId": p.id, "ptc": p.ptc, "withSeat": p.with_seat, "fare": t["fare"], "fareCurrency": pricing, "baseFare": t["base"], "equivalentFarePaid": t["base"] if pricing != pay else None,
            "surcharges": [{"code": k, "amount": v} for k, v in t["surchargeLines"].items()], "taxes": t["taxLines"], "discounts": t["discounts"], "total": t["unit"],
            "fallback": any(c.fallback for c in comps),
        })
    per_seg = []
    for i, s in enumerate(ctx.segs):
        if not s.air:
            continue
        c = comp_of[i]
        by = {}
        for ptc in ctx.ptcs:
            tx = [x for x in r["taxes"][ptc] if x["segNo"] == s.no]
            base, sur = r["segBase"].get((i, ptc), ZERO), r["segSurch"].get((i, ptc), ZERO)
            taxes = sum((x["amount"] for x in tx if not x["includedInBaseFare"]), ZERO)
            by[ptc] = {"base": base, "surcharges": sur, "taxes": taxes, "total": base + sur + taxes, "taxLines": [{"code": x["code"], "amount": x["amount"]} for x in tx]}
        per_seg.append({"segNo": s.no, "origin": s.origin, "destination": s.dest, "flightNumber": s.flight_number or None, "datedFlightId": s.dated_flight_id,
                        "departureDate": s.dep_local.date(), "departureAt": s.dep_utc, "rbd": s.rbd, "fareBasis": c.fare_basis, "compNo": c.no, "fallback": c.fallback, "byPtc": by})
    tb = r["totalsBy"]
    totals = {
        "currency": pay, "pricingCurrency": pricing, "fareTotal": sum((v["fare"] * v["count"] for v in tb.values()), ZERO),
        "base": sum((v["base"] * v["count"] for v in tb.values()), ZERO), "surcharges": sum((v["surcharges"] * v["count"] for v in tb.values()), ZERO),
        "taxes": sum((v["taxes"] * v["count"] for v in tb.values()), ZERO), "fees": ZERO,
        "discounts": sum((sum((D(d["amount"]) for d in v["discounts"]), ZERO) * v["count"] for v in tb.values()), ZERO), "grand": r["grand"],
        "byPtc": {k: {kk: v[kk] for kk in ("count", "fare", "base", "surcharges", "taxes", "unit", "subtotal")} for k, v in tb.items()},
    }
    air = [s for s in ctx.segs if s.air]
    journey_od = (air[0].origin, ctx.segs[ctx.legs[0][1][-1]].dest if ctx.jt != "OW" else air[-1].dest)
    tl = core.time_limits(ctx, comps)
    expires = min(tl["ticketingTimeLimit"], created + timedelta(minutes=get_settings().quote_validity_minutes))
    if expires <= created:
        expires = created + timedelta(minutes=get_settings().quote_validity_minutes)
    filed = [c for c in comps if not c.fallback]
    endorsements = sorted({(c.rule.get("ticket_endorsement") or {}).get("endorsementText") for c in filed} - {None})
    validity = min([(c.rule.get("tickets") or {}).get("validityDays") or get_settings().ticket_validity_days for c in filed] or [get_settings().ticket_validity_days])
    stays = [core.stay_limits(c.rule["min_max_stay"], air[0].dep_local.date()) for c in filed if c.rule.get("min_max_stay")]
    web = next((ctx.snap.web_by_class.get(c.fc.code) for c in filed if c.fc.code in ctx.snap.web_by_class), None)
    bag_row = next((c.row for c in filed if c.row is not None and c.row.bag is not None), None)
    out = {
        "quoteId": quote_id, "requestId": request_id, "createdAt": created, "expiresAt": expires, "pricingDataVersion": version, "saleAt": ctx.sale_at,
        "channel": ctx.channel, "pos": ctx.pos, "saleIndicator": sale_indicator(ctx), "journeyType": r["journeyType"], "jtSubtype": r["jtSubtype"],
        "multiCity": r["multiCity"], "pricingCurrency": pricing, "paymentCurrency": pay,
        "ratesUsed": [{"currency": k, "rate": v, "basis": "BDT per 1 unit"} for k, v in sorted(ctx.rates_used.items())],
        "pricingUnits": [{"puNo": n, "type": pu["type"], "components": [comp_out(c) for c in pu["components"]]} for n, pu in enumerate(r["pus"], 1)],
        "perPassenger": per_pax, "perSegment": per_seg, "totals": totals, "fareCalcLine": fare_calc(ctx, r),
        "fareBasis": "/".join(comp_of[i].fare_basis for i, s in enumerate(ctx.segs) if s.air),
        "rules": {"endorsements": endorsements, "ticketValidityDays": validity, "minStayDays": core.fmt_days(max(lo for lo, _ in stays)) if stays else None,
                  "maxStayDays": core.fmt_days(min(his)) if (his := [hi for _, hi in stays if hi is not None]) else None, "ruleCodes": sorted({c.row.rule_code for c in filed}),
                  "tourCode": ctx.tour.code if ctx.tour else None, "preventFfpMiles": bool(ctx.tour and ctx.tour.prevent_ffp_miles),
                  "refundable": all(c.fc.refundable and not (c.rule.get("ticket_endorsement") or {}).get("nonRefundable") for c in filed) if filed else None, "changeable": all(c.fc.changeable for c in filed) if filed else None},
        "penalties": penalties_out(ctx, comps, journey_od, ctx.sale_date),
        "webClass": {"brandCode": web.brand_code, "heading": web.heading, "includedBaggageKg": web.included_baggage_kg, "seatIncluded": web.seat_included,
                     "mealIncluded": web.meal_included, "changeText": web.change_text, "refundText": web.refund_text} if web else None,
        "baggage": {"unit": bag_row.bag_unit, "allowance": bag_row.bag, "excessPerKg": bag_row.excess} if bag_row else None,
        "ticketingTimeLimit": tl["ticketingTimeLimit"], "fareTtl": tl["fareTtl"], "timeLimits": tl["sources"], "ttlExpired": tl["ttlExpired"],
        "fallback": r["fallback"], "warnings": ctx.warnings, "trace": ctx.trace,
    }
    if get_inventory().reference().source != "inventory":
        out["warnings"].append("Inventory unreachable: priced with the bundled reference snapshot")
    return out


def run_quote(db: Session, now: datetime, body: QuoteRequest, user: str, kind: str = "QUOTE", store: bool = True) -> dict:
    ctx = make_ctx(db, now, segments=body.segments, passengers=body.passengers, channel=body.channel, pos=body.pos, currency=body.currency, sale_at=body.sale_at,
                   booking_at=body.booking_at, tour_code=body.tour_code, promo_code=body.promo_code, agency_id=body.agency_id, ticketing_country=body.ticketing_country,
                   allow_fallback=body.allow_fallback, trace=body.include_trace)
    r = core.price(ctx)
    qid = "Q" + uuid.uuid4().hex[:15].upper()
    out = quote_output(ctx, r, qid, now, ctx.snap.version, body.request_id)
    if store:
        keys = sorted({f"{c.origin}-{c.dest} {c.rbd}" for c in r["comps"] if c.fallback})
        db.add(Quote(id=qid, kind=kind, created_at=now, expires_at=out["expiresAt"], pricing_data_version=ctx.snap.version, request=jsonable(body.model_dump(by_alias=True, mode="json")),
                     result=jsonable(out), fallback=bool(r["fallback"]), currency=r["paymentCurrency"], total=r["grand"], fallback_keys=keys, created_by=user))
        db.commit()
    return out


# ---------------------------------------------------------------- endpoints


@router.post("/quote", response_model=QuoteResponse, summary="Price one itinerary as booked (AS_BOOKED)")
def quote(db: Db, now: Now, user: User, body: QuoteRequest):
    """SRS 7.3/7.4: journey type, components, fare selection and eligibility, construction, passenger-type amounts, surcharges, taxes,
    currency and rounding, penalties, time limit. Stored; `GET /quotes/{quoteId}` returns it again. Errors (422, `code`): INVALID_ITINERARY (400),
    PTC_AGE_MISMATCH, PTC_NOT_ELIGIBLE, ACCOMPANIED_TRAVEL, NO_APPLICABLE_FARE {reasons}, CURRENCY_NOT_ALLOWED, CURRENCY_CONVERSION_RESTRICTED,
    RATE_NOT_FOUND, TOUR_CODE_INVALID {reason}, PROMO_CODE_INVALID."""
    return respond(run_quote(db, now, body, user))


@router.post("/shop", response_model=ShopResponse, summary="Lowest fare per RBD for many journeys (LOWEST_PER_RBD)")
def shop(db: Db, now: Now, body: ShopRequest):
    """For each journey and each RBD: the journey priced with that RBD on every segment (no trace, not stored). An RBD that cannot be priced
    returns `available: false` with the error instead of failing the batch."""
    t0 = clock.perf_counter()
    s = get_settings()
    snap = snapshot(db, s.carrier)
    inv = get_inventory()
    ref = inv.reference()
    from app.engine.schemas import PassengerIn

    pax_in = [PassengerIn(id=f"{ptc}{i + 1}", type=ptc) for ptc, n in body.passengers.items() for i in range(max(0, int(n)))]
    if not pax_in:
        raise ApiError(400, "Validation failed", {"passengers": "At least one passenger"})
    journeys_out = []
    currency = None
    pax = None
    for j in body.journeys:
        prices: dict[str, dict] = {}
        try:
            base_segs = build_segments(ref, inv, [seg.model_copy(update={"rbd": seg.rbd or "Y"}) for seg in j.segments], s.carrier, resolve_flights=False)
        except ApiError as e:
            journeys_out.append({"journeyId": j.journey_id, "prices": {rbd: {"rbd": rbd, "available": False, "error": {"code": e.code, "message": e.message}} for rbd in j.rbds}})
            continue
        for rbd in dict.fromkeys(j.rbds):
            segs = [Seg(**{**seg.__dict__, "rbd": rbd if seg.air else seg.rbd}) for seg in base_segs]
            try:
                if pax is None:
                    pax = build_pax(snap, pax_in, next(x for x in segs if x.air).dep_local.date())
                ctx = make_ctx(db, now, segments=None, passengers=None, channel=body.channel, pos=body.pos, currency=body.currency, sale_at=body.sale_at,
                               tour_code=body.tour_code, promo_code=body.promo_code, agency_id=body.agency_id, allow_fallback=body.allow_fallback, trace=False,
                               detail=False, snap=snap, ref=ref, segs=segs, pax=pax)
                r = core.price(ctx)
                currency = r["paymentCurrency"]
                tb = r["totalsBy"]
                comp_of = {i: c for c in r["comps"] for i in c.idx}
                per = {p: {"base": v["base"], "surcharges": v["surcharges"], "taxes": v["taxes"], "total": v["unit"]} for p, v in tb.items()}
                adt = tb.get("ADT")
                # Same sources as the full quote (quote_output): baggage of the filed fare, refundable/changeable of the fare classes
                filed = [c for c in r["comps"] if not c.fallback]
                bag_row = next((c.row for c in filed if c.row is not None and c.row.bag is not None), None)
                prices[rbd] = {
                    "rbd": rbd, "available": True, "fareBasis": "/".join(comp_of[i].fare_basis for i, x in enumerate(segs) if x.air), "fallback": bool(r["fallback"]),
                    "currency": currency, "adult": adt["base"] if adt else None, "child": tb["CHD"]["base"] if "CHD" in tb else None,
                    "infant": tb["INF"]["base"] if "INF" in tb else None, "taxPerPax": (adt["taxes"] + adt["surcharges"]) if adt else None, "perPax": per,
                    "total": r["grand"], "journeyType": r["journeyType"],
                    "baggage": {"unit": bag_row.bag_unit, "allowance": bag_row.bag, "excessPerKg": bag_row.excess} if bag_row else None,
                    "refundable": all(c.fc.refundable and not (c.rule.get("ticket_endorsement") or {}).get("nonRefundable") for c in filed) if filed else None,
                    "changeable": all(c.fc.changeable for c in filed) if filed else None,
                }
            except ApiError as e:
                prices[rbd] = {"rbd": rbd, "available": False, "error": {"code": e.code, "message": e.message, **({"reasons": e.extra["reasons"][:5]} if "reasons" in e.extra else {})}}
        journeys_out.append({"journeyId": j.journey_id, "prices": prices})
    return respond({"pricingDataVersion": snap.version, "currency": currency or body.currency or "BDT", "saleAt": aware(body.sale_at, now),
                    "elapsedMs": round((clock.perf_counter() - t0) * 1000, 1), "journeys": journeys_out})


def load_quote(db: Session, quote_id: str) -> Quote:
    q = db.get(Quote, quote_id)
    if q is None:
        raise ApiError(404, "Quote not found", code="QUOTE_NOT_FOUND")
    return q


@router.get("/quotes/{quote_id}", response_model=QuoteResponse, summary="A stored quote (also reissue and refund quotes)")
def get_quote(db: Db, quote_id: str):
    q = load_quote(db, quote_id)
    return respond({**q.result, "kind": q.kind})


@router.post("/reprice", summary="Re-run a stored quote at a new sale time; returns the new quote and a diff")
def reprice(db: Db, now: Now, user: User, body: RepriceRequest):
    old = load_quote(db, body.quote_id)
    if old.kind != "QUOTE":
        raise ApiError(400, "Only a fare quote can be repriced", code="NOT_A_FARE_QUOTE")
    req = QuoteRequest.model_validate(old.request)
    req.sale_at = aware(body.sale_at, now)
    req.booking_at = req.booking_at or aware(old.result.get("saleAt") and datetime.fromisoformat(old.result["saleAt"].replace("Z", "+00:00")), now)
    new = run_quote(db, now, req, user)
    before, after = D(old.result["totals"]["grand"]), D(new["totals"]["grand"])
    by_ptc = {p: {"before": old.result["totals"]["byPtc"].get(p, {}).get("unit"), "after": v["unit"]} for p, v in new["totals"]["byPtc"].items()}
    return respond({"quote": new, "diff": {"previousQuoteId": old.id, "currency": new["paymentCurrency"], "previousCurrency": old.currency, "totalBefore": before, "totalAfter": after,
                                            "delta": after - before if old.currency == new["paymentCurrency"] else None, "changed": before != after or old.result["fareBasis"] != new["fareBasis"],
                                            "fareBasisBefore": old.result["fareBasis"], "fareBasisAfter": new["fareBasis"], "byPtc": by_ptc,
                                            "versionBefore": old.pricing_data_version, "versionAfter": new["pricingDataVersion"]}})


@router.post("/reissue-quote", summary="SRS 7.5: additional collection, penalty and residual for a change")
def reissue_quote(db: Db, now: Now, user: User, body: ReissueRequest):
    return respond(aftersales.reissue(db, now, user, body))


@router.post("/refund-quote", summary="SRS 7.6: refund amount, penalty and retained taxes")
def refund_quote(db: Db, now: Now, user: User, body: RefundRequest):
    return respond(aftersales.refund(db, now, user, body))


@router.post("/taxes/simulate", tags=["Taxes"], summary="Taxes Simulation (SRS 2.15): a quote restricted to the tax stage")
def simulate_taxes(db: Db, now: Now, body: TaxSimRequest):
    """Prices DEP→ARR one way and the round trip DEP→ARR→DEP (return on `returnDate`, default trip date + 7 days) for one passenger and
    returns only the tax lines, by tax code with the sector rate. `grandTotal` = OW total + RT total (the design's "Total Taxes").
    `internationalLegs` / `domesticLegs` keep only taxes flagged for international / domestic legs (the Applicability checkboxes).
    `fareBasis` fixes the RBD (its RBD letter); else `rbd`, else Y."""
    s = get_settings()
    snap = snapshot(db, s.carrier)
    rbd = body.rbd or (snap.classes[body.fare_basis].rbd if body.fare_basis and body.fare_basis in snap.classes else "Y")
    from app.engine.schemas import PassengerIn

    def keep(t) -> bool:
        return t is None or (body.international_legs and t.international) or (body.domestic_legs and t.domestic)

    def run(segs):
        ctx = make_ctx(db, now, segments=segs, passengers=[PassengerIn(type=body.pax_type)], channel=body.channel, pos=body.point_of_sale or body.issuing_country,
                       currency=body.currency, sale_at=None, trace=False, resolve_flights=False)
        r = core.price(ctx)
        taxes = {t.id: t for t in ctx.snap.taxes}
        by_code: dict[str, dict] = {}
        for x in r["taxes"][ctx.ptcs[0]]:
            if not keep(taxes.get(x["taxId"])):
                continue
            e = by_code.setdefault(x["code"], {"code": x["code"], "name": x["name"], "amount": ZERO, "segNos": [], "rates": []})
            e["amount"] += x["amount"]
            e["segNos"].append(x["segNo"])
            if x.get("rate") and x["rate"] not in e["rates"]:
                e["rates"].append(x["rate"])
        lines = [{"code": e["code"], "name": e["name"], "rate": " / ".join(e["rates"]), "amount": e["amount"], "segNos": e["segNos"]} for e in by_code.values()]
        return {"lines": lines, "total": sum((x["amount"] for x in lines), ZERO), "currency": r["paymentCurrency"], "fareBasis": "/".join(sorted({c.fare_basis for c in r["comps"]})),
                "fallback": bool(r["fallback"])}

    ow = run([SegmentIn(origin=body.departure, destination=body.arrival, departure_date=body.trip_date, rbd=rbd)])
    ret = body.return_date or body.trip_date + timedelta(days=7)
    rt = run([SegmentIn(origin=body.departure, destination=body.arrival, departure_date=body.trip_date, rbd=rbd),
              SegmentIn(origin=body.arrival, destination=body.departure, departure_date=ret, rbd=rbd)])
    return respond({"ow": ow, "rt": rt, "grandTotal": ow["total"] + rt["total"], "currency": ow["currency"], "returnDate": ret})


# ---------------------------------------------------------------- ledger (§5)


class TransactionOut(ApiModel):
    id: int
    type: str
    transaction_at: datetime
    ticket_number: str
    original_ticket_number: str | None
    conjunction_numbers: list[str]
    pnr: str
    pax_id: str
    ptc: str
    quote_id: str | None
    pricing_data_version: int | None
    fare_calc_line: str
    fare_bases: list[str]
    currency: str
    fare: float
    equivalent_fare: float | None
    fare_currency: str | None
    surcharges: list
    taxes: list
    charges: list
    additional_collection: float
    refund_amount: float
    taxes_retained: float
    discounts: list
    commission: dict | None
    net_revenue: float
    pos: str
    office_id: str
    channel: str
    agency_id: str
    user: str
    fop: dict | None
    tour_code: str | None
    fallback_priced: bool


@router.post("/transactions", response_model=TransactionOut, status_code=201, tags=["Ledger"], response_model_by_alias=True,
             summary="Record an ISSUE / REISSUE / EXCHANGE / REFUND / VOID (immutable ledger row)")
def create_transaction(db: Db, now: Now, user: User, body: TransactionIn):
    """Amounts come from the quote: ISSUE uses the fare quote (one row per passenger: give `paxId`), REISSUE the reissue quote (additional collection,
    penalty), REFUND / VOID the refund quote. Ticket numbers are Inventory's (D10). ISSUE counts a tour-code use; VOID / REFUND give it back."""
    q = load_quote(db, body.quote_id) if body.quote_id else None
    if body.fop and any(len("".join(ch for ch in str(v) if ch.isdigit())) > 4 for k, v in body.fop.items() if "card" in k.lower() or k.lower() in ("ccnumber", "number")):
        raise ApiError(400, "Validation failed", {"fop": "Never send a full card number: ccLast4 only"})
    row = Transaction(type=body.type, transaction_at=aware(body.transaction_at, now), ticket_number=body.ticket_number, original_ticket_number=body.original_ticket_number,
                      conjunction_numbers=body.conjunction_numbers, pnr=body.pnr, pax_id=body.pax_id or "", user=user, fop=body.fop, office_id=body.office_id,
                      agency_id=body.agency_id, currency="BDT", surcharges=[], taxes=[], charges=[], discounts=[])
    if q is not None:
        res = q.result
        row.quote_id, row.pricing_data_version = q.id, q.pricing_data_version
        row.channel, row.pos = body.channel or res.get("channel") or "", body.pos or res.get("pos") or ""
    else:
        row.channel, row.pos = body.channel or "", body.pos or ""
    if body.type == "ISSUE":
        if q is None or q.kind != "QUOTE":
            raise ApiError(400, "Validation failed", {"quoteId": "ISSUE needs the fare quote"})
        res = q.result
        pax = next((p for p in res["perPassenger"] if p["paxId"] == body.pax_id), None) if body.pax_id else res["perPassenger"][0]
        if pax is None:
            raise ApiError(400, "Validation failed", {"paxId": "No such passenger on the quote"})
        if res.get("fallback") and not get_settings().fallback_enabled:
            raise ApiError(409, "This quote is fallback-priced and fallback ticketing is disabled", code="FALLBACK_TICKETING_DISABLED")
        row.pax_id, row.ptc, row.currency = pax["paxId"], pax["ptc"], res["paymentCurrency"]
        row.fare_calc_line, row.fare_bases = res["fareCalcLine"], res["fareBasis"].split("/")
        row.fare, row.fare_currency = D(pax["baseFare"]), res["pricingCurrency"]
        row.equivalent_fare = D(pax["equivalentFarePaid"]) if pax.get("equivalentFarePaid") is not None else None
        row.surcharges, row.taxes, row.discounts = pax["surcharges"], pax["taxes"], pax["discounts"]
        row.tour_code = res["rules"].get("tourCode")
        row.fallback_priced = bool(res.get("fallback"))
    elif body.type in ("REISSUE", "EXCHANGE"):
        if q is None or q.kind != "REISSUE":
            raise ApiError(400, "Validation failed", {"quoteId": f"{body.type} needs the reissue quote"})
        res = q.result
        row.currency, row.ptc = res["currency"], res["passengers"][0]["ptc"] if res.get("passengers") else "ADT"
        row.additional_collection = D(res["totalToCollect"])
        row.charges = [{"type": "REISSUE_PENALTY", "amount": res["penalty"]["amount"], "currency": res["currency"]}]
        row.taxes = [{"code": t["code"], "amount": t["amount"]} for t in res.get("additionalTaxes", [])]
        row.fare = D(res["additionalFare"])
        row.fare_calc_line = res.get("fareCalcLine") or ""
        row.original_ticket_number = body.original_ticket_number or res.get("exchangeBox")
        row.fallback_priced = bool(res.get("newQuote", {}).get("fallback"))
    else:  # REFUND, VOID
        if q is None or q.kind != "REFUND":
            raise ApiError(400, "Validation failed", {"quoteId": f"{body.type} needs the refund quote"})
        res = q.result
        row.currency = res["currency"]
        row.refund_amount = D(res["refundAmount"])
        row.taxes_retained = sum((D(t["amount"]) for t in res.get("taxesRetained", [])), ZERO)
        row.charges = [{"type": f"{body.type}_PENALTY", "amount": res["penalty"]["amount"], "currency": res["currency"]}]
    # commission and net revenue (7.8.4)
    commission_value = ZERO
    if body.commission:
        basis = row.fare
        if "amount" in body.commission:
            commission_value = D(body.commission["amount"])
        elif "rate" in body.commission:
            commission_value = (basis * D(body.commission["rate"]) / 100).quantize(Decimal("0.01"))
        row.commission = {**body.commission, "basis": float(basis), "value": float(commission_value)}
    taxes_rev = sum((D(t["amount"]) for t in row.taxes if t.get("includeInRevenue")), ZERO)
    charges = sum((D(c["amount"]) for c in row.charges), ZERO)
    if body.type == "ISSUE":
        row.net_revenue = row.fare + sum((D(x["amount"]) for x in row.surcharges), ZERO) + taxes_rev - commission_value
    elif body.type in ("REISSUE", "EXCHANGE"):
        row.net_revenue = row.fare + charges - commission_value  # additional fare + reissue penalty
    else:
        row.net_revenue = -row.refund_amount  # the issue row counted the full sale; the retained penalty stays as revenue
    # tour-code usage (§3 of spec 06): ISSUE counts, VOID / REFUND give back
    tc = row.tour_code
    if body.type in ("VOID", "REFUND") and body.original_ticket_number:
        orig = db.scalar(select(Transaction).where(Transaction.ticket_number == body.original_ticket_number, Transaction.type == "ISSUE"))
        tc = orig.tour_code if orig else None
    if tc:
        t = db.scalar(select(TourCode).where(TourCode.code == tc))
        if t is not None:
            t.usage_count = max(0, t.usage_count + (1 if body.type == "ISSUE" else -1 if body.type in ("VOID", "REFUND") else 0))
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("/transactions", tags=["Ledger"], summary="Ledger rows, newest first")
def list_transactions(db: Db, request: Request):
    q = request.query_params
    stmt = select(Transaction)
    for k, col in (("type", Transaction.type), ("pnr", Transaction.pnr), ("ticketNumber", Transaction.ticket_number), ("channel", Transaction.channel)):
        if q.get(k):
            stmt = stmt.where(col == q[k].upper() if k != "ticketNumber" else col == q[k])
    page, size = page_params(request)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Transaction.id.desc()).offset((page - 1) * size).limit(size)).all()
    return respond({"items": [TransactionOut.model_validate(r).model_dump(by_alias=True, mode="json") for r in rows], "total": total, "page": page, "pageSize": size})


@router.get("/sales-report", tags=["Ledger"], summary="Sales report (SRS 7.8): ledger rows and totals")
def sales_report(db: Db, now: Now, from_: Annotated[date | None, Query(alias="from")] = None, to: date | None = None, pos: str | None = None, channel: str | None = None,
                 agency: str | None = None, type: str | None = None, currency: str | None = None):
    start = from_ or (now.date() - timedelta(days=30))
    end = to or now.date()
    stmt = select(Transaction).where(Transaction.transaction_at >= datetime.combine(start, time(0), UTC), Transaction.transaction_at < datetime.combine(end + timedelta(days=1), time(0), UTC))
    for v, col in ((pos, Transaction.pos), (channel, Transaction.channel), (agency, Transaction.agency_id), (type, Transaction.type), (currency, Transaction.currency)):
        if v:
            stmt = stmt.where(col == (v.upper() if col is not Transaction.agency_id else v))
    rows = db.scalars(stmt.order_by(Transaction.transaction_at)).all()
    totals: dict[str, dict] = {}
    for r in rows:
        t = totals.setdefault(r.currency, {"currency": r.currency, "transactions": 0, "baseFare": ZERO, "taxes": ZERO, "surcharges": ZERO, "additionalCharges": ZERO,
                                             "reissueCharges": ZERO, "refunds": ZERO, "commission": ZERO, "netRevenue": ZERO, "fallbackPriced": 0})
        t["transactions"] += 1
        if r.type == "ISSUE":
            t["baseFare"] += D(r.fare)
            t["taxes"] += sum((D(x["amount"]) for x in r.taxes), ZERO)
            t["surcharges"] += sum((D(x["amount"]) for x in r.surcharges), ZERO)
        if r.type in ("REISSUE", "EXCHANGE"):
            t["reissueCharges"] += D(r.additional_collection)
        t["additionalCharges"] += sum((D(c["amount"]) for c in r.charges), ZERO)
        t["refunds"] += D(r.refund_amount)
        t["commission"] += D((r.commission or {}).get("value") or 0)
        t["netRevenue"] += D(r.net_revenue)
        t["fallbackPriced"] += int(r.fallback_priced)
    return respond({"from": start, "to": end, "rows": [TransactionOut.model_validate(r).model_dump(by_alias=True, mode="json") for r in rows], "totals": list(totals.values())})


# ---------------------------------------------------------------- ancillary prices


@router.get("/ancillary-prices", tags=["Ancillaries"], summary="Prices of Inventory ancillary / SSR codes for a sector, channel and currency")
def ancillary_prices(db: Db, now: Now, codes: str = "", origin: str | None = None, destination: str | None = None, channel: str = "WEB", currency: str | None = None,
                     fare_basis: Annotated[str | None, Query(alias="fareBasis")] = None, travel_date: Annotated[date | None, Query(alias="travelDate")] = None,
                     seat_map_id: Annotated[int | None, Query(alias="seatMapId", description="Inventory seat-map id: adds `seatPrices` (optional)")] = None):
    """Route price (lowest priority number) > base price; CHD/INF from their own price or the ADT price. `priced: false` = not sellable.
    Taxes per `taxHandling`: EXCLUSIVE adds taxPercent, INCLUSIVE reports the tax inside the price, EXEMPT none.
    A price limited to city pairs applies only when origin/destination is one of them (either direction). Optional extras per item:
    `featured`, `passengerType` ("" = all), `cityPairs`, `tierDiscount` {tier, pct}. With `seatMapId`, `seatPrices` lists the published
    seat prices of that Inventory seat map in the requested currency (empty when the sector is not one of its city pairs)."""
    from app.resources.common import CHANNEL_ALIASES

    s = get_settings()
    snap = snapshot(db, s.carrier)
    ch = CHANNEL_ALIASES.get(channel.upper(), channel.upper())
    wanted = [c.strip().upper() for c in codes.split(",") if c.strip()] or sorted(snap.ancillaries)
    pay = (currency or "BDT").upper()
    ctx = Ctx(snap=snap, ref=get_inventory().reference(), segs=[], pax=[], channel=ch, pos="BD", ticketing_country="BD", payment_ccy=pay, sale_at=now, booking_at=now,
              now=now, allow_fallback=False)
    if pay not in snap.currencies:
        raise ApiError(422, f"Currency {pay} has no active exchange rate", code="RATE_NOT_FOUND")
    items = []
    for code in wanted:
        cands = [a for a in snap.ancillaries.get(code, []) if effective(now.date(), a.effective_from, a.effective_to) and (not a.channels or ch in a.channels)
                 and (not a.fare_classes or (fare_basis or "").upper() in a.fare_classes) and _on_city_pairs(getattr(a, "city_pairs", None), origin, destination)]
        if not cands:
            items.append({"code": code, "priced": False})
            continue
        a = cands[0]
        route = None
        if origin and destination:
            rs = [r for r in a.route_prices or [] if {r["origin"], r["destination"]} == {origin.upper(), destination.upper()}]
            route = min(rs, key=lambda r: r.get("priority", 1)) if rs else None
        src_ccy = route["currency"] if route else a.currency
        adt = D(route["adultPrice"]) if route else D(a.base_prices.get("ADT"))
        chd = D(route.get("childPrice")) if route and route.get("childPrice") is not None else (D(a.base_prices["CHD"]) if "CHD" in a.base_prices and not route else adt)
        inf = D(route.get("infantPrice")) if route and route.get("infantPrice") is not None else (D(a.base_prices["INF"]) if "INF" in a.base_prices and not route else chd)
        prices, taxes = {}, {}
        pct = D(a.tax_percent) / 100
        for k, v in (("ADT", adt), ("CHD", chd), ("INF", inf)):
            price = final(ctx, core.convert(ctx, v, src_ccy, pay), pay)
            tax = ZERO if a.tax_handling == "EXEMPT" else final(ctx, price * pct if a.tax_handling == "EXCLUSIVE" else price - price / (1 + pct), pay)
            prices[k], taxes[k] = price, tax
        items.append({"code": code, "priced": True, "priceId": a.id, "name": a.name, "kind": a.kind, "currency": pay, "pricingUnit": a.pricing_unit, "taxHandling": a.tax_handling,
                      "prices": prices, "taxes": taxes, "totals": {k: prices[k] + (taxes[k] if a.tax_handling == "EXCLUSIVE" else ZERO) for k in prices},
                      "route": f"{route['origin']}-{route['destination']}" if route else None, "maxQtyPerBooking": a.max_qty_per_booking,
                      "refundable": a.refundable, "exchangeable": a.exchangeable, "emd": f"{a.emd_subcode}-{a.emd_type}" if a.emd_subcode else None,
                      "pricingDataVersion": snap.version, "featured": bool(getattr(a, "featured", False)), "passengerType": getattr(a, "passenger_type", None) or "",
                      "cityPairs": list(getattr(a, "city_pairs", None) or []), "tierDiscount": getattr(a, "tier_discount", None)})
    out = {"items": items, "currency": pay}
    if seat_map_id is not None:
        from app.models import SeatMapPrice

        smp = db.scalar(select(SeatMapPrice).where(SeatMapPrice.seat_map_id == seat_map_id, SeatMapPrice.status == "ACTIVE"))
        seats = []
        if smp is not None and _on_city_pairs(smp.city_pairs, origin, destination):
            for sp in smp.seats or []:
                seats.append({"seat": sp["seat"], "paxType": sp.get("paxType") or "", "price": final(ctx, core.convert(ctx, D(sp["price"]), sp["currency"], pay), pay),
                              "sourcePrice": D(sp["price"]), "sourceCurrency": sp["currency"]})
        out |= {"seatMapId": seat_map_id, "seatPrices": seats}
    return respond(out)


def _on_city_pairs(pairs: list | None, origin: str | None, destination: str | None) -> bool:
    """True when no city pairs are set, no sector is given, or the sector (either direction) is one of the pairs."""
    if not pairs or not (origin and destination):
        return True
    o, d = origin.upper(), destination.upper()
    return f"{o}-{d}" in pairs or f"{d}-{o}" in pairs
