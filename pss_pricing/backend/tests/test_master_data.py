"""Master data: validation messages, history, pricingDataVersion, jobs, Inventory validation (warn-not-fail)."""

from tests.conftest import R_STD, base_setup, fare, fare_class, ok, post, rule


def test_exchange_rates_validation_history_and_schedule(client):
    base_setup(client)
    e = client.post("/api/v1/exchange-rates", json={"code": "USD", "name": "Dup", "rate": 120})
    assert e.status_code == 409 and "already exists" in e.json()["errors"]["code"]
    e = client.post("/api/v1/exchange-rates", json={"code": "US", "name": "Bad", "rate": -1})
    assert e.status_code == 400 and {"code", "rate"} <= set(e.json()["errors"])
    usd = ok(client.get("/api/v1/exchange-rates?search=USD"))["items"][0]
    ok(client.put(f"/api/v1/exchange-rates/{usd['id']}", json={**{k: usd[k] for k in ("code", "name", "decimals", "roundingMode")}, "rate": 123.5}))
    h = ok(client.get("/api/v1/exchange-rates/USD/history"))
    assert [x["newRate"] for x in h][:2] == [123.5, 122.73] and h[0]["changeType"] == "MANUAL_UPDATE"
    s = post(client, "/exchange-rates/USD/schedule", {"newRate": 125, "effectiveAt": "2026-12-01T00:00:00Z"})
    assert s["status"] == "PENDING"
    assert client.post("/api/v1/exchange-rates/USD/schedule", json={"newRate": 125, "effectiveAt": "2026-01-01T00:00:00Z"}).status_code == 400
    bdt = ok(client.get("/api/v1/exchange-rates?search=BDT"))["items"][0]
    assert client.patch(f"/api/v1/exchange-rates/{bdt['id']}/status", json={"status": "INACTIVE"}).status_code == 400


def test_history_and_version_bump(client):
    v0 = ok(client.get("/api/v1/pricing-data-version"))["pricingDataVersion"]
    base_setup(client)
    v1 = ok(client.get("/api/v1/pricing-data-version"))["pricingDataVersion"]
    assert v1 > v0
    h = ok(client.get("/api/v1/history?entity=passenger-type"))
    assert h["total"] == 3 and h["items"][0]["action"] == "create" and h["items"][0]["after"]["code"] == "INF"
    pt = ok(client.get("/api/v1/passenger-types?search=CHD"))["items"][0]
    ok(client.put(f"/api/v1/passenger-types/{pt['id']}", json={**{k: pt[k] for k in ("code", "designation", "type", "minAge", "maxAge")}, "pricePercentage": 80}, headers={"X-User": "rm.user"}))
    h = ok(client.get(f"/api/v1/history?entity=passenger-type&id={pt['id']}"))["items"][0]
    assert h["user"] == "rm.user" and h["before"]["pricePercentage"] == 75 and h["after"]["pricePercentage"] == 80 and "pricePercentage" in h["details"]
    assert client.delete(f"/api/v1/passenger-types/{pt['id']}").status_code == 409


def test_rule_categories_validated(client):
    e = client.post("/api/v1/rules", json={"code": "BAD", "categories": {"stopover": {"maxStopovers": -1}, "nope": {}, "day_time": {"days": ["XYZ"]},
                                                                        "flight_application": {"filterType": "eligible"}}})
    assert e.status_code == 400
    errs = e.json()["errors"]
    assert "categories.stopover.maxStopovers" in errs and "categories.nope" in errs and any(k.startswith("categories.day_time") for k in errs)
    assert any(k.startswith("categories.flight_application") for k in errs)
    e = client.post("/api/v1/rules", json={"code": "TL", "categories": {"time_limit_management": {"bands": {"frontOffice": [
        {"fromMinutes": 100, "toMinutes": 200, "afterBookingMinutes": 10, "beforeFlightMinutes": 0}]}}}})
    assert e.status_code == 400 and '"From" must be further' in str(e.json()["errors"])
    r = rule(client, "OK1", {"stopover": {"maxStopovers": 1}})
    assert r["categories"]["stopover"]["charges"] == [] and r["categories"]["stopover"]["permitted"] is True  # defaults filled
    assert client.post("/api/v1/rules", json={"code": "EMPTY", "status": "ACTIVE"}).status_code == 400
    ok(client.put("/api/v1/rules/OK1/categories/blackouts", json={"periods": [{"startDate": "2026-12-20", "endDate": "2026-12-31"}]}))
    assert "blackouts" in ok(client.get(f"/api/v1/rules/{r['id']}"))["categories"]
    assert "stopover" in ok(client.get("/api/v1/rules/categories"))


def test_fare_class_rbd_validation_and_rule_stub(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    e = client.post("/api/v1/fare-classes", json={"code": "CSAVE", "name": "x", "rbdCode": "C", "level": 5, "ruleCode": "R-STD"})
    assert e.status_code == 400 and "inactive in Inventory" in e.json()["errors"]["rbdCode"]
    e = client.post("/api/v1/fare-classes", json={"code": "SSAVE", "name": "x", "rbdCode": "S", "level": 5, "ruleCode": "R-STD"})
    assert e.status_code == 400 and "does not exist" in e.json()["errors"]["rbdCode"]
    fc = fare_class(client, "KNEW", "K", rule_code="NEWRULE")
    assert any("DRAFT" in w for w in fc["warnings"])
    stub = ok(client.get("/api/v1/rules?search=NEWRULE"))["items"][0]
    assert stub["status"] == "DRAFT" and stub["categories"] == {}
    assert client.post("/api/v1/fare-classes", json={"code": "KNEW", "name": "x", "rbdCode": "K", "level": 5, "ruleCode": "R-STD"}).status_code == 409
    assert ok(client.get("/api/v1/fare-classes/usage?rbd=K"))["fareClasses"] == ["KNEW"]


def test_fare_class_inventory_down_warns(offline):
    base_setup(offline)
    rule(offline, "R-STD", R_STD)
    fc = fare_class(offline, "KOW", "K")
    assert "Inventory unreachable: RBD K not validated" in fc["warnings"]


def test_fares_overlap_check_duplicate(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    post(client, "/fare-seasons", {"code": "W26", "name": "WINTER", "startDate": "2026-10-25", "endDate": "2027-03-27"})
    f1 = fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000)
    e = client.post("/api/v1/fares", json={"fareClassCode": "KOW", "origin": "DAC", "destination": "CGP", "currency": "BDT", "owAmount": 4100, "seasonCode": "W26"})
    assert e.status_code == 409  # all-year row overlaps the season
    e = client.post("/api/v1/fares", json={"fareClassCode": "KOW", "origin": "DAC", "destination": "DAC", "currency": "XYZ"})
    assert e.status_code == 400 and {"destination", "currency", "owAmount"} <= set(e.json()["errors"])
    fare(client, "KOW", "DAC", "CGP", "BDT", ow=3000, ptc="CHD", rt=9000)
    chk = ok(client.post("/api/v1/fares/check", json={}))
    assert chk["counts"]["checked"] == 2 and any(r["status"] == "WARNING" for r in chk["results"])  # CHD rt > 2×ow
    d = ok(client.post("/api/v1/fares/duplicate", json={"fareIds": [f1["id"]]}))
    assert len(d["created"]) == 1
    copy = ok(client.get(f"/api/v1/fares/{d['created'][0]}"))
    assert (copy["origin"], copy["destination"], copy["owAmount"]) == ("CGP", "DAC", 4000)
    d = ok(client.post("/api/v1/fares/duplicate", json={"fareIds": [f1["id"]]}))
    assert d["created"] == [] and d["skipped"]


def test_fare_global_modification_job(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    fare_class(client, "BOW", "B")
    fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000, rt=7000, yq=200)
    job = ok(client.post("/api/v1/fares/global-modification", json={
        "currency": "BDT", "fareMode": "ADJUST", "owFare": "+10%", "rtFare": "-500", "taxMode": "SET", "yq": "250",
        "fareClassCodes": ["KOW", "BOW"], "seasonCodes": [None], "legs": [{"origin": "DAC", "destination": "CGP"}], "passengerTypes": ["ADT"]}), 202)
    j = ok(client.get(f"/api/v1/jobs/{job['id']}"))
    assert j["status"] == "SUCCEEDED" and j["result"]["modified"] == 1 and len(j["result"]["skipped"]) == 1
    f = ok(client.get("/api/v1/fares?fareClassCode=KOW"))["items"][0]
    assert (f["owAmount"], f["rtAmount"], f["yq"]) == (4400, 6500, 250)
    assert ok(client.get("/api/v1/history?entity=fare&action=update"))["items"][0]["jobId"] == job["id"]
    e = client.post("/api/v1/fares/global-modification", json={"currency": "BDT", "fareMode": "ADJUST", "owFare": "10", "fareClassCodes": ["KOW"], "seasonCodes": [None],
                                                               "legs": [{"origin": "DAC", "destination": "CGP"}], "passengerTypes": ["ADT"]})
    assert e.status_code == 400 and "owFare" in e.json()["errors"]


def test_taxes_validation_and_global_modification(client):
    base_setup(client)
    e = client.post("/api/v1/taxes", json={"taxCode": "BD", "taxName": "x", "sectors": [{"departure": "DAC", "arrival": "DAC", "mode": "VALUE", "amount": 1, "effectiveDate": "2026-01-01"}]})
    assert e.status_code == 400 and {"international", "sectors.0.arrival", "sectors.0.currency"} <= set(e.json()["errors"])
    t = post(client, "/taxes", {"taxCode": "BD", "taxName": "Embarkation", "international": True,
                                "sectors": [{"departure": "DAC", "arrival": "ALL", "mode": "VALUE", "amount": 1000, "currency": "BDT", "effectiveDate": "2026-01-01"}]})
    job = ok(client.post("/api/v1/taxes/global-modification", json={"taxCode": "BD", "oldAmount": 1000, "newAmount": 1200, "oldCurrency": "BDT", "newCurrency": "BDT",
                                                                    "effectiveDate": "2026-12-01"}), 202)
    j = ok(client.get(f"/api/v1/jobs/{job['id']}"))
    assert j["status"] == "SUCCEEDED" and j["result"]["updatedCount"] == 1
    sectors = ok(client.get(f"/api/v1/taxes/{t['id']}"))["sectors"]
    assert sorted(s["amount"] for s in sectors) == [1000, 1200]  # the old row stays as history
    assert client.post("/api/v1/taxes/global-modification", json={"taxCode": "ZZ", "oldAmount": 1, "newAmount": 2, "oldCurrency": "BDT", "newCurrency": "BDT"}).status_code == 400


def test_penalty_validation_and_copy_job(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    fare_class(client, "BOW", "B")
    e = client.post("/api/v1/penalties", json={"origin": "DAC", "destination": "CGP", "fareClasses": ["ZZZ"], "paxTypes": ["ADT"], "effectiveFrom": "2026-01-01",
                                               "reissue": {"currency": "BDT", "rows": [{"whenValue": 24, "amountAdt": 500}]}})
    assert e.status_code == 400 and {"fareClasses", "reissue.name"} <= set(e.json()["errors"])
    p = post(client, "/penalties", {"origin": "DAC", "destination": "CGP", "fareClasses": ["KOW"], "paxTypes": ["ADT"], "effectiveFrom": "2026-01-01",
                                    "reissue": {"name": "P1", "currency": "BDT", "rows": [{"whenValue": 24, "amountAdt": 1000}]}})
    assert p["reissue"]["rows"][0]["amountChd"] == 750 and p["reissue"]["rows"][0]["amountInf"] == 500
    job = ok(client.post("/api/v1/penalties/copy", json={"sourceFareBases": ["KOW"], "targetFareBases": ["BOW"]}), 202)
    assert ok(client.get(f"/api/v1/jobs/{job['id']}"))["status"] == "SUCCEEDED"
    assert ok(client.get(f"/api/v1/penalties/{p['id']}"))["fareClasses"] == ["KOW"]  # the source is untouched: the copy is a new rule set
    copies = [x for x in ok(client.get("/api/v1/penalties"))["items"] if x["fareClasses"] == ["BOW"]]
    assert len(copies) == 1 and copies[0]["reissue"]["rows"] == p["reissue"]["rows"] and copies[0]["id"] != p["id"]
    assert client.post("/api/v1/penalties/copy", json={"sourceFareBases": ["KOW"], "targetFareBases": ["KOW"]}).status_code == 400
    w = client.post("/api/v1/penalty-waivers", json={"fareBasis": "KOW", "origin": "DAC", "destination": "CGP", "paxType": "ADT", "waiveModification": False, "waiveRefund": False,
                                                     "eligibleFlightNumbers": "110-100"})
    assert w.status_code == 400 and {"waiveModification", "eligibleFlightNumbers"} <= set(w.json()["errors"])


def test_time_limit_templates(client):
    e = client.post("/api/v1/time-limit-templates", json={"code": "T1", "name": "Bad", "bands": {"frontOffice": [
        {"fromMinutes": 43200, "toMinutes": 1440, "afterBookingMinutes": 60, "beforeFlightMinutes": 2880},
        {"fromMinutes": 1000, "toMinutes": 0, "afterBookingMinutes": 60, "beforeFlightMinutes": 0}]}})
    errs = e.json()["errors"]
    assert e.status_code == 400 and any("shorter than this band's end" in v for v in errs.values()) and any("gap" in v for v in errs.values())
    t = post(client, "/time-limit-templates", {"code": "T2", "name": "Good", "bands": {"frontOffice": [
        {"fromMinutes": 43200, "toMinutes": 1440, "afterBookingMinutes": 60, "beforeFlightMinutes": 720},
        {"fromMinutes": 1440, "toMinutes": 0, "afterBookingMinutes": 30, "beforeFlightMinutes": 0}]}})
    assert t["rulesCount"] == 2


def test_web_classes_promo_tour_codes(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    # The Web Classes screen has no fare-class field: a web class may be created without fare classes (brand code from the heading)
    w = post(client, "/web-classes", {"heading": "Nil Bag", "position": 3})
    assert w["brandCode"] == "NILBAG" and w["fareClassCodes"] == []
    post(client, "/promo-codes", {"code": "WEB10", "discountValue": 10})
    post(client, "/web-classes", {"brandCode": "SAVER", "heading": "Saver", "position": 1, "fareClassCodes": ["KOW"], "promoCodes": ["WEB10"]})
    e = client.post("/api/v1/web-classes", json={"brandCode": "OTHER", "heading": "Other", "position": 2, "fareClassCodes": ["KOW"]})
    assert e.status_code == 400 and "already belong" in e.json()["errors"]["fareClassCodes"]
    e = client.post("/api/v1/tour-codes", json={"code": "X1", "discountMode": "FIXED_AMOUNT", "discountValue": 500, "bookingDateFrom": "2026-02-01", "bookingDateTo": "2026-01-01"})
    assert e.status_code == 400 and set(e.json()["errors"]) == {"bookingDateTo"}
    # TourCodeCreate.html has no currency field: a fixed discount defaults to BDT; POS may be airports (matched by country)
    t = post(client, "/tour-codes", {"code": "X2", "discountMode": "FIXED_AMOUNT", "discountValue": 500, "bookingDateFrom": "2026-01-01", "bookingDateTo": "2026-12-31",
                                     "pointsOfSale": ["DAC", "BD"]})
    assert t["discountCurrency"] == "BDT" and t["pointsOfSale"] == ["DAC", "BD"]
    assert ok(client.get(f"/api/v1/tour-codes/{t['id']}/usage")) == []
    assert ok(client.get("/api/v1/tour-codes?deactivated=true"))["total"] == 0


def test_ancillary_prices_and_other_services(client):
    base_setup(client)
    e = client.post("/api/v1/ancillaries", json={"code": "NOPE", "currency": "BDT", "basePrices": {"ADT": 1}})
    assert e.status_code == 400 and "not an Inventory ancillary" in e.json()["errors"]["code"]
    post(client, "/ancillaries", {"code": "XBAG10", "name": "10 kg", "currency": "BDT", "basePrices": {"ADT": 2200, "CHD": 2200, "INF": 0}, "taxHandling": "EXCLUSIVE", "taxPercent": 10,
                                  "routePrices": [{"origin": "DAC", "destination": "JED", "adultPrice": 28, "currency": "USD"}]})
    post(client, "/ancillaries", {"code": "WCHR", "kind": "SSR", "currency": "BDT", "basePrices": {"ADT": 0}})
    r = ok(client.get("/api/v1/ancillary-prices?codes=XBAG10,WCHR,SEAT-LEG&origin=DAC&destination=CGP&currency=BDT"))
    by = {i["code"]: i for i in r["items"]}
    assert by["XBAG10"]["prices"]["ADT"] == 2200 and by["XBAG10"]["taxes"]["ADT"] == 220 and by["XBAG10"]["totals"]["ADT"] == 2420
    assert by["WCHR"]["priced"] and by["WCHR"]["prices"]["ADT"] == 0 and by["SEAT-LEG"]["priced"] is False
    r = ok(client.get("/api/v1/ancillary-prices?codes=XBAG10&origin=JED&destination=DAC&currency=USD"))
    assert r["items"][0]["prices"]["ADT"] == 28 and r["items"][0]["route"] == "DAC-JED"
    s = post(client, "/other-services", {"name": "Membership card", "unitOfService": "FIXED_AMOUNT", "baseFare": 25, "taxes": 2.5, "currency": "USD"})
    assert s["fareInclTax"] == 27.5
    assert client.post("/api/v1/other-services", json={"name": "membership card", "unitOfService": "SERVICE_UNIT"}).status_code == 409


def test_fare_class_bulk_create_and_fare_summary(client):
    """Create New Fare Class saves every row in one transaction; List of Fare Class reads the Fare Setup column."""
    base_setup(client)
    rule(client, "R-STD", R_STD)
    row = lambda code, rbd, **kw: {"code": code, "name": f"{code} class", "rbdCode": rbd, "level": 5, "ruleCode": "NEW_R1", **kw}  # noqa: E731
    e = client.post("/api/v1/fare-classes/bulk", json={"items": [row("BNEW1", "B"), row("BNEW1", "C")]})
    assert e.status_code == 400 and e.json()["errors"] == {"items.1.code": "Same code as row 1", "items.1.rbdCode": "RBD C is inactive in Inventory"}
    assert ok(client.get("/api/v1/fare-classes?search=BNEW"))["total"] == 0  # all or nothing
    made = client.post("/api/v1/fare-classes/bulk", json={"items": [row("BNEW1", "B", upgradeClass=True, derived=True), row("HNEW1", "H")]})
    assert made.status_code == 201
    a, b = made.json()
    assert a["upgradeClass"] and a["derived"] and a["derivedFromId"] is None and a["status"] == "ACTIVE" and a["refundable"] and b["code"] == "HNEW1"
    assert ok(client.get("/api/v1/rules?search=NEW_R1"))["items"][0]["status"] == "DRAFT"
    assert client.post("/api/v1/fare-classes/bulk", json={"items": [row("BNEW1", "B")]}).status_code == 409
    fc = fare_class(client, "KSUM", "K")
    fare(client, "KSUM", "DAC", "CGP", "BDT", ow=5000)
    fare(client, "KSUM", "DAC", "CXB", "BDT", ow=4000)
    s = {x["fareClassId"]: x for x in ok(client.get("/api/v1/fare-classes/fare-summary"))}
    assert s[fc["id"]] == {"fareClassId": fc["id"], "fareCount": 2, "legs": ["DAC-CGP", "DAC-CXB"], "lowestOw": 4000.0, "currency": "BDT"}
    assert a["id"] not in s
