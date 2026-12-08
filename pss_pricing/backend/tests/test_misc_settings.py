"""Other settings ported to the v3 design: passenger types per language, other services, ATPCO files, tour-code POS airports."""

import io
import zipfile

from tests.conftest import ok, post, quote, seg


def test_passenger_type_code_unique_per_language_and_engine_reads_english(fx0):
    c = fx0
    e = c.post("/api/v1/passenger-types", json={"code": "CHD", "designation": "Child", "type": "CHILD"})
    assert e.status_code == 409 and e.json()["errors"]["code"] == 'IATA Code "CHD" already exists for English language'
    bn = post(c, "/passenger-types", {"code": "CHD", "language": "Bengali", "designation": "শিশু", "type": "CHILD", "pricePercentage": 50, "title": ""})
    assert bn["title"] == "" and bn["mileageRate"] == 100
    assert ok(c.get("/api/v1/passenger-types?language=Bengali"))["total"] == 1
    # the English CHD (75 % via the rule) still prices the child; the Bengali row's 50 % is never used
    q = quote(c, [seg("DAC", "SPD", "2026-11-10")], pax=[{"type": "ADT"}, {"type": "CHD"}])
    per = {p["ptc"]: p for p in q["perPassenger"]}
    assert per["CHD"]["baseFare"] == 3750
    eng = ok(c.get("/api/v1/passenger-types?search=CHD&language=English"))["items"][0]
    bad = c.put(f"/api/v1/passenger-types/{eng['id']}", json={**{k: eng[k] for k in ("code", "designation", "type")}, "language": "Arabic"})
    assert bad.status_code == 400
    assert c.delete(f"/api/v1/passenger-types/{bn['id']}").status_code == 204


def test_other_services_type_language_and_filters(client):
    s = post(client, "/other-services", {"name": "Seat selection", "serviceType": "FO", "language": "French", "channels": ["FO"], "unitOfService": "FIXED_AMOUNT",
                                         "baseFare": 15, "taxes": 1.5, "fareInclTax": 16.5})
    assert s["serviceType"] == "FO" and s["fareInclTax"] == 16.5
    assert ok(client.get("/api/v1/other-services?language=french&channel=FO"))["total"] == 1
    assert ok(client.get("/api/v1/other-services?channel=BO"))["total"] == 0
    e = client.post("/api/v1/other-services", json={"name": "No channel", "channels": []})
    assert e.status_code == 400 and e.json()["errors"]["channels"] == "Please select at least one channel."


def _xlsx_rows(content: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(content)) as z:
        return z.read("xl/worksheets/sheet1.xml").decode()


def test_atpco_generate_and_export(fx0):
    c = fx0
    body = {"period": "custom", "fareBasis": "ALL", "departure": "DAC", "arrival": "JED"}
    assert ok(c.post("/api/v1/atpco/generate/count", json=body))["count"] == 3
    job = ok(c.post("/api/v1/atpco/generate", json=body), 202)
    assert job["status"] == "SUCCEEDED", job
    g = ok(c.get("/api/v1/atpco/generations/latest"))
    assert [f["fileName"].split("_")[1] for f in g["files"]] == ["Fares", "Taxes", "Rules"]
    fares = c.get(f"/api/v1/atpco/files/{g['files'][0]['id']}/download")
    assert fares.status_code == 200 and "attachment" in fares.headers["content-disposition"]
    sheet = _xlsx_rows(fares.content)
    assert "KOW" in sheet and "BOW" in sheet and "KRT" in sheet and "SPD" not in sheet
    z = c.get(f"/api/v1/atpco/generations/{g['batch']}/zip")
    assert len(zipfile.ZipFile(io.BytesIO(z.content)).namelist()) == 3
    assert c.delete(f"/api/v1/atpco/generations/{g['batch']}").status_code == 204
    assert ok(c.get("/api/v1/atpco/generations/latest")) is None

    ex = ok(c.post("/api/v1/atpco/exports", json={"period": "S26", "periodLabel": "Summer Season 2026", "periodFrom": "2026-03-29", "periodTo": "2026-10-24",
                                                  "departures": ["DAC"], "arrivals": ["SIN", "SYD"], "includePublished": True}), 202)
    assert ex["status"] == "SUCCEEDED" and ex["result"]["fares"] == 2
    files = ok(c.get("/api/v1/atpco/files?source=EXPORT"))
    assert files["total"] == 1 and files["items"][0]["fileName"].startswith("PublishATPCO-Summer_Season_2026-[DAC-SIN-SYD]-")
    # unchecked "Include published fares": only fares changed since the last export (none)
    ex2 = ok(c.post("/api/v1/atpco/exports", json={"period": "custom", "includePublished": False}), 202)
    assert ex2["result"]["fares"] == 0 and ex2["result"]["fileName"].startswith("dupPublishATPCO-Custom_Period-")
    assert c.delete(f"/api/v1/atpco/files/{files['items'][0]['id']}").status_code == 204


def test_tour_code_pos_airport_matches_pos_country(fx0):
    c = fx0
    post(c, "/tour-codes", {"code": "AIRPOS", "discountValue": 10, "bookingDateFrom": "2026-01-01", "bookingDateTo": "2026-12-31", "pointsOfSale": ["DAC"]})
    post(c, "/tour-codes", {"code": "INPOS", "discountValue": 10, "bookingDateFrom": "2026-01-01", "bookingDateTo": "2026-12-31", "pointsOfSale": ["CCU"]})
    q = quote(c, [seg("DAC", "SPD", "2026-11-10")], tourCode="AIRPOS")
    assert q["rules"]["tourCode"] == "AIRPOS"
    e = quote(c, [seg("DAC", "SPD", "2026-11-10")], tourCode="INPOS", status=422)
    assert "POS" in e["message"]
