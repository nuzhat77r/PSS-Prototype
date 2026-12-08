"""Flight List main view extras: inventory status, new filters, optional remarks on sales/lock, Flight History events."""

from tests.test_master_data import API
from tests.test_schedules_flights import book, create, flights


def test_inventory_status_filters_and_history(master):
    create(master)
    code = flights(master, flightNumber="BS901")[0]["id"]
    f = master.get(f"{API}/dated-flights/{code}").json()
    assert f["inventoryStatus"] == "AS" and f["aircraftCode"] and "revenue" in f

    # Inventory Status drop-down
    r = master.patch(f"{API}/dated-flights/{code}/inventory-status", json={"status": "CC"})
    assert r.status_code == 200 and r.json()["inventoryStatus"] == "CC"
    assert master.patch(f"{API}/dated-flights/{code}/inventory-status", json={"status": "XX"}).status_code == 400

    # sales / lock confirmations carry no remarks field in the Flight List
    assert master.patch(f"{API}/dated-flights/{code}/sales", json={"salesOpen": False}).json()["salesOpen"] is False
    assert master.patch(f"{API}/dated-flights/{code}/lock", json={"locked": True}).json()["locked"] is True
    assert master.patch(f"{API}/dated-flights/{code}/inventory-status", json={"status": "AS"}).status_code == 409  # locked
    master.patch(f"{API}/dated-flights/{code}/lock", json={"locked": False})

    # new filters
    assert flights(master, flightNumber="BS901", aircraftTypes=f["aircraftCode"])
    assert flights(master, flightNumber="BS901", aircraftTypes="ZZZ") == []
    assert flights(master, flightNumber="BS901", connecting="DAC") and flights(master, flightNumber="BS901", connecting="XXX") == []
    book(master, code, 2)
    opp = flights(master, flightNumber="BS901", oppositeLegs="true")
    assert {v["id"] for v in opp} >= {code}

    # Flight History: creation, sales closed, booking and ticketing events, newest first
    h = master.get(f"{API}/dated-flights/{code}/history").json()
    types = {e["type"] for e in h}
    assert {"Flight Schedule Creation", "Flight Creation", "Flight Closed", "File Modification"} <= types
    assert [e["at"] for e in h] == sorted((e["at"] for e in h), reverse=True)
    assert any(e["pnr"] == "TEST01" for e in h)
