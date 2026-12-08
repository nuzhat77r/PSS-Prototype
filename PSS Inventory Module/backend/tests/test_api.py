"""Exact figures for the dataset described in conftest.py (range 2026-09-18 … 09-24, NOW 09-24 06:00Z)."""

from datetime import timedelta

import pytest

from app.models import Flight
from app.services.dcs import flight_status
from tests.conftest import NOW, utc

WEEK = "from=2026-09-18&to=2026-09-24"


def test_sales_summary(client):
    r = client.get(f"/api/v1/sales/summary?{WEEK}")
    assert r.status_code == 200
    assert r.json() == {
        "range": {"from": "2026-09-18", "to": "2026-09-24"},
        # B1, B2, B3, B6 (B4 is after NOW; B5 is last week)
        "bookings": 4,
        # B1 ×2 + B2 ADT + B6; B3 cancelled; the infant takes no seat
        "seatsSold": 4,
        "ticketsIssued": 4,
        "cancellations": 1,
        # Previous week: B5, one seat → +300%
        "seatsSoldChangePct": 300.0,
    }


def test_sales_by_channel(client):
    rows = client.get(f"/api/v1/sales/by-channel?{WEEK}").json()
    assert rows == [
        {"channel": "WEB", "seatsSold": 2, "revenue": 11500.0},  # 2 × 5,000 + 1,500 ancillary
        {"channel": "AGENCY", "seatsSold": 1, "revenue": 6600.0},  # adult + infant fare
        {"channel": "MOBILE", "seatsSold": 1, "revenue": 5500.0},
        {"channel": "BO", "seatsSold": 0, "revenue": 0.0},
        {"channel": "FO", "seatsSold": 0, "revenue": 0.0},
        {"channel": "GDS", "seatsSold": 0, "revenue": 0.0},  # its only booking was cancelled
    ]


def test_revenue_summary(client):
    body = client.get(f"/api/v1/revenue/summary?{WEEK}").json()
    assert body == {
        "range": {"from": "2026-09-18", "to": "2026-09-24"},
        "currency": "BDT",
        # Departures on 09-24 (F1, F2, F3): 10,000 + 6,600 + 5,500, plus 1,500 ancillary
        "totalRevenue": 23600.0,
        "passengerRevenue": 22100.0,
        "ancillaryRevenue": 1500.0,
        # 23,600 / (3 flights × 100 seats × 215 km)
        "rask": 0.37,
        # vs. F5's 4,000
        "totalRevenueChangePct": 490.0,
    }


def test_revenue_trend_has_every_day(client):
    points = client.get(f"/api/v1/revenue/trend?{WEEK}").json()
    assert [p["date"] for p in points] == [f"2026-09-{d}" for d in range(18, 25)]
    assert {p["date"]: p["bookings"] for p in points if p["bookings"]} == {"2026-09-19": 1, "2026-09-20": 1, "2026-09-22": 1, "2026-09-23": 1}
    assert {p["date"]: p["revenue"] for p in points if p["revenue"]} == {"2026-09-24": 23600.0}


def test_revenue_by_route(client):
    assert client.get(f"/api/v1/revenue/by-route?{WEEK}").json() == [
        {"route": "DAC-CGP", "origin": "DAC", "destination": "CGP", "flights": 3, "capacity": 300, "seatsSold": 4, "loadFactorPct": 1.3, "revenue": 23600.0}
    ]


def test_dcs_flights(client):
    rows = client.get("/api/v1/dcs/flights?date=2026-09-24").json()
    assert [(f["flightNumber"], f["status"], f["paxBooked"], f["paxCheckedIn"], f["paxBoarded"], f["gate"]) for f in rows] == [
        ("BS101", "DEPARTED", 2, 2, 2, "4"),
        ("BS105", "DEPARTED", 1, 1, 1, "4"),
        # B3 is cancelled and B4 doesn't exist yet; boarding hasn't happened yet
        ("BS103", "CHECK_IN_OPEN", 1, 1, 0, "4"),
        ("BS107", "CANCELLED", 0, 0, 0, None),
    ]
    assert rows[0]["std"] == "2026-09-24T03:00:00Z"


def test_dcs_summary(client):
    assert client.get("/api/v1/dcs/summary?date=2026-09-24").json() == {
        "date": "2026-09-24",
        "flightsScheduled": 3,
        "flightsOpenForCheckIn": 1,
        "paxBooked": 4,
        "paxCheckedIn": 4,
        "paxBoarded": 3,
        "checkInRatePct": 100.0,
        # BS101 on time, BS105 40 minutes late
        "onTimePerformancePct": 50.0,
    }


def test_inventory_kpis(client):
    assert client.get("/api/v1/inventory/kpis").json() == {
        "totalInventorySeats": 300,
        "activeFlights": 3,
        "capacityUsagePct": 1.3,
        "aircraftAvailable": 1,
        "lowInventoryAlerts": 0,
    }


def test_defaults_to_today(client):
    body = client.get("/api/v1/sales/summary").json()
    assert body["range"] == {"from": "2026-09-24", "to": "2026-09-24"}


@pytest.mark.parametrize(
    ("url", "field", "message"),
    [
        ("/api/v1/sales/summary?from=2026-09-10&to=2026-09-01", "to", "End date must be on or after the start date"),
        ("/api/v1/revenue/trend?from=2025-01-01&to=2026-09-24", "to", "A range can span at most 366 days"),
        ("/api/v1/dcs/summary?date=24-09-2026", "date", "Use a date like 2026-09-24"),
    ],
)
def test_validation_errors_use_contract_shape(client, url, field, message):
    r = client.get(url)
    assert r.status_code == 400
    assert r.json() == {"message": "Validation failed", "errors": {field: message}}


def test_unknown_path(client):
    r = client.get("/api/v1/nope")
    assert r.status_code == 404
    assert r.json() == {"message": "Not found"}


def _flight(**kw) -> Flight:
    base = dict(std=NOW + timedelta(hours=2), cancelled=False, actual_departure_at=None, estimated_departure_at=None, check_in_opens_min=120, check_in_closes_min=45, boarding_starts_min=35)
    return Flight(**(base | kw))


@pytest.mark.parametrize(
    ("minutes_to_std", "expected"),
    [(150, "SCHEDULED"), (120, "CHECK_IN_OPEN"), (46, "CHECK_IN_OPEN"), (45, "CHECK_IN_CLOSED"), (35, "BOARDING"), (-10, "BOARDING"), (-16, "DELAYED")],
)
def test_status_follows_the_check_in_windows(minutes_to_std, expected):
    assert flight_status(_flight(std=NOW + timedelta(minutes=minutes_to_std)), NOW) == expected


def test_announced_delay_shows_only_once_check_in_opens():
    std_far = NOW + timedelta(hours=5)
    assert flight_status(_flight(std=std_far, estimated_departure_at=std_far + timedelta(minutes=40)), NOW) == "SCHEDULED"
    std_near = NOW + timedelta(minutes=90)
    assert flight_status(_flight(std=std_near, estimated_departure_at=std_near + timedelta(minutes=40)), NOW) == "DELAYED"


def test_departure_and_cancellation_win():
    assert flight_status(_flight(actual_departure_at=NOW - timedelta(minutes=1)), NOW) == "DEPARTED"
    # A departure recorded for later isn't real yet.
    assert flight_status(_flight(std=NOW + timedelta(minutes=30), actual_departure_at=NOW + timedelta(minutes=31)), NOW) == "BOARDING"
    assert flight_status(_flight(cancelled=True, actual_departure_at=utc(24, 1)), NOW) == "CANCELLED"
