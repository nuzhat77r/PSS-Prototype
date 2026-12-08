"""RBDs, DCS airports, metropolitan cities and SSR groups against the real seed (fixture `master`)."""

from tests.test_master_data import API, logs

AUDIT = ("id", "createdAt", "updatedAt", "updatedBy")


def body_of(row: dict, *drop: str) -> dict:
    return {k: v for k, v in row.items() if k not in AUDIT + drop}


# ---------- RBDs ----------

BAND = lambda f, t, a=1440, b=0: {"fromMinutes": f, "toMinutes": t, "afterBookingMinutes": a, "beforeFlightMinutes": b}  # noqa: E731
RBD = {
    "code": "p", "name": " Promo ", "level": 40, "broadcastToGds": True, "status": "active", "ffpClass": "NO_FFP", "maxAvailability": None,
    "combinability": "FULLY_COMBINABLE", "timeLimits": {"enabled": True, "channels": {"backOffice": [BAND(10080, 1440), BAND(43200, 10080)], "frontOffice": [], "extranetAgency": [], "gds": []}},
}


def test_rbd_list_sort_and_search(master):
    body = master.get(f"{API}/rbds?pageSize=100").json()
    codes = [r["code"] for r in body["items"]]
    assert body["total"] == 26 and codes == sorted(codes)
    by_level = master.get(f"{API}/rbds?sort=level&dir=desc").json()["items"]
    assert by_level[0]["level"] == max(r["level"] for r in body["items"])
    assert set(body["items"][0]["timeLimits"]["channels"]) == {"backOffice", "frontOffice", "extranetAgency", "gds"}


def free_letter(master, letter: str = "P") -> None:
    """All 26 letters are seeded; delete one no template or booking uses (Q, say, is in template 118) to make room."""
    row = next(r for r in master.get(f"{API}/rbds?pageSize=100").json()["items"] if r["code"] == letter)
    assert master.delete(f"{API}/rbds/{row['id']}").status_code == 204


def test_rbd_create_normalises_and_orders_bands(master):
    free_letter(master)
    r = master.post(f"{API}/rbds", json=RBD)
    assert r.status_code == 201, r.json()
    rbd = r.json()
    assert (rbd["code"], rbd["name"]) == ("P", "Promo")
    # Stored furthest-from-departure first.
    assert [b["fromMinutes"] for b in rbd["timeLimits"]["channels"]["backOffice"]] == [43200, 10080]
    assert logs(master, "rbd", rbd["id"])[0]["details"] == "(Man: 40, Broadcast: Yes, Status: Active)"
    dup = master.post(f"{API}/rbds", json=RBD)
    assert dup.status_code == 409 and dup.json()["errors"] == {"code": "RBD P already exists"}


def test_rbd_validation(master):
    free_letter(master)
    bad = RBD | {"code": "QQ", "name": "", "level": 201, "ffpClass": "GOLD", "combinability": "SOMETIMES", "maxAvailability": -1}
    assert master.post(f"{API}/rbds", json=bad).json()["errors"] == {
        "code": "RBD code must be a single letter A–Z",
        "name": "Name is required",
        "level": "Level must be a whole number from 0 to 200",
        "ffpClass": "FFP class is required",
        "combinability": "Select a combinability type",
        "maxAvailability": "Must be a whole number ≥ 0",
    }
    bands = {"backOffice": [BAND(1440, 10080)], "frontOffice": [BAND(10080, 1440, a=0)], "extranetAgency": [BAND(43200, 1440), BAND(10080, 60)], "gds": [BAND(-1, 0)]}
    r = master.post(f"{API}/rbds", json=RBD | {"timeLimits": {"enabled": True, "channels": bands}})
    assert r.status_code == 400
    assert r.json()["errors"] == {
        "timeLimits.backOffice.0": '"From" must be further from departure than "To"',
        "timeLimits.extranetAgency.1": "Overlaps the 30 days – 1 day band",
        "timeLimits.gds.0": "All values must be whole numbers ≥ 0",
    }


def test_rbd_update_log(master):
    a = master.get(f"{API}/rbds?search=A").json()["items"][0]
    r = master.put(f"{API}/rbds/{a['id']}", json=body_of(a) | {"level": a["level"] + 1, "broadcastToGds": not a["broadcastToGds"]})
    assert r.status_code == 200
    yn = lambda v: "Yes" if v else "No"  # noqa: E731
    assert logs(master, "rbd", a["id"])[0]["details"] .endswith(f" - Level: {a['level']} → {a['level'] + 1}; Broadcast to GDS: {yn(a['broadcastToGds'])} → {yn(not a['broadcastToGds'])}")


# ---------- DCS airports ----------


def dac(master) -> dict:
    return master.get(f"{API}/dcs-airports?search=DAC").json()["items"][0]


def test_dcs_list_filters(master):
    assert master.get(f"{API}/dcs-airports").json()["total"] == 23
    assert [d["airportCode"] for d in master.get(f"{API}/dcs-airports?search=dhaka").json()["items"]] == ["DAC"]
    altea = master.get(f"{API}/dcs-airports?externalDcs=ALTEA&pageSize=100").json()["items"]
    assert altea and all(d["externalDcs"] == "ALTEA" for d in altea)
    d = dac(master)
    assert d["connectionTimes"]["domDom"] == {"min": 30, "max": 1440} and d["typeBAddress1"] == "DACKKBS"


def test_dcs_create_and_uniqueness(master):
    base = body_of(dac(master))
    r = master.post(f"{API}/dcs-airports", json=base | {"airportCode": "ccu", "typeBAddress1": "ccukkbs", "email": " dcs.ccu@us-bangla.com "})
    assert r.status_code == 201, r.json()
    assert (r.json()["airportCode"], r.json()["typeBAddress1"], r.json()["email"]) == ("CCU", "CCUKKBS", "dcs.ccu@us-bangla.com")
    dup = master.post(f"{API}/dcs-airports", json=base)
    assert dup.status_code == 409 and dup.json()["errors"] == {"airportCode": "DAC already has a DCS configuration"}
    assert master.post(f"{API}/dcs-airports", json=base | {"airportCode": "ZZZ"}).json()["errors"] == {"airportCode": "Select an operating airport"}


def test_dcs_validation(master):
    d = dac(master)
    bad = body_of(d) | {
        "typeBAddress2": "DAC-KK", "palEmail": "not-an-email", "pnlTimeLimitMin": 20000,
        "startCheckinMin": 40, "endCheckinMin": 45, "goShowLimitDays": 400, "bagTag": "robot",
        "connectionTimes": d["connectionTimes"] | {"intlIntl": {"min": 200, "max": 100}, "domIntl": {"min": "x", "max": 10}},
    }
    assert master.put(f"{API}/dcs-airports/{d['id']}", json=bad).json()["errors"] == {
        "typeBAddress2": "Type B address must be 7 letters/digits, e.g. DACKKBS",
        "palEmail": "Enter a valid email address",
        "pnlTimeLimitMin": "Enter whole minutes (0–10080)",
        "endCheckinMin": "Check-in must close after it opens (fewer minutes before departure)",
        "goShowLimitDays": "Enter days (0–365)",
        "connectionTimes.domIntl": "Enter minutes (0–2880)",
        "connectionTimes.intlIntl": "Minimum can’t exceed maximum",
        "bagTag": "Select a bag-tag mode",
    }
    late_boarding = body_of(d) | {"endCheckinMin": 30, "startBoardingMin": 40}
    assert master.put(f"{API}/dcs-airports/{d['id']}", json=late_boarding).json()["errors"] == {"startBoardingMin": "Boarding can’t start before check-in closes"}


def test_dcs_update_log(master):
    d = dac(master)
    times = d["connectionTimes"] | {"domDom": {"min": 35, "max": 1440}}
    assert master.put(f"{API}/dcs-airports/{d['id']}", json=body_of(d) | {"startCheckinMin": 150, "connectionTimes": times}).status_code == 200
    assert logs(master, "dcs-airport", d["id"])[0]["details"] == "Check-in opens: 120 → 150; Connection times: 30-1440/60-1440/90-1440/60-1440 → 35-1440/60-1440/90-1440/60-1440"


# ---------- Metropolitan cities ----------

METRO = {"code": "dhk", "name": "Dhaka", "country": "Bangladesh", "continent": "Asia", "airports": ["dac", "DAC", "xyz"]}


def test_metro_cities(master):
    assert master.get(f"{API}/metro-cities").json()["total"] == 25
    assert [m["code"] for m in master.get(f"{API}/metro-cities?search=LHR").json()["items"]] == ["LON"]
    r = master.post(f"{API}/metro-cities", json=METRO)
    assert r.status_code == 201, r.json()
    assert (r.json()["code"], r.json()["airports"]) == ("DHK", ["DAC", "XYZ"])
    assert logs(master, "metro-city", r.json()["id"])[0]["details"] == "Airports: DAC, XYZ"
    dup = master.post(f"{API}/metro-cities", json=METRO | {"airports": ["QQQ", "RRR"]})
    assert dup.status_code == 409 and dup.json()["errors"] == {"code": "Metro code DHK already exists"}
    assert master.post(f"{API}/metro-cities", json=METRO | {"code": "ZZZ", "airports": ["LHR", "DAC"]}).json()["errors"] == {
        "airports": "LHR already belongs to LON; DAC already belongs to DHK"
    }
    assert master.post(f"{API}/metro-cities", json={"code": "Z1", "name": "", "country": "", "continent": "Mars", "airports": []}).json()["errors"] == {
        "code": "Metro code must be 3 letters, e.g. LON",
        "name": "City name is required",
        "country": "Country is required",
        "continent": "Select a continent",
        "airports": "Select at least one airport",
    }


# ---------- SSR ----------


def test_ssr_codes_and_groups(master):
    codes = master.get(f"{API}/reference/ssr-codes").json()
    assert len(codes) == 67 and {"code", "description"} == set(codes[0]) and "UMNIR" in {c["code"] for c in codes}
    assert master.get(f"{API}/ssr-groups").json()["total"] == 16
    food = master.get(f"{API}/ssr-groups?codes=KSML").json()["items"]
    assert [g["name"] for g in food] == ["food"]
    r = master.post(f"{API}/ssr-groups", json={"name": " Mobility ", "description": "Wheelchairs", "codes": ["wchr", "WCHR", "wcob"]})
    assert r.status_code == 201 and r.json()["codes"] == ["WCHR", "WCOB"] and r.json()["name"] == "Mobility"
    dup = master.post(f"{API}/ssr-groups", json={"name": "MOBILITY", "description": "", "codes": ["WCHR"]})
    assert dup.status_code == 409 and dup.json()["errors"] == {"name": 'A group named "MOBILITY" already exists'}
    assert master.post(f"{API}/ssr-groups", json={"name": "X", "description": "", "codes": ["WCHR", "ZZZZ"]}).json()["errors"] == {"codes": "Unknown SSR codes: ZZZZ"}
    assert master.post(f"{API}/ssr-groups", json={"name": "", "codes": []}).json()["errors"] == {"name": "Group name is required", "codes": "Select at least one SSR code"}


# ---------- DCS sales closing / activity events ----------


def test_dcs_sales_closing_times(master):
    d = dac(master)
    assert [d[k] for k in ("salesClosingBoMin", "salesClosingExtranetMin", "salesClosingWebMin", "salesClosingGdsMin")] == [2, 2, 2, 2]
    r = master.put(f"{API}/dcs-airports/{d['id']}", json=body_of(d) | {"salesClosingBoMin": 5, "salesClosingGdsMin": 10})
    assert r.status_code == 200 and (r.json()["salesClosingBoMin"], r.json()["salesClosingGdsMin"]) == (5, 10)
    assert logs(master, "dcs-airport", d["id"])[0]["details"] == "Sales closing BO: 2 → 5; Sales closing GDS: 2 → 10"
    assert master.put(f"{API}/dcs-airports/{d['id']}", json=body_of(d) | {"salesClosingWebMin": -1}).json()["errors"] == {"salesClosingWebMin": "Enter whole minutes (0–10080)"}


def test_activity_events_are_recorded(master):
    r = master.post(f"{API}/activity-logs", json={"entityType": "operating-airport", "entityLabel": "All airports", "action": "export", "details": "Exported data"})
    assert r.status_code == 201 and r.json()["action"] == "export"
    assert logs(master, "operating-airport")[0]["action"] == "export"
    assert master.post(f"{API}/activity-logs", json={"entityType": "x", "entityLabel": "y", "action": "delete"}).status_code == 400
