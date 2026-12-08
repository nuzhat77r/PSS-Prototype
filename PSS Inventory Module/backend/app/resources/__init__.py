"""Master-data endpoints: the standard collections plus read-only reference catalogues."""

from fastapi import APIRouter
from sqlalchemy import select

from app.crud import build_router
from app.deps import Db
from app.models import AircraftModel, SsrCode
from app.resources import (
    aircraft, aircraft_types, airports, ancillaries, availability, background_jobs, cabins, city_pairs, connecting_flights, dated_flights, dcs_airports, metro_cities, offer_templates, rbds, reservations, schedules, seat_configurations, seat_maps, ssr_groups, timetable,
)
from app.resources import flight_messages  # noqa: E402
from app.resources import flight_passengers  # noqa: E402
from app.resources import flight_transfer  # noqa: E402
from app.schemas import ApiModel

RESOURCES = [
    cabins.resource, aircraft_types.resource, aircraft.resource, airports.resource, city_pairs.resource,
    rbds.resource, rbds.templates_resource, rbds.history_resource, dcs_airports.resource, metro_cities.resource, ssr_groups.resource, schedules.resource,
    offer_templates.resource, ancillaries.categories, ancillaries.products, seat_maps.resource, seat_configurations.resource,
    connecting_flights.resource,
]


class AircraftModelOut(ApiModel):
    code: str
    description: str


class SsrCodeOut(ApiModel):
    code: str
    description: str


reference = APIRouter(prefix="/reference", tags=["Reference data"])


@reference.get("/aircraft-models", response_model=list[AircraftModelOut])
def aircraft_models(db: Db):
    """IATA aircraft type codes."""
    return db.scalars(select(AircraftModel).order_by(AircraftModel.description)).all()


@reference.get("/apis-profiles", response_model=list[str])
def apis_profiles():
    """APIS (advance passenger information) profiles a city pair can use."""
    return list(city_pairs.APIS_PROFILES)


@reference.get("/ssr-codes", response_model=list[SsrCodeOut])
def ssr_codes(db: Db):
    """IATA/AIRIMP special service request codes."""
    return db.scalars(select(SsrCode).order_by(SsrCode.code)).all()


def routers() -> list[APIRouter]:
    # ancillaries.extra first: its /ancillaries/counts must win over /ancillaries/{id}.
    return [reference, ancillaries.extra, *(build_router(r) for r in RESOURCES), seat_maps.pricing_router, timetable.router, availability.router, dated_flights.router, background_jobs.router, reservations.holds, reservations.bookings, *flight_messages.routers(), flight_passengers.router, flight_transfer.router]
