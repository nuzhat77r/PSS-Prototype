"""Seat Selection tab of Ancillary Management (fixture `master`): price plans per aircraft layout, and the catalogue reset."""

from tests.test_master_data import API, logs

URL = f"{API}/ancillary-seat-prices"


def plan(**kw):
    return {"seatPrices": {"1A": {"price": 1500, "currency": "BDT", "passengerType": "Adult", "remarks": "Front"}, "14B": {"price": 0, "currency": "BDT"}}, "cityPairIds": [1], "action": "draft"} | kw


def test_lists_four_empty_layouts(master):
    plans = master.get(URL).json()
    assert [p["aircraftKey"] for p in plans] == ["b738", "dh8q", "atr726", "a330s2ala"]
    assert all(p["seatPrices"] == {} and p["version"] == 0 and p["savedAt"] is None for p in plans)


def test_save_draft_then_publish(master):
    r = master.put(f"{URL}/b738", json=plan())
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "draft" and body["version"] == 0 and body["seatPrices"]["1A"]["price"] == 1500 and body["seatPrices"]["14B"]["passengerType"] == ""
    r = master.put(f"{URL}/b738", json=plan(action="publish"))
    assert r.json()["status"] == "published" and r.json()["version"] == 1 and r.json()["publishedAt"]
    assert master.get(f"{URL}/b738").json()["savedBy"]
    assert len(logs(master, "ancillary-seat-price", "b738")) == 2


def test_validation(master):
    bad = master.put(f"{URL}/b738", json=plan(seatPrices={"ZZ": {"price": 1, "currency": "BDT"}}))
    assert bad.status_code == 400 and "seatPrices" in bad.json()["errors"]
    assert master.put(f"{URL}/b738", json=plan(seatPrices={"1A": {"price": -5, "currency": "BDT"}})).status_code == 400
    assert master.put(f"{URL}/b738", json=plan(cityPairIds=[99999])).status_code == 400
    assert master.put(f"{URL}/nope", json=plan()).status_code == 404


def test_reset_restores_seed_products(master):
    first = master.get(f"{API}/ancillaries", params={"pageSize": 1000}).json()["items"]
    p = first[0]
    master.patch(f"{API}/ancillaries/{p['id']}/status", json={"status": "inactive"})
    r = master.post(f"{API}/ancillaries/reset")
    assert r.status_code == 200 and r.json()["restored"] == len(first) and r.json()["removed"] == 0
    assert master.get(f"{API}/ancillaries/{p['id']}").json()["status"] == p["status"]
