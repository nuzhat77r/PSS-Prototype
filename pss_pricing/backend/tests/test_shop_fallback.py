"""DUMMY_V1 fallback (spec 05 §6.4), /shop on the demo seed (incl. the < 300 ms target), the seed's idempotency,
and the documented response models staying in sync with what the engine returns."""

import time

from app.engine.schemas import QuoteResponse, ShopResponse
from app.seed import seed
from tests.conftest import NOW, base_setup, ok, quote, seg


def test_dummy_v1_formula(client):
    base_setup(client)
    # DAC-CGP 215 km (≤ 500 → 2,800) × K 2.667 = 7,467.6 → 7,470; CHD 80 % → 5,980; INF 10 % → 750; tax 12 % of ADT → 900
    q = quote(client, [seg("DAC", "CGP", "2026-11-02")], pax=[{"type": "ADT"}, {"type": "CHD"}, {"type": "INF"}], allowFallback=True)
    by = {p["ptc"]: p for p in q["perPassenger"]}
    assert (by["ADT"]["baseFare"], by["CHD"]["baseFare"], by["INF"]["baseFare"]) == (7470, 5980, 750)
    assert all(p["taxes"] == [{**p["taxes"][0], "code": "XT", "amount": 900}] for p in by.values())
    assert q["fareBasis"] == "KDUMMY" and q["fallback"]["formula"] == "DUMMY_V1" and q["fallback"]["components"] == [1]
    assert any(r["step"] == 1 for r in q["fallback"]["reason"])
    assert q["penalties"][0]["filed"] is False and q["penalties"][0]["reissue"]["rows"][0]["amountAdt"] == 2500
    # DAC-KTM 1,200 km → 9,500 × X 1.000; paid in USD (122.73): 9,500 / 122.73
    q = quote(client, [seg("DAC", "KTM", "2026-11-02", rbd="X")], allowFallback=True, currency="USD")
    assert q["perPassenger"][0]["fare"] == 9500 and q["perPassenger"][0]["baseFare"] == 77.41
    # disabled: the error with its reasons
    e = quote(client, [seg("DAC", "CGP", "2026-11-02")], status=422)
    assert e["code"] == "NO_APPLICABLE_FARE" and e["reasons"]
    # never for GDS
    e = quote(client, [seg("DAC", "CGP", "2026-11-02")], allowFallback=True, channel="GDS", status=422)
    assert e["code"] == "NO_APPLICABLE_FARE"


def test_fallback_monitoring_in_fares_check(client):
    base_setup(client)
    quote(client, [seg("DAC", "CGP", "2026-11-02")], allowFallback=True)
    chk = ok(client.post("/api/v1/fares/check", json={}))
    assert chk["fallbackPriced"] == [{"route": "DAC-CGP", "rbd": "K", "quotes": 1}]


def _seeded(client):
    with client.session() as db:
        first = seed(db, NOW)
    with client.session() as db:
        again = seed(db, NOW)
    assert first["fare"] > 300 and again == {}
    from app.engine import data

    data.clear()


def test_seed_quote_and_models(client):
    _seeded(client)
    q = quote(client, [seg("DAC", "CGP", "2026-11-20", "08:00", fn="BS102"), seg("CGP", "DAC", "2026-11-25", "07:30", fn="BS115")],
              pax=[{"id": "A", "type": "ADT"}, {"id": "C", "dob": "2019-03-10"}, {"id": "I", "dob": "2026-01-05"}])
    QuoteResponse.model_validate(q)
    assert q["journeyType"] == "RT" and q["fareBasis"] == "KSAVER/KSAVER" and not q["fallback"]
    assert {t["code"] for t in q["perPassenger"][0]["taxes"]} == {"E5", "P7", "P8", "VT"}
    assert q["webClass"]["brandCode"] == "ECOSAVER" and q["penalties"][0]["filed"] and q["ticketingTimeLimit"]
    # SAVER01 needs 7 days' advance purchase: tomorrow it is not sellable, the cheapest sellable class is used
    e = quote(client, [seg("DAC", "CGP", "2026-10-03")], status=422)
    assert any("Advance purchase" in r["reason"] for r in e["reasons"])


def test_shop_seed_performance_and_shape(client):
    _seeded(client)
    routes = [("DAC", "CGP"), ("DAC", "CXB"), ("DAC", "ZYL"), ("DAC", "JSR"), ("DAC", "SPD"), ("DAC", "KTM"), ("DAC", "RJH"), ("DAC", "CCU"), ("CGP", "DAC"), ("ZYL", "DAC")]
    journeys = [{"journeyId": f"J{n}", "segments": [{"origin": o, "destination": d, "departureDate": f"2026-11-{10 + n % 15:02d}", "departureTime": "09:00", "flightNumber": f"BS{100 + n}"}],
                 "rbds": ["J", "B", "H", "M", "K9", "N", "T", "Q"]} for n, (o, d) in enumerate(routes * 3)]
    body = {"journeys": journeys, "passengers": {"ADT": 2, "CHD": 1, "INF": 1}, "channel": "WEB", "pos": "BD"}
    ok(client.post("/api/v1/shop", json=body))  # warm the master-data cache
    t0 = time.perf_counter()
    r = ok(client.post("/api/v1/shop", json=body))
    elapsed = (time.perf_counter() - t0) * 1000
    ShopResponse.model_validate(r)
    assert elapsed < 300, f"/shop took {elapsed:.0f} ms for 30 journeys × 8 RBDs"
    assert len(r["journeys"]) == 30 and all(len(j["prices"]) == 8 for j in r["journeys"])
    k = r["journeys"][0]["prices"]["K"]
    assert k["available"] and k["fareBasis"] == "KSAVER" and not k["fallback"] and k["total"] == 2 * k["perPax"]["ADT"]["total"] + k["perPax"]["CHD"]["total"] + k["perPax"]["INF"]["total"]
    assert r["journeys"][0]["prices"]["Q"]["fallback"] is True and r["journeys"][0]["prices"]["Q"]["fareBasis"] == "QDUMMY"  # Q unfiled
    assert r["journeys"][6]["prices"]["B"]["fallback"] is True  # DAC-RJH unfiled
    assert r["journeys"][0]["prices"]["J"]["fallback"] is True  # business is filed internationally only
    assert r["journeys"][5]["prices"]["J"]["fareBasis"] == "JFLEX"  # DAC-KTM
