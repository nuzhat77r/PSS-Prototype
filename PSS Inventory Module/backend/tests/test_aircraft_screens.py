"""Aircraft Cabins position, Aircraft Configuration status / constraints / SSR stock, and Seat Mapping's aircraft list."""

API = "/api/v1"

TAIL = {
    "aircraftCode": "738", "registration": "S2-AGZ", "airline": "BS", "status": "active", "totalSeats": 162, "jumpSeats": 2,
    "cabins": [{"cabinCode": "J", "seats": 12}, {"cabinCode": "Y", "seats": 150}], "modifiableByExternal": False,
    "totalAllowedWeightKg": None, "maxWeightKg": None, "alertThresholdPct": None,
}


def test_cabin_position_is_saved_and_kept_when_omitted(master):
    y = next(c for c in master.get(f"{API}/aircraft-cabins").json()["items"] if c["code"] == "Y")
    assert y["position"] == 4
    body = {k: y[k] for k in ("name", "code", "showBO", "showFO", "showAgency", "status")}
    assert master.put(f"{API}/aircraft-cabins/{y['id']}", json=body).json()["position"] == 4  # older clients don't send it
    assert master.put(f"{API}/aircraft-cabins/{y['id']}", json=body | {"position": 2}).json()["position"] == 2
    assert master.put(f"{API}/aircraft-cabins/{y['id']}", json=body | {"position": 0}).json()["errors"] == {"position": "Position must be a whole number from 1 to 99"}
    assert [c["code"] for c in master.get(f"{API}/aircraft-cabins?search=prem").json()["items"]] == ["W"]


def test_aircraft_status_constraints_ssr_and_schedule(master):
    r = master.post(f"{API}/aircraft-configurations", json=TAIL)
    assert r.status_code == 201 and r.json()["operationalStatus"] == "available"  # derived from "active"
    tail = r.json()

    full = TAIL | {
        "operationalStatus": "maintenance", "status": "inactive",
        "restrictions": [{"id": 1, "cabinCode": "Y", "pax": "infant", "max": 13, "created": "2026-10-05", "by": "Admin User"}],
        "ssrStock": [{"id": 1, "services": ["WCHR"], "cabinCode": "all", "max": 4, "minutes": 120, "history": [{"at": "2026-10-05 09:00", "by": "Admin User", "text": "Created"}]}],
        "ssrReplace": True,
        "statusSchedule": [{"id": 1, "status": "available", "start": "2030-01-01 06:00"}],
    }
    saved = master.put(f"{API}/aircraft-configurations/{tail['id']}", json=full).json()
    assert saved["operationalStatus"] == "maintenance" and saved["status"] == "inactive"
    assert saved["restrictions"][0]["pax"] == "infant" and saved["ssrStock"][0]["services"] == ["WCHR"] and saved["ssrReplace"] is True
    assert saved["statusSchedule"][0]["start"] == "2030-01-01 06:00"

    # Older clients (Sales, Pricing) don't send the new fields: what is saved stays.
    legacy = {k: v for k, v in full.items() if k not in ("operationalStatus", "restrictions", "ssrStock", "ssrReplace", "statusSchedule")} | {"status": "active"}
    again = master.put(f"{API}/aircraft-configurations/{tail['id']}", json=legacy).json()
    assert again["operationalStatus"] == "available" and again["restrictions"] and again["ssrStock"] and again["statusSchedule"]

    bad = full | {
        "restrictions": [{"id": 1, "cabinCode": "Y", "pax": "nope", "max": 200}],
        "ssrStock": [{"id": 1, "services": [], "cabinCode": "all", "max": 0, "minutes": 1}],
        "statusSchedule": [{"id": 1, "status": "x", "start": "soon"}],
    }
    errors = master.put(f"{API}/aircraft-configurations/{tail['id']}", json=bad).json()["errors"]
    assert errors["restrictions.0.pax"] == "Select a passenger type"
    assert errors["restrictions.0.max"] == "Maximum (200) cannot exceed the aircraft capacity (162)"
    assert errors["ssrStock.0.services"] == "Select at least one special service"
    assert errors["statusSchedule.0.status"] == "Select the scheduled aircraft status"


def test_inline_status_and_duplicate(master):
    tail = master.post(f"{API}/aircraft-configurations", json=TAIL).json()
    r = master.patch(f"{API}/aircraft-configurations/{tail['id']}/operational-status", json={"status": "outoforder"}).json()
    assert r["operationalStatus"] == "outoforder" and r["status"] == "inactive"
    assert master.patch(f"{API}/aircraft-configurations/{tail['id']}/operational-status", json={"status": "bogus"}).status_code == 400
    assert any(e["details"] == "Status changed from Available to Out of order" for e in master.get(f"{API}/activity-logs", params={"entityType": "aircraft-config"}).json())

    copy = master.post(f"{API}/aircraft-configurations/{tail['id']}/duplicate")
    assert copy.status_code == 201 and copy.json()["registration"] == "S2-AGZ-COPY" and copy.json()["cabins"] == tail["cabins"]
    assert master.post(f"{API}/aircraft-configurations/{tail['id']}/duplicate").json()["registration"] == "S2-AGZ-COPY2"
    # A duplicated tail can still be edited (its registration doesn't match the usual pattern).
    c = copy.json()
    body = TAIL | {"registration": c["registration"]}
    assert master.put(f"{API}/aircraft-configurations/{c['id']}", json=body).status_code == 200


def test_seat_configurations_list_save_clear_and_export(master):
    body = master.get(f"{API}/seat-configurations").json()
    assert body["total"] == 22 and not any(r["configured"] for r in body["items"])
    assert body["items"][0]["registration"] == "S2-BGH" and body["items"][0]["row13Available"] is False
    row = body["items"][0]

    created = master.post(f"{API}/seat-configurations", json={"aircraftType": "ATR 72-600", "seatMap": "ATR72 - 11. 600-Y72", "registration": "s2-akz", "row13Available": True})
    assert created.status_code == 201 and created.json()["registration"] == "S2-AKZ"
    assert master.post(f"{API}/seat-configurations", json={"aircraftType": "", "seatMap": " ", "registration": ""}).json()["errors"].keys() >= {"aircraftType", "seatMap", "registration"}

    cfg = {"deck1": {"cabins": [], "seatConfig": {}}, "deck2": None, "details": {"status": "Active"}, "totalSeats": 189, "availableSeats": 187}
    saved = master.put(f"{API}/seat-configurations/{row['id']}/config", json={"config": cfg, "registration": "S2-BGH", "status": "Active", "jumpSeats": 2}).json()
    assert saved["configured"] and saved["totalSeats"] == 189 and saved["status"] == "Active" and saved["jumpSeats"] == 2
    assert master.get(f"{API}/seat-configurations/{row['id']}/config").json()["availableSeats"] == 187
    assert master.get(f"{API}/seat-configurations?configured=true").json()["total"] == 1

    assert master.post(f"{API}/seat-configurations/{row['id']}/export-log").status_code == 204
    cleared = master.delete(f"{API}/seat-configurations/{row['id']}/config").json()
    assert cleared["configured"] is False
    actions = [e["action"] for e in master.get(f"{API}/activity-logs", params={"entityType": "seat-configuration"}).json()[:4]]
    assert actions == ["delete", "export", "update", "create"]
    assert master.put(f"{API}/seat-configurations/{row['id']}/config", json={"config": None, "registration": "x"}).status_code == 400
