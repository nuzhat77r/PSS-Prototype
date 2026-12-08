"""Reward bookings: the fare in SkyStar Miles, taxes and extras in cash, miles taken in FFP when paid."""

from test_api import API, DAY, trip


def sign_in(c, last="Uddin"):
    return c.post(f"{API}/members/sign-in", json={"number": "FFP10001", "lastName": last})


def award_trip(**over):
    return trip(award=True, extras={"seats": {}, "bags": {}, "sports": 0, "carbon": False, "wheelchair": []}, **over)


def test_fares_carry_a_price_in_miles(env):
    c, _, _ = env
    f = c.get(f"{API}/flights", params={"origin": "DAC", "destination": "CXB", "date": DAY, "adults": 1, "children": 1, "infants": 1}).json()["flights"][0]
    light = f["fares"]["eco-light"]
    # base 5,000 / 3,800 / 700 BDT at BDT 0.85 a mile, rounded up to 500
    assert (light["adult"]["miles"], light["child"]["miles"], light["infant"]["miles"]) == (6000, 4500, 1000)
    assert light["miles"] == 11500
    assert f["miles"]["economy"] == 6000
    low = c.get(f"{API}/lowest-fares", params={"origin": "DAC", "destination": "CXB", "from": "2030-01-01", "to": "2030-01-31", "award": "true"}).json()
    assert low["currency"] == "MILES" and low["fares"][DAY] == 6000


def test_sign_in_needs_the_matching_last_name(env):
    c, _, _ = env
    assert sign_in(c, "Someone").status_code == 401
    r = sign_in(c)
    assert r.status_code == 200 and r.json()["member"]["miles"] == 50000
    me = c.get(f"{API}/members/me", headers={"Authorization": f"Bearer {r.json()['token']}"})
    assert me.json()["member"]["number"] == "FFP10001"
    assert c.get(f"{API}/members/me", headers={"Authorization": "Bearer FFP10001.9999999999.forged"}).status_code == 401


def test_award_quote_moves_the_fare_to_miles(env):
    c, _, _ = env
    cash = c.post(f"{API}/quote", json=trip(extras={"seats": {}, "bags": {}, "sports": 0, "carbon": False, "wheelchair": []})).json()
    q = c.post(f"{API}/quote", json=award_trip()).json()
    assert q["award"] and q["miles"] == 11500
    assert q["total"] == cash["total"] - cash["fare"]  # cash part: taxes and fees only
    assert q["milesEarned"] == 0
    assert c.post(f"{API}/quote", json=award_trip(promo="WELCOME5")).json()["code"] == "PROMO"


def test_award_booking_needs_a_signed_in_member(env):
    c, _, _ = env
    r = c.post(f"{API}/bookings", json=award_trip())
    assert r.status_code == 401 and r.json()["code"] == "SIGN_IN"


def test_award_booking_pays_in_miles_and_cash(env):
    c, sales, ffp = env
    auth = {"Authorization": f"Bearer {sign_in(c).json()['token']}"}
    b = c.post(f"{API}/bookings", json=award_trip(), headers=auth).json()
    assert b["quote"]["award"] and b["quote"]["awardMember"] == "FFP10001"
    paid = c.post(f"{API}/bookings/{b['pnr']}/payment", headers=auth,
                  json={"lastName": "Uddin", "method": "card", "amount": b["quote"]["total"], "cardNumber": "4111111111111111"})
    assert paid.status_code == 200, paid.text
    v = paid.json()
    assert v["status"] == "TICKETED" and v["payment"]["miles"] == 11500 and v["payment"]["milesBalance"] == 38500
    assert ffp.miles["FFP10001"] == 38500
    doc = next(iter(sales.pnrs.values()))
    assert doc["payment"]["method"] == "MILES + CARD" and doc["payment"]["miles"] == 11500
    assert [p["method"] for p in doc["payments"]] == ["MILES", "CARD"]


def test_declined_cash_gives_the_miles_back(env):
    c, _, ffp = env
    auth = {"Authorization": f"Bearer {sign_in(c).json()['token']}"}
    b = c.post(f"{API}/bookings", json=award_trip(), headers=auth).json()
    r = c.post(f"{API}/bookings/{b['pnr']}/payment", headers=auth,
               json={"lastName": "Uddin", "method": "card", "amount": b["quote"]["total"], "cardNumber": "4000000000000002"})
    assert r.status_code == 402 and r.json()["code"] == "DECLINED"
    assert ffp.miles["FFP10001"] == 50000 and ffp.tx[0]["status"] == "Reversed"


def test_not_enough_miles(env):
    c, _, ffp = env
    ffp.miles["FFP10001"] = 3000
    auth = {"Authorization": f"Bearer {sign_in(c).json()['token']}"}
    r = c.post(f"{API}/bookings", json=award_trip(), headers=auth)
    assert r.status_code == 402 and r.json()["code"] == "MILES"
