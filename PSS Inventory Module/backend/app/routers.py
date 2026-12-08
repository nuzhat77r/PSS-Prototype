"""Sales, Revenue, DCS and Inventory endpoints (see frontend/API_CONTRACT.md)."""

from fastapi import APIRouter

from app.dates import today_local
from app.deps import Config, Day, Db, Now, Range
from app.schemas import DcsFlight, DcsSummary, InventoryKpis, RevenueSummary, RevenueTrendPoint, RouteRevenue, SalesByChannel, SalesSummary
from app.services import dashboard, dcs, inventory, revenue, sales

router = APIRouter()
DOC = {"response_model_by_alias": True}


@router.get("/sales/summary", response_model=SalesSummary, tags=["Sales"], **DOC)
def sales_summary(db: Db, rng: Range, now: Now, settings: Config):
    """Bookings, seats sold, tickets and cancellations made in the range, with the change vs. the previous period."""
    return sales.sales_summary(db, rng, settings.tz, now)


@router.get("/sales/by-channel", response_model=list[SalesByChannel], tags=["Sales"], **DOC)
def sales_by_channel(db: Db, rng: Range, now: Now, settings: Config):
    """Seats and revenue per sales channel for bookings made in the range."""
    return sales.sales_by_channel(db, rng, settings.tz, now)


@router.get("/revenue/summary", response_model=RevenueSummary, tags=["Revenue"], **DOC)
def revenue_summary(db: Db, rng: Range, now: Now, settings: Config):
    """Passenger and ancillary revenue of flights departing in the range, RASK and the change vs. the previous period."""
    return revenue.revenue_summary(db, rng, settings.currency, now)


@router.get("/revenue/trend", response_model=list[RevenueTrendPoint], tags=["Revenue"], **DOC)
def revenue_trend(db: Db, rng: Range, now: Now, settings: Config):
    """Per day: revenue of that day's departures and bookings made that day."""
    return revenue.revenue_trend(db, rng, settings.tz, now)


@router.get("/revenue/by-route", response_model=list[RouteRevenue], tags=["Revenue"], **DOC)
def revenue_by_route(db: Db, rng: Range, now: Now):
    """Flights, capacity, seats sold, load factor and revenue per route, most revenue first."""
    return revenue.revenue_by_route(db, rng, now)


@router.get("/dcs/summary", response_model=DcsSummary, tags=["DCS"], **DOC)
def dcs_summary(db: Db, day: Day, now: Now):
    """Flights, check-in and boarding progress and on-time performance for one day."""
    return dcs.dcs_summary(db, day, now)


@router.get("/dcs/flights", response_model=list[DcsFlight], tags=["DCS"], **DOC)
def dcs_flights(db: Db, day: Day, now: Now):
    """The day's flights with live status and passenger counts, by departure time."""
    return dcs.dcs_flights(db, day, now)


@router.get("/inventory/kpis", response_model=InventoryKpis, tags=["Inventory"], **DOC)
def inventory_kpis(db: Db, now: Now, settings: Config):
    """Today's seats, flights, capacity usage, serviceable aircraft and nearly full routes."""
    return inventory.inventory_kpis(db, today_local(now, settings.tz), now)


@router.get("/inventory/dashboard", response_model=dashboard.DashboardOverview, tags=["Inventory"], **DOC)
def inventory_dashboard(db: Db, day: Day, now: Now, settings: Config):
    """Everything the Inventory home page shows for one local day (default today): ticker, KPIs, flights, alerts, load, RBDs, booking status, trends, ancillaries, templates, schedules, routes and monthly KPIs."""
    return dashboard.dashboard_overview(db, day, settings.tz, settings.currency, now)
