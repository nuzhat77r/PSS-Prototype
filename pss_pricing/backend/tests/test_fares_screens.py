"""Fares screens: Fares Setup bulk save, View Fares filters/exports, Export Fares files, Global Modification (design inputs)."""

from tests.conftest import R_STD, base_setup, fare, fare_class, ok, rule


def test_fares_setup_bulk_save(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fc = fare_class(client, "KOW", "K")
    f1 = fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000, channels=["WEB"])
    rows = [{"id": f1["id"], "fareClassId": fc["id"], "origin": "DAC", "destination": "CGP", "currency": "BDT", "ptc": "ADT", "owAmount": 4200, "rtAmount": 8400},
            {"fareClassId": fc["id"], "origin": "CGP", "destination": "DAC", "currency": "BDT", "ptc": "CHD", "owAmount": 3000, "baggageAllowance": 20}]
    out = ok(client.post("/api/v1/fares/bulk", json={"rows": rows}))
    assert out["updated"] == [f1["id"]] and len(out["created"]) == 1
    kept = ok(client.get(f"/api/v1/fares/{f1['id']}"))
    assert kept["owAmount"] == 4200 and kept["channels"] == ["WEB"]  # hidden engine columns are kept
    new = ok(client.get(f"/api/v1/fares/{out['created'][0]}"))
    assert (new["status"], new["channels"], new["seasonCode"], new["baggageUnit"], new["couponsOw"]) == ("ACTIVE", [], None, "KG", 0)
    # a clash inside the batch and a bad amount are reported per row; nothing is written
    bad = [{"fareClassId": fc["id"], "origin": "JSR", "destination": "DAC", "currency": "BDT", "owAmount": 1},
           {"fareClassId": fc["id"], "origin": "JSR", "destination": "DAC", "currency": "BDT", "owAmount": 2},
           {"fareClassId": fc["id"], "origin": "JSR", "destination": "CGP", "currency": "BDT", "owAmount": 0}]
    e = client.post("/api/v1/fares/bulk", json={"rows": bad})
    assert e.status_code == 409 and {"rows.1.fareClassCode", "rows.2.owAmount"} <= set(e.json()["errors"])
    assert ok(client.get("/api/v1/fares?origin=JSR"))["total"] == 0
    out = ok(client.post("/api/v1/fares/bulk", json={"rows": [], "deleteIds": [out["created"][0]]}))
    assert len(out["deleted"]) == 1


def test_view_fares_exports_and_export_files(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000, baggageUnit="PC", baggageAllowance=1)
    fare(client, "KOW", "CGP", "DAC", "BDT", ow=4100)
    assert ok(client.get("/api/v1/fares?baggageUnit=PC"))["total"] == 1
    x = client.get("/api/v1/fares/export?format=xlsx&gds=true")
    assert x.status_code == 200 and x.content[:2] == b"PK"
    p = client.get("/api/v1/fares/export?format=pdf&origin=DAC")
    assert p.status_code == 200 and p.content.startswith(b"%PDF")
    assert {(leg["origin"], leg["destination"]) for leg in ok(client.get("/api/v1/fares/legs"))} == {("DAC", "CGP"), ("CGP", "DAC")}
    assert client.post("/api/v1/fares/exports", json={}).status_code == 400
    job = ok(client.post("/api/v1/fares/exports", json={"origins": ["DAC"]}), 202)
    assert ok(client.get(f"/api/v1/jobs/{job['id']}"))["status"] == "SUCCEEDED"
    files = ok(client.get("/api/v1/fares/exports"))
    assert len(files) == 1 and files[0]["rowCount"] == 1 and files[0]["fileName"].endswith(".dat")
    d = client.get(f"/api/v1/fares/exports/{files[0]['id']}/download")
    assert d.status_code == 200 and len(d.content) == files[0]["size"] and b"DAC;CGP" in d.content
    assert client.delete(f"/api/v1/fares/exports/{files[0]['id']}").status_code == 204
    assert ok(client.get("/api/v1/fares/exports")) == []


def test_global_modification_design_inputs(client):
    base_setup(client)
    rule(client, "R-STD", R_STD)
    fare_class(client, "KOW", "K")
    f = fare(client, "KOW", "DAC", "CGP", "BDT", ow=4000, rt=7000, yq=200)
    body = {"currency": "BDT", "baseFareChange": "+10%", "rtFare": "7500", "taxAmount": "300", "baggage": "2 pieces", "ffpMilesOw": 250, "legs": [{"origin": "DAC", "destination": "CGP"}]}
    prev = ok(client.post("/api/v1/fares/global-modification/preview", json=body))
    assert prev["matched"] == 1 and prev["toCreate"] == 0
    job = ok(client.post("/api/v1/fares/global-modification", json=body), 202)
    assert ok(client.get(f"/api/v1/jobs/{job['id']}"))["result"]["modified"] == 1
    g = ok(client.get(f"/api/v1/fares/{f['id']}"))
    assert (g["owAmount"], g["rtAmount"], g["yq"], g["yr"], g["baggageUnit"], g["baggageAllowance"], g["ffpMilesOw"]) == (4400, 7500, 300, 300, "PC", 2, 250)
    e = client.post("/api/v1/fares/global-modification", json={"currency": "BDT", "baseFare": "1", "baseFareChange": "+1", "legs": []})
    assert e.status_code == 400 and {"baseFareChange", "selection"} <= set(e.json()["errors"])
