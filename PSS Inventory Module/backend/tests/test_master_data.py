"""Master data against the real seed (fixture `master`). Messages match what the frontend forms show."""

API = "/api/v1"

CABIN = {"name": "Premium Plus", "code": "P", "showBO": "yes", "showFO": "no", "showAgency": "yes", "status": "active"}


def logs(client, entity_type, entity_id=None):
    params = {"entityType": entity_type} | ({"entityId": str(entity_id)} if entity_id else {})
    return client.get(f"{API}/activity-logs", params=params).json()


# ---------- Aircraft Cabins ----------


def test_cabins_list_and_filters(master):
    body = master.get(f"{API}/aircraft-cabins").json()
    assert body["total"] == 4 and body["page"] == 1 and body["pageSize"] == 15
    assert {c["code"] for c in body["items"]} == {"F", "J", "Y", "W"}
    assert [c["code"] for c in master.get(f"{API}/aircraft-cabins?status=inactive").json()["items"]] == ["W"]
    assert [c["code"] for c in master.get(f"{API}/aircraft-cabins?name=eco").json()["items"]] == ["W", "Y"]
    assert {c["code"] for c in master.get(f"{API}/aircraft-cabins?showBO=yes").json()["items"]} == {"F", "J", "W"}
    first = body["items"][0]
    assert set(first) == {"id", "name", "code", "showBO", "showFO", "showAgency", "status", "position", "createdAt", "updatedAt", "updatedBy"}


def test_cabin_create_update_and_audit(master):
    r = master.post(f"{API}/aircraft-cabins", json=CABIN)
    assert r.status_code == 201
    cabin = r.json()
    assert cabin["code"] == "P" and cabin["updatedBy"] == "Admin User"
    r = master.put(f"{API}/aircraft-cabins/{cabin['id']}", json=CABIN | {"name": "  Premium Plus Max ", "showFO": "yes"}, headers={"X-User": "Rana"})
    assert r.status_code == 200 and r.json()["name"] == "Premium Plus Max" and r.json()["updatedBy"] == "Rana"
    entries = logs(master, "aircraft-cabin", cabin["id"])
    assert [(e["action"], e["details"], e["user"]) for e in entries] == [
        ("update", "Name: Premium Plus → Premium Plus Max; Show FO: No → Yes", "Rana"),
        ("create", "Created cabin Premium Plus with code P", "Admin User"),
    ]
    assert entries[0]["entityLabel"] == "Premium Plus Max (P)"


def test_cabin_validation(master):
    r = master.post(f"{API}/aircraft-cabins", json=CABIN | {"code": "Y"})
    assert r.status_code == 409
    assert r.json()["errors"] == {"code": "Cabin code Y is already in use"}
    r = master.post(f"{API}/aircraft-cabins", json={"name": " ", "code": "pp", "showBO": "maybe", "status": "gone"})
    assert r.status_code == 400
    assert r.json()["errors"] == {
        "name": "Cabin name is required",
        "code": "Cabin code must be a single letter A–Z",
        "status": "Status is required",
        "showBO": "Must be yes or no",
        "showFO": "Must be yes or no",
        "showAgency": "Must be yes or no",
    }


def test_cabin_in_use_cannot_be_deleted(master):
    y = next(c for c in master.get(f"{API}/aircraft-cabins").json()["items"] if c["code"] == "Y")
    r = master.delete(f"{API}/aircraft-cabins/{y['id']}")
    assert r.status_code == 409
    assert r.json()["message"].startswith("Cabin Y is configured on S2-AGE, S2-AGF, S2-AGG and")
    created = master.post(f"{API}/aircraft-cabins", json=CABIN).json()
    assert master.delete(f"{API}/aircraft-cabins/{created['id']}").status_code == 204
    assert master.get(f"{API}/aircraft-cabins/{created['id']}").json() == {"message": "Cabin not found"}
    assert logs(master, "aircraft-cabin", created["id"])[0]["details"] == "Deleted cabin Premium Plus (P)"


def test_status_change(master):
    w = next(c for c in master.get(f"{API}/aircraft-cabins").json()["items"] if c["code"] == "W")
    assert master.patch(f"{API}/aircraft-cabins/{w['id']}/status", json={"status": "active"}).json()["status"] == "active"
    assert master.patch(f"{API}/aircraft-cabins/{w['id']}/status", json={"status": "sleeping"}).json() == {"message": "Invalid status"}
    assert logs(master, "aircraft-cabin", w["id"])[0]["details"] == "Status: inactive → active"


# ---------- Aircraft Types ----------


def test_aircraft_types(master):
    assert master.get(f"{API}/aircraft-types").json()["total"] == 6
    assert [t["code"] for t in master.get(f"{API}/aircraft-types?search=boeing").json()["items"]] == ["7M8", "738"]
    r = master.post(f"{API}/aircraft-types", json={"code": "738", "manWeight": 80, "womanWeight": 70, "childWeight": 30, "infantWeight": 10})
    assert r.status_code == 409 and r.json()["errors"] == {"code": "Weights for 738 already exist — edit that record instead"}
    r = master.post(f"{API}/aircraft-types", json={"code": "359", "manWeight": 0, "womanWeight": 201, "childWeight": None, "infantWeight": 10, "description": "ignored"})
    assert r.status_code == 400
    assert r.json()["errors"] == {"manWeight": "Man weight must be between 0 and 200 kg", "womanWeight": "Woman weight must be between 0 and 200 kg", "childWeight": "Child weight is required"}
    r = master.post(f"{API}/aircraft-types", json={"code": "359", "manWeight": 84, "womanWeight": 79, "childWeight": 38, "infantWeight": 11})
    assert r.status_code == 201 and r.json()["description"] == "Airbus A350-900"
    assert logs(master, "aircraft-type", r.json()["id"])[0]["details"] == "Man: 84 kg; Woman: 79 kg; Child: 38 kg; Infant: 11 kg"


# ---------- Aircraft Configuration ----------

NEW_TAIL = {
    "aircraftCode": "738", "registration": "s2-agz", "airline": "bs", "status": "active", "totalSeats": 162, "jumpSeats": 2,
    "cabins": [{"cabinCode": "J", "seats": 12}, {"cabinCode": "Y", "seats": 150}], "modifiableByExternal": False,
    "totalAllowedWeightKg": None, "maxWeightKg": None, "alertThresholdPct": None,
}


def test_aircraft_create_and_rules(master):
    r = master.post(f"{API}/aircraft-configurations", json=NEW_TAIL)
    assert r.status_code == 201
    tail = r.json()
    assert (tail["registration"], tail["airline"], tail["aircraftType"]) == ("S2-AGZ", "BS", "Boeing 737-800")
    assert master.post(f"{API}/aircraft-configurations", json=NEW_TAIL).json()["errors"] == {"registration": "S2-AGZ is already registered"}

    bad = NEW_TAIL | {"registration": "S2AGZ", "totalSeats": 160, "cabins": [{"cabinCode": "W", "seats": 10}, {"cabinCode": "Y", "seats": 150}], "totalAllowedWeightKg": 1000, "maxWeightKg": 2000}
    assert master.post(f"{API}/aircraft-configurations", json=bad).json()["errors"] == {
        "registration": "Registration must look like S2-AJA (prefix, hyphen, 2–5 characters)",
        "cabins.0.cabinCode": "Select an active cabin",
        "maxWeightKg": "Max weight cannot exceed total allowed weight",
    }
    # Cabins may use fewer seats than the aircraft has, but not more.
    over = NEW_TAIL | {"registration": "S2-AGY", "totalSeats": 150}
    assert master.post(f"{API}/aircraft-configurations", json=over).json()["errors"] == {"cabins": "Total cabin seats (162) cannot exceed the aircraft capacity (150)"}

    locked = master.put(f"{API}/aircraft-configurations/{tail['id']}", json=NEW_TAIL | {"registration": "S2-AGY", "aircraftCode": "7M8"})
    assert locked.status_code == 400
    assert locked.json()["errors"] == {"aircraftCode": "Can't be changed after the aircraft is created", "registration": "Can't be changed after the aircraft is created"}

    r = master.put(f"{API}/aircraft-configurations/{tail['id']}", json=NEW_TAIL | {"jumpSeats": 3, "cabins": [{"cabinCode": "J", "seats": 16}, {"cabinCode": "Y", "seats": 146}]})
    assert r.status_code == 200
    assert logs(master, "aircraft-config", tail["id"])[0]["details"] == "Jump seats: 2 → 3; Cabins: J12 Y150 → J16 Y146"
    master.patch(f"{API}/aircraft-configurations/{tail['id']}/status", json={"status": "inactive"})
    assert logs(master, "aircraft-config", tail["id"])[0]["details"] == "Status: Active → Deactivated"


def test_aircraft_filters(master):
    assert master.get(f"{API}/aircraft-configurations").json()["total"] == 18
    assert {a["registration"] for a in master.get(f"{API}/aircraft-configurations?aircraftCode=738").json()["items"]} == {"S2-AGF", "S2-AGT"}
    assert {a["registration"] for a in master.get(f"{API}/aircraft-configurations?search=q400").json()["items"]} == {"S2-AGH", "S2-AGR"}
    assert {a["registration"] for a in master.get(f"{API}/aircraft-configurations?status=inactive").json()["items"]} == {"S2-AGL", "S2-AGO", "S2-AGQ", "S2-AGU"}


# ---------- Operating Airports ----------


def test_airports(master):
    body = master.get(f"{API}/operating-airports").json()
    assert body["total"] == 64 and len(body["items"]) == 15
    assert body["items"][0]["name"] <= body["items"][1]["name"]
    assert [a["iataCode"] for a in master.get(f"{API}/operating-airports?search=dhaka").json()["items"]] == ["DAC"]
    assert master.get(f"{API}/operating-airports?pageSize=5000").json()["pageSize"] == 1000
    dac = master.get(f"{API}/operating-airports?search=DAC").json()["items"][0]
    assert dac["hubFor"] and dac["updatedAt"] is None
    r = master.patch(f"{API}/operating-airports/{dac['id']}/status", json={"status": "inactive"})
    assert r.json()["status"] == "inactive" and r.json()["updatedBy"] == "Admin User"
    assert logs(master, "operating-airport", dac["id"])[0]["details"] == "Status: Active → Deactivated"
    # Read-only apart from status.
    assert master.post(f"{API}/operating-airports", json={}).status_code == 405


# ---------- City Pairs ----------

PAIR = {
    "origin": "dac", "connection": None, "destination": "kul", "departureTerminal": "T1", "connectionTerminal": "", "arrivalTerminal": "", "checkInArea": "",
    "level": 10, "distanceKm": 2600, "mpm": 3200, "tpm": 1616, "ffpMiles": 500, "apis": "APIS Malaysia", "idCardMandatory": True, "displayedIdCard": "Passport",
    "dobMandatory": True, "nationalityMandatory": True, "legUsedForInterline": False, "commentDisplay": {"searchCriteria": True, "searchResults": False, "eTicket": True},
    "language": "English", "message": " Carry your passport ", "status": "active",
}


def test_city_pairs(master):
    assert master.get(f"{API}/city-pairs").json()["total"] == 20
    r = master.post(f"{API}/city-pairs", json=PAIR)
    assert r.status_code == 201, r.json()
    p = r.json()
    assert (p["origin"], p["destination"], p["market"], p["distanceMiles"], p["message"]) == ("DAC", "KUL", "International", 1616, "Carry your passport")
    assert p["commentDisplay"] == {"searchCriteria": True, "searchResults": False, "eTicket": True}
    assert logs(master, "city-pair", p["id"])[0]["details"] == "International, 2600 km, level 10, APIS Malaysia"
    dup = master.post(f"{API}/city-pairs", json=PAIR)
    assert dup.status_code == 409 and dup.json()["errors"] == {"destination": "Route DAC → KUL already exists"}

    bad = PAIR | {"destination": "DXB", "connection": "DAC", "level": 0, "mpm": 100, "tpm": 200, "apis": "APIS Mars"}
    assert master.post(f"{API}/city-pairs", json=bad).json()["errors"] == {
        "destination": "DXB is deactivated in Operating Airports",
        "connection": "Connection must differ from departure and arrival",
        "level": "Level must be a whole number from 1 to 999",
        "mpm": "MPM (maximum permitted) cannot be less than TPM",
        "apis": "Select an APIS profile",
    }
    domestic = master.post(f"{API}/city-pairs", json=PAIR | {"destination": "SPD", "distanceKm": 290}).json()
    assert domestic["market"] == "Domestic"
    assert {x["id"] for x in master.get(f"{API}/city-pairs?origin=DAC&levelMax=10").json()["items"]} >= {p["id"], domestic["id"]}
    assert all(x["market"] == "Domestic" for x in master.get(f"{API}/city-pairs?market=Domestic").json()["items"])


# ---------- Reference data & logs ----------


def test_reference_catalogues(master):
    models = master.get(f"{API}/reference/aircraft-models").json()
    assert len(models) == 237 and {"code": "738", "description": "Boeing 737-800"} in models
    assert master.get(f"{API}/reference/apis-profiles").json()[:2] == ["Not Activated", "APIS UAE"]


def test_activity_log_search_and_order(master):
    master.post(f"{API}/aircraft-cabins", json=CABIN)
    entries = master.get(f"{API}/activity-logs", params={"entityType": "aircraft-cabin"}).json()
    assert entries[0]["details"] == "Created cabin Premium Plus with code P"
    assert [e["timestamp"] for e in entries] == sorted((e["timestamp"] for e in entries), reverse=True)
    assert {e["entityLabel"] for e in master.get(f"{API}/activity-logs", params={"search": "economy", "entityType": "aircraft-cabin"}).json()} == {"Economy (Y)", "Premium Economy (W)"}


def test_bad_ids_and_paging(master):
    assert master.get(f"{API}/city-pairs/999").json() == {"message": "Record not found"}
    assert master.get(f"{API}/city-pairs/abc").status_code == 400
    assert master.get(f"{API}/city-pairs?page=zero&pageSize=-3").json()["page"] == 1


def test_saving_without_changes_is_not_logged(master):
    y = next(c for c in master.get(f"{API}/aircraft-cabins").json()["items"] if c["code"] == "Y")
    body = {k: y[k] for k in ("name", "code", "showBO", "showFO", "showAgency", "status")}
    before = len(logs(master, "aircraft-cabin", y["id"]))
    r = master.put(f"{API}/aircraft-cabins/{y['id']}", json=body)
    assert r.status_code == 200 and r.json()["updatedAt"] == y["updatedAt"]
    assert len(logs(master, "aircraft-cabin", y["id"])) == before


def test_untracked_changes_are_named(master):
    pair = master.get(f"{API}/city-pairs").json()["items"][0]
    body = {k: v for k, v in pair.items() if k not in ("id", "market", "distanceMiles", "createdAt", "updatedAt", "updatedBy")}
    master.put(f"{API}/city-pairs/{pair['id']}", json=body | {"departureTerminal": "T9", "level": pair["level"] + 1})
    assert logs(master, "city-pair", pair["id"])[0]["details"] == f"Level: {pair['level']} → {pair['level'] + 1}; Also changed: departureTerminal"
