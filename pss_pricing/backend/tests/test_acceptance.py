"""Acceptance tests AT-01..AT-12 (spec 05 §3) on the FX-0 fixture. AT-12's invariants are checked on every quote."""

from tests.conftest import fare, ok, post, quote, rule, seg, surface

D1, D2, D3, D5 = "2026-11-02", "2026-11-04", "2026-11-05", "2026-11-09"


def invariants(q):
    """AT-12."""
    t = q["totals"]
    for p in q["perPassenger"]:
        taxes = sum(x["amount"] for x in p["taxes"] if not x["includedInBaseFare"])
        assert round(p["baseFare"] + sum(s["amount"] for s in p["surcharges"]) + taxes, 2) == round(p["total"], 2)
        seg_total = sum(s["byPtc"][p["ptc"]]["total"] for s in q["perSegment"])
        assert round(seg_total, 2) == round(p["total"], 2), "Σ perSegment.byPtc.total = perPassenger.total"
    assert round(sum(p["total"] for p in q["perPassenger"]), 2) == round(t["grand"], 2)
    comp_segs = [n for pu in q["pricingUnits"] for c in pu["components"] for n in c["segNos"]]
    assert sorted(comp_segs) == sorted(s["segNo"] for s in q["perSegment"]), "every AIR segment in exactly one component"
    assert q["trace"], "trace present"
    steps = {e["step"] for e in q["trace"]}
    assert {7, 26}.issubset(steps)
    return q


def comps(q):
    return [c for pu in q["pricingUnits"] for c in pu["components"]]


def test_at01_domestic_ow_with_tax(fx0):
    post(fx0, "/taxes", {"taxCode": "BD", "taxName": "BD domestic", "domestic": True, "sectors": [{"departure": "ALL", "arrival": "ALL", "mode": "VALUE", "amount": 500, "currency": "BDT", "effectiveDate": "2026-01-01"}]})
    q = invariants(quote(fx0, [seg("DAC", "SPD", D1)]))
    assert q["journeyType"] == "OW" and len(comps(q)) == 1
    c = comps(q)[0]
    assert (c["from"], c["to"], c["fareBasis"], c["source"]) == ("DAC", "SPD", "KOW", "PUBLISHED")
    p = q["perPassenger"][0]
    assert p["baseFare"] == 5000 and p["taxes"][0]["amount"] == 500 and p["total"] == 5500
    assert q["paymentCurrency"] == q["pricingCurrency"] == "BDT" and p["equivalentFarePaid"] is None


def test_at02_through_fare_and_precedence(fx0):
    trip = [seg("CCU", "DAC", D1, "08:00"), seg("DAC", "JED", D1, "13:00")]
    q = invariants(quote(fx0, trip, pos="IN"))
    assert q["journeyType"] == "OW" and q["multiCity"] is True
    [c] = comps(q)
    assert (c["from"], c["to"], c["fareBasis"], c["source"]) == ("CCU", "JED", "KOW", "PUBLISHED")
    assert c["viaPoints"] == [{"point": "DAC", "kind": "TRANSFER"}]
    assert q["fareBasis"] == "KOW/KOW" and q["perPassenger"][0]["fare"] == 40000 and q["pricingCurrency"] == "INR"
    # AT-02b: cheaper sector fares do not beat the through fare (fewest components first)
    ok(fx0.put(f"/api/v1/fares/{fx0.fares['CCU-DAC KOW']}", json={"fareClassCode": "KOW", "origin": "CCU", "destination": "DAC", "currency": "INR", "owAmount": 5000}))
    ok(fx0.put(f"/api/v1/fares/{fx0.fares['DAC-JED KOW']}", json={"fareClassCode": "KOW", "origin": "DAC", "destination": "JED", "currency": "USD", "owAmount": 100}))
    q = invariants(quote(fx0, trip, pos="IN"))
    assert len(comps(q)) == 1 and q["perPassenger"][0]["fare"] == 40000


def test_at02c_rt_through_fare(fx0):
    fare(fx0, "KRT", "CCU", "JED", "INR", rt=70000)
    trip = [seg("CCU", "DAC", D1, "08:00"), seg("DAC", "JED", D1, "13:00"), seg("JED", "DAC", D5, "09:00"), seg("DAC", "CCU", D5, "20:00")]
    q = invariants(quote(fx0, trip, pos="IN"))
    assert q["journeyType"] == "RT"
    cs = comps(q)
    assert [(c["from"], c["to"], c["perPtc"]["ADT"]["fare"], c["half"]) for c in cs] == [("CCU", "JED", 35000, True), ("JED", "CCU", 35000, True)]
    assert q["totals"]["grand"] == 70000


def test_at03_stopover_allowed(fx0):
    trip = [seg("CCU", "DAC", D1, "08:00"), seg("DAC", "JED", D3, "13:00")]  # 4 days at DAC
    q = invariants(quote(fx0, trip, pos="IN"))
    [c] = comps(q)
    assert c["fareBasis"] == "KOW" and c["viaPoints"][0]["kind"] == "STOPOVER"
    p = q["perPassenger"][0]
    assert p["fare"] == 40000 and {"code": "Q", "amount": 1000} in p["surcharges"] and p["total"] == 41000  # AT-03a, AT-03d
    assert "QDACINR1000.00" in q["fareCalcLine"]


def test_at03b_sector_construction_when_no_through_fare(fx0):
    ok(fx0.patch(f"/api/v1/fares/{fx0.fares['CCU-JED KOW']}/status", json={"status": "INACTIVE"}))
    q = invariants(quote(fx0, [seg("CCU", "DAC", D1, "08:00"), seg("DAC", "JED", D3, "13:00")], pos="IN"))
    cs = comps(q)
    assert [(c["from"], c["to"], c["filedCurrency"]) for c in cs] == [("CCU", "DAC", "INR"), ("DAC", "JED", "USD")]
    p = q["perPassenger"][0]
    assert p["fare"] == 41396 and p["surcharges"] == []  # 8,000 + 400 × 122.73 / 1.47 = 41,395.92 → 41,396; DAC is a break: no Q
    assert "USD400.00 KOW" in q["fareCalcLine"] and "ROE" in q["fareCalcLine"]


def test_at03c_two_rt_units_end_on_end(fx0):
    ok(fx0.patch(f"/api/v1/fares/{fx0.fares['CCU-JED KOW']}/status", json={"status": "INACTIVE"}))
    fare(fx0, "KRT", "CCU", "DAC", "INR", rt=15000)
    ok(fx0.put(f"/api/v1/fares/{fx0.fares['DAC-JED KRT']}", json={"fareClassCode": "KRT", "origin": "DAC", "destination": "JED", "currency": "USD", "rtAmount": 760}))
    trip = [seg("CCU", "DAC", D1, "08:00"), seg("DAC", "JED", D3, "13:00"), seg("JED", "DAC", "2026-11-12", "09:00"), seg("DAC", "CCU", "2026-11-15", "20:00")]
    q = invariants(quote(fx0, trip, pos="IN"))
    assert q["journeyType"] == "RT"
    assert [pu["type"] for pu in q["pricingUnits"]] == ["RT", "RT"]
    assert all(c["half"] for c in comps(q))
    assert q["totals"]["grand"] == 78452  # 2 × (7,500 + 31,726.12)


def test_at04_transfer_no_stopover(fx0):
    q = invariants(quote(fx0, [seg("CCU", "DAC", D1, "08:00"), seg("DAC", "JED", D1, "12:00")], pos="IN"))
    [c] = comps(q)
    assert c["fareBasis"] == "KOW" and q["perPassenger"][0]["total"] == 40000 and q["perPassenger"][0]["surcharges"] == []


def test_at04b_stopover_not_permitted_forces_sectors(fx0):
    ok(fx0.put(f"/api/v1/fares/{fx0.fares['CCU-JED KOW']}", json={"fareClassCode": "KOW", "origin": "CCU", "destination": "JED", "currency": "INR", "owAmount": 40000, "ruleCode": "R-NOSTOP"}))
    q = invariants(quote(fx0, [seg("CCU", "DAC", D1, "08:00"), seg("DAC", "JED", D3, "13:00")], pos="IN"))
    assert len(comps(q)) == 2 and q["perPassenger"][0]["fare"] == 41396
    assert any(e["step"] == 8 and e["result"] == "FAIL" for e in q["trace"])
    # AT-04c: no through fare at all
    ok(fx0.patch(f"/api/v1/fares/{fx0.fares['CCU-JED KOW']}/status", json={"status": "INACTIVE"}))
    q = invariants(quote(fx0, [seg("CCU", "DAC", D1, "08:00"), seg("DAC", "JED", D1, "13:00")], pos="IN"))
    assert q["perPassenger"][0]["fare"] == 41396


def test_at05_mixed_rbd(fx0):
    q = invariants(quote(fx0, [seg("CCU", "DAC", D1, "08:00", rbd="K"), seg("DAC", "JED", D1, "12:00", rbd="B")], pos="IN"))
    cs = comps(q)
    assert [(c["from"], c["to"], c["fareBasis"]) for c in cs] == [("CCU", "DAC", "KOW"), ("DAC", "JED", "BOW")]
    assert q["perPassenger"][0]["fare"] == 37221 and q["fareBasis"] == "KOW/BOW"  # 8,000 + 29,221.43


def test_at06_domestic_rt(fx0):
    q = invariants(quote(fx0, [seg("DAC", "CGP", D1), seg("CGP", "DAC", "2026-11-05")]))
    assert q["journeyType"] == "RT"
    assert [c["perPtc"]["ADT"]["fare"] for c in comps(q)] == [4500, 4500] and q["totals"]["grand"] == 9000


def test_at07_siti_and_pos_restriction(fx0):
    trip = [seg("DAC", "CCU", D1), seg("CCU", "DAC", D5)]
    q = invariants(quote(fx0, trip, pos="BD"))
    assert q["journeyType"] == "RT" and q["saleIndicator"] == "SITI" and q["totals"]["grand"] == 14000
    # AT-07b: sold in India → POS fails (step 9)
    e = quote(fx0, trip, pos="IN", currency="BDT", status=422)
    assert e["code"] == "NO_APPLICABLE_FARE"
    assert any(r["step"] == 9 and r["category"] == "Point of Sales" for r in e["reasons"])


def test_at08_surface_same_country(fx0):
    trip = [seg("DAC", "JED", D1), surface("JED", "MED"), seg("MED", "DAC", D5)]
    q = invariants(quote(fx0, trip, currency="USD"))
    assert (q["journeyType"], q["jtSubtype"]) == ("OJ", "TURNAROUND_OJ")
    cs = comps(q)
    assert [(c["from"], c["to"], c["perPtc"]["ADT"]["fare"], c["market"]) for c in cs] == [
        ("DAC", "JED", 1500, {"from": "DAC", "to": "JED"}), ("MED", "DAC", 2000, {"from": "DAC", "to": "MED"})]
    assert q["totals"]["fareTotal"] == 3500 and q["pricingCurrency"] == "USD"
    assert len(q["perSegment"]) == 2  # the surface sector has no coupon
    # paid in BDT: equivalent fare 3,500 × 122.73
    q = invariants(quote(fx0, trip))
    assert q["paymentCurrency"] == "BDT" and q["perPassenger"][0]["equivalentFarePaid"] == 429555


def test_at09_surface_different_countries(fx0):
    trip = [seg("DAC", "JED", D1), surface("JED", "DXB"), seg("DXB", "DAC", D5)]
    q = invariants(quote(fx0, trip, currency="USD"))
    assert q["journeyType"] == "OJ" and q["totals"]["fareTotal"] == 2100
    # AT-09b: the combinations rule forbids open jaws between countries
    r = ok(fx0.get("/api/v1/rules?search=R-STD"))["items"][0]
    cats = {**r["categories"], "combinations": {**r["categories"]["combinations"], "openJawDifferentCountry": False}}
    ok(fx0.put(f"/api/v1/rules/{r['id']}", json={"code": "R-STD", "name": "R-STD", "categories": cats, "status": "ACTIVE"}))
    e = quote(fx0, trip, currency="USD", status=422)
    assert e["code"] == "NO_APPLICABLE_FARE" and any(x["step"] == 15 for x in e["reasons"])


def test_at10_add_on_construction(fx0):
    trip = [seg("CGP", "DAC", D1, "07:00"), seg("DAC", "JED", D1, "11:00"), seg("JED", "DAC", D5, "09:00"), seg("DAC", "CGP", D5, "20:00")]
    q = invariants(quote(fx0, trip, currency="USD"))
    assert q["journeyType"] == "RT"
    cs = comps(q)
    assert [(c["from"], c["to"], c["source"], c["fareBasis"], c["perPtc"]["ADT"]["fare"]) for c in cs] == [
        ("CGP", "JED", "CONSTRUCTED", "KRT", 1530), ("JED", "CGP", "CONSTRUCTED", "KRT", 1530)]
    assert cs[0]["construction"]["addOn"]["point"] == "CGP" and cs[0]["construction"]["addOn"]["gateway"] == "DAC" and cs[0]["construction"]["addOn"]["amount"] == 30
    assert q["totals"]["fareTotal"] == 3060


def test_at10b_add_on_never_alone(fx0):
    e = quote(fx0, [seg("CGP", "DAC", D1)], currency="USD", status=422)
    assert e["code"] == "NO_APPLICABLE_FARE"


def test_at11_through_vs_alternative(fx0):
    trip = [seg("DAC", "SIN", D1, "01:00"), seg("SIN", "SYD", D1, "10:00")]
    q = invariants(quote(fx0, trip, currency="USD"))
    assert [c["fareBasis"] for c in comps(q)] == ["KOW"] and q["totals"]["fareTotal"] == 900
    ok(fx0.patch(f"/api/v1/fares/{fx0.fares['DAC-SYD KOW']}/status", json={"status": "INACTIVE"}))
    q = invariants(quote(fx0, trip, currency="USD"))
    assert len(comps(q)) == 2 and q["totals"]["fareTotal"] == 800


def test_at12_children_infants_and_rule_percentages(fx0):
    pax = [{"id": "A1", "type": "ADT"}, {"id": "C1", "dob": "2018-05-01"}, {"id": "I1", "dob": "2025-12-01"}]
    q = invariants(quote(fx0, [seg("DAC", "SPD", D1)], pax=pax))
    by = {p["paxId"]: p for p in q["perPassenger"]}
    assert by["C1"]["ptc"] == "CHD" and by["C1"]["baseFare"] == 3750  # rule eligibility CHD 75 %
    assert by["I1"]["ptc"] == "INF" and by["I1"]["baseFare"] == 500  # INF 10 %
    # a filed CHD row wins over the rule percentage (D5)
    fare(fx0, "KOW", "DAC", "SPD", "BDT", ow=3000, ptc="CHD")
    q = invariants(quote(fx0, [seg("DAC", "SPD", D1)], pax=pax))
    assert {p["paxId"]: p for p in q["perPassenger"]}["C1"]["baseFare"] == 3000


def test_ptc_age_mismatch_and_accompanied(fx0):
    e = quote(fx0, [seg("DAC", "SPD", D1)], pax=[{"type": "ADT", "dob": "2020-01-01"}], status=422)
    assert e["code"] == "PTC_AGE_MISMATCH"
    e = quote(fx0, [seg("DAC", "SPD", D1)], pax=[{"type": "CHD"}], status=422)
    assert e["code"] == "ACCOMPANIED_TRAVEL"


def test_invalid_itinerary(fx0):
    r = fx0.post("/api/v1/quote", json={"segments": [seg("DAC", "SPD", D1), seg("CGP", "DAC", D5)], "passengers": [{"type": "ADT"}]})
    assert r.status_code == 400 and r.json()["code"] == "INVALID_ITINERARY"


def test_rule_categories_enforced(fx0):
    rule(fx0, "R-AP", {"sales_restriction": {"periods": [{"startDate": "2026-01-01", "endDate": "2027-12-31", "advanceBookingDays": 60}], "channels": ["WEB"]},
                       "blackouts": {"periods": [{"startDate": "2026-12-20", "endDate": "2026-12-31"}]}})
    fare(fx0, "BOW", "DAC", "SPD", "BDT", ow=4000, ruleCode="R-AP")
    e = quote(fx0, [seg("DAC", "SPD", D1, rbd="B")], status=422)
    assert any(r["step"] == 11 and "Advance purchase" in r["reason"] for r in e["reasons"])
    e = quote(fx0, [seg("DAC", "SPD", "2026-12-24", rbd="B")], status=422)
    assert any(r["step"] == 16 for r in e["reasons"])
    q = quote(fx0, [seg("DAC", "SPD", "2026-12-10", rbd="B")])
    assert q["perPassenger"][0]["baseFare"] == 4000


def test_tour_code_discount(fx0):
    post(fx0, "/tour-codes", {"code": "USB10", "discountValue": 10, "bookingDateFrom": "2026-01-01", "bookingDateTo": "2026-12-31"})
    q = quote(fx0, [seg("DAC", "SPD", D1)], tourCode="USB10")
    p = q["perPassenger"][0]
    assert p["baseFare"] == 4500 and p["discounts"][0]["code"] == "USB10"
    e = quote(fx0, [seg("DAC", "SPD", D1)], tourCode="NOPE", status=422)
    assert e["code"] == "TOUR_CODE_INVALID"
