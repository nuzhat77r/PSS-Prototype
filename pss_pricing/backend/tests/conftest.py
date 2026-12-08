"""Tests run on an in-memory database with the clock frozen at NOW and a fixture Inventory (no HTTP).

NOW = 2026-10-01 06:00 UTC. The FX-0 fixture of spec 05 §3 (`fx0`) is created through the API, so every test
also exercises the master-data validation."""

import os

os.environ.setdefault("PRICING_JOBS_INLINE", "true")
os.environ.setdefault("PRICING_AUTO_SEED", "false")

from collections.abc import Iterator  # noqa: E402
from contextlib import asynccontextmanager  # noqa: E402
from datetime import UTC, datetime  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.db import Base, get_db  # noqa: E402
from app.deps import get_now  # noqa: E402
from app.engine import data  # noqa: E402
from app.inventory import StaticInventory, set_inventory  # noqa: E402
from app.main import create_app  # noqa: E402

NOW = datetime(2026, 10, 1, 6, 0, tzinfo=UTC)


def airport(code, country, ccy, gmt, lat=None, lon=None):
    return {"iataCode": code, "name": code, "city": code, "country": country, "countryCode": country, "currency": ccy, "status": "active",
            "latitude": None, "longitude": None, "gmtOffsetHours": gmt, "summerTimeHours": 0, "summerStart": None, "summerEnd": None}


INVENTORY = {
    "airports": [
        airport("DAC", "BD", "BDT", 6), airport("CGP", "BD", "BDT", 6), airport("SPD", "BD", "BDT", 6), airport("CXB", "BD", "BDT", 6), airport("ZYL", "BD", "BDT", 6),
        airport("CCU", "IN", "INR", 5.5), airport("JED", "SA", "SAR", 3), airport("MED", "SA", "SAR", 3), airport("DXB", "AE", "AED", 4),
        airport("SIN", "SG", "SGD", 8), airport("SYD", "AU", "AUD", 10), airport("KTM", "NP", "NPR", 5.75),
    ],
    "cityPairs": [
        {"origin": "DAC", "connection": None, "destination": "CGP", "market": "Domestic", "distanceKm": 215, "distanceMiles": 134, "mpm": None, "tpm": None, "status": "active"},
        {"origin": "DAC", "connection": None, "destination": "SPD", "market": "Domestic", "distanceKm": 400, "distanceMiles": 249, "mpm": None, "tpm": None, "status": "active"},
        {"origin": "DAC", "connection": None, "destination": "CXB", "market": "Domestic", "distanceKm": 396, "distanceMiles": 246, "mpm": None, "tpm": None, "status": "active"},
        {"origin": "DAC", "connection": None, "destination": "CCU", "market": "International", "distanceKm": 245, "distanceMiles": 152, "mpm": None, "tpm": None, "status": "active"},
        {"origin": "DAC", "connection": None, "destination": "KTM", "market": "International", "distanceKm": 1200, "distanceMiles": 746, "mpm": None, "tpm": None, "status": "active"},
    ],
    "rbds": [{"code": c, "name": c, "level": n, "status": "active" if c not in "CFY" else "inactive", "timeLimits": {"enabled": False}} for n, c in enumerate("ABCDEFGHJKLMNOQRTVWXYZ")]
    + [{"code": "P", "name": "P", "level": 30, "status": "active", "timeLimits": {"enabled": True, "channels": {"frontOffice": [
        {"fromMinutes": 1440000, "toMinutes": 4320, "afterBookingMinutes": 1440, "beforeFlightMinutes": 2880}, {"fromMinutes": 4320, "toMinutes": 0, "afterBookingMinutes": 60, "beforeFlightMinutes": 0}]}}}],
    "ancillaries": [{"code": "XBAG10", "name": "10 kg", "status": "active"}, {"code": "SEAT-LEG", "name": "Legroom", "status": "active"}],
    "ssrCodes": [{"code": "WCHR", "description": "Wheelchair"}],
}


@asynccontextmanager
async def _no_lifespan(_):
    yield


_APP = None


def _app():
    global _APP
    if _APP is None:
        _APP = create_app()
        _APP.router.lifespan_context = _no_lifespan
    return _APP


def _client(reachable: bool = True) -> Iterator[TestClient]:
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Local = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    data.clear()
    previous = set_inventory(StaticInventory(INVENTORY, reachable=reachable))

    def db_override() -> Iterator[Session]:
        with Local() as db:
            yield db

    # background jobs open their own sessions on the app engine: point them at the test engine
    import app.db as appdb

    old_engine, old_local = appdb.engine, appdb.SessionLocal
    appdb.engine, appdb.SessionLocal = engine, Local
    app = _app()
    app.dependency_overrides[get_db] = db_override
    app.dependency_overrides[get_now] = lambda: NOW
    with TestClient(app) as c:
        c.session = Local  # type: ignore[attr-defined]
        yield c
    set_inventory(previous)
    appdb.engine, appdb.SessionLocal = old_engine, old_local
    data.clear()


@pytest.fixture
def client() -> Iterator[TestClient]:
    yield from _client()


@pytest.fixture
def offline() -> Iterator[TestClient]:
    """Inventory unreachable (reference data from the snapshot path)."""
    yield from _client(reachable=False)


def ok(r, status=200):
    assert r.status_code == status, r.text
    return r.json()


def post(c, path, body, status=201):
    return ok(c.post(f"/api/v1{path}", json=body), status)


# ---------------------------------------------------------------- FX-0 (spec 05 §3)

R_STD = {
    "eligibility": {"passengerTypes": [{"ptc": "CHD", "basePercent": 75, "yqyrPercent": 100}, {"ptc": "INF", "basePercent": 10, "yqyrPercent": 0}]},
    "stopover": {"maxStopovers": 1, "firstStopoverCharge": 1000, "stopoverCurrency": "INR"},
    "combinations": {"combinability": "fully_combinable", "endOnEndAllowed": True, "openJawSameCountry": True, "openJawDifferentCountry": True},
}


def base_setup(c) -> None:
    for code, name, rate, dec in (("BDT", "Taka", 1, 0), ("USD", "US Dollar", 122.73, 2), ("INR", "Indian Rupee", 1.47, 0), ("SAR", "Riyal", 32.7, 2),
                                  ("AED", "Dirham", 33.4, 2), ("SGD", "Singapore Dollar", 94, 2), ("AUD", "Australian Dollar", 80, 2), ("NPR", "Nepalese Rupee", 0.92, 0)):
        post(c, "/exchange-rates", {"code": code, "name": name, "rate": rate, "decimals": dec})
    post(c, "/passenger-types", {"code": "ADT", "designation": "Adult", "type": "PASSENGER", "minAge": 12, "pricePercentage": 100})
    post(c, "/passenger-types", {"code": "CHD", "designation": "Child", "type": "CHILD", "minAge": 2, "maxAge": 11, "pricePercentage": 75})
    post(c, "/passenger-types", {"code": "INF", "designation": "Infant", "type": "INFANT", "minAge": 0, "maxAge": 1, "pricePercentage": 10, "seatsOccupied": 0})


def rule(c, code, categories):
    return post(c, "/rules", {"code": code, "name": code, "categories": categories, "status": "ACTIVE"})


def fare_class(c, code, rbd, rule_code="R-STD", level=10, **kw):
    return post(c, "/fare-classes", {"code": code, "name": code, "rbdCode": rbd, "level": level, "ruleCode": rule_code, **kw})


def fare(c, fc, o, d, ccy, ow=None, rt=None, **kw):
    return post(c, "/fares", {"fareClassCode": fc, "origin": o, "destination": d, "currency": ccy, "owAmount": ow, "rtAmount": rt, **kw})


@pytest.fixture
def fx0(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    rule(client, "R-NOSTOP", {"stopover": {"maxStopovers": 0}})
    rule(client, "R-BDPOS", {**R_STD, "point_of_sales": {"filterType": "eligible", "countries": ["BD"]}})
    fare_class(client, "KOW", "K")
    fare_class(client, "KRT", "K")
    fare_class(client, "BOW", "B")
    ids = {
        "DAC-SPD KOW": fare(client, "KOW", "DAC", "SPD", "BDT", ow=5000)["id"],
        "CCU-JED KOW": fare(client, "KOW", "CCU", "JED", "INR", ow=40000)["id"],
        "CCU-DAC KOW": fare(client, "KOW", "CCU", "DAC", "INR", ow=8000)["id"],
        "DAC-JED KOW": fare(client, "KOW", "DAC", "JED", "USD", ow=400)["id"],
        "DAC-JED BOW": fare(client, "BOW", "DAC", "JED", "USD", ow=350)["id"],
        "DAC-JED KRT": fare(client, "KRT", "DAC", "JED", "USD", rt=3000)["id"],
        "DAC-MED KRT": fare(client, "KRT", "DAC", "MED", "USD", rt=4000)["id"],
        "DAC-DXB KRT": fare(client, "KRT", "DAC", "DXB", "USD", rt=1200)["id"],
        "DAC-CGP KRT": fare(client, "KRT", "DAC", "CGP", "BDT", rt=9000)["id"],
        "DAC-CCU KRT": fare(client, "KRT", "DAC", "CCU", "BDT", rt=14000, ruleCode="R-BDPOS")["id"],
        "DAC-SYD KOW": fare(client, "KOW", "DAC", "SYD", "USD", ow=900)["id"],
        "DAC-SIN KOW": fare(client, "KOW", "DAC", "SIN", "USD", ow=300)["id"],
        "SIN-SYD KOW": fare(client, "KOW", "SIN", "SYD", "USD", ow=500)["id"],
    }
    post(client, "/add-ons", {"point": "CGP", "gateway": "DAC", "rbdCode": "K", "currency": "USD", "owAmount": 30})
    client.fares = ids  # type: ignore[attr-defined]
    return client


def seg(o, d, day, t="10:00", rbd="K", fn=None, **kw):
    return {"origin": o, "destination": d, "departureDate": day, "departureTime": t, "rbd": rbd, **({"flightNumber": fn} if fn else {}), **kw}


def surface(o, d):
    return {"type": "SURFACE", "origin": o, "destination": d}


def quote(c, segments, pos="BD", pax=None, status=200, **kw):
    body = {"segments": segments, "passengers": pax or [{"type": "ADT"}], "pos": pos, "channel": "WEB", "allowFallback": False, **kw}
    return ok(c.post("/api/v1/quote", json=body), status)
