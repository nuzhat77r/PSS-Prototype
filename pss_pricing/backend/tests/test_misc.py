"""Alembic migrations, tax simulation, the fare-class IATA exemption, promo codes, dated-flight resolution, health."""

import os
import subprocess
import sys
from pathlib import Path

from sqlalchemy import create_engine, inspect

from app.db import Base
from app.inventory import StaticInventory, set_inventory
from tests.conftest import INVENTORY, base_setup, fare, fare_class, ok, post, quote, rule, R_STD, seg

BACKEND = Path(__file__).resolve().parent.parent


def test_alembic_upgrade_matches_models(tmp_path):
    url = f"sqlite:///{(tmp_path / 'm.db').as_posix()}"
    env = {**os.environ, "PRICING_DATABASE_URL": url}
    r = subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=BACKEND, env=env, capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    r = subprocess.run([sys.executable, "-m", "alembic", "check"], cwd=BACKEND, env=env, capture_output=True, text=True)
    assert r.returncode == 0 and "No new upgrade operations" in (r.stdout + r.stderr), r.stdout + r.stderr
    tables = set(inspect(create_engine(url)).get_table_names())
    assert set(Base.metadata.tables) <= tables


def _taxed(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    fare(client, "KOW", "DAC", "JED", "USD", ow=400, yq=40)
    post(client, "/taxes", {"taxCode": "BD", "taxName": "Embarkation", "international": True, "isIata": True,
                            "sectors": [{"departure": "DAC", "arrival": "ALL", "mode": "VALUE", "amount": 1000, "currency": "BDT", "effectiveDate": "2026-01-01"}]})
    post(client, "/taxes", {"taxCode": "UT", "taxName": "Travel tax", "international": True, "exemptions": {"paxTypes": ["INF"]},
                            "sectors": [{"departure": "DAC", "arrival": "ALL", "mode": "PERCENTAGE", "amount": 10, "effectiveDate": "2026-01-01"}]})


def test_tax_simulation_and_percentage_tax(client):
    _taxed(client)
    r = ok(client.post("/api/v1/taxes/simulate", json={"departure": "DAC", "arrival": "JED", "paxType": "ADT", "fareBasis": "KOW", "tripDate": "2026-11-02", "currency": "BDT"}))
    lines = {x["code"]: x["amount"] for x in r["ow"]["lines"]}
    assert lines == {"BD": 1000, "UT": 4909}  # 10 % of USD 400 × 122.73 = 4,909.20 → 4,909
    q = quote(client, [seg("DAC", "JED", "2026-11-02")], pax=[{"type": "ADT"}, {"type": "INF"}])
    inf = next(p for p in q["perPassenger"] if p["ptc"] == "INF")
    assert [t["code"] for t in inf["taxes"]] == ["BD"]  # UT exempts infants
    assert next(p for p in q["perPassenger"] if p["ptc"] == "ADT")["surcharges"] == [{"code": "YQ", "amount": 4909}]


def test_iata_tax_exemption_by_fare_class(client):
    _taxed(client)
    ok(client.put("/api/v1/tax-exemptions", json={"items": [{"fareClassCode": "KOW", "exempt": True}]}))
    q = quote(client, [seg("DAC", "JED", "2026-11-02")])
    assert [t["code"] for t in q["perPassenger"][0]["taxes"]] == []  # every exemptible tax (BD, UT) is dropped for an exempt fare class
    ok(client.put("/api/v1/tax-exemptions", json={"items": [{"fareClassCode": "KOW", "exempt": False}]}))
    q = quote(client, [seg("DAC", "JED", "2026-11-02")])
    assert [t["code"] for t in q["perPassenger"][0]["taxes"]] == ["BD", "UT"]


def test_formula_tax_and_simulation_totals(client):
    _taxed(client)
    post(client, "/taxes", {"taxCode": "THB E7", "taxName": "Formula tax", "international": True, "applicable": True,
                            "sectors": [{"departure": "DAC", "arrival": "ALL", "mode": "FORMULA", "amount": 10, "currency": "BDT", "effectiveDate": "2026-01-01"}]})
    r = ok(client.post("/api/v1/taxes/simulate", json={"departure": "DAC", "arrival": "JED", "paxType": "ADT", "fareBasis": "KOW", "tripDate": "2026-11-02", "currency": "BDT"}))
    lines = {x["code"]: x for x in r["ow"]["lines"]}
    assert lines["THB E7"]["amount"] == 5400  # 10 % of (USD 400 fare + USD 40 YQ) × 122.73 = 5,400.12 → 5,400
    assert lines["THB E7"]["rate"].startswith("10.00 %") and lines["BD"]["rate"] == "1000.00 BDT"
    assert r["grandTotal"] == r["ow"]["total"] + r["rt"]["total"]
    e = client.post("/api/v1/taxes", json={"taxCode": "THB E7", "taxName": "Clash", "international": True,
                                           "sectors": [{"departure": "DAC", "arrival": "ALL", "mode": "VALUE", "amount": 1, "currency": "BDT", "effectiveDate": "2026-01-01"}]})
    assert e.status_code == 409  # AF-4


def test_promo_code(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000)
    post(client, "/promo-codes", {"code": "WEB10", "discountValue": 10, "channels": ["WEB"]})
    q = quote(client, [seg("DAC", "CGP", "2026-11-02")], promoCode="WEB10")
    assert q["perPassenger"][0]["baseFare"] == 3600 and q["perPassenger"][0]["discounts"][0]["type"] == "PROMO_CODE"
    e = quote(client, [seg("DAC", "CGP", "2026-11-02")], promoCode="WEB10", channel="BO", status=422)
    assert e["code"] == "PROMO_CODE_INVALID"


def test_dated_flight_resolution_and_time_limit(client):
    flights = {"BS141-2026-11-02": {"id": "BS141-2026-11-02", "flightNumber": "BS141", "date": "2026-11-02", "aircraftType": "AT7",
                                    "legs": [{"origin": "DAC", "destination": "CGP", "departureTime": "10:20", "arrivalTime": "11:05", "arrivalDayOffset": 0}]}}
    previous = set_inventory(StaticInventory(INVENTORY, flights=flights))
    try:
        base_setup(client)
        rule(client, "R-STD", R_STD)
        fare_class(client, "POW", "P")
        fare(client, "POW", "DAC", "CGP", "BDT", ow=6000)
        q = ok(client.post("/api/v1/quote", json={"segments": [{"origin": "DAC", "destination": "CGP", "datedFlightId": "BS141-2026-11-02", "rbd": "P"}],
                                                  "passengers": [{"type": "ADT"}], "allowFallback": False}))
        s = q["perSegment"][0]
        assert s["flightNumber"] == "BS141" and s["departureAt"] == "2026-11-02T04:20:00Z"
        # Inventory RBD P band (web): booked > 3 days out → min(booking + 1 day, departure − 2 days)
        assert q["ticketingTimeLimit"] == "2026-10-02T06:00:00Z" and "inventory" in q["timeLimits"]
    finally:
        set_inventory(previous)


def test_health(client):
    h = ok(client.get("/api/v1/health"))
    assert h["status"] == "ok" and h["inventory"]["status"] == "ok"


def test_time_limit_management_rules(client):
    """Rules saved per fare basis x PRBD x channel on the Time Limit Management screen win over the other sources."""
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000)
    before = quote(client, [seg("DAC", "CGP", "2026-11-02")])
    assert "timeLimitRule" not in before["timeLimits"]
    e = client.put("/api/v1/time-limit-templates/assignments", json={"fareBases": [], "prbds": [], "rules": [{"from": "", "to": "1"}]})
    assert e.status_code == 400 and "selection" in e.json()["errors"] and "From and To values are required" in e.json()["errors"]["rules.0"]
    rows = [{"from": "1000", "fromUnit": "Days", "to": "0", "toUnit": "Days", "afterBooking": "2 Hours", "beforeFlight": "3 Hours", "status": "active"}]
    r = ok(client.put("/api/v1/time-limit-templates/assignments", json={"fareBases": ["KOW"], "prbds": ["K"], "channel": "frontoffice", "rules": rows}))
    assert r["saved"] == 1 and r["items"][0]["rules"][0]["afterBookingMinutes"] == 120
    q = quote(client, [seg("DAC", "CGP", "2026-11-02")])
    assert q["ticketingTimeLimit"] == "2026-10-01T08:00:00Z" and "timeLimitRule" in q["timeLimits"]
    # another channel: not matched, so the previous sources apply unchanged
    assert quote(client, [seg("DAC", "CGP", "2026-11-02")], channel="BO")["timeLimits"].get("timeLimitRule") is None
    ok(client.put("/api/v1/time-limit-templates/assignments", json={"fareBases": ["KOW"], "prbds": ["K"], "channel": "frontoffice", "rules": []}))
    assert quote(client, [seg("DAC", "CGP", "2026-11-02")])["ticketingTimeLimit"] == before["ticketingTimeLimit"]
    t = post(client, "/time-limit-templates", {"code": "DOM", "name": "Standard Domestic", "rules": rows, "channel": "all"})
    assert t["rulesCount"] == 1 and set(t["bands"]) == {"backOffice", "frontOffice", "extranetAgency", "gds"}


def test_web_class_promo_validity(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000)
    post(client, "/promo-codes", {"code": "WEB10", "discountValue": 10, "channels": ["WEB"]})
    w = post(client, "/web-classes", {"heading": "Saver", "position": 1, "fareClassCodes": ["KOW"], "promoCodes": ["WEB10"],
                                      "promoValidFrom": "2026-01-01", "promoValidTo": "2026-12-31"})
    assert quote(client, [seg("DAC", "CGP", "2026-11-02")], promoCode="WEB10")["perPassenger"][0]["baseFare"] == 3600
    ok(client.put(f"/api/v1/web-classes/{w['id']}", json={"heading": "Saver", "position": 1, "promoCodes": ["WEB10"], "promoValidFrom": "2027-01-01"}))
    assert quote(client, [seg("DAC", "CGP", "2026-11-02")], promoCode="WEB10", status=422)["code"] == "PROMO_CODE_INVALID"
    assert ok(client.get(f"/api/v1/web-classes/{w['id']}"))["fareClassCodes"] == ["KOW"]  # kept: the screen has no fare-class field


def test_new_inventory_setup_is_seen_at_once(monkeypatch):
    """An RBD / ancillary code added in Inventory after Pricing cached its copy is found without waiting for the cache to expire."""
    import time

    from app import inventory as inv_mod

    data = {"/operating-airports": {"items": []}, "/city-pairs": {"items": []}, "/ancillaries": {"items": []}, "/reference/ssr-codes": [],
            "/rbds": {"items": [{"code": "Y", "name": "Economy", "level": 1, "status": "active"}]}}
    calls = []

    class Live(inv_mod.InventoryClient):
        def _get(self, path, **params):
            calls.append(path)
            return data[path]

    client = Live()
    assert client.rbd_status("Y") == ("active", True)
    assert client.rbd_status("Q") == (None, True)  # not in Inventory (re-read once at most: the copy is fresh)
    data["/rbds"]["items"].append({"code": "Q", "name": "New", "level": 9, "status": "active"})  # admin adds RBD Q in Inventory
    monkeypatch.setattr(time, "monotonic", lambda real=time.monotonic: real() + inv_mod.FRESH_MIN_SECONDS + 1)
    assert client.rbd_status("Q") == ("active", True)  # seen at once, long before inventory_cache_seconds
    assert client.rbd_status("Y") == ("active", True)  # a hit doesn't re-read
    assert calls.count("/rbds") == 2


def test_reverse_direction_uses_every_season(client):
    """A fare filed DAC-DXB prices DXB-DAC too, in whichever of its seasons the travel date falls (not only the first one)."""
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "BSEA", "B")
    post(client, "/fare-seasons", {"code": "S26", "name": "SUMMER", "startDate": "2026-03-29", "endDate": "2026-10-24"})
    post(client, "/fare-seasons", {"code": "W26", "name": "WINTER", "startDate": "2026-10-25", "endDate": "2027-03-27"})
    fare(client, "BSEA", "DAC", "DXB", "USD", ow=300, seasonCode="S26")
    fare(client, "BSEA", "DAC", "DXB", "USD", ow=400, seasonCode="W26")
    for o, d in (("DAC", "DXB"), ("DXB", "DAC")):
        q = quote(client, [seg(o, d, "2026-12-10", rbd="B")])
        assert q["fareBasis"] == "BSEA", (o, d, q.get("fareBasis"))


def test_fare_sales_check(client):
    """GET /fares/{id}/sales-check: the next Inventory flight where Sales shows the fare, or why it doesn't."""
    leg = {"origin": "DAC", "destination": "CGP", "departureTime": "10:20", "arrivalTime": "11:05", "arrivalDayOffset": 0}
    flights = {f"BS141-2026-10-{d:02d}": {"flightNumber": "BS141", "date": f"2026-10-{d:02d}", "legs": [leg]} for d in (5, 6)}
    previous = set_inventory(StaticInventory(INVENTORY, flights=flights))
    try:
        base_setup(client)
        rule(client, "R-STD", R_STD)
        rule(client, "R-JAN", {**R_STD, "seasonality": {"periods": [{"startDate": "2026-01-01", "endDate": "2026-01-31"}]}})
        fare_class(client, "POW", "P")
        fare_class(client, "PJAN", "P", rule_code="R-JAN")
        fare_class(client, "QOW", "Q")
        shown = fare(client, "POW", "DAC", "CGP", "BDT", ow=6000)["id"]
        blocked = fare(client, "PJAN", "DAC", "CGP", "BDT", ow=5000)["id"]
        no_flight = fare(client, "QOW", "DAC", "CXB", "BDT", ow=4000)["id"]

        c = ok(client.get(f"/api/v1/fares/{shown}/sales-check"))
        out = c["directions"][0]
        assert c["visible"] and (out["origin"], out["destination"]) == ("DAC", "CGP")
        assert (out["match"]["date"], out["match"]["flightNumber"], out["match"]["rbd"]) == ("2026-10-05", "BS141", "P")

        c = ok(client.get(f"/api/v1/fares/{blocked}/sales-check"))
        assert not c["visible"] and "R-JAN" in c["directions"][0]["reasons"][0] and "seasonality" in c["directions"][0]["reasons"][0]

        c = ok(client.get(f"/api/v1/fares/{no_flight}/sales-check"))
        assert not c["visible"] and "No open Inventory flight DAC → CXB" in c["directions"][0]["reasons"][0]
    finally:
        set_inventory(previous)
