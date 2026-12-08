"""Offer templates, the background jobs that apply them, and seats per RBD (fixture `master`; clock 2026-09-24 06:00Z).

Template 102 "CGP-Domestic BOEING" (737-800, J12 / Y150):
    J  Business 12 (+1 overbook):  J 100% = 12,  D 50% = 6 + 1 = 7
    Y  Flex 150 − 68 = 82, Saver 45% = 68 (+6 overbook):
       B 100% = 82 + 3 = 85,  H 70% = 57,  K 100% = 68 + 3 = 71,  L 60% = 41,  T 25% = 17
"""

from app.offers.allocation import group_offer, js_round, validate_allocation
from app.seed.offer_templates import allocation
from tests.test_master_data import API, logs
from tests.test_schedules_flights import LEG, SCHEDULE, book, create

FIRST = "BS901-2026-10-05"


def offer(client, code: str = FIRST) -> dict:
    r = client.get(f"{API}/dated-flights/{code}/offer")
    assert r.status_code == 200, r.json()
    return r.json()


def seats(o: dict) -> dict[str, tuple[int, int, int]]:
    return {r["rbdCode"]: (r["authorized"], r["booked"], r["available"]) for r in o["rbds"]}


def jobs(client, **params) -> list[dict]:
    return client.get(f"{API}/background-jobs", params={"pageSize": 100} | params).json()["items"]


# ---------- templates ----------


def test_seeded_templates(master):
    page = master.get(f"{API}/offer-templates", params={"pageSize": 100}).json()
    assert page["total"] == 20 and [t["id"] for t in page["items"]][:3] == [101, 102, 103]
    t = master.get(f"{API}/offer-templates/102").json()
    assert (t["name"], t["status"], t["restrictions"]["aircraftTypes"]) == ("CGP-Domestic BOEING", "active", [{"aircraftCode": "738", "status": "authorized"}])
    atr = master.get(f"{API}/offer-templates", params={"aircraftCode": "ATT"}).json()["items"]
    assert [x["id"] for x in atr] == [107, 108]
    assert [x["id"] for x in master.get(f"{API}/offer-templates", params={"search": "MLE", "status": "active"}).json()["items"]] == [110]


def test_create_edit_duplicate_delete(master):
    r = master.post(f"{API}/offer-templates", json={"name": " New ", "category": "Test", "status": "active"})
    assert r.status_code == 201
    t = r.json()
    assert (t["id"], t["name"], t["allocation"], t["restrictions"]["flightNumbers"]) == (121, "New", {"cabins": [], "groups": [], "rbds": []}, [])
    assert master.post(f"{API}/offer-templates", json={"name": "new", "status": "active"}).status_code == 409
    assert master.post(f"{API}/offer-templates", json={"name": "", "status": "x"}).json()["errors"] == {"name": "Name is required", "status": "Status is required"}
    # PUT edits only name/category/status; the allocation is untouched.
    r = master.put(f"{API}/offer-templates/102", json={"name": "CGP-Domestic BOEING", "category": "B738", "status": "active", "allocation": {}})
    assert r.json()["allocation"]["cabins"][0]["cabinCode"] == "J"
    assert logs(master, "offer-template", 102)[0]["details"] == "Category: Boeing 737-800 → B738"

    copy1 = master.post(f"{API}/offer-templates/102/duplicate").json()
    copy2 = master.post(f"{API}/offer-templates/102/duplicate").json()
    assert (copy1["name"], copy1["status"], copy2["name"]) == ("CGP-Domestic BOEING-Copy", "inactive", "CGP-Domestic BOEING-Copy 2")
    assert copy1["allocation"] == r.json()["allocation"]
    assert master.delete(f"{API}/offer-templates/{copy1['id']}").status_code == 204

    create(master, offerTemplateId=102)
    r = master.delete(f"{API}/offer-templates/102")
    assert r.status_code == 409 and "used by 1 flight schedule" in r.json()["message"]


def test_allocation_rules():
    a = allocation("CGP-Domestic BOEING", "Boeing 737-800")
    assert [group_offer(a, g) for g in a["groups"]] == [12, 82, 68]
    assert js_round(67.5) == 68 and js_round(2.5) == 3
    assert validate_allocation(a, {"J", "Y"}, set("JDBHKLT")) == {}


def test_allocation_validation_and_reapply(master):
    a = master.get(f"{API}/offer-templates/102").json()["allocation"]
    bad = {
        "cabins": [a["cabins"][0] | {"capacity": 0}, a["cabins"][1] | {"cabinCode": "W"}, a["cabins"][1]],
        "groups": a["groups"][:2] + [a["groups"][2] | {"value": "x"}],
        "rbds": [a["rbds"][0], a["rbds"][1] | {"nestingLevel": 1}, a["rbds"][2] | {"rbdCode": "C"}, a["rbds"][3] | {"rbdCode": "J", "overbookOffer": 9}],
    }
    errors = master.put(f"{API}/offer-templates/102/allocation", json=bad).json()["errors"]
    assert errors == {
        "cabins.0.capacity": "Capacity must be 1–900",
        "cabins.1.cabinCode": "W isn’t an active cabin in Aircraft Cabins",
        "groups.2.value": "0–100 %",
        "rbds.1.nestingLevel": "Nesting level 1 is already used in this group",
        "rbds.2.rbdCode": "C isn’t active in RBDs Setup",
        "rbds.3.rbdCode": "RBD J is already used in this template",
        "rbds.3.overbookOffer": "Cabin Y overbook pool is 6; RBDs use 12",
    }
    over = a | {"groups": a["groups"][:2] + [a["groups"][2] | {"mode": "SEATS", "value": 151}]}
    assert master.put(f"{API}/offer-templates/102/allocation", json=over).json()["errors"] == {"groups.2.value": "Groups in Y offer more than its 150 seats"}

    s = create(master, offerTemplateId=102)
    assert len(jobs(master, scheduleId=s["id"])) == 1
    # Saving the same allocation changes nothing; a new one re-applies to the schedules using it.
    master.put(f"{API}/offer-templates/102/allocation", json=a)
    assert len(jobs(master, scheduleId=s["id"])) == 1
    changed = a | {"groups": a["groups"][:2] + [a["groups"][2] | {"value": 50}]}
    assert master.put(f"{API}/offer-templates/102/allocation", json=changed).status_code == 200
    assert len(jobs(master, scheduleId=s["id"])) == 2
    assert logs(master, "offer-template", 102)[0]["details"] == (
        "Settings: J12 [Business 12: J D] · Y150 [Flex 82: B H | Saver 68: K L T] → J12 [Business 12: J D] · Y150 [Flex 75: B H | Saver 75: K L T] (Y Saver offer 45% → 50%). Re-applying to 1 schedule(s)"
    )
    assert seats(offer(master))["K"] == (78, 0, 78)


def test_restrictions_and_applicability(master):
    body = {
        "aircraftTypes": [{"aircraftCode": "738", "status": "authorized"}, {"aircraftCode": "XXX", "status": "authorized"}],
        "cityPairs": [{"origin": "DAC", "connection": "", "destination": "CGP", "status": "authorized"}, {"origin": "DAC", "destination": "DAC", "status": "authorized"}],
        "flightNumbers": ["bs 901", "BS901", "9"],
        "partners": [{"airlineCode": "QRXY", "name": "?", "status": "authorized"}],
        "codeshareTypes": [{"type": "", "status": "authorized"}],
    }
    assert master.put(f"{API}/offer-templates/102/restrictions", json=body).json()["errors"] == {
        "aircraftTypes.1": "XXX isn’t an IATA aircraft type",
        "cityPairs.1": "Airports must all differ",
        "flightNumbers.1": "BS901 is listed twice",
        "flightNumbers.2": "9 isn’t a valid flight number",
        "partners.0": "Airline code must be 2–3 characters",
        "codeshareTypes.0": "Enter a codeshare type (up to 80 characters)",
    }
    ok = {"aircraftTypes": [{"aircraftCode": "738", "status": "authorized"}], "cityPairs": [{"origin": "DAC", "connection": "", "destination": "CGP", "status": "authorized"}], "flightNumbers": ["bs 901"]}
    t = master.put(f"{API}/offer-templates/102/restrictions", json=ok).json()
    assert t["restrictions"]["cityPairs"][0]["connection"] is None and t["restrictions"]["flightNumbers"] == ["BS901"]
    check = lambda **q: master.get(f"{API}/offer-templates/102/applicability", params=q).json()  # noqa: E731
    assert check(aircraftCode="738", route="DAC-CGP", flightNumber="BS901") == {"applies": True, "reasons": []}
    assert check(aircraftCode="ATT", route="DAC-CXB", flightNumber="BS141")["reasons"] == [
        "Aircraft type ATT is not authorized", "City pair DAC-CXB is not authorized", "Flight BS141 is not in the allowed flight numbers",
    ]


# ---------- schedules and jobs ----------


def test_schedule_template_validation(master):
    post = lambda **o: master.post(f"{API}/flight-schedules", json=SCHEDULE | o).json().get("errors", {}).get("offerTemplateId")  # noqa: E731
    assert post(offerTemplateId=999) == "Select an existing offer template"
    assert post(offerTemplateId=103) == "Template 103 is deactivated"
    assert post(offerTemplateId=107) == "Template 107 can’t be used here: Aircraft type 738 is not authorized"
    # A template deactivated after it was chosen doesn't block unrelated edits.
    s = create(master, offerTemplateId=102)
    master.patch(f"{API}/offer-templates/102/status", json={"status": "inactive"})
    r = master.put(f"{API}/flight-schedules/{s['id']}", json=SCHEDULE | {"offerTemplateId": 102, "webCheckin": False})
    assert r.status_code == 200, r.json()
    r = master.put(f"{API}/flight-schedules/{s['id']}", json=SCHEDULE | {"offerTemplateId": 102, "aircraftRegistration": "S2-AGT"})
    assert r.json()["errors"] == {"offerTemplateId": "Template 102 is deactivated"}
    assert offer(master)["notes"] == ["Template 102 is deactivated; its allocation is shown for reference."]


def test_job_applies_template_and_offer(master):
    s = create(master, offerTemplateId=102)
    [job] = jobs(master)
    assert (job["scheduleId"], job["templateId"], job["templateName"], job["status"], job["progressPct"]) == (s["id"], 102, "CGP-Domestic BOEING", "succeeded", 100)
    assert (job["total"], job["applied"], job["skipped"], job["failed"], job["createdBy"]) == (6, 6, 0, 0, "Admin User")
    assert job["results"][0] == {"flightId": FIRST, "outcome": "applied", "message": "Applied"}
    assert master.get(f"{API}/background-jobs/{job['id']}").json()["id"] == job["id"]
    assert master.get(f"{API}/background-jobs/999").status_code == 404
    assert logs(master, "flight-schedule", s["id"])[0]["details"] == f"Offer template 102 CGP-Domestic BOEING queued for 6 flights (job #{job['id']})"

    o = offer(master)
    assert o["template"] == {"id": 102, "name": "CGP-Domestic BOEING"} and o["notes"] == []
    assert seats(o) == {"J": (12, 0, 12), "D": (7, 0, 7), "B": (85, 0, 85), "H": (57, 0, 57), "K": (71, 0, 71), "L": (41, 0, 41), "T": (17, 0, 17)}
    # 60 in K and 70 in B: K has 11 left, but the Saver group only 74 − 60 − 0 = 14 and Flex 88 − 70 = 18 …
    book(master, FIRST, 60, rbd="K", pnr="KKKKK1")
    book(master, FIRST, 70, rbd="B", pnr="BBBBB1")
    # … and the cabin 156 − 130 = 26.
    got = seats(offer(master))
    assert got["K"] == (71, 60, 11) and got["L"] == (41, 0, 14) and got["B"] == (85, 70, 15) and got["H"] == (57, 0, 18)
    book(master, FIRST, 5, rbd="M", pnr="MMMMM1")
    o = offer(master)
    assert o["notes"] == ["Bookings in RBD M aren’t in this template; they count against their cabin only."]
    assert seats(o)["H"] == (57, 0, 18) and seats(o)["T"] == (17, 0, 14)
    assert [c["booked"] for c in o["cabins"]] == [0, 135]


def test_job_skips_edited_and_fails_oversized(master):
    s = create(master, offerTemplateId=102)
    master.patch(f"{API}/dated-flights/{FIRST}/sales", json={"salesOpen": False, "remarks": "Hold"})
    master.post(f"{API}/dated-flights/BS901-2026-10-07/cancel", json={"remarks": "Ops"})
    # Re-applying (new options) skips the edited and the cancelled flight.
    body = SCHEDULE | {"offerTemplateId": 102, "offerOptions": {"overwriteManualChanges": False, "limitToAircraftCapacity": True}, "webCheckin": False}
    master.put(f"{API}/flight-schedules/{s['id']}", json=body | {"endDate": "2026-10-19"})
    job = jobs(master)[0]
    assert (job["applied"], job["skipped"], job["status"]) == (5, 2, "succeeded")
    assert {r["message"] for r in job["results"] if r["outcome"] == "skipped"} == {"Edited individually; not overwritten", "Cancelled"}

    # DAC-CAN all-economy (Y162) on a J12/Y150 aircraft: fails unless capped to the aircraft.
    can = [LEG | {"destination": "CAN", "departureTime": "10:00", "arrivalTime": "15:30"}]
    strict = create(master, flightNumber="BS902", legs=can, offerTemplateId=116, offerOptions={"overwriteManualChanges": False, "limitToAircraftCapacity": False})
    job = jobs(master, scheduleId=strict["id"])[0]
    assert (job["status"], job["failed"]) == ("failed", 6)
    assert job["results"][0]["message"] == "template needs 162 Y seats, aircraft has 150"
    assert offer(master, "BS902-2026-10-05")["notes"] == ["The schedule’s template hasn’t been applied to this date (see Background Jobs)."]
    master.put(f"{API}/flight-schedules/{strict['id']}", json=SCHEDULE | {"flightNumber": "BS902", "legs": can, "offerTemplateId": 116})
    job = jobs(master, scheduleId=strict["id"])[0]
    assert (job["status"], job["results"][0]["message"]) == ("succeeded", "Capped Y 162→150")
    assert seats(offer(master, "BS902-2026-10-05"))["B"] == (85, 0, 85)  # Flex 150 − 68 = 82 (+3 overbook), capped capacity

    # Removing the template clears it from the flights not yet departed.
    master.put(f"{API}/flight-schedules/{strict['id']}", json=SCHEDULE | {"flightNumber": "BS902", "legs": can, "offerTemplateId": None})
    assert offer(master, "BS902-2026-10-05")["notes"] == ["No offer template is assigned to this schedule."]
    assert jobs(master, status="failed")[0]["scheduleId"] == strict["id"]


def test_split_and_extend_queue_jobs(master):
    s = create(master, offerTemplateId=102)
    master.post(f"{API}/flight-schedules/{s['id']}/extend", json={"endDate": "2026-10-25", "operatingDays": [1, 3, 5]})
    assert jobs(master)[0]["total"] == 9
    [_, created] = master.post(f"{API}/flight-schedules/{s['id']}/split", json={"mode": "date", "splitDate": "2026-10-19"}).json()
    assert (jobs(master)[0]["scheduleId"], jobs(master)[0]["total"]) == (created["id"], 3)


# ---------- availability ----------


def test_availability(master):
    create(master, offerTemplateId=102)
    create(master, flightNumber="BS903", startDate="2026-10-05", endDate="2026-10-05", operatingDays=[1], legs=[LEG | {"departureTime": "12:00", "arrivalTime": "12:50"}])
    book(master, FIRST, 12, "J", rbd="J", pnr="JJJJJ1")
    master.patch(f"{API}/dated-flights/BS901-2026-10-07/sales", json={"salesOpen": False, "remarks": "Hold"})
    page = master.get(f"{API}/availability", params={"from": "2026-10-05", "to": "2026-10-07"}).json()
    assert [(a["flight"]["id"], a["status"], a["template"] and a["template"]["id"]) for a in page["items"]] == [
        (FIRST, "OPEN", 102), ("BS903-2026-10-05", "OPEN", None), ("BS901-2026-10-07", "SALES_CLOSED", 102),
    ]
    first = page["items"][0]
    # J is full; D shares the Business group (12 + 1 overbook − 12 booked = 1 left).
    # NAVS lists only the RBDs broadcast to GDS (not J or B).
    assert first["navs"] == "D1 H9 K9 L9 T9"
    assert {r["rbdCode"]: r["broadcastToGds"] for r in first["rbds"]}["J"] is False
    assert set(first["flight"]) == {"id", "flightNumber", "date", "legs", "aircraftRegistration", "aircraftType", "capacity", "booked", "ticketed", "available", "loadFactorPct", "salesOpen", "locked"}

    q = lambda **p: master.get(f"{API}/availability", params={"from": "2026-10-05", "to": "2026-10-07"} | p).json()  # noqa: E731
    # 10-07 has sales closed: the GDS sees 0.
    assert [a["navs"] for a in q(onlyGds="true", cabin="J")["items"]] == ["D1", "D0"]
    assert [a["flight"]["id"] for a in q(onlyOpenForSale="true")["items"]] == [FIRST, "BS903-2026-10-05"]
    assert [a["flight"]["id"] for a in q(offerTemplateId="102", group="saver", rbd="t")["items"]] == [FIRST, "BS901-2026-10-07"]
    assert q(to="2026-11-30")["errors"] == {"to": "Choose a window of at most 31 days"}


def test_jobs_run_on_the_worker_after_commit(tmp_path, monkeypatch):
    """Outside the tests' inline mode a job is queued by the request and applied by the worker thread."""
    from fastapi.testclient import TestClient
    from sqlalchemy.orm import sessionmaker

    from app.config import get_settings
    from app.db import Base, get_db, make_engine
    from app.deps import get_now
    from app.main import create_app
    from app.offers import jobs as runner
    from app.seed.master import seed_master
    from tests.conftest import NOW, _no_lifespan

    engine = make_engine(f"sqlite:///{tmp_path / 'jobs.db'}")
    Base.metadata.create_all(engine)
    Local = sessionmaker(bind=engine, expire_on_commit=False)
    with Local() as db:
        seed_master(db)
        db.commit()
    monkeypatch.setattr(get_settings(), "jobs_inline", False)
    app = create_app()
    app.dependency_overrides[get_db] = lambda: (yield from _session(Local))
    app.dependency_overrides[get_now] = lambda: NOW
    app.router.lifespan_context = _no_lifespan
    with TestClient(app) as c:
        s = create(c, offerTemplateId=102)
        runner._executor.submit(lambda: None).result(timeout=30)  # one worker: everything queued before has finished
        [job] = jobs(c, scheduleId=s["id"])
        assert (job["status"], job["applied"], job["progressPct"]) == ("succeeded", 6, 100)
        assert job["startedAt"] and job["finishedAt"]
        assert offer(c)["template"]["id"] == 102
    engine.dispose()


def _session(Local):
    with Local() as db:
        yield db


def test_list_columns_restriction_log_and_extras(master):
    t = master.get(f"{API}/offer-templates/102").json()
    assert {"period", "days", "loadFactorFrom", "loadFactorTo", "used"} <= set(t)
    # Create with an explicit id and a period; a taken id is a conflict.
    r = master.post(f"{API}/offer-templates", json={"id": 300, "name": "Period test", "status": "active", "period": "01NOV26 00:00 – 31OCT27 23:59"})
    assert r.status_code == 201 and r.json()["id"] == 300 and r.json()["period"].startswith("01NOV26")
    assert master.post(f"{API}/offer-templates", json={"id": 300, "name": "Other", "status": "active"}).status_code == 409
    log = master.get(f"{API}/offer-templates/300/restriction-log").json()
    assert log[0]["action"] == "CREATED"
    # Restrictions saves append to the log (with the caller's description) and mark the template used.
    body = {"aircraftTypes": [{"aircraftCode": "738", "status": "authorized"}], "flightDetails": [{"flightNumber": "bs321", "departure": "DAC", "connecting": "CGP", "arrival": "CGP"}],
            "log": {"action": "RESTRICTION", "description": "Added aircraft restriction"}}
    r = master.put(f"{API}/offer-templates/300/restrictions", json=body)
    assert r.status_code == 200, r.text
    assert r.json()["restrictions"]["flightNumbers"] == ["BS321"] and r.json()["used"] is True
    assert master.get(f"{API}/offer-templates/300/restriction-log").json()[-1]["description"] == "Added aircraft restriction"
    # RBD extras and an activity-log note survive a settings save.
    a = master.get(f"{API}/offer-templates/102").json()["allocation"]
    a["rbds"][0]["extra"] = {"availStatusCode": "LA"}
    r = master.put(f"{API}/offer-templates/102/allocation", json=a | {"logNote": "updated RBD J", "logAction": "update"})
    assert r.status_code == 200, r.text
    assert r.json()["allocation"]["rbds"][0]["extra"] == {"availStatusCode": "LA"}
    assert "logNote" not in r.json()["allocation"]
    assert logs(master, "offer-template", 102)[0]["details"].startswith("Settings: updated RBD J")
