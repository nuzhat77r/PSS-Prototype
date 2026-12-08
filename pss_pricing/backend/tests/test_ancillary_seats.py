"""Ancillaries.html additions: city-pair applicability, optional /ancillary-prices fields, seat-map prices."""

from app.inventory import StaticInventory, set_inventory
from tests.conftest import INVENTORY, base_setup, ok, post


def test_city_pairs_featured_tier_and_seat_prices(client):
    base_setup(client)
    previous = set_inventory(StaticInventory({**INVENTORY, "seatMaps": [{"id": 1, "name": "B738", "aircraftCode": "738", "decks": []}]}))
    try:
        post(client, "/ancillaries", {"code": "XBAG10", "currency": "BDT", "basePrices": {"ADT": 2200}, "featured": True, "passengerType": "CHD",
                                      "cityPairs": ["DAC-CGP"], "tierDiscount": {"tier": "Gold", "pct": 10}})
        bad = client.post("/api/v1/ancillaries", json={"code": "SEAT-LEG", "currency": "BDT", "basePrices": {"ADT": 1}, "cityPairs": ["DACCGP"], "passengerType": "ZZZ"})
        assert bad.status_code == 400 and {"cityPairs", "passengerType"} <= set(bad.json()["errors"])
        on = ok(client.get("/api/v1/ancillary-prices?codes=XBAG10&origin=CGP&destination=DAC&currency=BDT"))["items"][0]
        assert on["priced"] and on["prices"]["ADT"] == 2200 and on["featured"] and on["passengerType"] == "CHD"
        assert on["tierDiscount"] == {"tier": "Gold", "pct": 10} and on["cityPairs"] == ["DAC-CGP"]
        assert ok(client.get("/api/v1/ancillary-prices?codes=XBAG10&origin=DAC&destination=JED&currency=BDT"))["items"][0]["priced"] is False
        assert ok(client.get("/api/v1/ancillary-prices?codes=XBAG10&currency=BDT"))["items"][0]["priced"]  # no sector: not restricted

        assert client.post("/api/v1/seat-map-prices", json={"seatMapId": 99}).status_code == 400
        seats = [{"seat": "1A", "price": 2500, "currency": "BDT"}, {"seat": "12C", "price": 500, "currency": "BDT", "paxType": "ADT"}]
        smp = post(client, "/seat-map-prices", {"seatMapId": 1, "seatMapName": "B738", "seats": seats, "cityPairs": ["DAC-CGP"], "status": "INACTIVE"})
        assert client.post("/api/v1/seat-map-prices", json={"seatMapId": 1}).status_code == 409
        assert ok(client.get("/api/v1/ancillary-prices?codes=XBAG10&seatMapId=1&currency=BDT"))["seatPrices"] == []  # draft: not published
        ok(client.put(f"/api/v1/seat-map-prices/{smp['id']}", json={**smp, "status": "ACTIVE"}))
        r = ok(client.get("/api/v1/ancillary-prices?codes=XBAG10&seatMapId=1&origin=DAC&destination=CGP&currency=BDT"))
        assert {s["seat"]: s["price"] for s in r["seatPrices"]} == {"1A": 2500, "12C": 500}
        assert ok(client.get("/api/v1/ancillary-prices?codes=XBAG10&seatMapId=1&origin=DAC&destination=JED&currency=BDT"))["seatPrices"] == []
        assert "seatPrices" not in ok(client.get("/api/v1/ancillary-prices?codes=XBAG10&currency=BDT"))
    finally:
        set_inventory(previous)
