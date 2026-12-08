"""Reissue (SRS 7.5) and refund (7.6) quotes, with the shared penalty evaluation (spec 05 §4.3, D8, D9)."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session

from app.config import get_settings
from app.engine import core
from app.engine.data import Snapshot, effective, snapshot
from app.engine.schemas import QuoteRequest, RefundRequest, ReissueRequest, SegmentIn
from app.errors import ApiError
from app.models import Quote
from app.money import D, ZERO, q2
from app.resources.penalties import when_hours

USED = ("FLOWN", "CHECKED_IN", "BOARDED")
NOT_OPEN = ("EXCHANGED", "REFUNDED", "VOID", "CLOSED", "SUSPENDED")


def _dt(v: str | None) -> datetime | None:
    return datetime.fromisoformat(v.replace("Z", "+00:00")) if v else None


def _aware(dt: datetime | None, default: datetime) -> datetime:
    if dt is None:
        return default
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


class Original:
    """A stored fare quote seen as the ticket that was issued on it."""

    def __init__(self, db: Session, quote_id: str, issued_at: datetime | None, coupons, now: datetime) -> None:
        q = db.get(Quote, quote_id)
        if q is None or q.kind != "QUOTE":
            raise ApiError(404, "Original fare quote not found", code="QUOTE_NOT_FOUND")
        self.quote, self.res, self.req = q, q.result, QuoteRequest.model_validate(q.request)
        self.issued_at = _aware(issued_at, _dt(self.res["saleAt"]) or q.created_at)
        self.booking_at = _aware(self.req.booking_at, self.issued_at)
        self.currency = self.res["paymentCurrency"]
        self.segs = {s["segNo"]: s for s in self.res["perSegment"]}
        self.order = [s["segNo"] for s in self.res["perSegment"]]
        status = {c.seg_no: c.status for c in coupons}
        unknown = [n for n in status if n not in self.segs]
        if unknown:
            raise ApiError(400, "Validation failed", {"coupons": f"Unknown segNo {unknown}"})
        self.status = {n: status.get(n, "OPEN") for n in self.order}
        used = [self.status[n] in USED for n in self.order]
        if not any(used):
            self.usage = "UNUSED"
        elif all(used[: sum(used)]) and not any(used[sum(used):]):
            self.usage = "PARTIALLY_USED"
        else:
            raise ApiError(422, "Coupons must be used in sequence", code="INVALID_COUPON_SEQUENCE")
        self.flown = [n for n in self.order if self.status[n] in USED]
        self.unused = [n for n in self.order if n not in self.flown]
        closed = [n for n in self.unused if self.status[n] in NOT_OPEN]
        if closed:
            raise ApiError(422, f"Coupons {closed} are not open for use", code="COUPON_NOT_OPEN")
        self.validity_days = self.res["rules"].get("ticketValidityDays") or get_settings().ticket_validity_days
        self.valid_until = self.issued_at + timedelta(days=self.validity_days)
        self.components = [c for pu in self.res["pricingUnits"] for c in pu["components"]]

    def comp_of(self, seg_no: int) -> dict:
        return next(c for c in self.components if seg_no in c["segNos"])

    def journey_od(self) -> tuple[str, str]:
        first = self.segs[self.order[0]]
        out = [c for c in self.components if c["direction"] == "OUT"]
        return first["origin"], (out[-1]["to"] if self.res["journeyType"] != "OW" and out else self.segs[self.order[-1]]["destination"])

    def departure(self, seg_no: int) -> datetime:
        s = self.segs[seg_no]
        return _dt(s.get("departureAt")) or datetime.combine(date.fromisoformat(s["departureDate"]), datetime.min.time(), UTC)


def leg_scope(orig: Original, seg_nos: list[int]) -> str:
    dirs = {orig.comp_of(n)["direction"] for n in seg_nos}
    return "BOTH_LEGS" if len(dirs) > 1 else ("FIRST_LEG" if dirs == {"OUT"} else "RETURN_LEG")


def _pick_row(rows: list[dict], h: float, same_day: bool = False) -> dict | None:
    """The row whose band has started (largest band <= hours to departure), else the earliest band.

    "Same Day By 23:59" rows apply only to an action on the departure day (and then take precedence); otherwise they are
    left out. Sections without such rows behave exactly as before."""
    if not rows:
        return None
    sd = [r for r in rows if r.get("timing") == "SAME_DAY"]
    if sd:
        rows = sd if same_day else ([r for r in rows if r.get("timing") != "SAME_DAY"] or rows)
    ok = [r for r in rows if when_hours(r) <= h]
    return max(ok, key=when_hours) if ok else min(rows, key=when_hours)


def _within(d: date, start: date | None, end: date | None, inclusive: bool | None = True) -> bool:
    """`d` in [start, end]; without Include the boundary dates themselves are excluded."""
    if start and (d < start or (inclusive is False and d == start)):
        return False
    return not (end and (d > end or (inclusive is False and d == end)))


def _row_amount(row: dict, ptc: str, base: Decimal) -> Decimal:
    v = D(row.get("amountAdt") if ptc == "ADT" else row.get("amountChd") if ptc == "CHD" else row.get("amountInf") if ptc == "INF" else row.get("amountAdt"))
    return q2(base * v / 100) if row.get("unit") == "PERCENTAGE" else v


def _waived(snap: Snapshot, kind: str, fare_basis: str, comp: dict, ptc: str, action: datetime, travel: date, booking: date, flights: list[str]) -> bool:
    if kind == "VOID":
        return False
    for w in snap.waivers:
        if w.fare_basis != fare_basis or (w.pax_type != ptc and not (w.pax_type == "INF" and ptc == "INS")):
            continue
        if not ({w.origin, w.destination} == {comp["from"], comp["to"]} or "ALL" in (w.origin, w.destination)):
            continue
        if kind == "REISSUE" and not w.waive_modification or kind == "REFUND" and not w.waive_refund:
            continue
        if not _within(action.date(), w.transaction_from, w.transaction_to, w.transaction_inclusive):
            continue
        if not _within(travel, w.travel_from, w.travel_to, w.travel_inclusive) or not _within(booking, w.booking_from, w.booking_to, w.booking_inclusive):
            continue
        if not effective(travel, w.flight_from, w.flight_to) or not effective(booking, w.booking_period_from, w.booking_period_to):
            continue
        tokens = [t.strip() for t in (w.eligible_flight_numbers or "").split(",") if t.strip()]
        if tokens and not all(core.flight_in(tokens, core.Seg(no=0, type="AIR", origin="", dest="", flight_number=f)) for f in flights if f):
            continue
        return True
    return False


def penalty_for(ctx_like: core.Ctx, orig: Original, kind: str, ptc: str, with_seat: bool, seg_nos: list[int], action: datetime, reissue_count: int = 0) -> dict:
    """The penalty for one passenger (highest over the affected fare components, i.e. per ticket), in the ticket currency."""
    if not seg_nos:
        return {"amount": ZERO, "currency": orig.currency, "waived": False, "firstChangeFree": False, "filed": True, "row": None, "penaltyId": None}
    if ptc == "INF" and not with_seat:
        return {"amount": ZERO, "currency": orig.currency, "waived": False, "firstChangeFree": False, "filed": True, "row": None, "penaltyId": None,
                "note": "Infant without seat: no penalty (SRS 2.16)"}
    snap = ctx_like.snap
    scope = leg_scope(orig, seg_nos)
    first_dep = min(orig.departure(n) for n in seg_nos)
    h = (first_dep - action).total_seconds() / 3600
    same_day = action.astimezone(first_dep.tzinfo or UTC).date() == first_dep.date()
    comps = []
    for n in seg_nos:
        c = orig.comp_of(n)
        if c not in comps:
            comps.append(c)
    best = None
    for c in comps:
        base = core.convert(ctx_like, D(c["perPtc"].get(ptc, c["perPtc"].get("ADT"))["fare"]), c["filedCurrency"], orig.currency)
        rec = None if c["fallback"] else core.find_penalty(snap, c["fareBasis"], "INS" if ptc == "INF" and not with_seat else ptc, (c["from"], c["to"]), orig.journey_od(), orig.issued_at.date())
        sections = {"reissue": rec.reissue, "refund": rec.refund, "void": rec.void} if rec else core.fallback_penalty(orig.currency)
        sec = sections.get(kind.lower())
        filed = rec is not None
        if sec is None:
            res = {"amount": ZERO, "currency": orig.currency, "waived": False, "firstChangeFree": False, "filed": filed, "row": None, "penaltyId": rec.id if rec else None,
                   "note": f"No {kind.lower()} section filed"}
        else:
            rows = [r for r in sec["rows"] if r.get("legScope", "BOTH_LEGS") == scope] or [r for r in sec["rows"] if r.get("legScope", "BOTH_LEGS") == "BOTH_LEGS"]
            if rows:
                row = _pick_row(rows, h, same_day)
                amount = _row_amount(row, ptc, base)
            else:  # both legs affected, only first/return rows filed: their sum
                rf = _pick_row([r for r in sec["rows"] if r.get("legScope") == "FIRST_LEG"], h, same_day)
                rr = _pick_row([r for r in sec["rows"] if r.get("legScope") == "RETURN_LEG"], h, same_day)
                row = {"combined": [rf, rr]}
                amount = sum((_row_amount(r, ptc, base) for r in (rf, rr) if r), ZERO)
            amount = core.convert(ctx_like, amount, sec["currency"], orig.currency) if row.get("unit") != "PERCENTAGE" else amount
            fcf = sec.get("firstChangeFree", "NA")
            free = kind == "REISSUE" and reissue_count == 0 and (fcf == "BOTH_LEGS" or fcf == scope)
            travel = orig.departure(c["segNos"][0]).date()
            flights = [orig.segs[n].get("flightNumber") or "" for n in c["segNos"]]
            waived = _waived(snap, kind, c["fareBasis"], c, ptc, action, travel, orig.booking_at.date(), flights)
            res = {"amount": ZERO if free or waived else amount, "filedAmount": amount, "currency": orig.currency, "waived": waived, "firstChangeFree": free, "filed": filed,
                   "row": row, "penaltyId": rec.id if rec else None, "hoursToDeparture": round(h, 2), "legScope": scope, "fareBasis": c["fareBasis"]}
            if not filed:
                res["warning"] = "PENALTY_NOT_FILED"
        if best is None or res["amount"] > best["amount"]:
            best = res
    return best


def _ctx(db: Session, orig: Original, now: datetime) -> core.Ctx:
    s = get_settings()
    from app.inventory import get_inventory

    return core.Ctx(snap=snapshot(db, s.carrier), ref=get_inventory().reference(), segs=[], pax=[], channel=orig.res["channel"], pos=orig.res["pos"], ticketing_country=orig.res["pos"],
                    payment_ccy=orig.currency, sale_at=now, booking_at=now, now=now, allow_fallback=False)


def _pax_tax(orig_res: dict, ptc: str, seg_nos: list[int] | None = None) -> dict[str, Decimal]:
    out: dict[str, Decimal] = {}
    for s in orig_res["perSegment"]:
        if seg_nos is not None and s["segNo"] not in seg_nos:
            continue
        for t in s["byPtc"].get(ptc, {}).get("taxLines", []):
            out[t["code"]] = out.get(t["code"], ZERO) + D(t["amount"])
    return out


def _store(db: Session, kind: str, now: datetime, body, out: dict, version: int, user: str, currency: str, total: Decimal) -> None:
    from app.engine.api import jsonable

    db.add(Quote(id=out["quoteId"], kind=kind, created_at=now, expires_at=now + timedelta(minutes=get_settings().quote_validity_minutes), pricing_data_version=version,
                 request=jsonable(body.model_dump(by_alias=True, mode="json")), result=jsonable(out), fallback=False, currency=currency, total=total, fallback_keys=[], created_by=user))
    db.commit()


def reissue(db: Session, now: datetime, user: str, body: ReissueRequest) -> dict:
    from app.engine.api import run_quote

    orig = Original(db, body.original_quote_id, body.issued_at, body.coupons, now)
    action = _aware(body.action_at, now)
    if action > orig.valid_until:
        raise ApiError(422, f"The ticket expired on {orig.valid_until.date()}", code="TICKET_EXPIRED")
    if orig.res.get("fallback"):
        pass  # D9 applies alike; the new journey may itself be fallback-priced
    req = orig.req.model_copy(deep=True)
    new_segments = list(body.new_segments)
    if orig.usage == "PARTIALLY_USED":
        flown = [SegmentIn.model_validate(s.model_dump()) for s in orig.req.segments if (s.seg_no or (orig.req.segments.index(s) + 1)) in orig.flown]
        new_segments = flown + new_segments
    req.segments = [s.model_copy(update={"seg_no": None}) for s in new_segments]
    req.sale_at, req.booking_at, req.currency = action, action, orig.currency
    if body.channel:
        req.channel = body.channel
    if body.pos:
        req.pos = body.pos
    req.include_trace = False
    tour = req.tour_code
    if tour and orig.quote.result["rules"].get("tourCode"):
        t = _ctx(db, orig, now).snap.tour_codes.get(tour)
        if t is not None and t.booking_only:
            req.tour_code = None  # "Booking Only" codes are not applied on a reissue
    new = run_quote(db, now, req, user)
    ctx = _ctx(db, orig, action)
    factor = Decimal(str(get_settings().partial_reissue_factor))
    flown_new = list(range(1, len(orig.flown) + 1))
    pax_out, totals = [], {"additionalFare": ZERO, "additionalSurcharges": ZERO, "additionalTaxes": ZERO, "penalty": ZERO, "residualValue": ZERO, "totalToCollect": ZERO}
    add_tax_all: dict[str, Decimal] = {}
    for p_old in orig.res["perPassenger"]:
        ptc = p_old["ptc"]
        p_new = next((p for p in new["perPassenger"] if p["paxId"] == p_old["paxId"]), None) or next(p for p in new["perPassenger"] if p["ptc"] == ptc)
        old_base, new_base = D(p_old["baseFare"]), D(p_new["baseFare"])
        old_s = sum((D(s["amount"]) for s in p_old["surcharges"]), ZERO)
        new_s = sum((D(s["amount"]) for s in p_new["surcharges"]), ZERO)
        if orig.usage == "UNUSED":
            add_fare = max(ZERO, new_base - old_base)
            residual = max(ZERO, old_base - new_base)
            old_tax, new_tax = _pax_tax(orig.res, ptc), _pax_tax(new, ptc)
        else:
            add_fare = max(ZERO, q2(factor * (new_base - old_base)))
            residual = ZERO
            old_tax = _pax_tax(orig.res, ptc, orig.unused)
            new_tax = _pax_tax(new, ptc, [s["segNo"] for s in new["perSegment"] if s["segNo"] not in flown_new])
        add_s = max(ZERO, new_s - old_s)
        add_taxes = [{"code": k, "amount": v - old_tax.get(k, ZERO)} for k, v in sorted(new_tax.items()) if v > old_tax.get(k, ZERO)]
        with_seat = p_old.get("withSeat", True)
        pen = penalty_for(ctx, orig, "REISSUE", ptc, with_seat, orig.unused, action, body.reissue_count)
        tax_sum = sum((t["amount"] for t in add_taxes), ZERO)
        collect = add_fare + add_s + tax_sum + pen["amount"]
        for t in add_taxes:
            add_tax_all[t["code"]] = add_tax_all.get(t["code"], ZERO) + t["amount"]
        pax_out.append({"paxId": p_old["paxId"], "ptc": ptc, "originalFare": old_base, "newFare": new_base, "additionalFare": add_fare,
                        "additionalFareDisplay": f"{orig.currency} {add_fare:,.0f}A" if add_fare and orig.currency in ("BDT", "INR") else f"{orig.currency} {add_fare:,.2f}A" if add_fare else None,
                        "additionalSurcharges": add_s, "additionalTaxes": add_taxes, "penalty": pen, "residualValue": residual, "totalToCollect": collect})
        for k, v in (("additionalFare", add_fare), ("additionalSurcharges", add_s), ("additionalTaxes", tax_sum), ("penalty", pen["amount"]), ("residualValue", residual), ("totalToCollect", collect)):
            totals[k] += v
    validity = action + timedelta(days=get_settings().ticket_validity_days) if orig.usage == "UNUSED" else orig.valid_until
    first = pax_out[0]
    out = {
        "quoteId": "R" + uuid.uuid4().hex[:15].upper(), "kind": "REISSUE", "createdAt": now, "actionAt": action, "usage": orig.usage, "currency": orig.currency,
        "originalQuoteId": orig.quote.id, "newQuoteId": new["quoteId"], "newQuote": new, "passengers": pax_out,
        "additionalFare": totals["additionalFare"], "additionalFareDisplay": first["additionalFareDisplay"] if len(pax_out) == 1 else None,
        "additionalSurcharges": totals["additionalSurcharges"], "additionalTaxes": [{"code": k, "amount": v} for k, v in add_tax_all.items()],
        "penalty": {"amount": totals["penalty"], "currency": orig.currency, "waived": all(p["penalty"].get("waived") for p in pax_out),
                    "firstChangeFree": all(p["penalty"].get("firstChangeFree") for p in pax_out)},
        "residualValue": totals["residualValue"], "residualNote": "Recorded, not refunded (D9)" if totals["residualValue"] else None,
        "totalToCollect": totals["totalToCollect"], "exchangeBox": body.ticket_number, "fareCalcLine": orig.res["fareCalcLine"], "newFareCalcLine": new["fareCalcLine"],
        "newValidity": validity, "mcd": {"type": "REISSUE", "amount": totals["penalty"], "currency": orig.currency},
        "couponUpdates": [{"segNo": n, "from": orig.status[n], "to": "EXCHANGED"} for n in orig.unused] + [{"segNo": n, "from": orig.status[n], "to": orig.status[n]} for n in orig.flown],
        "pricingDataVersion": new["pricingDataVersion"],
    }
    _store(db, "REISSUE", now, body, out, new["pricingDataVersion"], user, orig.currency, totals["totalToCollect"])
    return out


def historical_ow(ctx: core.Ctx, orig: Original, comp: dict, seg_nos: list[int], ptc: str, at: date) -> tuple[Decimal, dict | None]:
    """G19: the OW fare of the same fare class for the flown market, else the same RBD (highest), else the highest OW in the cabin; + its YQ/YR."""
    o, d = orig.segs[seg_nos[0]]["origin"], orig.segs[seg_nos[-1]]["destination"]
    rows = [r for r in ctx.snap.market(o, d) + [r for r in ctx.snap.market(d, o) if not r.fc.directional] if r.ow is not None and effective(at, r.eff_from, r.eff_to) and r.ptc == "ADT"]
    same = [r for r in rows if r.fc.code == comp["fareBasis"]]
    rbd = [r for r in rows if r.fc.rbd == comp["rbd"]]
    cabin = [r for r in rows if r.fc.cabin == (comp.get("cabin") or "Y")]
    pick = (same or sorted(rbd, key=lambda r: -r.ow) or sorted(cabin, key=lambda r: -r.ow) or [None])[0]
    if pick is None:
        return ZERO, None
    rule = ctx.snap.rules.get(pick.rule_code, {})
    c = core.Comp(idx=[], direction="OUT", half=False, origin=o, dest=d, market=(pick.origin, pick.dest), row=pick, fc=pick.fc, rule=rule, ccy=pick.ccy,
                  fare=D(pick.ow), yq=D(pick.yq), yr=D(pick.yr))
    ctx.ptcs = [ptc]
    a = core.ptc_amounts(ctx, c, ptc)
    total = core.convert(ctx, a["base"] + a["yq"] + a["yr"], pick.ccy, orig.currency)
    return total, {"fareId": pick.id, "fareBasis": pick.fc.code, "market": f"{o}-{d}", "amount": float(total), "currency": orig.currency}


def refund(db: Session, now: datetime, user: str, body: RefundRequest) -> dict:
    orig = Original(db, body.original_quote_id, body.issued_at, body.coupons, now)
    action = _aware(body.action_at, now)
    if action > orig.valid_until:
        raise ApiError(422, f"The ticket expired on {orig.valid_until.date()}: not refundable", code="NOT_REFUNDABLE")
    ctx = _ctx(db, orig, action)
    is_void = orig.usage == "UNUSED" and (body.void or False)
    if is_void and not (action - orig.issued_at <= timedelta(hours=24) and action.date() == orig.issued_at.date()):
        raise ApiError(422, "Outside the void window (same day, within 24 h of issue)", code="NOT_VOIDABLE")
    kind = "VOID" if is_void else "REFUND"
    pax_out = []
    totals = {"fareRefund": ZERO, "taxRefund": ZERO, "penalty": ZERO, "refundAmount": ZERO, "historicalFare": ZERO}
    retained_all: dict[str, Decimal] = {}
    for p in orig.res["perPassenger"]:
        ptc = p["ptc"]
        base = D(p["baseFare"])
        surch = sum((D(s["amount"]) for s in p["surcharges"]), ZERO)
        with_seat = p.get("withSeat", True)
        seg_scope = orig.unused
        hist, hist_detail = ZERO, []
        if orig.usage == "PARTIALLY_USED":
            groups: dict[int, list[int]] = {}
            for n in orig.flown:
                groups.setdefault(orig.comp_of(n)["compNo"], []).append(n)
            for comp_no, segs in groups.items():
                comp = next(c for c in orig.components if c["compNo"] == comp_no)
                v, det = historical_ow(ctx, orig, comp, segs, ptc, orig.issued_at.date())
                hist += v
                if det:
                    hist_detail.append(det)
        pen = penalty_for(ctx, orig, kind, ptc, with_seat, seg_scope, action)
        if kind == "VOID":
            pen_amount = pen["amount"]
        else:
            pen_amount = pen["amount"]
        fare_refund = max(ZERO, base + surch - hist - pen_amount)
        refundable, retained = ZERO, []
        for s in orig.res["perSegment"]:
            if s["segNo"] not in seg_scope:
                continue
            for t in s["byPtc"].get(ptc, {}).get("taxLines", []):
                line = next((x for x in p["taxes"] if x["code"] == t["code"]), None)
                if kind == "VOID" or (line and line["refundable"]):
                    refundable += D(t["amount"])
                else:
                    retained.append({"code": t["code"], "amount": D(t["amount"]), "segNo": s["segNo"]})
                    retained_all[t["code"]] = retained_all.get(t["code"], ZERO) + D(t["amount"])
        amount = fare_refund + refundable
        pax_out.append({"paxId": p["paxId"], "ptc": ptc, "paidFare": base, "paidSurcharges": surch, "historicalFare": hist if orig.usage == "PARTIALLY_USED" else None,
                        "historicalFareDetail": hist_detail, "penalty": pen, "fareRefund": fare_refund, "taxRefund": refundable, "taxesRetained": retained, "refundAmount": amount})
        for k, v in (("fareRefund", fare_refund), ("taxRefund", refundable), ("penalty", pen_amount), ("refundAmount", amount), ("historicalFare", hist)):
            totals[k] += v
    out = {
        "quoteId": "F" + uuid.uuid4().hex[:15].upper(), "kind": kind, "createdAt": now, "actionAt": action, "usage": orig.usage, "currency": orig.currency,
        "originalQuoteId": orig.quote.id, "passengers": pax_out, "fareRefund": totals["fareRefund"], "taxRefund": totals["taxRefund"],
        "taxesRetained": [{"code": k, "amount": v} for k, v in retained_all.items()], "historicalFare": totals["historicalFare"] if orig.usage == "PARTIALLY_USED" else None,
        "penalty": {"amount": totals["penalty"], "currency": orig.currency}, "refundAmount": totals["refundAmount"], "fop": None, "ticketNumber": body.ticket_number,
        "mcd": {"type": kind, "amount": totals["refundAmount"], "charges": totals["penalty"], "currency": orig.currency},
        "couponUpdates": [{"segNo": n, "from": orig.status[n], "to": "VOID" if kind == "VOID" else "REFUNDED"} for n in orig.unused]
                         + [{"segNo": n, "from": orig.status[n], "to": orig.status[n]} for n in orig.flown],
        "pricingDataVersion": ctx.snap.version,
    }
    _store(db, "REFUND", now, body, out, ctx.snap.version, user, orig.currency, totals["refundAmount"])
    return out
