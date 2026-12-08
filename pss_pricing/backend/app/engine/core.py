"""The pricing engine (spec 05 §2, SRS 7.3 / 7.4). `trace` entries carry the SRS 7.4.2 step numbers.

Flow of `price(ctx)`:
  normalise (§2.2) → classify points: stopover / transfer (step 8) → journey type OW/RT/CT/OJ (step 7)
  → legs (mandatory breaks) → per leg, fewest components first, then cheapest (D4, §2.4)
     → per component: candidate fare rows (steps 1, 4, 5, 10), eligibility (steps 2, 3, 6–9, 11–14, 16, 18, 21, 23),
       add-on construction when no published fare (7.3.3), amount OW or ½RT (step 7), HIP / mileage (step 21)
  → pricing units and combinations (step 15) → passenger-type amounts (step 22, D5) → discounts (steps 23–25)
  → surcharges YQ/YR/Q (steps 17, 29) → taxes with exemptions (step 28) → currency and rounding (step 26, D3)
  → totals (step 27) → penalties (steps 19, 20), time limit (D7).
When a leg has no applicable fare and the fallback is enabled, the leg is priced with DUMMY_V1 (§6.4).
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from itertools import combinations
from typing import Any

from app.engine.data import FC, FareRow, Snapshot, effective
from app.errors import ApiError
from app.inventory import Reference
from app.money import D, ZERO, q2, round10, round_unit
from app.resources.penalties import when_hours

STEP_NAMES = {
    1: "City pair", 2: "Flight number", 3: "Flight restriction", 6: "Day, time, seasonality", 7: "Journey type", 8: "Stopover & transfer",
    9: "Point of Sales", 10: "RBD & fare basis", 11: "Sales restriction", 12: "Passenger type", 13: "Min stay & travel restriction", 14: "Max stay",
    15: "Fare combination", 16: "Blackout", 18: "Accompanied travel", 21: "HIP & mileage", 22: "Child discount", 23: "Tour code", 25: "Other discount",
    26: "Fare selection & currency", 27: "Total", 28: "Tax", 29: "Surcharge", 19: "Change penalty", 20: "Refund penalty",
}
TL_CHANNEL = {"BO": "backOffice", "WEB": "frontOffice", "AGENCY": "extranetAgency", "GDS": "gds"}
WEEKDAYS = ("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN")
#: DUMMY_V1 (Sales routePricing.js): distance tiers and the RBD-letter multiplier (first entry per letter of RBD_CLASS_MULTIPLIER).
DUMMY_TIERS = ((500, Decimal(2800)), (1500, Decimal(9500)), (2600, Decimal(13500)), (4200, Decimal(19000)), (float("inf"), Decimal(42000)))
DUMMY_MULTIPLIER = {
    "F": "3.750", "A": "3.500", "P": "3.333", "C": "3.250", "D": "3.167", "J": "3.083", "I": "3.000", "H": "2.917", "Y": "2.750", "K": "2.667",
    "M": "2.583", "B": "2.500", "Q": "2.167", "L": "1.833", "G": "2.083", "V": "2.000", "S": "1.917", "N": "1.750", "T": "1.667", "O": "1.583",
    "E": "1.500", "U": "1.333", "W": "1.250", "Z": "1.083", "X": "1.000",
}
DUMMY_CHD, DUMMY_INF, DUMMY_TAX = Decimal("0.80"), Decimal("0.10"), Decimal("0.12")
ADULT_KINDS = ("PASSENGER", "STUDENT", "SENIOR", "MILITARY", "CORPORATE")


def fail(code: str, message: str, status: int = 422, **extra) -> ApiError:
    return ApiError(status, message, code=code, **extra)


# ---------------------------------------------------------------- inputs


@dataclass
class Seg:
    no: int
    type: str
    origin: str
    dest: str
    dep_local: datetime | None = None
    dep_utc: datetime | None = None
    arr_utc: datetime | None = None
    flight_number: str = ""
    carrier: str = "BS"
    rbd: str = ""
    cabin: str | None = None
    aircraft: str | None = None
    dated_flight_id: str | None = None

    @property
    def air(self) -> bool:
        return self.type == "AIR"


@dataclass
class Pax:
    id: str
    ptc: str
    with_seat: bool = True


@dataclass
class Ctx:
    snap: Snapshot
    ref: Reference
    segs: list[Seg]
    pax: list[Pax]
    channel: str
    pos: str
    ticketing_country: str
    payment_ccy: str
    sale_at: datetime
    booking_at: datetime
    now: datetime
    allow_fallback: bool
    tour_code: str | None = None
    promo_code: str | None = None
    agency_id: str | None = None
    reissue: bool = False
    detail: bool = True
    trace: list | None = None
    # derived
    ptcs: list[str] = field(default_factory=list)
    counts: dict[str, int] = field(default_factory=dict)
    kinds: dict[int, str] = field(default_factory=dict)
    jt: str = "OW"
    jt_subtype: str | None = None
    multi_city: bool = False
    surface_same_country: bool | None = None
    legs: list[tuple[str, list[int]]] = field(default_factory=list)
    out_dep: datetime | None = None
    in_dep: datetime | None = None
    tour: Any = None
    promo: Any = None
    rates_used: dict[str, Decimal] = field(default_factory=dict)
    warnings: list[str] = field(default_factory=list)

    @property
    def sale_date(self) -> date:
        return self.sale_at.date()

    def t(self, step: int, comp: str, row: Any, result: str, reason: str = "") -> None:
        if self.trace is not None:
            self.trace.append({"step": step, "category": STEP_NAMES.get(step, ""), "component": comp, "fareId": getattr(row, "id", None),
                               "fareBasis": getattr(getattr(row, "fc", None), "code", None) if row is not None else None, "result": result, "reason": reason})


# ---------------------------------------------------------------- currency


def ccy_info(ctx: Ctx, code: str):
    c = ctx.snap.currencies.get(code)
    if c is None:
        raise fail("RATE_NOT_FOUND", f"No active exchange rate for {code}")
    return c


def rate(ctx: Ctx, code: str) -> Decimal:
    if code == "BDT":
        return Decimal(1)
    r = ccy_info(ctx, code).rate(ctx.sale_at)
    if not r:
        raise fail("RATE_NOT_FOUND", f"No exchange rate for {code} at {ctx.sale_at.isoformat()}")
    ctx.rates_used[code] = r
    return r


def restricted(ctx: Ctx, a: str, b: str) -> bool:
    return a != b and (a, b) in ctx.snap.restricted


def convert(ctx: Ctx, x: Decimal, a: str, b: str) -> Decimal:
    """x in `a` → `b`, through BDT (D2), 2 dp."""
    if a == b:
        return x
    if restricted(ctx, a, b):
        raise fail("CURRENCY_CONVERSION_RESTRICTED", f"Conversion {a} → {b} is restricted")
    return q2(x * rate(ctx, a) / rate(ctx, b))


def final(ctx: Ctx, x: Decimal, code: str) -> Decimal:
    c = ccy_info(ctx, code)
    return round_unit(x, c.unit, c.mode, c.decimals)


def lcf(ctx: Ctx, country: str) -> str | None:
    p = ctx.snap.pos_currencies.get(country)
    return p[1] if p else ctx.ref.currency_of_country(country)


# ---------------------------------------------------------------- journey geometry


def classify(ctx: Ctx) -> None:
    segs = ctx.segs
    for i in range(len(segs) - 1):
        a, b = segs[i], segs[i + 1]
        if not a.air or not b.air:
            ctx.kinds[i] = "SURFACE_BREAK"
        else:
            ctx.kinds[i] = "STOPOVER" if (b.dep_utc - a.arr_utc) > timedelta(hours=24) else "TRANSFER"
    o, d = segs[0].origin, segs[-1].dest
    has_surface = any(not s.air for s in segs)
    country = ctx.ref.country
    n = len(segs)
    air_idx = [i for i, s in enumerate(segs) if s.air]

    def turnaround() -> int:
        best, t = -1.0, 0
        for i in range(n - 1):
            km = ctx.ref.distance_km(o, segs[i].dest)
            if km > best:
                best, t = km, i
        return t

    if d == o and not has_surface and n > 1:
        t = turnaround()
        out, inn = list(range(0, t + 1)), list(range(t + 1, n))
        pts_out = [segs[0].origin] + [segs[i].dest for i in out]
        pts_in = [segs[out[-1] + 1].origin] + [segs[i].dest for i in inn]
        ctx.jt = "RT" if pts_in == pts_out[::-1] else "CT"
        ctx.legs = [("OUT", out), ("IN", inn)]
    else:
        runs: list[list[int]] = []
        for i, s in enumerate(segs):
            if s.air:
                if runs and i - 1 >= 0 and segs[i - 1].air and runs[-1][-1] == i - 1:
                    runs[-1].append(i)
                else:
                    runs.append([i])
        t = turnaround() if n > 1 else 0
        origin_oj = d != o and n > 1 and country(d) == country(o) and country(segs[t].dest) != country(o)
        if has_surface and len(runs) >= 2:
            ctx.jt = "OJ"
            surf = next(s for s in segs if not s.air)
            ctx.surface_same_country = country(surf.origin) == country(surf.dest)
            ctx.jt_subtype = "DOUBLE_OJ" if d != o else "TURNAROUND_OJ"
            ctx.legs = [("OUT", runs[0])] + [("IN", r) for r in runs[1:]]
        elif origin_oj and not has_surface:
            ctx.jt, ctx.jt_subtype, ctx.surface_same_country = "OJ", "ORIGIN_OJ", True
            ctx.legs = [("OUT", list(range(0, t + 1))), ("IN", list(range(t + 1, n)))]
        else:
            ctx.jt = "OW"
            ctx.legs = [("OUT", r) for r in runs]
            ctx.multi_city = len(air_idx) > 1
    ctx.out_dep = segs[ctx.legs[0][1][0]].dep_utc
    ctx.in_dep = segs[ctx.legs[1][1][0]].dep_utc if len(ctx.legs) > 1 and ctx.jt != "OW" else None
    if ctx.trace is not None:
        ctx.trace.append({"step": 7, "category": STEP_NAMES[7], "component": "journey", "fareId": None, "fareBasis": None, "result": ctx.jt,
                          "reason": f"{ctx.jt_subtype or ''} legs={[[segs[i].origin + '-' + segs[i].dest for i in l] for _, l in ctx.legs]}".strip()})
        for i, k in ctx.kinds.items():
            ctx.trace.append({"step": 8, "category": STEP_NAMES[8], "component": segs[i].dest, "fareId": None, "fareBasis": None, "result": k, "reason": ""})


# ---------------------------------------------------------------- rule category checks


def flight_no(s: Seg) -> tuple[str, int | None, str]:
    m = re.match(r"^([A-Z0-9]{2}?)(\d{1,4})([A-Z]?)$", (s.flight_number or "").upper())
    if not m:
        return (s.carrier, None, "")
    return (m[1] or s.carrier, int(m[2]), m[3])


def flight_in(tokens: list[str], s: Seg) -> bool:
    carrier, number, suffix = flight_no(s)
    if number is None:
        return False
    for t in tokens:
        t = t.upper().strip()
        r = re.match(r"^(\d{1,4})-(\d{1,4})$", t)
        if r and int(r[1]) <= number <= int(r[2]):
            return True
        m = re.match(r"^([A-Z0-9]{2})?(\d{1,4})([A-Z]?)$", t)
        if m and int(m[2]) == number and (not m[1] or m[1] == carrier) and (not m[3] or m[3] == suffix):
            return True
    return False


def stay_limits(mm: dict, on: date) -> tuple[float, float | None]:
    """(minimum, maximum or None) stay in days from the min / max stay rows effective on the outbound date."""
    def pick(rows):
        d = on.isoformat()
        return next((r["days"] for r in rows or [] if (not r.get("from") or r["from"] <= d) and (not r.get("to") or d <= r["to"])), None)
    return pick(mm.get("minRows")) or 0, pick(mm.get("maxRows"))


def fmt_days(v: float) -> int | float:
    return int(v) if float(v).is_integer() else round(v, 2)


def hhmm(v: str) -> time:
    h, m = v.split(":")
    return time(int(h), int(m))


def in_window(t: time, a: str, b: str) -> bool:
    lo, hi = hhmm(a), hhmm(b)
    return lo <= t <= hi if lo <= hi else (t >= lo or t <= hi)


@dataclass
class Comp:
    """A fare component under evaluation or selected."""
    idx: list[int]
    direction: str
    half: bool
    origin: str
    dest: str
    market: tuple[str, str] = ("", "")
    row: FareRow | None = None
    fc: FC | None = None
    rule: dict = field(default_factory=dict)
    source: str = "PUBLISHED"
    construction: dict = field(default_factory=dict)
    ccy: str = "BDT"
    fare: Decimal = ZERO  # ADT, filed currency, after HIP/EMS
    yq: Decimal = ZERO
    yr: Decimal = ZERO
    q: list = field(default_factory=list)  # [(point, amount, currency)]
    rank: Decimal = ZERO
    via: list = field(default_factory=list)
    reasons: list = field(default_factory=list)
    ptc_amounts: dict = field(default_factory=dict)
    no: int = 0
    pu: int = 0
    fallback: bool = False
    fallback_tax: Decimal = ZERO
    rbd: str = ""

    @property
    def key(self) -> str:
        return f"{self.origin}-{self.dest}"

    @property
    def fare_basis(self) -> str:
        return self.fc.code if self.fc else f"{self.rbd}DUMMY"


def eligibility(ctx: Ctx, row: FareRow, c: Comp, segs: list[Seg]) -> str | None:
    """None if the fare passes every rule category for this component, else "step|reason" of the first failure."""
    fc = row.fc
    key = c.key
    sd = ctx.sale_date
    first = segs[0]
    if not effective(sd, row.eff_from, row.eff_to) or not effective(sd, fc.eff_from, fc.eff_to):
        return "11|Fare or fare class not effective at the sale date"
    if row.ccy == "NR":
        return "26|Not rated (NR) fares are not saleable"
    rule = ctx.snap.rules.get(row.rule_code)
    if rule is None:
        return f"11|Rule {row.rule_code} is not ACTIVE"
    ctx.t(1, key, row, "PASS")
    ctx.t(10, key, row, "PASS", f"RBD {fc.rbd}")
    # steps 2, 3: flight application
    fa = rule.get("flight_application")
    if fa and fa["filterType"] != "all":
        for s in segs:
            hit = flight_in(fa["flightNumbers"], s)
            if (fa["filterType"] == "eligible") != hit:
                return f"2|Flight {s.flight_number or '?'} not allowed"
    ctx.t(2, key, row, "PASS")
    for s in segs:
        if s.carrier != ctx.snap.carrier and (rule.get("interline") or {}).get("interlineAllowed", "yes") == "no":
            return f"3|Carrier {s.carrier} not allowed"
    # step 6: day/time, seasonality, fare season
    dt = rule.get("day_time")
    if dt:
        for s in segs:
            if WEEKDAYS[s.dep_local.weekday()] not in dt["days"]:
                return f"6|Departure day {WEEKDAYS[s.dep_local.weekday()]} not allowed"
            if dt["timeWindows"] and not any(in_window(s.dep_local.time(), w["earliest"], w["latest"]) for w in dt["timeWindows"]):
                return f"6|Departure time {s.dep_local:%H:%M} outside the allowed windows"
    if row.season and not (row.season[0] <= first.dep_local.date() <= row.season[1]):
        return f"6|Travel date outside season {row.season_code}"
    se = rule.get("seasonality")
    if se:
        dep_at = f"{first.dep_local:%Y-%m-%dT%H:%M}"
        ok = any(p["startDate"] <= sd.isoformat() <= p["endDate"] if p.get("basis") == "SALE"
                 else f"{p['startDate']}T{p.get('startTime') or '00:00'}" <= dep_at <= f"{p['endDate']}T{p.get('endTime') or '23:59'}" for p in se["periods"])
        if not ok:
            return "6|Outside the rule's seasonality periods"
    if not effective(first.dep_local.date(), fc.travel_from, fc.travel_to):
        return "6|Outside the fare class travel period"
    ctx.t(6, key, row, "PASS")
    # step 7: journey type
    ad = rule.get("additional_rules") or {}
    if not c.half and ad.get("oneWayAllowed") is False:
        return "7|One-way travel not allowed on this fare"
    if ctx.multi_city and ad.get("allowMulticity") is False:
        return "7|Multi-city not allowed on this fare"
    # step 8: stopovers and transfers inside the component
    stops = sum(1 for i in c.idx[:-1] if ctx.kinds.get(i) == "STOPOVER")
    transfers = sum(1 for i in c.idx[:-1] if ctx.kinds.get(i) == "TRANSFER")
    so = rule.get("stopover")
    if so and stops > so["maxStopovers"]:
        return f"8|{stops} stopover(s); the fare allows {so['maxStopovers']}"
    tr = rule.get("transfer")
    if tr and transfers > tr["maxTransfers"]:
        return f"8|{transfers} transfer(s); the fare allows {tr['maxTransfers']}"
    ctx.t(8, key, row, "PASS")
    # step 9: point of sale
    ps = rule.get("point_of_sales")
    if ps and ps["filterType"] != "all":
        hit = ctx.pos in ps["countries"] or any(ctx.ref.country(a) == ctx.pos for a in ps["airports"] if False)
        if (ps["filterType"] == "eligible") != hit:
            return f"9|Point of sale {ctx.pos} not allowed"
    ctx.t(9, key, row, "PASS")
    # step 11: sales restriction (channel, sale window, advance purchase, booking window)
    if row.channels and ctx.channel not in row.channels:
        return f"11|Fare not sold in channel {ctx.channel}"
    if not effective(sd, fc.booking_from, fc.booking_to):
        return "11|Outside the fare class booking period"
    if fc.staff and ctx.channel != "BO":
        return "11|Staff fare (back office only)"
    sr = rule.get("sales_restriction")
    adv_minutes = (first.dep_utc - ctx.sale_at).total_seconds() / 60
    if sr:
        if sr.get("channels") and ctx.channel not in sr["channels"]:
            return f"11|Channel {ctx.channel} not allowed"
        if sr["periods"]:
            matching = [p for p in sr["periods"] if p["startDate"] <= sd.isoformat() <= p["endDate"]]
            if not matching:
                return "11|Sale date outside the sales periods"
            sale_t = ctx.sale_at.time().replace(second=0, microsecond=0)
            matching = [p for p in matching if in_window(sale_t, p.get("bookingStartTime") or "00:00", p.get("bookingEndTime") or "23:59")]
            if not matching:
                return "11|Outside the booking hours"
            need = max(p.get("advanceBookingDays") or 0 for p in matching)
            if adv_minutes < need * 1440:
                return f"11|Advance purchase: book at least {need} days before departure"
        bh = sr.get("bookingHours")
        if bh and not in_window(ctx.sale_at.time(), bh["start"], bh["end"]):
            return "11|Outside the booking hours"
    tl = rule.get("time_limit_management") or {}
    bw = tl.get("bookingWindow")
    if bw and not (bw["endMinutesBeforeDeparture"] <= adv_minutes <= bw["startMinutesBeforeDeparture"]):
        return "11|Outside the booking window before departure"
    ctx.t(11, key, row, "PASS")
    # step 12: passenger types
    elig = {p["ptc"]: p for p in (rule.get("eligibility") or {}).get("passengerTypes", [])}
    for ptc in ctx.ptcs:
        if ptc == "ADT" and "ADT" not in elig:
            continue
        e = elig.get(ptc)
        if e is not None:
            if not e.get("selected", True):
                return f"12|Passenger type {ptc} not eligible"
            continue
        if ptc != "ADT" and _filed_ptc_row(ctx, row, ptc) is None and ctx.snap.pax_types.get(ptc) is None:
            return f"12|Passenger type {ptc} not eligible"
    ctx.t(12, key, row, "PASS")
    # steps 13, 14: min / max stay, travel restriction
    mm = rule.get("min_max_stay")
    if mm and c.half and ctx.out_dep and ctx.in_dep:
        lo, hi = stay_limits(mm, ctx.out_dep.date())
        stay = (ctx.in_dep - ctx.out_dep).total_seconds() / 86400
        if stay < lo:
            return f"13|Minimum stay {fmt_days(lo)} days"
        if hi is not None and stay > hi:
            return f"14|Maximum stay {fmt_days(hi)} days"
    trv = rule.get("travel_restriction")
    if trv:
        for s in segs:
            d0 = s.dep_local.date().isoformat()
            if not any(p["effectiveFrom"] <= d0 <= p["effectiveTo"] and WEEKDAYS[s.dep_local.weekday()] in p["days"]
                       and in_window(s.dep_local.time(), p["earliestDeparture"], p["latestDeparture"]) for p in trv["periods"]):
                return "13|Outside the travel periods"
    ctx.t(13, key, row, "PASS")
    # step 16: blackouts
    bo = rule.get("blackouts")
    if bo:
        for s in segs:
            d0, at = s.dep_local.date().isoformat(), f"{s.dep_local:%Y-%m-%dT%H:%M}"
            if any(f"{p['startDate']}T{p.get('startTime') or '00:00'}" <= at <= f"{p['endDate']}T{p.get('endTime') or '23:59'}" for p in bo["periods"]):
                return f"16|Blackout on {d0}"
    ctx.t(16, key, row, "PASS")
    # step 18: accompanied travel
    for ptc in ctx.ptcs:
        e = elig.get(ptc)
        acc = (e or {}).get("accompaniedBy")
        if acc:
            adults = sum(ctx.counts.get(a, 0) for a in acc.get("ptcs", ["ADT"]))
            if adults < ctx.counts.get(ptc, 0) * (acc.get("minRatio") or 0):
                return f"18|{ptc} must travel with {', '.join(acc.get('ptcs', ['ADT']))}"
    # step 23: tour code mandatory
    if ad.get("tourCodeMandatory") and ctx.tour is None:
        return "23|This fare needs a valid tour code"
    return None


def _filed_ptc_row(ctx: Ctx, row: FareRow, ptc: str) -> FareRow | None:
    for r in ctx.snap.market(row.origin, row.dest):
        if r.ptc == ptc and r.fc is row.fc and r.ccy == row.ccy and r.season == row.season and effective(ctx.sale_date, r.eff_from, r.eff_to):
            return r
    return None


# ---------------------------------------------------------------- amounts


def row_amounts(ctx: Ctx, row: FareRow, half: bool, rule: dict) -> tuple[Decimal, Decimal, Decimal] | None:
    """(fare, yq, yr) in the row's currency for an OW component or a ½RT; None if the row cannot be used that way."""
    gds = ctx.channel == "GDS"
    ow = row.gds_ow if gds and row.gds_ow is not None else row.ow
    rt = row.gds_rt if gds and row.gds_rt is not None else row.rt
    yq = D(row.gds_yq if gds and row.gds_yq is not None else row.yq)
    yr = D(row.gds_yr if gds and row.gds_yr is not None else row.yr)
    if not half:
        return (D(ow), yq, yr) if ow is not None else None
    if rt is None and ow is not None:
        coef = None
        for p in (rule.get("eligibility") or {}).get("passengerTypes", []):
            if p["ptc"] == row.ptc and p.get("roundTripCoef") not in (None, 100):
                coef = Decimal(str(p["roundTripCoef"]))
        if coef is not None:
            rt = q2(2 * D(ow) * coef / 100)
        elif ctx_settings(ctx).apply_rt_coefficient:
            rt = 2 * D(ow)
        elif (rule.get("additional_rules") or {}).get("owAsHalfRt"):
            return D(ow), yq, yr
    if rt is None:
        return None
    return q2(D(rt) / 2), yq, yr


def ctx_settings(ctx: Ctx):
    from app.config import get_settings

    return get_settings()


def hip(ctx: Ctx, c: Comp, segs: list[Seg], fare: Decimal) -> tuple[Decimal, dict | None]:
    """Step 21: no intermediate point may give a higher fare than the component (stopover points, or all if the rule says so)."""
    all_points = (c.rule.get("additional_rules") or {}).get("hipAllPoints")
    pts = [segs[k].dest for n, k in enumerate(c.idx[:-1]) if all_points or ctx.kinds.get(k) == "STOPOVER"]
    if not pts:
        return fare, None
    chain = [c.market[0]] + (pts if c.market == (c.origin, c.dest) else pts[::-1]) + [c.market[1]]
    best, where = fare, None
    for i, j in combinations(range(len(chain)), 2):
        x, y = chain[i], chain[j]
        if (x, y) == c.market:
            continue
        for r in ctx.snap.market(x, y) + ([r for r in ctx.snap.market(y, x) if not r.fc.directional]):
            if r.fc is not c.fc or r.ptc != "ADT" or not effective(ctx.sale_date, r.eff_from, r.eff_to):
                continue
            amt = row_amounts(ctx, r, c.half, c.rule)
            if amt is None:
                continue
            v = convert(ctx, amt[0], r.ccy, c.ccy)
            if v > best:
                best, where = v, {"from": x, "to": y, "fareId": r.id, "amount": float(v)}
    return best, where


def mileage(ctx: Ctx, c: Comp, segs: list[Seg], row: FareRow) -> tuple[Decimal | None, str | None]:
    """Step 21 mileage: EMS 5–25 % in 5-point bands when TPM exceeds MPM; > 25 % invalidates (G7)."""
    if row.routing != "MILEAGE":
        return Decimal(0), None
    mpm = row.mpm or ctx.ref.mpm(c.origin, c.dest)
    if not mpm:
        return Decimal(0), None
    tpm = sum(ctx.ref.tpm(segs[k].origin, segs[k].dest) for k in c.idx)
    if tpm <= mpm:
        return Decimal(0), None
    excess = (tpm / mpm - 1) * 100
    if excess > 25:
        return None, f"TPM {tpm:.0f} exceeds MPM {mpm:.0f} by {excess:.1f}%"
    band = min(25, 5 * -(-int(excess) // 5) or 5)
    return Decimal(band), None


# ---------------------------------------------------------------- component selection


def price_component(ctx: Ctx, idx: list[int], direction: str, half: bool) -> Comp:
    segs = [ctx.segs[i] for i in idx]
    c = Comp(idx=idx, direction=direction, half=half, origin=segs[0].origin, dest=segs[-1].dest)
    c.market = (c.origin, c.dest) if direction == "OUT" or not half else (c.dest, c.origin)
    c.via = [{"point": ctx.segs[i].dest, "kind": ctx.kinds.get(i)} for i in idx[:-1]]
    rbds = {s.rbd for s in segs}
    if len(rbds) > 1:
        c.reasons.append({"step": 10, "category": STEP_NAMES[10], "component": c.key, "fareBasis": None, "reason": f"Mixed RBDs {'/'.join(sorted(rbds))} cannot share one fare"})
        return c
    rbd = segs[0].rbd
    c.rbd = rbd
    pos_lcf, origin_lcf = lcf(ctx, ctx.pos), ctx.ref.currency_of_country(ctx.ref.country(c.origin))
    candidates: list[tuple] = []

    def consider(row: FareRow, source: str, construction: dict, base_override: tuple | None = None) -> None:
        reason = eligibility(ctx, row, c, segs)
        if reason:
            step, text = reason.split("|", 1)
            ctx.t(int(step), c.key, row, "FAIL", text)
            c.reasons.append({"step": int(step), "category": STEP_NAMES.get(int(step), ""), "component": c.key, "fareBasis": row.fc.code, "reason": text})
            return
        rule = ctx.snap.rules[row.rule_code]
        amt = base_override or row_amounts(ctx, row, half, rule)
        if amt is None:
            text = "No round-trip amount for a ½RT component" if half else "No one-way amount"
            ctx.t(7, c.key, row, "FAIL", text)
            c.reasons.append({"step": 7, "category": STEP_NAMES[7], "component": c.key, "fareBasis": row.fc.code, "reason": text})
            return
        if restricted(ctx, row.ccy, ctx.payment_ccy):
            text = f"Conversion {row.ccy} → {ctx.payment_ccy} is restricted"
            c.reasons.append({"step": 26, "category": STEP_NAMES[26], "component": c.key, "fareBasis": row.fc.code, "reason": text})
            return
        candidates.append((row, source, construction, amt, rule))

    # Fares filed in this direction, then the other direction's for classes not filed here (and not directional),
    # every season of them: the season is checked per row in consider().
    published = [row for row in ctx.snap.market(*c.market) if row.ptc == "ADT" and row.fc.rbd == rbd]
    filed_here = {id(r.fc) for r in published}
    for row in ctx.snap.market(c.market[1], c.market[0]):
        if row.ptc == "ADT" and row.fc.rbd == rbd and not row.fc.directional and id(row.fc) not in filed_here:
            published.append(row)
    for row in published:
        consider(row, "PUBLISHED", {})
    if not candidates:
        for row, construction, amt in constructed(ctx, c, rbd):
            consider(row, "CONSTRUCTED", construction, amt)
    if not candidates:
        if not published:
            c.reasons.append({"step": 1, "category": STEP_NAMES[1], "component": c.key, "fareBasis": None, "reason": f"No {rbd} fare filed for {c.market[0]}-{c.market[1]}"})
        return c
    # currency choice within a fare class (step 26): LCF of the POS, else of the origin country, else USD, else any
    by_class: dict[str, list] = {}
    for cand in candidates:
        by_class.setdefault(cand[0].fc.code, []).append(cand)
    ranked = []
    for code, cands in by_class.items():
        pref = [pos_lcf, origin_lcf, "USD"]
        cands.sort(key=lambda x: pref.index(x[0].ccy) if x[0].ccy in pref else 9)
        row, source, construction, (fare, yq, yr), rule = cands[0]
        cc = Comp(idx=idx, direction=direction, half=half, origin=c.origin, dest=c.dest, market=c.market, row=row, fc=row.fc, rule=rule, source=source,
                  construction=dict(construction), ccy=row.ccy, via=c.via, rbd=rbd)
        if source == "PUBLISHED":
            fare, h = hip(ctx, cc, segs, fare)
            if h:
                cc.construction["hip"] = h
                ctx.t(21, c.key, row, "RAISED", f"HIP {h['from']}-{h['to']}")
            ems, why = mileage(ctx, cc, segs, row)
            if ems is None:
                ctx.t(21, c.key, row, "FAIL", why)
                c.reasons.append({"step": 21, "category": STEP_NAMES[21], "component": c.key, "fareBasis": row.fc.code, "reason": why})
                continue
            if ems:
                fare = q2(fare * (1 + ems / 100))
                cc.construction["emsPct"] = float(ems)
        cc.fare, cc.yq, cc.yr = fare, yq, yr
        so = rule.get("stopover")
        n_stop = 0
        for k in idx[:-1]:
            if ctx.kinds.get(k) == "STOPOVER" and so:
                n_stop += 1
                charges = so.get("charges") or []
                ch = charges[min(n_stop, len(charges)) - 1] if charges else {}
                amount = D(ch.get("amount"))
                if amount:
                    cc.q.append((ctx.segs[k].dest, amount, ch.get("currency") or row.ccy))
        surch = sum((convert(ctx, a, ccy, ctx.payment_ccy) for _, a, ccy in cc.q), ZERO)
        cc.rank = convert(ctx, fare + yq + yr, row.ccy, ctx.payment_ccy) + surch
        ranked.append(cc)
    if not ranked:
        return c
    ranked.sort(key=lambda x: (x.rank, x.fc.level, x.fc.code))
    best = ranked[0]
    ctx.t(26, c.key, best.row, "SELECTED", f"{best.fc.code} {best.ccy} {best.fare}")
    return best


def constructed(ctx: Ctx, c: Comp, rbd: str):
    """Add-on + published gateway fare (7.3.3). Never an add-on on its own (7.7.3.1)."""
    m0, m1 = c.market
    out = []
    for point, other, at_start in ((m0, m1, True), (m1, m0, False)):
        for a in ctx.snap.addons.get(point, []):
            if a.ptc != "ADT" or (a.rbd_code and a.rbd_code != rbd) or not effective(ctx.sale_date, a.effective_from, a.effective_to):
                continue
            g = a.gateway
            if g == other:
                continue
            pubs = ctx.snap.market(g, other) if at_start else ctx.snap.market(other, g)
            rev = ctx.snap.market(other, g) if at_start else ctx.snap.market(g, other)
            for pub in pubs + [r for r in rev if not r.fc.directional]:
                if pub.ptc != "ADT" or pub.fc.rbd != rbd or (a.fare_class_code and a.fare_class_code != pub.fc.code):
                    continue
                rule = ctx.snap.rules.get(pub.rule_code)
                if rule is None:
                    continue
                amt = row_amounts(ctx, pub, c.half, rule)
                if amt is None:
                    continue
                addon = convert(ctx, D(a.ow_amount), a.currency, pub.ccy)
                # "USD 30.00 OW = USD 60.00 RT": a ½RT component carries one OW add-on (½ × 2 × OW)
                fare = amt[0] + addon
                out.append((pub, {"addOn": {"point": point, "gateway": g, "amount": float(addon), "currency": pub.ccy, "addOnId": a.id},
                                  "published": {"fareId": pub.id, "from": pub.origin, "to": pub.dest, "amount": float(amt[0])}}, (fare, amt[1], amt[2])))
    return out


def splits(ctx: Ctx, idx: list[int]):
    """Ways to cut a leg into components, fewest components first (D4)."""
    k = len(idx) - 1
    points = list(range(k))
    if k > 4:
        points = [p for p in points if ctx.kinds.get(idx[p]) == "STOPOVER"]
    for n in range(0, len(points) + 1):
        for cut in combinations(points, n):
            comps, start = [], 0
            for p in cut:
                comps.append(idx[start:p + 1])
                start = p + 1
            comps.append(idx[start:])
            yield n + 1, comps


def price_leg(ctx: Ctx, direction: str, idx: list[int], half: bool) -> tuple[list[Comp] | None, list[dict]]:
    memo: dict[tuple, Comp] = {}
    reasons: list[dict] = []
    best_n, best, best_total = None, None, None
    for n, comps in splits(ctx, idx):
        if best_n is not None and n > best_n:
            break
        priced = []
        for ci in comps:
            key = tuple(ci)
            if key not in memo:
                memo[key] = price_component(ctx, ci, direction, half)
                reasons.extend(memo[key].reasons)
            cc = memo[key]
            if cc.fc is None:
                break
            priced.append(cc)
        else:
            total = sum((p.rank for p in priced), ZERO)
            if best is None or total < best_total:
                best_n, best, best_total = n, priced, total
    return best, reasons


def dummy_component(ctx: Ctx, idx: list[int], direction: str, reasons: list[dict]) -> Comp:
    segs = [ctx.segs[i] for i in idx]
    c = Comp(idx=idx, direction=direction, half=False, origin=segs[0].origin, dest=segs[-1].dest, source="FALLBACK", ccy="BDT", fallback=True, rbd=segs[0].rbd)
    c.market = (c.origin, c.dest)
    c.via = [{"point": ctx.segs[i].dest, "kind": ctx.kinds.get(i)} for i in idx[:-1]]
    km = ctx.ref.distance_km(c.origin, c.dest)
    base = next(b for limit, b in DUMMY_TIERS if km <= limit)
    adult = round10(base * Decimal(DUMMY_MULTIPLIER.get(c.rbd, "1.000")))
    c.fare, c.fallback_tax = adult, round10(adult * DUMMY_TAX)
    c.construction = {"formula": "DUMMY_V1", "distanceKm": km, "tierBase": float(base), "multiplier": float(DUMMY_MULTIPLIER.get(c.rbd, "1.000"))}
    c.reasons = reasons
    ctx.t(26, c.key, None, "FALLBACK", f"DUMMY_V1 {km:.0f} km × {c.rbd}")
    return c


# ---------------------------------------------------------------- combinations


def geo_match(ctx: Ctx, g: dict, point: str) -> bool:
    """A Combinations grid row (LOC / Zone / City / Airport Code) matches an airport; zones are not known to the engine."""
    loc, city, airport = (g.get("loc") or "").upper(), (g.get("city") or "").upper(), (g.get("airport") or "").upper()
    if airport and airport == point or loc and loc in (point, ctx.ref.country(point)):
        return True
    return bool(city) and city in (point, (ctx.ref.city(point) or "").upper(), ((ctx.ref.airport(point) or {}).get("city") or "").upper())


def combination_failure(ctx: Ctx, comps: list[Comp], n_pus: int) -> str | None:
    filed = [c for c in comps if not c.fallback]
    for c in filed:
        cb = c.rule.get("combinations")
        others = [o for o in filed if o is not c]
        if cb:
            for o in others:
                ids = {o.fc.code, o.fc.rbd}
                if cb["combinability"] == "non_combinable" and o.fc.code != c.fc.code:
                    return f"{c.fc.code} cannot be combined with {o.fc.code}"
                if cb["combinability"] == "partially_combinable" and o.fc.code != c.fc.code and not ids & set(cb["combinableClasses"]):
                    return f"{c.fc.code} cannot be combined with {o.fc.code}"
                if ids & set(cb.get("nonCombinableClasses") or []):
                    return f"{c.fc.code} cannot be combined with {o.fc.code}"
                for g in cb.get("rows") or []:  # Combinations grid: a "Not Permitted" location blocks fares touching it
                    if g.get("permitted", True) is False and any(geo_match(ctx, g, pt) for pt in (o.origin, o.dest)):
                        return f"{c.fc.code} cannot be combined with a fare to/from {o.origin if geo_match(ctx, g, o.origin) else o.dest}"
            if n_pus > 1 and cb.get("endOnEndAllowed") is False:
                return f"{c.fc.code} does not allow end-on-end combinations"
        if ctx.jt == "OJ":
            ad = c.rule.get("additional_rules")
            if ad and ad.get("openJawAllowed") is False:
                return f"{c.fc.code} does not allow open jaws"
            if cb:
                if ctx.surface_same_country and not cb.get("openJawSameCountry", True):
                    return f"{c.fc.code} does not allow open jaws"
                if not ctx.surface_same_country and not cb.get("openJawDifferentCountry", False):
                    return f"{c.fc.code} does not allow an open jaw between different countries"
    return None


# ---------------------------------------------------------------- passenger-type amounts and discounts


def ptc_amounts(ctx: Ctx, c: Comp, ptc: str) -> dict:
    """Base, YQ, YR and Q for one passenger type on a component, in its filed currency (D5: filed row > rule % > passenger type %)."""
    q = [(p, a, ccy) for p, a, ccy in c.q]
    if c.fallback:
        mult = Decimal(1) if ptc == "ADT" else DUMMY_CHD if ptc == "CHD" else DUMMY_INF if ptc == "INF" else (D(ctx.snap.pax_types[ptc].price_percentage) / 100 if ptc in ctx.snap.pax_types else Decimal(1))
        base = c.fare if ptc == "ADT" else round10(c.fare * mult)
        return {"base": base, "yq": ZERO, "yr": ZERO, "q": [], "source": "DUMMY_V1", "discounts": []}
    if ptc == "ADT":
        return {"base": c.fare, "yq": c.yq, "yr": c.yr, "q": q, "source": "FILED", "discounts": []}
    if c.source == "PUBLISHED" and (r := _filed_ptc_row(ctx, c.row, ptc)) is not None and (amt := row_amounts(ctx, r, c.half, c.rule)) is not None:
        ctx.t(22, c.key, r, "FILED", f"{ptc} row")
        return {"base": amt[0], "yq": amt[1], "yr": amt[2], "q": q, "source": "FILED", "discounts": []}
    elig = {p["ptc"]: p for p in (c.rule.get("eligibility") or {}).get("passengerTypes", [])}
    if ptc in elig:
        e = elig[ptc]
        bp, sp = Decimal(str(e["basePercent"])) / 100, Decimal(str(e["yqyrPercent"])) / 100
        ctx.t(22, c.key, c.row, "RULE_PCT", f"{ptc} {e['basePercent']}% base, {e['yqyrPercent']}% YQ/YR")
        return {"base": q2(c.fare * bp), "yq": q2(c.yq * sp), "yr": q2(c.yr * sp), "q": [(p, q2(a * sp), ccy) for p, a, ccy in q], "source": "RULE_PCT", "discounts": []}
    pt = ctx.snap.pax_types.get(ptc)
    if pt is not None:
        ctx.t(22, c.key, c.row, "PAX_TYPE_PCT", f"{ptc} {pt.price_percentage}% base")
        return {"base": q2(c.fare * D(pt.price_percentage) / 100), "yq": c.yq, "yr": c.yr, "q": q, "source": "PAX_TYPE_PCT", "discounts": []}
    raise fail("PTC_NOT_ELIGIBLE", f"Passenger type {ptc} is not eligible on {c.fare_basis}")


def tour_applies(ctx: Ctx, comps: list[Comp]) -> list[Comp]:
    t = ctx.tour
    if t is None:
        return []

    def ok(c: Comp) -> bool:
        if c.fallback:
            return False
        if t.fare_bases and c.fc.code not in t.fare_bases:
            return False
        if t.segments and not any({s["origin"], s["destination"]} == {c.origin, c.dest} for s in t.segments):
            return False
        return True

    if t.all_coupons_eligible and not all(ok(c) for c in comps):
        return []
    eligible = [c for c in comps if ok(c)]
    return eligible[:1] if t.first_coupon_only else eligible


def discount(ctx: Ctx, amounts: dict, c: Comp, mode: str, value: Decimal, ccy: str | None, kind: str, code: str) -> None:
    base = amounts["base"]
    if mode == "PERCENTAGE":
        d = q2(base * value / 100)
    else:
        d = convert(ctx, value, ccy or ctx.payment_ccy, c.ccy)
    d = min(d, base)
    if d > 0:
        amounts["base"] = base - d
        amounts["discounts"].append({"type": kind, "code": code, "amount": d, "currency": c.ccy})


# ---------------------------------------------------------------- taxes


def tax_lines(ctx: Ctx, comps: list[Comp], seg_base: dict[tuple[int, str], Decimal], seg_surch: dict[tuple[int, str], Decimal] | None = None) -> dict[str, list[dict]]:
    """Per passenger type: [{code, name, amount (payment ccy), segNo, ...}] per coupon (step 28).

    Sector modes: VALUE = amount in the sector currency; PERCENTAGE = amount % of the coupon's base fare;
    FORMULA = amount % of the coupon's base fare plus its carrier surcharges (YQ/YR/Q), i.e. a tax on the ticket value.
    A fare class flagged on Exemption of Taxes on Fareclass (iata_tax_exempt) gets none of the taxes that are
    `exemptible_by_fare_class` (default true; every Taxes Setup tax carries an IATA tax code)."""
    out: dict[str, list[dict]] = {p: [] for p in ctx.ptcs}
    comp_of = {i: c for c in comps for i in c.idx}
    air = [i for i, s in enumerate(ctx.segs) if s.air]
    jt_tax = {"OW": "ONE_WAY", "RT": "ROUND_TRIP"}.get(ctx.jt, "MULTI_CITY")
    if ctx.jt == "OW" and ctx.multi_city:
        jt_tax = "MULTI_CITY"
    per_dir = {}
    for d, l in ctx.legs:
        per_dir[d] = per_dir.get(d, 0) + len(l)
    connecting = any(n > 1 for n in per_dir.values())
    first_origin = ctx.segs[air[0]].origin
    sd = ctx.sale_date
    for t in ctx.snap.taxes:
        if not effective(sd, t.effective_from, t.effective_to):
            continue
        if t.journey_type and t.journey_type != jt_tax:
            continue
        if t.flight_types == "DIRECT_ONLY" and connecting or t.flight_types == "CONNECTING_ONLY" and not connecting:
            continue
        ex = t.exemptions or {}
        if ctx.channel in (ex.get("channels") or []) or ctx.pos in (ex.get("pointsOfSale") or []) or first_origin in (ex.get("originAirports") or []):
            continue
        done_journey = set()
        for i in air:
            s, c = ctx.segs[i], comp_of[i]
            if c.fallback:
                continue
            intl = ctx.ref.is_international(s.origin, s.dest)
            if not (t.international and intl or t.domestic and not intl):
                continue
            if c.fc.code in (ex.get("fareBases") or []) or (s.aircraft and s.aircraft in (ex.get("aircraftTypes") or [])) or (c.fc.cabin in (ex.get("cabins") or [])):
                continue
            if t.exemptible_by_fare_class and c.fc.iata_tax_exempt:
                continue
            row = None
            for sec in t.sectors:
                if sec.effective_date > sd or sec.departure not in (s.origin, "ALL") or sec.arrival not in (s.dest, "ALL"):
                    continue
                spec = (sec.departure != "ALL") + (sec.arrival != "ALL")
                if row is None or (spec, sec.effective_date) > row[0]:
                    row = ((spec, sec.effective_date), sec)
            if row is None:
                continue
            sec = row[1]
            for ptc in ctx.ptcs:
                if ptc in (ex.get("paxTypes") or []) or (ptc == "INF" and "INS" in (ex.get("paxTypes") or []) and not _inf_with_seat(ctx)):
                    continue
                if t.unit == "PER_JOURNEY" and (t.id, ptc) in done_journey:
                    continue
                done_journey.add((t.id, ptc))
                if sec.mode == "VALUE":
                    amt = convert(ctx, D(sec.amount), sec.currency, ctx.payment_ccy)
                    rate = f"{D(sec.amount):.2f} {sec.currency}"
                elif sec.mode == "FORMULA":
                    amt = q2((seg_base.get((i, ptc), ZERO) + (seg_surch or {}).get((i, ptc), ZERO)) * D(sec.amount) / 100)
                    rate = f"{D(sec.amount):.2f} % (fare + YQ/YR)"
                else:
                    amt = q2(seg_base.get((i, ptc), ZERO) * D(sec.amount) / 100)
                    rate = f"{D(sec.amount):.2f} %"
                amt = final(ctx, amt, ctx.payment_ccy)
                out[ptc].append({"code": t.tax_code, "name": t.tax_name, "amount": amt, "segNo": s.no, "refundable": t.refundable, "includeInRevenue": t.include_in_revenue,
                                 "includedInBaseFare": t.included_in_base_fare, "isIata": t.is_iata, "taxId": t.id, "rate": rate})
                ctx.t(28, f"{s.origin}-{s.dest}", None, "APPLIED", f"{t.tax_code} {ptc} {amt} {ctx.payment_ccy}")
    for c in comps:
        if c.fallback:
            s = ctx.segs[c.idx[0]]
            for ptc in ctx.ptcs:
                amt = final(ctx, convert(ctx, c.fallback_tax, "BDT", ctx.payment_ccy), ctx.payment_ccy)
                out[ptc].append({"code": "XT", "name": "Indicative taxes (DUMMY_V1, 12% of the adult fare)", "amount": amt, "segNo": s.no, "refundable": True,
                                 "includeInRevenue": False, "includedInBaseFare": False, "isIata": False, "taxId": None})
    return out


def _inf_with_seat(ctx: Ctx) -> bool:
    return any(p.ptc == "INF" and p.with_seat for p in ctx.pax)


# ---------------------------------------------------------------- time limit and penalties


def band_deadline(bands: list[dict], dep: datetime, booked: datetime) -> tuple[datetime | None, dict | None]:
    minutes_out = (dep - booked).total_seconds() / 60
    band = next((b for b in bands or [] if b.get("status", "active") == "active" and b["toMinutes"] <= minutes_out <= b["fromMinutes"]), None)
    if band is None:
        return None, None
    return min(dep, booked + timedelta(minutes=band["afterBookingMinutes"]), dep - timedelta(minutes=band["beforeFlightMinutes"])), band


def tl_rule_bands(snap, fare_basis: str, prbd: str, channel: str) -> list | None:
    """Time Limit Management rules for fare basis x PRBD x channel, most specific first (fare basis + PRBD, fare basis, PRBD;
    exact channel before "All Channels")."""
    for key in ((fare_basis, prbd, channel), (fare_basis, prbd, "ALL"), (fare_basis, "*", channel), (fare_basis, "*", "ALL"),
                ("*", prbd, channel), ("*", prbd, "ALL")):
        rows = snap.tl_rules.get(key)
        if rows:
            return rows
    return None


def time_limits(ctx: Ctx, comps: list[Comp]) -> dict:
    """D7: TTL = min(fare-class template, rule TLM, Inventory RBD band, departure). Like Inventory, a limit already past
    becomes booking + the band's after-booking minutes (at least 15 min), capped at departure. A component whose fare
    basis / PRBD / channel has Time Limit Management rules with a band for the booking uses those ("timeLimitRule") instead."""
    ch = TL_CHANNEL[ctx.channel]
    booked = ctx.booking_at
    first_dep = ctx.segs[next(i for i, s in enumerate(ctx.segs) if s.air)].dep_utc
    found: dict[str, datetime] = {}

    def take(kind: str, bands, dep):
        d, band = band_deadline(bands, dep, booked)
        if d is None:
            return False
        if d <= ctx.now:
            d = min(dep, max(ctx.now, booked) + timedelta(minutes=max(band["afterBookingMinutes"], 15)))
        if kind not in found or d < found[kind]:
            found[kind] = d
        return True

    tl_rules = getattr(ctx.snap, "tl_rules", None)
    for c in comps:
        dep = ctx.segs[c.idx[0]].dep_utc
        if c.fc is not None and tl_rules:
            managed = False
            for i in c.idx:
                rows = tl_rule_bands(ctx.snap, c.fc.code, ctx.segs[i].rbd, ctx.channel)
                if rows and take("timeLimitRule", rows, ctx.segs[i].dep_utc):
                    managed = True
            if managed:
                continue
        if c.fc is not None:
            if c.fc.tl_code and c.fc.tl_code in ctx.snap.tl_templates:
                take("fareClass", ctx.snap.tl_templates[c.fc.tl_code].get(ch), dep)
            take("rule", ((c.rule.get("time_limit_management") or {}).get("bands") or {}).get(ch), dep)
        for i in c.idx:
            r = ctx.ref.rbd(ctx.segs[i].rbd)
            if r and (r.get("timeLimits") or {}).get("enabled"):
                take("inventory", (r["timeLimits"].get("channels") or {}).get(ch), ctx.segs[i].dep_utc)
    found["departure"] = first_dep
    ttl = min(found.values())
    fare_ttl = min([v for k, v in found.items() if k in ("fareClass", "rule", "timeLimitRule")], default=None)
    return {"ticketingTimeLimit": ttl, "fareTtl": fare_ttl, "sources": found, "ttlExpired": ttl <= ctx.now}


def find_penalty(snap: Snapshot, fare_basis: str, ptc: str, comp_od: tuple[str, str], journey_od: tuple[str, str], at: date):
    """Penalty rule set for (component O&D, else journey O&D, else ALL) × fare basis × PTC, effective at `at` (G20)."""
    def match(p, od):
        return {p.origin, p.destination} == set(od) or (p.origin == od[0] and p.destination == "ALL") or (p.origin == "ALL" and p.destination in od) or (p.origin == "ALL" and p.destination == "ALL")

    ptcs = {ptc, "INF" if ptc == "INS" else ptc}
    for od in (comp_od, journey_od):
        for p in snap.penalties:
            if fare_basis in (p.fare_classes or []) and ptcs & set(p.pax_types or []) and effective(at, p.effective_from, p.effective_to):
                if {p.origin, p.destination} == set(od):
                    return p
    for p in snap.penalties:
        if fare_basis in (p.fare_classes or []) and ptcs & set(p.pax_types or []) and effective(at, p.effective_from, p.effective_to) and (match(p, comp_od) or match(p, journey_od)):
            return p
    return None


def fallback_penalty(ccy: str) -> dict:
    amount = 50 if ccy == "USD" else 2500
    cur = "USD" if ccy == "USD" else "BDT"
    sec = {"currency": cur, "firstChangeFree": "NA", "rows": [{"whenValue": 0, "timeUnit": "HOURS", "timing": "BEFORE_FLIGHT", "legScope": "BOTH_LEGS", "unit": "AMOUNT",
                                                               "amountAdt": amount, "amountChd": amount, "amountInf": amount}]}
    return {"reissue": {**sec, "name": "FALLBACK"}, "refund": sec, "void": None}


# ---------------------------------------------------------------- the price


def build_pus(ctx: Ctx, legs: list[tuple[str, list[Comp]]]) -> list[dict]:
    """Pricing units: OW components each alone; mirrored RT pairs; otherwise one CT / OJ unit with all ½RT components."""
    pus: list[dict] = []
    half_legs = [(d, cs) for d, cs in legs if cs and cs[0].half]
    ow_comps = [c for _, cs in legs for c in cs if not c.half]
    for c in ow_comps:
        pus.append({"type": "OW", "components": [c]})
    if half_legs:
        if ctx.jt in ("RT", "CT") and len(half_legs) == 2:
            out, inn = half_legs[0][1], half_legs[1][1]
            mirrored = len(out) == len(inn) and all(o.origin == i.dest and o.dest == i.origin for o, i in zip(out, reversed(inn)))
            if mirrored:
                for o, i in zip(out, reversed(inn)):
                    same = o.fc is not None and i.fc is not None and o.ccy == i.ccy and o.fare == i.fare
                    pus.append({"type": "RT" if same else "CT", "components": [o, i]})
            else:
                pus.append({"type": "CT", "components": out + inn})
        else:
            pus.append({"type": ctx.jt if ctx.jt in ("OJ", "CT") else "CT", "components": [c for _, cs in half_legs for c in cs]})
    order = {id(c): n for n, c in enumerate(sorted((c for _, cs in legs for c in cs), key=lambda c: c.idx[0]), 1)}
    for n, pu in enumerate(pus, 1):
        for c in pu["components"]:
            c.no, c.pu = order[id(c)], n
    return sorted(pus, key=lambda p: min(c.no for c in p["components"]))


def price(ctx: Ctx) -> dict:
    classify(ctx)
    if ctx.tour is not None:
        validate_tour_journey(ctx)
    half = ctx.jt in ("RT", "CT", "OJ")
    legs: list[tuple[str, list[Comp]]] = []
    all_reasons: list[dict] = []
    fallback_reasons: list[dict] = []
    for direction, idx in ctx.legs:
        comps, reasons = price_leg(ctx, direction, idx, half)
        all_reasons.extend(reasons)
        if comps is None and half and ctx.jt in ("RT", "CT") and ctx_settings(ctx).rt_as_ow_units:
            # end-on-end OW pricing units when no ½RT fare applies to this direction (7.2, 7.3.3)
            comps, more = price_leg(ctx, direction, idx, False)
            all_reasons.extend(more)
            if comps is not None:
                ctx.t(15, f"{ctx.segs[idx[0]].origin}-{ctx.segs[idx[-1]].dest}", None, "OW_UNITS", "No ½RT fare: priced as one-way units")
        if comps is None:
            if ctx.allow_fallback:
                fallback_reasons.extend(reasons)
                comps = [dummy_component(ctx, idx, direction, reasons)]
            else:
                raise fail("NO_APPLICABLE_FARE", f"No applicable fare for {ctx.segs[idx[0]].origin}-{ctx.segs[idx[-1]].dest}", reasons=_unique(all_reasons))
        legs.append((direction, comps))
    comps = sorted((c for _, cs in legs for c in cs), key=lambda c: c.idx[0])
    pus = build_pus(ctx, legs)
    why = combination_failure(ctx, comps, len(pus))
    if why:
        r = {"step": 15, "category": STEP_NAMES[15], "component": "journey", "fareBasis": None, "reason": why}
        ctx.t(15, "journey", None, "FAIL", why)
        if not ctx.allow_fallback:
            raise fail("NO_APPLICABLE_FARE", f"No applicable fare combination: {why}", reasons=_unique(all_reasons + [r]))
        fallback_reasons.append(r)
        legs = [(d, [dummy_component(ctx, idx, d, [r])]) for d, idx in ctx.legs]
        comps = sorted((c for _, cs in legs for c in cs), key=lambda c: c.idx[0])
        pus = build_pus(ctx, legs)
    else:
        ctx.t(15, "journey", None, "PASS")
    if ctx.jt == "RT" and any(p["type"] != "RT" for p in pus):
        ctx.jt = "CT" if all(c.half for c in comps) else ctx.jt
    return assemble(ctx, comps, pus, fallback_reasons)


def _unique(reasons: list[dict]) -> list[dict]:
    seen, out = set(), []
    for r in reasons:
        k = (r.get("step"), r.get("component"), r.get("fareBasis"), r.get("reason"))
        if k not in seen:
            seen.add(k)
            out.append(r)
    return out


def validate_tour_journey(ctx: Ctx) -> None:
    t = ctx.tour
    if t.trip_type == "ONE_WAY" and ctx.jt != "OW" or t.trip_type == "ROUND_TRIP" and ctx.jt not in ("RT", "CT"):
        raise fail("TOUR_CODE_INVALID", f"Tour code {t.code} is not valid for this trip type", reason="TRIP_TYPE")


def assemble(ctx: Ctx, comps: list[Comp], pus: list[dict], fallback_reasons: list[dict]) -> dict:
    pay = ctx.payment_ccy
    ccys = {c.ccy for c in comps}
    pricing_ccy = next(iter(ccys)) if len(ccys) == 1 else (lcf(ctx, ctx.pos) or pay)
    if pricing_ccy not in ctx.snap.currencies:
        pricing_ccy = pay
    tour_comps = {id(c) for c in tour_applies(ctx, comps)}
    promo = ctx.promo
    promo_classes = None
    if promo is not None:
        linked = [w for w in ctx.snap.web_classes if promo.code in (w.promo_codes or [])]
        valid = [w for w in linked if effective(ctx.sale_date, w.promo_valid_from, w.promo_valid_to)]
        promo_classes = {code for w in valid for code in w.fare_class_codes} if linked else None
    per_ptc: dict[str, dict] = {}
    seg_base: dict[tuple[int, str], Decimal] = {}
    seg_surch: dict[tuple[int, str], Decimal] = {}
    for ptc in ctx.ptcs:
        comp_amounts = []
        for c in comps:
            a = ptc_amounts(ctx, c, ptc)
            if id(c) in tour_comps and (not ctx.tour.passenger_types or ptc in ctx.tour.passenger_types):
                discount(ctx, a, c, ctx.tour.discount_mode, D(ctx.tour.discount_value), ctx.tour.discount_currency, "TOUR_CODE", ctx.tour.code)
                ctx.t(23, c.key, c.row, "APPLIED", f"Tour code {ctx.tour.code}")
            if promo is not None and not c.fallback and (promo_classes is None or c.fc.code in promo_classes):
                discount(ctx, a, c, promo.discount_mode, D(promo.discount_value), promo.currency, "PROMO_CODE", promo.code)
                ctx.t(25, c.key, c.row, "APPLIED", f"Promo code {promo.code}")
            c.ptc_amounts[ptc] = a
            comp_amounts.append((c, a))
        fare_pricing = final(ctx, sum((convert(ctx, a["base"], c.ccy, pricing_ccy) for c, a in comp_amounts), ZERO), pricing_ccy)
        base_pay = fare_pricing if pricing_ccy == pay else final(ctx, convert(ctx, fare_pricing, pricing_ccy, pay), pay)
        # surcharges in payment currency (step 29)
        surch: dict[str, Decimal] = {}
        comp_surch = []
        for c, a in comp_amounts:
            cs = ZERO
            for code, v, ccy in (("YQ", a["yq"], c.ccy), ("YR", a["yr"], c.ccy), *(("Q", amt, qc) for _, amt, qc in a["q"])):
                if v:
                    x = convert(ctx, v, ccy, pay)
                    surch[code] = surch.get(code, ZERO) + x
                    cs += x
            comp_surch.append(cs)
        surch = {k: final(ctx, v, pay) for k, v in surch.items()}
        if surch:
            ctx.t(29, "journey", None, "APPLIED", f"{ptc} " + ", ".join(f"{k} {v}" for k, v in surch.items()))
        # proration of base and surcharges to coupons: by distance within a component; the last coupon absorbs rounding
        comp_pay = [convert(ctx, convert(ctx, a["base"], c.ccy, pricing_ccy), pricing_ccy, pay) for c, a in comp_amounts]
        _prorate(ctx, comps, comp_pay, base_pay, ptc, seg_base, pay)
        _prorate(ctx, comps, comp_surch, sum(surch.values(), ZERO), ptc, seg_surch, pay)
        per_ptc[ptc] = {"fare": fare_pricing, "base": base_pay, "surcharges": surch, "amounts": comp_amounts}
    taxes = tax_lines(ctx, comps, seg_base, seg_surch)
    # outputs
    result_pax = []
    totals_by = {}
    for ptc in ctx.ptcs:
        p = per_ptc[ptc]
        tx = taxes[ptc]
        by_code: dict[str, dict] = {}
        for line in tx:
            e = by_code.setdefault(line["code"], {"code": line["code"], "name": line["name"], "amount": ZERO, "segNos": [], "refundable": line["refundable"],
                                                  "includeInRevenue": line["includeInRevenue"], "includedInBaseFare": line["includedInBaseFare"]})
            e["amount"] += line["amount"]
            e["segNos"].append(line["segNo"])
        tax_total = sum((t["amount"] for t in by_code.values() if not t["includedInBaseFare"]), ZERO)
        s_total = sum(p["surcharges"].values(), ZERO)
        total = p["base"] + s_total + tax_total
        discounts = [{**d, "compNo": c.no} for c, a in p["amounts"] for d in a["discounts"]]
        totals_by[ptc] = {"count": ctx.counts[ptc], "fare": p["fare"], "base": p["base"], "surcharges": s_total, "taxes": tax_total, "unit": total,
                          "subtotal": total * ctx.counts[ptc], "taxLines": list(by_code.values()), "surchargeLines": p["surcharges"], "discounts": discounts}
    grand = sum((v["subtotal"] for v in totals_by.values()), ZERO)
    fallback = {"formula": "DUMMY_V1", "reason": _unique(fallback_reasons), "components": [c.no for c in comps if c.fallback]} if any(c.fallback for c in comps) else False
    out = {
        "journeyType": ctx.jt, "jtSubtype": ctx.jt_subtype, "multiCity": ctx.multi_city, "surfaceSameCountry": ctx.surface_same_country,
        "pricingCurrency": pricing_ccy, "paymentCurrency": pay, "comps": comps, "pus": pus, "totalsBy": totals_by, "grand": grand, "fallback": fallback,
        "taxes": taxes, "segBase": seg_base, "segSurch": seg_surch,
    }
    return out


def _prorate(ctx: Ctx, comps: list[Comp], comp_values: list[Decimal], total: Decimal, ptc: str, into: dict, pay: str) -> None:
    unit = ccy_info(ctx, pay)
    acc = ZERO
    flat = []
    for c, v in zip(comps, comp_values):
        km = [max(ctx.ref.distance_km(ctx.segs[i].origin, ctx.segs[i].dest), 1) for i in c.idx]
        tot = sum(km)
        for i, k in zip(c.idx, km):
            flat.append((i, v * Decimal(str(k)) / Decimal(str(tot))))
    for n, (i, v) in enumerate(flat):
        if n == len(flat) - 1:
            into[(i, ptc)] = total - acc
        else:
            r = round_unit(v, unit.unit, unit.mode, unit.decimals)
            into[(i, ptc)] = r
            acc += r
