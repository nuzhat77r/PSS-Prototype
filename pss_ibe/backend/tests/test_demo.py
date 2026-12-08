"""Sample flights: shown only where nothing is on sale, and booked without touching Sales."""
import pytest

from app import demo

API = "/ibe/api/v1"
pytestmark = pytest.mark.demo


def test_real_priced_flights_win(env):
    c, _, _ = env
    f = c.get(f"{API}/flights", params={"origin": "DAC", "destination": "CXB", "date": "2030-01-10"}).json()["flights"]
    assert len(f) == 1 and not f[0].get("demo")


def test_sample_flights_where_nobody_flies(env):
    c, _, _ = env
    f = c.get(f"{API}/flights", params={"origin": "SIN", "destination": "DXB", "date": "2030-01-10", "adults": 2, "children": 1}).json()["flights"]
    assert f and all(x["demo"] for x in f)
    assert all(x["stop"] == "DAC" for x in f)  # neither end is Dhaka: via Dhaka
    eco = f[0]["fares"]["eco-light"]
    assert eco["child"]["base"] < eco["adult"]["base"]
    # the same search gives the same flights
    assert f == c.get(f"{API}/flights", params={"origin": "SIN", "destination": "DXB", "date": "2030-01-10", "adults": 2, "children": 1}).json()["flights"]


def test_whole_network_and_every_day_open(env):
    c, _, _ = env
    codes = {a["code"] for a in c.get(f"{API}/airports").json()}
    assert set(demo.NETWORK) <= codes
    days = c.get(f"{API}/operating-days", params={"origin": "DAC", "destination": "SIN", "from": "2030-01-01", "to": "2030-01-07"}).json()["days"]
    assert len(days) == 7


def test_book_and_pay_a_sample_trip_without_sales(env):
    c, sales, _ = env
    f = c.get(f"{API}/flights", params={"origin": "SIN", "destination": "DAC", "date": "2030-01-10"}).json()["flights"][0]
    body = {"legs": [{"origin": "SIN", "destination": "DAC", "date": "2030-01-10", "flightId": f["id"], "fare": "eco-flex"}],
            "passengers": [{"type": "Adult", "first": "Rahim", "last": "Uddin"}],
            "contact": {"email": "rahim@example.com", "phone": "1711000000"}}
    q = c.post(f"{API}/quote", json=body).json()
    assert q["demo"] and q["total"] == f["fares"]["eco-flex"]["adult"]["total"]
    r = c.post(f"{API}/bookings", json=body).json()
    paid = c.post(f"{API}/bookings/{r['pnr']}/payment", json={"lastName": "Uddin", "method": "card", "amount": q["total"], "cardNumber": "4111111111111111"}).json()
    assert paid["status"] == "TICKETED" and len(paid["tickets"]) == 1 and paid["demo"]
    assert not sales.pnrs and not any(m == "POST" and p == "/pnrs" for m, p in sales.calls)
