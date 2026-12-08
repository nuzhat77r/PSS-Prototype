"""The Inventory home page snapshot (GET /inventory/dashboard) on the conftest dataset (NOW 2026-09-24 06:00Z)."""


def test_dashboard_snapshot_matches_the_dataset(client):
    r = client.get("/api/v1/inventory/dashboard?date=2026-09-24")
    assert r.status_code == 200
    d = r.json()
    assert d["date"] == "2026-09-24"
    # F1, F2, F3 operate; F4 is cancelled.
    assert d["ticker"]["departuresToday"] == 3
    assert d["flights"]["counts"]["all"] == 3
    assert {f["flightNumber"] for f in d["flights"]["rows"]} == {"BS101", "BS103", "BS105"}
    assert all(f["origin"] == "DAC" for f in d["flights"]["rows"])
    # Booking status adds up to the capacity of the three flights.
    b = d["bookingStatus"]
    assert b["ticketed"] + b["notTicketed"] + b["available"] == b["capacity"] == 300
    # Blocks without a source table are flagged as reference data.
    assert "weather" in d["demoBlocks"]
    assert len(d["heatmap"]["days"]) == 7


def test_dashboard_rejects_a_bad_date(client):
    assert client.get("/api/v1/inventory/dashboard?date=nope").status_code == 400
