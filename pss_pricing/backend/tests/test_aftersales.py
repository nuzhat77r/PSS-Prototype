"""Reissue RI-1..RI-6 and refund RF-1..RF-4 (spec 05 §4), and the ledger."""

import pytest

from tests.conftest import R_STD, base_setup, fare, fare_class, ok, post, quote, rule, seg

DEP = "2026-11-02"  # 10:00 Dhaka = 04:00Z
ACTION_72H = "2026-10-30T04:00:00Z"
ACTION_48H = "2026-10-31T04:00:00Z"
AFTER_DEP = "2026-11-02T06:00:00Z"


def section(rows, ccy="BDT", **kw):
    return {"currency": ccy, "rows": [{"whenValue": w, "timeUnit": "HOURS", "amountAdt": a, "timing": "AFTER_FLIGHT" if w < 0 else "BEFORE_FLIGHT"} for w, a in rows], **kw}


@pytest.fixture
def af(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    for code, rbd in (("KOW", "K"), ("MOW", "M"), ("VOW", "V"), ("KRT", "K")):
        fare_class(client, code, rbd)
    client.ids = {  # type: ignore[attr-defined]
        "KOW": fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000)["id"],
        "KRT": fare(client, "KRT", "DAC", "CGP", "BDT", rt=9000)["id"],
        "KRT-JED": fare(client, "KRT", "DAC", "JED", "USD", rt=3000)["id"],
    }
    fare(client, "MOW", "DAC", "CGP", "BDT", ow=7000)
    fare(client, "VOW", "DAC", "CGP", "BDT", ow=3500)
    post(client, "/taxes", {"taxCode": "BD", "taxName": "BD domestic", "domestic": True, "refundable": True,
                            "sectors": [{"departure": "ALL", "arrival": "ALL", "mode": "VALUE", "amount": 500, "currency": "BDT", "effectiveDate": "2026-01-01"}]})
    post(client, "/taxes", {"taxCode": "XX", "taxName": "Non-refundable fee", "domestic": True, "refundable": False,
                            "sectors": [{"departure": "ALL", "arrival": "ALL", "mode": "VALUE", "amount": 200, "currency": "BDT", "effectiveDate": "2026-01-01"}]})
    client.penalty = post(client, "/penalties", {  # type: ignore[attr-defined]
        "origin": "DAC", "destination": "CGP", "fareClasses": ["KOW", "MOW", "VOW"], "paxTypes": ["ADT", "CHD", "INF", "INS"], "effectiveFrom": "2026-01-01",
        "reissue": section([(24, 500)], name="BDT_DOM_Penalty-1"), "refund": section([(72, 500), (24, 1000), (0, 1500), (-1, 2000)])})
    post(client, "/penalties", {"origin": "DAC", "destination": "CGP", "fareClasses": ["KRT"], "paxTypes": ["ADT"], "effectiveFrom": "2026-01-01",
                                "reissue": section([(0, 500)], name="KRT"), "refund": section([(0, 500)])})
    post(client, "/penalties", {"origin": "DAC", "destination": "JED", "fareClasses": ["KRT"], "paxTypes": ["ADT"], "effectiveFrom": "2026-01-01",
                                "reissue": section([(0, 50)], ccy="USD", name="USD_INT")})
    return client


def orig_quote(c, segments=None, pax=None, **kw):
    q = quote(c, segments or [seg("DAC", "CGP", DEP)], pax=pax, **kw)
    return q


def reissue(c, q, new_segments, action=ACTION_72H, status=200, **kw):
    return ok(c.post("/api/v1/reissue-quote", json={"originalQuoteId": q["quoteId"], "ticketNumber": "7792500000001", "newSegments": new_segments, "actionAt": action, **kw}), status)


def refund(c, q, action, status=200, **kw):
    return ok(c.post("/api/v1/refund-quote", json={"originalQuoteId": q["quoteId"], "ticketNumber": "7792500000001", "actionAt": action, **kw}), status)


def test_ri1_unused_higher_fare(af):
    q = orig_quote(af)
    assert q["perPassenger"][0]["baseFare"] == 4000
    r = reissue(af, q, [seg("DAC", "CGP", "2026-11-10", rbd="M")])
    assert r["usage"] == "UNUSED" and r["additionalFare"] == 3000 and r["additionalFareDisplay"] == "BDT 3,000A"
    assert r["additionalTaxes"] == [] and r["penalty"]["amount"] == 500 and r["totalToCollect"] == 3500
    assert r["exchangeBox"] == "7792500000001" and r["couponUpdates"] == [{"segNo": 1, "from": "OPEN", "to": "EXCHANGED"}]
    assert r["newValidity"].startswith("2027-10-30") and r["fareCalcLine"] == q["fareCalcLine"]
    assert ok(af.get(f"/api/v1/quotes/{r['quoteId']}"))["kind"] == "REISSUE"


def test_ri2_unused_lower_fare_residual(af):
    r = reissue(af, orig_quote(af), [seg("DAC", "CGP", "2026-11-10", rbd="V")])
    assert r["additionalFare"] == 0 and r["residualValue"] == 500 and r["penalty"]["amount"] == 500 and r["totalToCollect"] == 500


def test_ri3_first_change_free(af):
    p = af.penalty
    body = {k: p[k] for k in ("origin", "destination", "fareClasses", "paxTypes", "effectiveFrom", "refund")}
    ok(af.put(f"/api/v1/penalties/{p['id']}", json={**body, "reissue": section([(24, 500)], name="BDT_DOM_Penalty-1", firstChangeFree="BOTH_LEGS")}))
    r = reissue(af, orig_quote(af), [seg("DAC", "CGP", "2026-11-10", rbd="M")])
    assert r["penalty"]["amount"] == 0 and r["penalty"]["firstChangeFree"] and r["totalToCollect"] == 3000
    r = reissue(af, orig_quote(af), [seg("DAC", "CGP", "2026-11-10", rbd="M")], reissueCount=1)
    assert r["penalty"]["amount"] == 500


def test_ri4_waiver(af):
    post(af, "/penalty-waivers", {"fareBasis": "KOW", "origin": "DAC", "destination": "CGP", "paxType": "ADT", "transactionFrom": "2026-10-29", "transactionTo": "2026-10-31",
                                  "waiveModification": True, "waiveRefund": False})
    r = reissue(af, orig_quote(af), [seg("DAC", "CGP", "2026-11-10", rbd="M")])
    assert r["penalty"]["amount"] == 0 and r["penalty"]["waived"] is True
    # the waiver is for modification only: a refund still pays
    rf = refund(af, orig_quote(af), ACTION_48H)
    assert rf["penalty"]["amount"] == 1000


def test_ri5_partially_used(af):
    q = orig_quote(af, [seg("DAC", "JED", DEP), seg("JED", "DAC", "2026-11-12")], currency="USD")
    assert q["totals"]["fareTotal"] == 3000
    ok(af.put(f"/api/v1/fares/{af.ids['KRT-JED']}", json={"fareClassCode": "KRT", "origin": "DAC", "destination": "JED", "currency": "USD", "rtAmount": 3600}))
    r = reissue(af, q, [seg("JED", "DAC", "2026-11-20")], action="2026-11-08T00:00:00Z", coupons=[{"segNo": 1, "status": "FLOWN"}, {"segNo": 2, "status": "OPEN"}])
    assert r["usage"] == "PARTIALLY_USED" and r["additionalFare"] == 300 and r["penalty"]["amount"] == 50 and r["totalToCollect"] == 350
    assert {"segNo": 1, "from": "FLOWN", "to": "FLOWN"} in r["couponUpdates"] and {"segNo": 2, "from": "OPEN", "to": "EXCHANGED"} in r["couponUpdates"]
    assert r["newValidity"].startswith("2027-10-01")  # original validity
    assert r["newQuote"]["totals"]["fareTotal"] == 3600


def test_ri6_infant_without_seat_no_penalty(af):
    q = orig_quote(af, pax=[{"id": "A", "type": "ADT"}, {"id": "I", "type": "INF"}])
    r = reissue(af, q, [seg("DAC", "CGP", "2026-11-10", rbd="M")])
    inf = next(p for p in r["passengers"] if p["ptc"] == "INF")
    assert inf["penalty"]["amount"] == 0 and next(p for p in r["passengers"] if p["ptc"] == "ADT")["penalty"]["amount"] == 500


def test_invalid_coupon_sequence(af):
    q = orig_quote(af, [seg("DAC", "CGP", DEP), seg("CGP", "DAC", "2026-11-12")])
    e = reissue(af, q, [seg("DAC", "CGP", "2026-11-10")], coupons=[{"segNo": 1, "status": "OPEN"}, {"segNo": 2, "status": "FLOWN"}], status=422)
    assert e["code"] == "INVALID_COUPON_SEQUENCE"


def test_rf1_unused_refund(af):
    q = orig_quote(af)
    r = refund(af, q, ACTION_48H)
    assert r["penalty"]["amount"] == 1000 and r["fareRefund"] == 3000 and r["taxRefund"] == 500
    assert r["taxesRetained"] == [{"code": "XX", "amount": 200}] and r["refundAmount"] == 3500
    assert r["couponUpdates"] == [{"segNo": 1, "from": "OPEN", "to": "REFUNDED"}] and r["mcd"]["type"] == "REFUND"


def test_rf2_after_departure(af):
    r = refund(af, orig_quote(af), AFTER_DEP)
    assert r["penalty"]["amount"] == 2000 and r["refundAmount"] == 2500


@pytest.mark.parametrize("hist, expected_fare_refund, expected_total", [(5000, 3500, 4000), (9500, 0, 500)])
def test_rf3_rf4_partially_used(af, hist, expected_fare_refund, expected_total):
    ok(af.put(f"/api/v1/fares/{af.ids['KOW']}", json={"fareClassCode": "KOW", "origin": "DAC", "destination": "CGP", "currency": "BDT", "owAmount": hist}))
    q = orig_quote(af, [seg("DAC", "CGP", DEP), seg("CGP", "DAC", "2026-11-12")])
    assert q["totals"]["fareTotal"] == 9000
    r = refund(af, q, "2026-11-05T00:00:00Z", coupons=[{"segNo": 1, "status": "FLOWN"}])
    assert r["usage"] == "PARTIALLY_USED" and r["historicalFare"] == hist and r["penalty"]["amount"] == 500
    assert r["fareRefund"] == expected_fare_refund and r["taxRefund"] == 500 and r["refundAmount"] == expected_total
    assert {"segNo": 1, "from": "FLOWN", "to": "FLOWN"} in r["couponUpdates"] and {"segNo": 2, "from": "OPEN", "to": "REFUNDED"} in r["couponUpdates"]


def test_void_window(af):
    q = orig_quote(af)
    e = refund(af, q, "2026-10-03T00:00:00Z", void=True, status=422)
    assert e["code"] == "NOT_VOIDABLE"
    r = refund(af, q, "2026-10-01T08:00:00Z", void=True)
    assert r["kind"] == "VOID" and r["refundAmount"] == 4700  # no void section filed: full fare and every tax


def test_ledger_and_sales_report(af):
    post(af, "/tour-codes", {"code": "USB10", "discountValue": 10, "bookingDateFrom": "2026-01-01", "bookingDateTo": "2026-12-31"})
    q = orig_quote(af, tourCode="USB10")
    t = post(af, "/transactions", {"type": "ISSUE", "quoteId": q["quoteId"], "ticketNumber": "7792500000001", "pnr": "ABC123", "fop": {"type": "CASH"}, "commission": {"rate": 7}})
    assert t["fare"] == 3600 and t["tourCode"] == "USB10" and t["commission"]["value"] == 252 and t["fareBasis" if False else "fareBases"] == ["KOW"]
    assert ok(af.get("/api/v1/tour-codes?search=USB10"))["items"][0]["usageCount"] == 1
    rf = refund(af, q, ACTION_48H)
    t2 = post(af, "/transactions", {"type": "REFUND", "quoteId": rf["quoteId"], "ticketNumber": "7792500000001", "originalTicketNumber": "7792500000001"})
    assert t2["refundAmount"] == rf["refundAmount"] and t2["netRevenue"] == -rf["refundAmount"]
    assert ok(af.get("/api/v1/tour-codes?search=USB10"))["items"][0]["usageCount"] == 0
    rep = ok(af.get("/api/v1/sales-report?from=2026-10-01&to=2026-10-01"))
    assert len(rep["rows"]) == 2 and rep["totals"][0]["baseFare"] == 3600 and rep["totals"][0]["refunds"] == rf["refundAmount"]
    e = af.post("/api/v1/transactions", json={"type": "ISSUE", "quoteId": q["quoteId"], "ticketNumber": "1", "fop": {"type": "CC", "cardNumber": "4111111111111111"}})
    assert e.status_code == 400


def test_reprice_returns_diff(af):
    q = orig_quote(af)
    ok(af.put(f"/api/v1/fares/{af.ids['KOW']}", json={"fareClassCode": "KOW", "origin": "DAC", "destination": "CGP", "currency": "BDT", "owAmount": 4500}))
    r = ok(af.post("/api/v1/reprice", json={"quoteId": q["quoteId"]}))
    assert r["diff"]["delta"] == 500 and r["diff"]["changed"] is True and r["diff"]["versionAfter"] > r["diff"]["versionBefore"]
    assert r["quote"]["quoteId"] != q["quoteId"]
