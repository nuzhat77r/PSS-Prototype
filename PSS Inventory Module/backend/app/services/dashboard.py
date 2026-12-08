"""Inventory home page: one read-only snapshot of the network for a local day.

Everything is computed from the live tables (flights, bookings, passengers, RBDs, offer templates,
schedules, city pairs, connecting flights, activity log). The few blocks that have no source table yet
(airport weather, interline partners, waitlist, special-service requests) come from
`dashboard_reference` and are flagged `demo: true` in the response.
"""

from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import NamedTuple
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.dates import DayRange, today_local
from app.models import (
    ActivityLog,
    Aircraft,
    AircraftModel,
    Airport,
    AncillarySale,
    Booking,
    CityPair,
    ConnectingFlight,
    Flight,
    FlightSchedule,
    MetroCity,
    OfferTemplate,
    Passenger,
    Rbd,
)
from app.models.catalog import Ancillary
from app.schemas import ApiModel
from app.services import dashboard_reference as ref
from app.services import dcs, inventory, revenue, sales
from app.services.common import active_booking, money, pct, seat_passenger

LOW_LOAD_PCT = 90.0
CRITICAL_LOAD_PCT = 95.0
WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


# ---------------------------------------------------------------- response models
class Model(ApiModel):
    pass


class Ticker(Model):
    departures_today: int
    arrivals_today: int
    seats_sold_today: int
    low_inventory_routes: int
    pax_checked_in: int
    avg_load_factor_pct: float


class Kpi(Model):
    value: float
    #: Percent change vs the comparison period (null = not comparable).
    change_pct: float | None = None
    #: Absolute change (e.g. alerts since yesterday).
    change_abs: int | None = None


class Kpis(Model):
    total_inventory: Kpi
    active_flights: Kpi
    capacity_usage_pct: Kpi
    aircraft_available: Kpi
    low_inventory_alerts: Kpi


class FlightRow(Model):
    flight_number: str
    origin: str
    destination: str
    std: str
    sta: str
    load_factor_pct: int
    available_seats: int
    gate: str | None
    #: departing | arriving (relative to the hub)
    direction: str
    domestic: bool
    #: Flag emoji + country code of the foreign end, for international flights.
    sector: str
    #: boarding | ontime | delayed | landed | approaching | departed | cancelled
    status: str
    delay_minutes: int = 0


class FlightsBlock(Model):
    hub: str
    rows: list[FlightRow]
    counts: dict[str, int]


class AlertItem(Model):
    #: crit | warn | info | ok
    severity: str
    icon: str
    title: str
    description: str
    age: str


class RbdRow(Model):
    code: str
    name: str
    meta: str
    seats: int
    level: int


class BookingStatus(Model):
    ticketed: int
    not_ticketed: int
    available: int
    capacity: int


class Heatmap(Model):
    days: list[str]
    routes: list[str]
    values: list[list[int | None]]


class RouteLoad(Model):
    route: str
    economy_pct: int
    business_pct: int
    available_seats: int


class Trend(Model):
    labels: list[str]
    revenue: list[float]
    bookings: list[int]
    weekly_revenue: float
    weekly_bookings: int
    change_pct: float


class ActivityItem(Model):
    text: str
    age: str
    tone: str


class AncillaryLine(Model):
    name: str
    icon: str
    amount: float
    change_pct: float


class TemplateRow(Model):
    id: int
    name: str
    status: str
    detail: str


class SeatMapFlight(Model):
    flight_number: str
    origin: str
    destination: str
    aircraft: str
    load_factor_pct: int
    business_seats: int
    business_occupied: int
    economy_seats: int
    economy_occupied: int


class RouteAvailability(Model):
    route: str
    load_factor_pct: int
    seats_left: int


class WeatherCard(Model):
    airport: str
    condition: str
    icon: str
    temp_c: int
    detail: str


class ScheduleSummary(Model):
    total: int
    pending: int
    published: int
    cancelled: int
    seasons: list[dict[str, str]]


class CityPairSummary(Model):
    domestic: int
    international: int
    top_routes: list[RouteAvailability]


class MetroRow(Model):
    code: str
    name: str
    flag: str
    airports: list[str]


class ConnectionRow(Model):
    connection: str
    leg1_flight: str
    leg1_time: str
    leg2_flight: str
    leg2_time: str
    mct: str
    pax: int
    #: low | medium | high
    risk: str


class MonthlyKpis(Model):
    label: str
    flights_operated: int
    avg_load_factor_pct: float
    revenue_mtd: float
    pax_carried: int
    otp_pct: float
    ancillary_revenue: float
    cancellation_rate_pct: float
    satisfaction_pct: float
    best_route: dict[str, str | float]
    worst_route: dict[str, str | float]
    fastest_growing: dict[str, str | float]


class ExtendedKpis(Model):
    waitlist_requests: int
    waitlist_new: int
    revenue_today: float
    revenue_change_pct: float
    check_in_rate_pct: float
    check_in_change_pct: float
    otp_pct: float
    otp_change_pct: float


class DashboardOverview(Model):
    date: date
    generated_at: datetime
    currency: str
    ticker: Ticker
    kpis: Kpis
    flights: FlightsBlock
    alerts: list[AlertItem]
    load_factor_by_route: list[RouteLoad]
    rbds: list[RbdRow]
    booking_status: BookingStatus
    heatmap: Heatmap
    extended: ExtendedKpis
    trend: Trend
    activity: list[ActivityItem]
    waitlist: list[dict[str, str | int]]
    waitlist_pending: int
    ssr: dict
    ancillary: list[AncillaryLine]
    ancillary_total: float
    templates: list[TemplateRow]
    seat_maps: list[SeatMapFlight]
    route_availability: list[RouteAvailability]
    low_availability_routes: int
    weather: list[WeatherCard]
    schedules: ScheduleSummary
    city_pairs: CityPairSummary
    metro_cities: list[MetroRow]
    connections: list[ConnectionRow]
    interline: dict
    monthly: MonthlyKpis
    #: Blocks that are reference/demo data rather than computed (no source table yet).
    demo_blocks: list[str]


# ---------------------------------------------------------------- helpers
def _age(now: datetime, then: datetime | None) -> str:
    if then is None:
        return ""
    mins = max(0, int((now - then).total_seconds() // 60))
    if mins < 1:
        return "now"
    if mins < 60:
        return f"{mins}m"
    if mins < 60 * 24:
        return f"{mins // 60}h"
    return f"{mins // 1440}d"


def _ago(now: datetime, then: datetime) -> str:
    a = _age(now, then)
    if a == "now":
        return "just now"
    unit = {"m": "min", "h": "hour", "d": "day"}[a[-1]]
    n = int(a[:-1])
    return f"{n} {unit}{'s' if n != 1 else ''} ago"


def _flag(country_code: str) -> str:
    if len(country_code) != 2:
        return ""
    return "".join(chr(0x1F1E6 + ord(c) - ord("A")) for c in country_code.upper())


def _hm(ts: datetime, tz: ZoneInfo) -> str:
    return ts.astimezone(tz).strftime("%H:%M")


def _day_bounds(day: date, tz: ZoneInfo) -> tuple[datetime, datetime]:
    return DayRange(day, day).utc_bounds(tz)


class _Tail(NamedTuple):
    registration: str
    status: str
    cabins: list
    aircraft_type: str


class _Counts:
    """Per-flight passenger counts for a set of flights."""

    def __init__(self, db: Session, flight_ids: list[int], now: datetime):
        self.booked: dict[int, int] = defaultdict(int)
        self.ticketed: dict[int, int] = defaultdict(int)
        self.checked: dict[int, int] = defaultdict(int)
        self.cabin: dict[tuple[int, str], int] = defaultdict(int)
        self.rbd: dict[str, int] = defaultdict(int)
        if not flight_ids:
            return
        q = (
            select(Passenger.flight_id, Passenger.cabin_code, Passenger.rbd, func.count(Passenger.id), func.count(Passenger.ticketed_at), func.count(Passenger.checked_in_at))
            .join(Booking, Booking.id == Passenger.booking_id)
            .where(Passenger.flight_id.in_(flight_ids), active_booking(now), seat_passenger)
            .group_by(Passenger.flight_id, Passenger.cabin_code, Passenger.rbd)
        )
        for fid, cabin, rbd, n, tk, ck in db.execute(q).all():
            self.booked[fid] += n
            self.ticketed[fid] += tk
            self.checked[fid] += ck
            self.cabin[(fid, cabin)] += n
            self.rbd[rbd] += n


def _cabin_capacity(aircraft: dict[str, "_Tail"], f: Flight) -> tuple[int, int]:
    """(business, economy) seats of the flight; falls back to the flight capacity as economy."""
    ac = aircraft.get(f.aircraft_reg)
    biz = 0
    if ac and ac.cabins:
        biz = sum(int(c.get("seats", 0)) for c in ac.cabins if c.get("cabinCode") in ("J", "C", "F"))
    return biz, max(0, f.capacity - biz)


# ---------------------------------------------------------------- the snapshot
def dashboard_overview(db: Session, day: date, tz: ZoneInfo, currency: str, now: datetime) -> DashboardOverview:
    lo, hi = _day_bounds(day, tz)
    flights = list(db.scalars(select(Flight).where(Flight.flight_date == day, Flight.cancelled.is_(False)).order_by(Flight.std, Flight.flight_number)).all())
    counts = _Counts(db, [f.id for f in flights], now)
    airports = {r.iata_code: r for r in db.execute(select(Airport.iata_code, Airport.icao_code, Airport.country_code)).all()}
    # Column-level select: independent of columns other features add to the aircraft table.
    aircraft = {
        r.registration: _Tail(r.registration, r.status, r.cabins or [], r.description or "")
        for r in db.execute(select(Aircraft.registration, Aircraft.status, Aircraft.cabins, AircraftModel.description).join(AircraftModel, AircraftModel.code == Aircraft.aircraft_code, isouter=True)).all()
    }
    cc = lambda iata: airports[iata].country_code if iata in airports else ""  # noqa: E731

    origin_count: dict[str, int] = defaultdict(int)
    for f in flights:
        origin_count[f.route.origin] += 1
    hub = max(origin_count, key=origin_count.get) if origin_count else "DAC"

    is_today = day == today_local(now, tz)
    # ---- flights table
    rows: list[FlightRow] = []
    for f in flights:
        o, d = f.route.origin, f.route.destination
        domestic = cc(o) == cc(d)
        foreign = d if cc(o) == cc(hub) else o
        cap = f.capacity or 0
        booked = counts.booked[f.id]
        st = dcs.flight_status(f, now)
        delay = 0
        if st == "DELAYED":
            # Announced / actual delay when known; for today's flights still on the ground, the time past STD.
            planned = f.estimated_departure_at or f.actual_departure_at or (now if is_today else None)
            if planned is not None:
                delay = max(1, int((planned - f.std).total_seconds() // 60))
            else:
                st = "SCHEDULED"
        if o == hub or d != hub:
            direction = "departing"
            status = {"BOARDING": "boarding", "DELAYED": "delayed", "DEPARTED": "departed", "CANCELLED": "cancelled"}.get(st, "ontime")
        else:
            direction = "arriving"
            if f.sta <= now:
                status = "landed"
            elif (f.sta - now) <= timedelta(minutes=45) and f.actual_departure_at is not None:
                status = "approaching"
            elif st == "DELAYED":
                status = "delayed"
            else:
                status = "ontime"
        rows.append(
            FlightRow(
                flight_number=f.flight_number, origin=o, destination=d, std=_hm(f.std, tz), sta=_hm(f.sta, tz),
                load_factor_pct=round(pct(booked, cap)), available_seats=max(0, cap - booked), gate=f.gate,
                direction=direction, domestic=domestic, sector="" if domestic else f"{_flag(cc(foreign))} {cc(foreign)}".strip(),
                status=status, delay_minutes=delay,
            )
        )
    block = FlightsBlock(
        hub=hub,
        rows=rows,
        counts={
            "all": len(rows),
            "departing": sum(1 for r in rows if r.direction == "departing"),
            "arriving": sum(1 for r in rows if r.direction == "arriving"),
            "international": sum(1 for r in rows if not r.domestic),
            "domestic": sum(1 for r in rows if r.domestic),
        },
    )

    # ---- per-route load (today)
    route_cap: dict[str, int] = defaultdict(int)
    route_booked: dict[str, int] = defaultdict(int)
    route_biz_cap: dict[str, int] = defaultdict(int)
    route_biz_booked: dict[str, int] = defaultdict(int)
    for f in flights:
        code = f.route.code
        route_cap[code] += f.capacity
        route_booked[code] += counts.booked[f.id]
        biz_cap, _eco = _cabin_capacity(aircraft, f)
        route_biz_cap[code] += biz_cap
        route_biz_booked[code] += counts.cabin[(f.id, "J")] + counts.cabin[(f.id, "C")] + counts.cabin[(f.id, "F")]
    route_lf = {r: pct(route_booked[r], route_cap[r]) for r in route_cap}
    low_routes = [r for r, v in route_lf.items() if v > LOW_LOAD_PCT]
    total_cap = sum(route_cap.values())
    total_booked = sum(route_booked.values())
    avg_lf = round(pct(total_booked, total_cap), 1)

    # ---- ticker + KPIs
    seats_sold_today = sales.sales_summary(db, DayRange(day, day), tz, now).seats_sold
    dcs_sum = dcs.dcs_summary(db, day, now)
    arrivals = db.scalar(select(func.count(Flight.id)).where(Flight.sta >= lo, Flight.sta < hi, Flight.cancelled.is_(False))) or 0
    ticker = Ticker(
        departures_today=len(flights), arrivals_today=arrivals, seats_sold_today=seats_sold_today,
        low_inventory_routes=len(low_routes), pax_checked_in=dcs_sum.pax_checked_in, avg_load_factor_pct=avg_lf,
    )

    k = inventory.inventory_kpis(db, day, now)
    ky = inventory.inventory_kpis(db, day - timedelta(days=1), now)
    kw = inventory.inventory_kpis(db, day - timedelta(days=7), now)

    def change(cur: float, prev: float) -> float | None:
        return round((cur - prev) / prev * 100, 1) if prev else None

    kpis = Kpis(
        total_inventory=Kpi(value=k.total_inventory_seats, change_pct=change(k.total_inventory_seats, kw.total_inventory_seats)),
        active_flights=Kpi(value=k.active_flights, change_pct=change(k.active_flights, ky.active_flights)),
        capacity_usage_pct=Kpi(value=k.capacity_usage_pct, change_pct=change(k.capacity_usage_pct, kw.capacity_usage_pct)),
        aircraft_available=Kpi(value=k.aircraft_available, change_pct=0.0),
        low_inventory_alerts=Kpi(value=k.low_inventory_alerts, change_abs=k.low_inventory_alerts - ky.low_inventory_alerts),
    )

    # ---- alerts (derived)
    alerts: list[AlertItem] = []
    for r in sorted(low_routes, key=lambda r: -route_lf[r])[:3]:
        crit = route_lf[r] >= CRITICAL_LOAD_PCT
        alerts.append(AlertItem(severity="crit" if crit else "warn", icon="fa-triangle-exclamation", title="Inventory threshold reached",
                                description=f"Route {r} at {round(route_lf[r])}% capacity" + (" — urgent action needed" if crit else ""), age="10m"))
    for row in rows:
        if row.status == "delayed" and row.delay_minutes and len([a for a in alerts if a.title == "Flight delayed"]) < 2:
            alerts.append(AlertItem(severity="warn", icon="fa-clock", title="Flight delayed", description=f"{row.flight_number} {row.origin}-{row.destination} delayed by {row.delay_minutes} min", age="now"))
    for ac in aircraft.values():
        if ac.status != "active" and len([a for a in alerts if a.title == "Aircraft out of service"]) < 1:
            alerts.append(AlertItem(severity="warn", icon="fa-screwdriver-wrench", title="Aircraft out of service", description=f"{ac.aircraft_type} ({ac.registration}) is {ac.status}", age="1h"))
    last_sched = db.execute(select(ActivityLog.entity_label, ActivityLog.timestamp).where(ActivityLog.entity_type == "flight-schedule").order_by(ActivityLog.timestamp.desc()).limit(1)).first()
    pending = db.scalar(select(func.count(FlightSchedule.id)).where(FlightSchedule.status == "pending")) or 0
    if last_sched:
        alerts.append(AlertItem(severity="info", icon="fa-calendar-plus", title="Schedule updated", description=f"{last_sched.entity_label} — {pending} schedule(s) pending review", age=_age(now, last_sched.timestamp)))
    alerts.append(AlertItem(severity="ok", icon="fa-database", title="Inventory data in sync", description=f"{len(flights)} flights and {total_booked} booked seats loaded for {day.isoformat()}", age="now"))
    critical = sum(1 for a in alerts if a.severity == "crit")

    # ---- load factor chart
    lf_routes = sorted(route_cap, key=lambda r: -route_lf[r])
    shown = lf_routes[:6]
    lf_chart = [
        RouteLoad(
            route=r, economy_pct=round(pct(route_booked[r] - route_biz_booked[r], route_cap[r] - route_biz_cap[r])),
            business_pct=round(pct(route_biz_booked[r], route_biz_cap[r])), available_seats=route_cap[r] - route_booked[r],
        )
        for r in shown
    ]

    # ---- RBDs (six most senior active ones, seats sold today)
    rbd_rows = db.execute(select(Rbd.code, Rbd.name, Rbd.level, Rbd.broadcast_to_gds).where(Rbd.status == "active").order_by(Rbd.level).limit(6)).all()
    rbd_list = []
    for r in rbd_rows:
        scope = "GDS Broadcast" if r.broadcast_to_gds else ("Public" if r.level <= 50 else "Private")
        rbd_list.append(RbdRow(code=r.code, name=r.name, meta=f"Level {r.level} · {scope}", seats=counts.rbd.get(r.code, 0), level=r.level))

    # ---- booking status
    ticketed = sum(counts.ticketed.values())
    booking_status = BookingStatus(ticketed=ticketed, not_ticketed=total_booked - ticketed, available=max(0, total_cap - total_booked), capacity=total_cap)

    # ---- weekly heatmap: load factor per route per weekday of the week containing `day`
    monday = day - timedelta(days=day.weekday())
    week = DayRange(monday, monday + timedelta(days=6))
    wk_flights = list(db.scalars(select(Flight).where(Flight.flight_date >= week.start, Flight.flight_date <= week.end, Flight.cancelled.is_(False))).all())
    wk_counts = _Counts(db, [f.id for f in wk_flights], now)
    cell_cap: dict[tuple[str, int], int] = defaultdict(int)
    cell_book: dict[tuple[str, int], int] = defaultdict(int)
    wk_route_cap: dict[str, int] = defaultdict(int)
    for f in wk_flights:
        key = (f.route.code, f.flight_date.weekday())
        cell_cap[key] += f.capacity
        cell_book[key] += wk_counts.booked[f.id]
        wk_route_cap[f.route.code] += f.capacity
    hm_routes = sorted(wk_route_cap, key=lambda r: -wk_route_cap[r])[:6]
    heatmap = Heatmap(days=WEEKDAYS, routes=hm_routes, values=[[round(pct(cell_book[(r, i)], cell_cap[(r, i)])) if cell_cap[(r, i)] else None for i in range(7)] for r in hm_routes])

    # ---- revenue + trend (the seven days ending on `day`)
    wk = DayRange(day - timedelta(days=6), day)
    trend_pts = revenue.revenue_trend(db, wk, tz, now)
    prev_sum = revenue.revenue_summary(db, wk.previous(), currency, now)
    cur_sum = revenue.revenue_summary(db, wk, currency, now)
    week_bookings = sales.sales_summary(db, wk, tz, now).bookings
    labels = ["Today" if p.date == day else p.date.strftime("%a") for p in trend_pts]
    rev_vals = [p.revenue for p in trend_pts]
    book_vals = [p.bookings for p in trend_pts]
    trend = Trend(labels=labels, revenue=rev_vals, bookings=book_vals, weekly_revenue=cur_sum.total_revenue, weekly_bookings=week_bookings,
                  change_pct=round((cur_sum.total_revenue - prev_sum.total_revenue) / prev_sum.total_revenue * 100, 1) if prev_sum.total_revenue else 0.0)

    today_rev = revenue.revenue_summary(db, DayRange(day, day), currency, now)
    yest_rev = revenue.revenue_summary(db, DayRange(day - timedelta(days=1), day - timedelta(days=1)), currency, now)
    dcs_y = dcs.dcs_summary(db, day - timedelta(days=1), now)
    busiest = [f.flight_number for f in sorted(flights, key=lambda f: -pct(counts.booked[f.id], f.capacity))[:8]]
    wl = ref.waitlist(day, busiest)
    extended = ExtendedKpis(
        waitlist_requests=len(wl), waitlist_new=ref.WAITLIST_NEW,
        revenue_today=today_rev.total_revenue, revenue_change_pct=round((today_rev.total_revenue - yest_rev.total_revenue) / yest_rev.total_revenue * 100, 1) if yest_rev.total_revenue else 0.0,
        check_in_rate_pct=dcs_sum.check_in_rate_pct, check_in_change_pct=round(dcs_sum.check_in_rate_pct - dcs_y.check_in_rate_pct, 1),
        otp_pct=dcs_sum.on_time_performance_pct, otp_change_pct=round(dcs_sum.on_time_performance_pct - dcs_y.on_time_performance_pct, 1),
    )

    # ---- recent activity
    tone = {"create": "success", "update": "primary", "status": "warning", "delete": "danger"}
    acts = db.execute(select(ActivityLog.entity_type, ActivityLog.entity_label, ActivityLog.action, ActivityLog.details, ActivityLog.timestamp).order_by(ActivityLog.timestamp.desc()).limit(8)).all()
    activity = [ActivityItem(text=f"{a.entity_label or a.entity_type}: {a.details}"[:140], age=_ago(now, a.timestamp), tone=tone.get(a.action, "primary")) for a in acts]

    # ---- ancillary revenue today (by product code, named from the catalogue)
    names = {a.code: a.name for a in db.scalars(select(Ancillary)).all()}
    by_prod = db.execute(
        select(AncillarySale.product_code, func.sum(AncillarySale.amount))
        .join(Passenger, Passenger.id == AncillarySale.passenger_id)
        .join(Flight, Flight.id == Passenger.flight_id)
        .where(Flight.flight_date == day, AncillarySale.sold_at <= now)
        .group_by(AncillarySale.product_code)
        .order_by(func.sum(AncillarySale.amount).desc())
        .limit(5)
    ).all()
    prev_prod = dict(
        db.execute(
            select(AncillarySale.product_code, func.sum(AncillarySale.amount))
            .join(Passenger, Passenger.id == AncillarySale.passenger_id)
            .join(Flight, Flight.id == Passenger.flight_id)
            .where(Flight.flight_date == day - timedelta(days=1), AncillarySale.sold_at <= now)
            .group_by(AncillarySale.product_code)
        ).all()
    )
    anc_lines = []
    for code, amt in by_prod:
        icon, label = ref.ancillary_style(code, names.get(code))
        prev = money(prev_prod.get(code))
        anc_lines.append(AncillaryLine(name=label, icon=icon, amount=money(amt), change_pct=round((money(amt) - prev) / prev * 100, 1) if prev else 0.0))
    anc_total = money(db.scalar(
        select(func.sum(AncillarySale.amount)).join(Passenger, Passenger.id == AncillarySale.passenger_id).join(Flight, Flight.id == Passenger.flight_id)
        .where(Flight.flight_date == day, AncillarySale.sold_at <= now)
    ))

    # ---- offer templates
    tmpl = db.execute(select(OfferTemplate.id, OfferTemplate.name, OfferTemplate.status, OfferTemplate.category, OfferTemplate.restrictions).order_by((OfferTemplate.status == "active").desc(), OfferTemplate.updated_at.desc()).limit(4)).all()
    templates = []
    for t in tmpl:
        r = t.restrictions or {}
        n_routes = len(r.get("cityPairs") or [])
        templates.append(TemplateRow(id=t.id, name=t.name, status=t.status, detail=" · ".join(x for x in [t.status.capitalize(), t.category, f"{n_routes} routes" if n_routes else ""] if x)))

    # ---- seat map status: busiest flights today
    busy = sorted(flights, key=lambda f: -pct(counts.booked[f.id], f.capacity))[:2]
    seat_maps = []
    for f in busy:
        biz, eco = _cabin_capacity(aircraft, f)
        bo = min(biz, counts.cabin[(f.id, "J")] + counts.cabin[(f.id, "C")] + counts.cabin[(f.id, "F")])
        ac = aircraft.get(f.aircraft_reg)
        seat_maps.append(SeatMapFlight(
            flight_number=f.flight_number, origin=f.route.origin, destination=f.route.destination, aircraft=ac.aircraft_type if ac else f.aircraft_reg,
            load_factor_pct=round(pct(counts.booked[f.id], f.capacity)), business_seats=biz, business_occupied=bo, economy_seats=eco, economy_occupied=min(eco, counts.booked[f.id] - bo),
        ))

    # ---- route availability: next 7 days
    nxt = DayRange(day, day + timedelta(days=6))
    nx_flights = list(db.scalars(select(Flight).where(Flight.flight_date >= nxt.start, Flight.flight_date <= nxt.end, Flight.cancelled.is_(False))).all())
    nx_counts = _Counts(db, [f.id for f in nx_flights], now)
    rc: dict[str, int] = defaultdict(int)
    rb: dict[str, int] = defaultdict(int)
    for f in nx_flights:
        rc[f.route.code] += f.capacity
        rb[f.route.code] += nx_counts.booked[f.id]
    ordered = sorted(rc, key=lambda r: -pct(rb[r], rc[r]))
    route_avail = [RouteAvailability(route=r, load_factor_pct=round(pct(rb[r], rc[r])), seats_left=rc[r] - rb[r]) for r in ordered[:6]]
    low_avail = sum(1 for r in rc if (rc[r] - rb[r]) / rc[r] * 100 < 10)

    # ---- weather (reference feed) for the busiest airports
    airport_order = [hub] + [a for a in sorted({f.route.destination for f in flights} | {f.route.origin for f in flights}, key=lambda a: (-origin_count.get(a, 0), a)) if a != hub]
    weather = [WeatherCard(**ref.weather_for(a, airports[a].icao_code if a in airports else None)) for a in airport_order[:6]]

    # ---- schedules
    sched_total = db.scalar(select(func.count(FlightSchedule.id))) or 0
    sched_status = dict(db.execute(select(FlightSchedule.status, func.count(FlightSchedule.id)).group_by(FlightSchedule.status)).all())
    sched_pub = db.scalar(select(func.count(FlightSchedule.id)).where(FlightSchedule.published.is_(True))) or 0
    schedules = ScheduleSummary(
        total=sched_total, pending=sched_status.get("pending", 0), published=sched_pub,
        cancelled=sched_status.get("cancelled", 0) + sched_status.get("stopped", 0), seasons=ref.seasons(day),
    )

    # ---- city pairs
    pairs = db.execute(select(CityPair.origin, CityPair.destination)).all()
    dom = sum(1 for p in pairs if cc(p.origin) == cc(p.destination))
    top = [RouteAvailability(route=r, load_factor_pct=round(pct(rb[r], rc[r])), seats_left=rc[r] - rb[r]) for r in ordered[:7]]
    city_pairs = CityPairSummary(domestic=dom, international=len(pairs) - dom, top_routes=top)

    # ---- metro cities
    metro = db.execute(select(MetroCity.code, MetroCity.name, MetroCity.airports).order_by(MetroCity.name).limit(6)).all()
    metros = [MetroRow(code=m.code, name=f"{m.name} Metro" if "metro" not in m.name.lower() else m.name, flag=_flag(next((cc(a) for a in m.airports if cc(a)), "")), airports=list(m.airports)) for m in metro]

    # ---- connecting flights
    conns = db.execute(select(ConnectingFlight.first_flight_number, ConnectingFlight.second_flight_number, ConnectingFlight.origin, ConnectingFlight.hub, ConnectingFlight.destination, ConnectingFlight.transit_minutes, ConnectingFlight.min_connection_minutes, ConnectingFlight.overnight).where(ConnectingFlight.published.is_(True)).order_by(ConnectingFlight.id).limit(7)).all()
    by_num: dict[str, Flight] = {}
    for f in db.scalars(select(Flight).where(Flight.flight_date >= day, Flight.flight_date <= day + timedelta(days=7)).order_by(Flight.flight_date, Flight.std)).all():
        by_num.setdefault(f.flight_number, f)
    connections = []
    for c in conns:
        a, b = by_num.get(c.first_flight_number), by_num.get(c.second_flight_number)
        t1 = _hm(a.std, tz) if a else ""
        t2 = (_hm(b.std, tz) + ("+1" if c.overnight else "")) if b else ""
        h, m = divmod(c.transit_minutes, 60)
        tight = c.transit_minutes < c.min_connection_minutes * 1.5
        risk = "high" if c.transit_minutes < c.min_connection_minutes else ("medium" if tight else "low")
        if c.overnight and c.transit_minutes > 12 * 60:
            risk = "high"
        mark = "✗" if risk == "high" else ("!" if risk == "medium" else "✓")
        pax = counts.booked[a.id] // 12 if a else 0
        connections.append(ConnectionRow(connection=f"{c.origin} → {c.hub} → {c.destination}", leg1_flight=c.first_flight_number, leg1_time=t1, leg2_flight=c.second_flight_number, leg2_time=t2, mct=f"{h}h{m:02d}m {mark}", pax=pax, risk=risk))

    # ---- monthly KPIs (month containing `day`, up to `day`)
    m_start = day.replace(day=1)
    mr = DayRange(m_start, day)
    m_flights = list(db.scalars(select(Flight).where(Flight.flight_date >= mr.start, Flight.flight_date <= mr.end)).all())
    m_ops = [f for f in m_flights if not f.cancelled]
    m_counts = _Counts(db, [f.id for f in m_ops], now)
    m_cap = sum(f.capacity for f in m_ops)
    m_booked = sum(m_counts.booked[f.id] for f in m_ops)
    departed = [f for f in m_ops if f.actual_departure_at is not None and f.actual_departure_at <= now]
    on_time = [f for f in departed if f.actual_departure_at <= f.std + dcs.ON_TIME_MARGIN]
    m_rev = revenue.revenue_summary(db, mr, currency, now)
    by_route = revenue.revenue_by_route(db, mr, now)
    prev_month_end = m_start - timedelta(days=1)
    prev_routes = {r.route: r for r in revenue.revenue_by_route(db, DayRange(prev_month_end.replace(day=1), prev_month_end), now)}
    best = by_route[0] if by_route else None
    worst = min(by_route, key=lambda r: r.load_factor_pct) if by_route else None
    growth = None
    for r in by_route:
        p = prev_routes.get(r.route)
        if p and p.seats_sold:
            g = (r.seats_sold - p.seats_sold) / p.seats_sold * 100
            if growth is None or g > growth[1]:
                growth = (r, g)
    monthly = MonthlyKpis(
        label=day.strftime("%B %Y"), flights_operated=len(m_ops), avg_load_factor_pct=round(pct(m_booked, m_cap), 1), revenue_mtd=m_rev.total_revenue, pax_carried=m_booked,
        otp_pct=round(pct(len(on_time), len(departed)), 1) if departed else 100.0, ancillary_revenue=m_rev.ancillary_revenue,
        cancellation_rate_pct=round(pct(len(m_flights) - len(m_ops), len(m_flights)), 1), satisfaction_pct=ref.SATISFACTION_PCT,
        best_route={"route": f"{best.origin}-{best.destination}", "loadFactorPct": best.load_factor_pct, "revenue": best.revenue} if best else {"route": "—", "loadFactorPct": 0, "revenue": 0},
        worst_route={"route": f"{worst.origin}-{worst.destination}", "loadFactorPct": worst.load_factor_pct, "revenue": worst.revenue} if worst else {"route": "—", "loadFactorPct": 0, "revenue": 0},
        fastest_growing={"route": f"{growth[0].origin}-{growth[0].destination}", "growthPct": round(growth[1], 1)} if growth else {"route": "—", "growthPct": 0},
    )

    return DashboardOverview(
        date=day, generated_at=now, currency=currency, ticker=ticker, kpis=kpis, flights=block, alerts=alerts[:6], load_factor_by_route=lf_chart,
        rbds=rbd_list, booking_status=booking_status, heatmap=heatmap, extended=extended, trend=trend, activity=activity,
        waitlist=wl, waitlist_pending=len(wl), ssr=ref.ssr_summary(day), ancillary=anc_lines, ancillary_total=anc_total, templates=templates,
        seat_maps=seat_maps, route_availability=route_avail, low_availability_routes=low_avail, weather=weather, schedules=schedules,
        city_pairs=city_pairs, metro_cities=metros, connections=connections, interline=ref.interline(day), monthly=monthly,
        demo_blocks=["weather", "waitlist", "ssr", "interline", "satisfaction"],
    )
