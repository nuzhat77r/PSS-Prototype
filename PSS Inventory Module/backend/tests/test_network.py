"""Connecting flights and the timetable (fixture `master`, no schedules until a test creates them).

BS901 DAC-CGP 07:00-07:50 Mon/Wed/Fri 2026-10-05..18; CGP's DCS configuration allows domestic
connections of 30–1440 minutes.
"""

from tests.test_master_data import API, logs
from tests.test_schedules_flights import LEG, SCHEDULE, create

ONWARD = LEG | {"origin": "CGP", "destination": "CXB", "departureTime": "09:00", "arrivalTime": "09:40"}
CONNECTION = {"firstFlightNumber": "BS901", "secondFlightNumber": "BS902", "validFrom": "2026-10-05", "validTo": "2026-10-18", "operatingDays": [1, 3, 5], "firstSegmentFarePct": 60, "published": True}


def connect(client, **changes):
    return client.post(f"{API}/connecting-flights", json=CONNECTION | changes)


def test_connection_derives_route_and_timing(master):
    create(master)
    create(master, flightNumber="BS902", legs=[ONWARD])
    r = connect(master)
    assert r.status_code == 201, r.json()
    c = r.json()
    assert {k: c[k] for k in ("origin", "hub", "destination", "transitMinutes", "overnight", "connectionKind", "minConnectionMinutes", "maxConnectionMinutes", "connectionCount")} == {
        "origin": "DAC", "hub": "CGP", "destination": "CXB", "transitMinutes": 70, "overnight": False, "connectionKind": "domDom",
        "minConnectionMinutes": 30, "maxConnectionMinutes": 1440, "connectionCount": 6,
    }
    assert logs(master, "connecting-flight", c["id"])[0]["details"] == "DAC-CGP-CXB, 70 min at CGP, fare split 60/40"
    r = connect(master, validFrom="2026-10-12")
    assert (r.status_code, r.json()["errors"]) == (409, {"firstFlightNumber": "BS901 → BS902 already exists for 2026-10-05 – 2026-10-18 (Mon Wed Fri)"})
    listed = master.get(f"{API}/connecting-flights", params={"hub": "CGP", "published": "true"}).json()
    assert listed["total"] == 1 and listed["items"][0]["id"] == c["id"]
    # Edits recompute the derived fields and log what changed.
    u = master.put(f"{API}/connecting-flights/{c['id']}", json=CONNECTION | {"operatingDays": [1], "firstSegmentFarePct": 50}).json()
    assert u["connectionCount"] == 2
    assert logs(master, "connecting-flight", c["id"])[0]["details"] == "Days: Mon Wed Fri → Mon; Fare split: 60/40 → 50/50; Connections: 6 → 2"


def test_connection_rules(master):
    create(master)
    err = lambda **kw: connect(master, **kw).json()["errors"]  # noqa: E731
    assert err(firstFlightNumber="", secondFlightNumber="", validTo="2026-10-01", operatingDays=[], firstSegmentFarePct=120) == {
        "firstFlightNumber": "Select the arriving flight", "secondFlightNumber": "Select the departing flight", "validTo": "End must be on or after start",
        "operatingDays": "Select at least one day", "firstSegmentFarePct": "Enter a whole percentage 0–100 (segment 2 gets the rest)",
    }
    assert err() == {"secondFlightNumber": "BS902 has no active schedule"}
    create(master, flightNumber="BS902", legs=[LEG | {"origin": "CXB", "destination": "DAC", "departureTime": "09:00", "arrivalTime": "09:50"}])
    assert err() == {"secondFlightNumber": "BS902 departs CXB, but BS901 arrives at CGP"}
    create(master, flightNumber="BS903", legs=[ONWARD | {"departureTime": "08:00", "arrivalTime": "08:40"}], aircraftRegistration="S2-AGT")
    assert err(secondFlightNumber="BS903") == {"secondFlightNumber": "Only 10 min at CGP; minimum connection time is 30 min"}
    create(master, flightNumber="BS904", legs=[ONWARD], operatingDays=[1], aircraftRegistration="S2-AGG")
    assert err(secondFlightNumber="BS904") == {"operatingDays": "BS904 doesn’t operate on 4 of the connection dates (first: 2026-10-07)"}
    create(master, flightNumber="BS905", legs=[ONWARD | {"destination": "DAC", "arrivalTime": "09:50"}], aircraftRegistration="S2-AGP")
    assert err(secondFlightNumber="BS905") == {"secondFlightNumber": "The connection would return to DAC"}


def test_overnight_connection_and_preview(master):
    create(master)
    create(master, flightNumber="BS906", legs=[ONWARD | {"departureTime": "06:00", "arrivalTime": "06:40"}], startDate="2026-10-05", endDate="2026-10-19", operatingDays=[1, 2, 3, 4, 5, 6, 7], aircraftRegistration="S2-AGT")
    p = master.post(f"{API}/connecting-flights/preview", json=CONNECTION | {"secondFlightNumber": "BS906"}).json()
    assert p["errors"] == {} and (p["derived"]["transitMinutes"], p["derived"]["overnight"]) == (22 * 60 + 10, True)
    # The preview never saves.
    assert master.get(f"{API}/connecting-flights").json()["total"] == 0


def test_timetable_and_publications(master):
    create(master)
    via = [LEG | {"departureTime": "10:00", "arrivalTime": "10:50"}, ONWARD | {"departureTime": "11:30", "arrivalTime": "12:10"}]
    create(master, flightNumber="BS911", legs=via)
    create(master, flightNumber="BS921", legs=[LEG | {"departureTime": "15:00", "arrivalTime": "15:50"}], published=False)
    t = master.get(f"{API}/timetable", params={"from": "2026-10-01", "to": "2026-10-31"}).json()
    assert [(r["origin"], r["destination"], [(e["flightNumber"], e["via"]) for e in r["entries"]]) for r in t["routes"]] == [
        ("CGP", "CXB", [("BS911", [])]), ("DAC", "CGP", [("BS901", []), ("BS911", [])]), ("DAC", "CXB", [("BS911", ["CGP"])]),
    ]
    e = t["routes"][1]["entries"][0]
    assert (e["startDate"], e["endDate"], e["operatingDays"], e["aircraftType"], e["operatedBy"]) == ("2026-10-05", "2026-10-18", [1, 3, 5], "Boeing 737-800", "BS")
    assert (t["unpublishedSchedules"], t["latestPublication"], t["changedSincePublication"]) == (1, None, False)
    assert master.get(f"{API}/timetable", params={"from": "2026-10-01", "to": "2026-10-31", "origin": "DAC", "type": "domestic"}).json()["routes"][0]["destination"] == "CGP"

    r = master.post(f"{API}/timetable/publications", json={"from": "2026-10-01", "to": "2026-10-31", "note": "Winter"})
    assert r.status_code == 201, r.json()
    pub = r.json()
    assert (pub["id"], pub["from"], pub["routeCount"], pub["entryCount"], pub["publishedBy"]) == (1, "2026-10-01", 3, 4, "Admin User")
    again = master.post(f"{API}/timetable/publications", json={"from": "2026-10-01", "to": "2026-10-31", "note": ""})
    assert (again.status_code, again.json()["message"]) == (409, "Version 1 already publishes this exact timetable")
    # A schedule change shows as "changed since publication".
    s = master.get(f"{API}/flight-schedules", params={"flightNumber": "BS901"}).json()["items"][0]
    master.put(f"{API}/flight-schedules/{s['id']}", json=SCHEDULE | {"legs": [LEG | {"departureTime": "07:15", "arrivalTime": "08:05"}]})
    t = master.get(f"{API}/timetable", params={"from": "2026-10-01", "to": "2026-10-31"}).json()
    assert t["latestPublication"]["id"] == 1 and t["changedSincePublication"] is True
    assert master.get(f"{API}/timetable/publications").json()[0]["note"] == "Winter"
    assert master.post(f"{API}/timetable/publications", json={"from": "2027-06-01", "to": "2027-06-30"}).json()["errors"] == {"from": "No published schedules operate in this period"}
    assert master.post(f"{API}/timetable/publications", json={"from": "x", "to": "2026-01-01"}).json()["errors"] == {"from": "Start date is required"}
