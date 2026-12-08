from app import fares

API = "/ibe/api/v1"
DAY = "2030-01-10"


def trip(**over):
    body = {
        "legs": [{"origin": "DAC", "destination": "CXB", "date": DAY, "flightId": "BS101", "fare": "eco-light"}],
        "passengers": [{"type": "Adult", "title": "Mr", "first": "Rahim", "last": "Uddin"},
                       {"type": "Child", "first": "Nila", "last": "Uddin"},
                       {"type": "Infant", "first": "Rafi", "last": "Uddin"}],
        "extras": {"seats": {"out": {"0": "3A"}}, "bags": {"out-0": 10}, "sports": 1, "carbon": True, "wheelchair": [0]},
        "contact": {"email": "rahim@example.com", "code": "+880", "phone": "1711000000", "join": False},
    }
    body.update(over)
    return body


def test_family_mapping():
    assert fares.family_of("K - Economy Light") == "eco-light"
    assert fares.family_of("T - Economy Saver") == "eco-light"
    assert fares.family_of("H - Economy Value") == "eco-essential"
    assert fares.family_of("J - Business flex") == "biz-flex"
    assert fares.family_of("L - Economy ID Class") is None
    assert fares.family_of("Q - Economy FFP") is None


def test_flights_have_a_fare_per_family_and_hide_web_excluded_classes(env):
    c, _, _ = env
    r = c.get(f"{API}/flights", params={"origin": "DAC", "destination": "CXB", "date": DAY, "adults": 1, "children": 1, "infants": 1})
    assert r.status_code == 200
    f = r.json()["flights"][0]
    assert f["no"] == "BS 101"
    assert set(f["fares"]) == {"eco-light", "eco-essential", "eco-flex", "biz-essential"}  # J has no child price
    assert f["fares"]["eco-light"]["rbd"] == "K" and f["fares"]["eco-light"]["adult"]["total"] == 6000
    assert f["base"] == {"economy": 6000, "business": 20000}
    assert f["seats"]["economy"] == 9


def test_a_class_without_enough_seats_is_not_offered(env):
    c, _, _ = env
    r = c.get(f"{API}/flights", params={"origin": "DAC", "destination": "CXB", "date": DAY, "adults": 5})
    assert "biz-essential" not in r.json()["flights"][0]["fares"]  # 4 seats left in D


def test_party_rules(env):
    c, _, _ = env
    assert c.get(f"{API}/flights", params={"origin": "DAC", "destination": "CXB", "date": DAY, "adults": 1, "infants": 2}).status_code == 400
    assert c.get(f"{API}/flights", params={"origin": "DAC", "destination": "DAC", "date": DAY}).status_code == 400


def test_operating_days_skip_closed_flights(env):
    c, _, _ = env
    r = c.get(f"{API}/operating-days", params={"origin": "DAC", "destination": "CXB", "from": "2030-01-01", "to": "2030-01-31"})
    assert r.json()["days"] == [DAY]


def test_quote_is_priced_on_the_server(env):
    c, _, _ = env
    q = c.post(f"{API}/quote", json=trip()).json()
    # Sales prices 6000 + 4800 + 1200 for the flight; seat 3A on an ATR is "preferred" (1800) on Light; 10 kg costs 1800.
    assert q["fare"] + q["taxes"] == 12000
    assert q["seats"] == 1800 and q["bags"] == 1800 and q["sports"] == 3500
    assert q["total"] == 12000 + 1800 + 1800 + 3500 + q["carbon"]


def test_unknown_seat_and_bad_promo_are_refused(env):
    c, _, _ = env
    assert c.post(f"{API}/quote", json=trip(extras={"seats": {"out": {"0": "40K"}}})).status_code == 400
    assert c.post(f"{API}/quote", json=trip(promo="FREEFLIGHT")).json()["code"] == "PROMO"
    assert c.post(f"{API}/quote", json=trip(promo="welcome5")).json()["discount"] > 0


def test_book_pay_and_ticket(env):
    c, sales, _ = env
    r = c.post(f"{API}/bookings", json=trip())
    assert r.status_code == 201, r.text
    pnr, total = r.json()["pnr"], r.json()["quote"]["total"]
    doc = sales.pnrs["1"]
    assert doc["pnr"] == pnr and doc["salesChannel"] == "WEB" and doc["segments"][0]["class"] == "K"
    assert doc["passengers"][2]["linkedAdultIndex"] == 0
    assert doc["ssrs"][0]["code"] == "WCHR"

    assert c.get(f"{API}/bookings/{pnr}", params={"lastName": "uddin"}).json()["status"] == "HELD"
    assert c.get(f"{API}/bookings/{pnr}", params={"lastName": "khan"}).status_code == 404

    # The price shown must be the price charged.
    assert c.post(f"{API}/bookings/{pnr}/payment", json={"lastName": "Uddin", "method": "bkash", "amount": total}).json()["code"] == "PRICE_CHANGED"
    declined = c.post(f"{API}/bookings/{pnr}/payment", json={"lastName": "Uddin", "method": "card", "amount": total, "cardNumber": "4000 0000 0000 0002"})
    assert declined.status_code == 402
    paid = c.post(f"{API}/bookings/{pnr}/payment", json={"lastName": "Uddin", "method": "card", "amount": total, "cardNumber": "4111 1111 1111 1111"})
    assert paid.status_code == 200, paid.text
    body = paid.json()
    assert body["status"] == "TICKETED" and len(body["tickets"]) == 3
    assert doc["status"] == "TICKETED" and doc["payment"]["amountCollected"] == total
    assert {a["type"] for a in doc["ancillaries"]} >= {"Seat", "Excess Baggage", "Sports Equipment", "Carbon Offset"}
    assert "4111" not in str(doc) and "4111111111111111" not in str(body)  # card numbers are never kept

    # Paying twice doesn't charge twice; the seat is now taken for others.
    assert c.post(f"{API}/bookings/{pnr}/payment", json={"lastName": "Uddin", "method": "card", "amount": total, "cardNumber": "4111111111111111"}).json()["message"]
    seats = c.get(f"{API}/seat-map", params={"flight": f"BS101-{DAY}", "aircraft": "ATR 72-600", "fare": "eco-light"}).json()["seats"]
    assert next(s for s in seats if s["id"] == "3A")["taken"]
    assert c.post(f"{API}/bookings", json=trip()).json()["code"] == "SEAT_TAKEN"


def test_wallet_discount(env):
    c, _, _ = env
    r = c.post(f"{API}/bookings", json=trip(extras={})).json()
    paid = c.post(f"{API}/bookings/{r['pnr']}/payment", json={"lastName": "Uddin", "method": "nagad", "amount": r["quote"]["total"] - 200})
    assert paid.status_code == 200


def test_skystar_number_must_match_the_passenger(env):
    c, _, _ = env
    assert c.get(f"{API}/members/verify", params={"number": "FFP10001", "lastName": "uddin"}).json()["valid"]
    assert not c.get(f"{API}/members/verify", params={"number": "FFP10001", "lastName": "khan"}).json()["valid"]
    bad = trip()
    bad["passengers"][0]["ffp"] = "FFP10001"
    bad["passengers"][0]["last"] = "Khan"
    assert c.post(f"{API}/bookings", json=bad).json()["code"] == "FFP"


def test_join_skystar_after_payment(env):
    c, _, ffp = env
    body = trip(extras={})
    body["contact"]["join"] = True
    r = c.post(f"{API}/bookings", json=body).json()
    paid = c.post(f"{API}/bookings/{r['pnr']}/payment", json={"lastName": "Uddin", "method": "bkash", "amount": r["quote"]["total"] - 200}).json()
    assert paid["enrolled"] == "FFP19999" and ffp.created[0]["email"] == "rahim@example.com"
    assert env[1].pnrs["1"]["passengers"][0]["ffp"] == "FFP19999"


def test_ticketing_failure_keeps_the_payment(env):
    c, sales, _ = env
    r = c.post(f"{API}/bookings", json=trip(extras={})).json()
    sales.fail_patch = True
    res = c.post(f"{API}/bookings/{r['pnr']}/payment", json={"lastName": "Uddin", "method": "card", "amount": r["quote"]["total"], "cardNumber": "4111111111111111"})
    assert res.status_code == 502 and "don't need to pay again" in res.json()["message"]


def test_cancel_releases_seats(env):
    c, sales, _ = env
    r = c.post(f"{API}/bookings", json=trip()).json()
    assert c.post(f"{API}/bookings/{r['pnr']}/cancel", json={"lastName": "Uddin"}).json()["status"] == "CANCELLED"
    assert sales.pnrs["1"]["status"] == "CANCELLED"
    assert c.post(f"{API}/bookings", json=trip()).status_code == 201
