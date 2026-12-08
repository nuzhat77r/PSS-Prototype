"""A small, hand-checkable dataset in an in-memory database, with the clock frozen at NOW.

NOW is 2026-09-24 06:00 UTC = 12:00 in Dhaka. All flights are DAC-CGP (215 km) with 100 seats.

Flights on 2026-09-24:
  F1 BS101 STD 03:00Z, departed 03:05Z (on time)
  F3 BS105 STD 03:30Z, departed 04:10Z (40 min late)
  F2 BS103 STD 07:00Z, check-in open (60 min to go), departs 07:30Z (in the future)
  F4 BS107 STD 09:00Z, cancelled
Flight on 2026-09-17 (previous week): F5 BS109.

Bookings:
  B1 WEB    09-20  2 ADT on F1, 5,000 each, ticketed, checked in and boarded; one 1,500 ancillary
  B2 AGENCY 09-23  ADT 6,000 + INF 600 on F2, ADT ticketed, both checked in at 05:30Z, boarding later
  B3 GDS    09-22  ADT 7,000 on F2, cancelled 09-23
  B4 WEB    09-24 07:00Z (after NOW, so it doesn't exist yet) ADT 9,999 on F2
  B5 BO     09-15  ADT 4,000 on F5
  B6 MOBILE 09-19  ADT 5,500 on F3, ticketed, checked in and boarded
"""

import os

os.environ.setdefault("PSS_JOBS_INLINE", "true")  # background jobs run inside the request, deterministically

from collections.abc import Iterator  # noqa: E402
from contextlib import asynccontextmanager
from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.deps import get_now
from app.main import create_app
from app.models import Aircraft, AircraftModel, Airport, AncillarySale, Booking, Flight, Passenger, Route
from app.seed.master import seed_master

NOW = datetime(2026, 9, 24, 6, 0, tzinfo=UTC)


@asynccontextmanager
async def _no_lifespan(_):
    # The real lifespan may seed the real database; tests use their own.
    yield


def utc(day: int, hour: int, minute: int = 0, month: int = 9) -> datetime:
    return datetime(2026, month, day, hour, minute, tzinfo=UTC)


def airport(id_: int, code: str, city: str, country: str = "BD") -> Airport:
    return Airport(
        id=id_, iata_code=code, name=city, status="active", city=city, country="Bangladesh", country_code=country, currency="BDT",
        category="Domestic", gmt_offset_hours=6, summer_time_hours=0, hub_for=[],
    )


def aircraft(id_: int, reg: str, model: str, seats: int, status: str) -> Aircraft:
    return Aircraft(
        id=id_, registration=reg, aircraft_code=model, airline="BS", status=status, total_seats=seats, jump_seats=2,
        cabins=[{"cabinCode": "Y", "seats": seats}], created_at=NOW, updated_at=NOW, updated_by="Admin",
    )


def build(db: Session) -> None:
    db.add_all([airport(1, "DAC", "Dhaka"), airport(2, "CGP", "Chattogram")])
    db.add(Route(id=1, origin="DAC", destination="CGP", distance_km=215))
    db.add_all([AircraftModel(code="738", description="Boeing 737-800"), AircraftModel(code="320", description="Airbus A320")])
    db.add_all([aircraft(1, "S2-AGF", "738", 100, "active"), aircraft(2, "S2-AGL", "320", 180, "inactive")])

    def flight(fid: int, number: str, day: date, std: datetime, actual: datetime | None = None, cancelled: bool = False) -> Flight:
        return Flight(
            id=fid, flight_number=number, flight_date=day, route_id=1, std=std, sta=std.replace(hour=std.hour + 1), aircraft_reg="S2-AGF",
            capacity=100, gate="4", cancelled=cancelled, actual_departure_at=actual, check_in_opens_min=120, check_in_closes_min=45, boarding_starts_min=35,
        )

    d24 = date(2026, 9, 24)
    db.add_all([
        flight(1, "BS101", d24, utc(24, 3), actual=utc(24, 3, 5)),
        flight(2, "BS103", d24, utc(24, 7), actual=utc(24, 7, 30)),
        flight(3, "BS105", d24, utc(24, 3, 30), actual=utc(24, 4, 10)),
        flight(4, "BS107", d24, utc(24, 9), cancelled=True),
        flight(5, "BS109", date(2026, 9, 17), utc(17, 3), actual=utc(17, 3, 2)),
    ])
    db.add_all([
        Booking(id=1, pnr="AAAAA1", channel="WEB", created_at=utc(20, 10), currency="BDT"),
        Booking(id=2, pnr="AAAAA2", channel="AGENCY", created_at=utc(23, 10), currency="BDT"),
        Booking(id=3, pnr="AAAAA3", channel="GDS", created_at=utc(22, 10), cancelled_at=utc(23, 12), currency="BDT"),
        Booking(id=4, pnr="AAAAA4", channel="WEB", created_at=utc(24, 7), currency="BDT"),
        Booking(id=5, pnr="AAAAA5", channel="BO", created_at=utc(15, 10), currency="BDT"),
        Booking(id=6, pnr="AAAAA6", channel="MOBILE", created_at=utc(19, 10), currency="BDT"),
    ])
    db.flush()

    def pax(pid: int, booking: int, flight_id: int, fare: int, pax_type: str = "ADT", ticketed=None, checked=None, boarded=None) -> Passenger:
        return Passenger(id=pid, booking_id=booking, flight_id=flight_id, pax_type=pax_type, fare_amount=Decimal(fare), ticket_number=f"779{pid:010d}" if ticketed else None, ticketed_at=ticketed, checked_in_at=checked, boarded_at=boarded)

    db.add_all([
        pax(1, 1, 1, 5000, ticketed=utc(20, 11), checked=utc(24, 1, 30), boarded=utc(24, 2, 40)),
        pax(2, 1, 1, 5000, ticketed=utc(20, 11), checked=utc(24, 1, 30), boarded=utc(24, 2, 40)),
        pax(3, 2, 2, 6000, ticketed=utc(23, 11), checked=utc(24, 5, 30), boarded=utc(24, 6, 40)),
        pax(4, 2, 2, 600, pax_type="INF", checked=utc(24, 5, 30), boarded=utc(24, 6, 40)),
        pax(5, 3, 2, 7000),
        pax(6, 4, 2, 9999),
        pax(7, 5, 5, 4000, ticketed=utc(15, 11)),
        pax(8, 6, 3, 5500, ticketed=utc(19, 11), checked=utc(24, 2), boarded=utc(24, 3, 10)),
    ])
    db.flush()
    db.add(AncillarySale(id=1, passenger_id=1, product_code="SEAT-LEG", amount=Decimal(1500), sold_at=utc(21, 9)))
    db.commit()


def _client(fill) -> Iterator[TestClient]:
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Local = sessionmaker(bind=engine, expire_on_commit=False)
    with Local() as db:
        fill(db)
        db.commit()

    def db_override() -> Iterator[Session]:
        with Local() as db:
            yield db

    app = create_app()
    app.dependency_overrides[get_db] = db_override
    app.dependency_overrides[get_now] = lambda: NOW
    app.router.lifespan_context = _no_lifespan
    with TestClient(app) as c:
        # Direct database access for tests that need to set up bookings.
        c.session = Local  # type: ignore[attr-defined]
        yield c


@pytest.fixture
def client() -> Iterator[TestClient]:
    """The small analytics dataset described above."""
    yield from _client(build)


@pytest.fixture
def master() -> Iterator[TestClient]:
    """The real master-data seed (64 airports, 20 city pairs, 18 aircraft, 4 cabins, 6 aircraft types)."""
    yield from _client(seed_master)

