"""Operating Airports: /operating-airports (read, and activate/deactivate)."""

from datetime import datetime

from sqlalchemy import or_

from app.crud import Resource, where_all
from app.models import Airport
from app.schemas import ApiModel


class AirportOut(ApiModel):
    id: int
    name: str
    iata_code: str
    icao_code: str | None
    status: str
    city: str
    country: str
    country_code: str
    currency: str
    category: str
    latitude: str | None
    longitude: str | None
    altitude_m: float | None
    fly_over_altitude_ft: float | None
    runway_length_m: float | None
    terminal_area_sqm: float | None
    gmt_offset_hours: float
    summer_time_hours: float
    summer_start: str | None
    summer_end: str | None
    destination_code: str | None
    terminals: int | None
    runways: int | None
    hub_for: list[str]
    avg_daily_flights: int | None
    passenger_capacity: str | None
    last_renovation: int | None
    contact_phone: str | None
    website: str | None
    updated_at: datetime | None
    updated_by: str | None


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    cond = None
    if s:
        like = f"%{s}%"
        cond = or_(Airport.name.ilike(like), Airport.iata_code.ilike(like), Airport.icao_code.ilike(like), Airport.city.ilike(like))
    return where_all(stmt, cond, Airport.status == q["status"] if q.get("status") else None)


resource = Resource(
    path="/operating-airports",
    entity_type="operating-airport",
    tag="Operating Airports",
    model=Airport,
    out=AirportOut,
    label=lambda a: f"{a.name} ({a.iata_code})",
    filters=filters,
    order_by=lambda q: (Airport.name, Airport.id),
    status_label=lambda s: "Active" if s == "active" else "Deactivated",
    operations=frozenset({"list", "get", "status"}),
    not_found="Airport not found",
)
