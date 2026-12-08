"""Tests run against a throwaway database and fake Sales / Inventory / FFP services."""

import os
import tempfile
from pathlib import Path

_tmp = Path(tempfile.mkdtemp()) / "ibe-test.db"
os.environ["IBE_DATABASE"] = str(_tmp)
os.environ["IBE_RELEASE_UNPAID"] = "false"
os.environ.setdefault("IBE_DEMO_FLIGHTS", "false")  # tests of the real path; test_demo.py turns it on
os.environ["IBE_RATE_LIMIT_PER_MINUTE"] = "1000"

import pytest  # noqa: E402

from app import main, store  # noqa: E402
from app.upstream import Upstream  # noqa: E402


def price(rbd, adult, child=None, infant=None, avail=True, bag=20):
    per = {"ADT": {"base": adult - 1000, "surcharges": 200, "taxes": 800, "total": adult}}
    if child:
        per["CHD"] = {"base": child - 1000, "surcharges": 200, "taxes": 800, "total": child}
    if infant:
        per["INF"] = {"base": infant - 500, "surcharges": 0, "taxes": 500, "total": infant}
    return {"rbd": rbd, "available": avail, "fareBasis": f"{rbd}OW", "fallback": False, "currency": "BDT", "perPax": per,
            "total": adult + (child or 0) + (infant or 0), "baggage": {"allowance": bag}, "refundable": rbd != "K", "changeable": True}


def journey(no="BS101", dep="07:00", seats=None):
    seats = seats or {"K": 9, "H": 20, "B": 20, "D": 4, "J": 4, "L": 9}
    rbds = [
        {"rbd": "K", "label": "K - Economy Light", "available": seats["K"], "price": price("K", 6000, 4800, 1200)},
        {"rbd": "H", "label": "H - Economy Value", "available": seats["H"], "price": price("H", 7000, 5600, 1300)},
        {"rbd": "B", "label": "B - Economy Flex", "available": seats["B"], "price": price("B", 9000, 7200, 1500)},
        {"rbd": "D", "label": "D - Business Saver", "available": seats["D"], "price": price("D", 20000, 16000, 3000)},
        {"rbd": "J", "label": "J - Business flex", "available": seats["J"], "price": price("J", 26000)},
        {"rbd": "L", "label": "L - Economy ID Class", "available": seats["L"], "price": price("L", 1000)},
    ]
    return {"id": no, "flightNumber": no, "duration": "0h 55m", "aircraft": "ATR 72-600", "segments": [{
        "from": "DAC", "to": "CXB", "depart": dep, "arrive": "07:55", "departDate": "2030-01-10", "arriveDate": "2030-01-10",
        "flightNumber": no, "inventoryFlightId": f"{no}-2030-01-10", "aircraft": "ATR 72-600", "duration": "0h 55m", "rbds": rbds}]}


class FakeSales:
    def __init__(self):
        self.pnrs, self.calls, self.fail_patch = {}, [], False

    def __call__(self, method, path, **kw):
        self.calls.append((method, path))
        if path == "/inventory/flights":
            return [journey()] if kw["params"]["origin"] == "DAC" else []
        if path == "/inventory/airports":
            return [{"code": "DAC", "city": "Dhaka", "name": "DHAKA", "countryCode": "BD", "country": "Bangladesh", "scheduledTo": ["CXB"], "served": True, "hasRoutes": True},
                    {"code": "CXB", "city": "Cox's Bazar", "name": "COX'S BAZAR", "countryCode": "BD", "country": "Bangladesh", "scheduledTo": ["DAC"], "served": True, "hasRoutes": True}]
        if path == "/inventory/ancillaries":
            return [{"code": "baggage", "kind": "baggage", "items": [{"code": "XBAG05", "price": 1000, "attributes": {"weightKg": 5}},
                                                                      {"code": "XBAG10", "price": 1800, "attributes": {"weightKg": 10}}]}]
        if path == "/pricing/quote":
            n = {p["type"]: 0 for p in kw["json"]["passengers"]}
            grand = 0.0
            for s in kw["json"]["segments"]:
                for p in kw["json"]["passengers"]:
                    grand += {"K": 6000, "H": 7000, "B": 9000, "D": 20000, "J": 26000}[s["rbd"]] * {"ADT": 1, "CHD": 0.8, "INF": 0.2}[p["type"]]
            return {"quoteId": "Q1", "totals": {"base": grand - 1000 * len(n), "surcharges": 200 * len(n), "taxes": 800 * len(n), "fees": 0, "discounts": 0, "grand": grand}, "indicative": False}
        if method == "POST" and path == "/pnrs":
            doc = {**kw["json"], "id": str(len(self.pnrs) + 1)}
            self.pnrs[doc["id"]] = doc
            return doc
        if path.startswith("/pnrs/"):
            pid = path.split("/")[2]
            if method == "GET":
                return self.pnrs[pid]
            if method == "PATCH":
                if self.fail_patch:
                    raise Upstream("sales", "down")
                self.pnrs[pid].update(kw["json"])
                return self.pnrs[pid]
            if method == "DELETE":
                return self.pnrs.pop(pid)
        if path == "/health":
            return {"status": "ok"}
        raise AssertionError(f"unexpected Sales call {method} {path}")


def fake_inventory(path, **params):
    if path == "/dated-flights":
        return {"items": [{"id": "BS101-2030-01-10", "date": "2030-01-10", "legs": [{"origin": "DAC", "destination": "CXB"}], "salesOpen": True, "locked": False, "status": "scheduled"},
                          {"id": "BS101-2030-01-12", "date": "2030-01-12", "legs": [{"origin": "DAC", "destination": "CXB"}], "salesOpen": False, "locked": False, "status": "scheduled"}]}
    if path.startswith("/dated-flights/"):
        return {"capacity": 70, "available": 70, "cabins": [{"capacity": 70}]}
    return {"status": "ok"}


class FakeFfp:
    def __init__(self):
        self.created, self.miles, self.tx = [], {"FFP10001": 50000}, []

    def __call__(self, method, path, **kw):
        if path == "/settings":
            return {"mileValue": 0.85}
        if path == "/members/FFP10001/redemptions" and method == "POST":
            miles = kw["json"]["miles"]
            if miles > self.miles["FFP10001"]:
                raise Upstream("loyalty", "Not enough miles", 400)
            self.miles["FFP10001"] -= miles
            t = {"id": f"TX{len(self.tx) + 1}", "ref": f"VCH-{len(self.tx) + 1}", "member": "FFP10001", "miles": -miles, "item": kw["json"]["item"], "status": "Posted"}
            self.tx.append(t)
            return {"message": "ok", "result": {"ref": t["ref"], "miles": miles, "balance": self.miles["FFP10001"]}}
        if path == "/members/FFP10001/transactions":
            return self.tx
        if path.startswith("/transactions/") and path.endswith("/reverse"):
            t = next(x for x in self.tx if x["id"] == path.split("/")[2])
            t["status"] = "Reversed"
            self.miles["FFP10001"] -= t["miles"]
            return {"message": "reversed"}
        if path == "/members/FFP10001":
            return {"id": "FFP10001", "first": "Rahim", "last": "Uddin", "tier": "Gold", "status": "Active", "miles": self.miles["FFP10001"]}
        if path.startswith("/members/") and method == "GET":
            raise Upstream("loyalty", "Member not found", 404)
        if path == "/members" and method == "POST":
            self.created.append(kw["json"])
            return {"message": "ok", "result": {"id": "FFP19999", **kw["json"]}}
        return {"status": "ok"}


@pytest.fixture()
def env(monkeypatch, tmp_path, request):
    monkeypatch.setenv("IBE_DATABASE", str(tmp_path / "ibe.db"))
    monkeypatch.setenv("IBE_DEMO_FLIGHTS", "true" if request.node.get_closest_marker("demo") else "false")
    from app.config import get_settings
    get_settings.cache_clear()
    store.reset()
    main._cache.clear()
    s, f = FakeSales(), FakeFfp()
    monkeypatch.setattr(main, "sales", s)
    monkeypatch.setattr(main, "inventory", fake_inventory)
    monkeypatch.setattr(main, "ffp", f)
    from fastapi.testclient import TestClient
    with TestClient(main.app) as c:
        yield c, s, f
    store.reset()
