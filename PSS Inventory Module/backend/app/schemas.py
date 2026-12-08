"""Response shapes. They mirror frontend/src/api/types.ts, which is the contract's source of truth."""

from datetime import date, datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

SalesChannel = Literal["BO", "FO", "AGENCY", "GDS", "WEB", "MOBILE"]
SALES_CHANNELS: tuple[SalesChannel, ...] = ("BO", "FO", "AGENCY", "GDS", "WEB", "MOBILE")

DcsFlightStatus = Literal["SCHEDULED", "CHECK_IN_OPEN", "CHECK_IN_CLOSED", "BOARDING", "DEPARTED", "DELAYED", "CANCELLED"]


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


T = TypeVar("T")


class Paginated(ApiModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int


class DateRange(ApiModel):
    from_: date = Field(alias="from")
    to: date


class SalesSummary(ApiModel):
    range: DateRange
    bookings: int
    seats_sold: int
    tickets_issued: int
    cancellations: int
    #: Percent change of seatsSold vs. the previous period of equal length.
    seats_sold_change_pct: float


class SalesByChannel(ApiModel):
    channel: SalesChannel
    seats_sold: int
    revenue: float


class RevenueSummary(ApiModel):
    range: DateRange
    currency: str
    total_revenue: float
    passenger_revenue: float
    ancillary_revenue: float
    rask: float
    total_revenue_change_pct: float


class RevenueTrendPoint(ApiModel):
    date: date
    revenue: float
    bookings: int


class RouteRevenue(ApiModel):
    route: str
    origin: str
    destination: str
    flights: int
    capacity: int
    seats_sold: int
    load_factor_pct: float
    revenue: float


class DcsSummary(ApiModel):
    date: date
    flights_scheduled: int
    flights_open_for_check_in: int
    pax_booked: int
    pax_checked_in: int
    pax_boarded: int
    check_in_rate_pct: float
    on_time_performance_pct: float


class DcsFlight(ApiModel):
    flight_number: str
    origin: str
    destination: str
    std: datetime
    aircraft_reg: str
    gate: str | None
    status: DcsFlightStatus
    pax_booked: int
    pax_checked_in: int
    pax_boarded: int
    capacity: int


class InventoryKpis(ApiModel):
    total_inventory_seats: int
    active_flights: int
    capacity_usage_pct: float
    aircraft_available: int
    low_inventory_alerts: int


class ApiErrorBody(BaseModel):
    message: str
    errors: dict[str, str] | None = None
