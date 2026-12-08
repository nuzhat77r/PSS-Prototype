"""Splitting some weekdays off to a new schedule with their own times (fixture `master`; clock 2026-09-24 06:00Z).

BS901 DAC-CGP 07:00-07:50 Mon/Wed/Fri 2026-10-05..18 on S2-AGF. DAC is UTC+6, so 07:00 local is 01:00Z.
"""

from datetime import datetime, timedelta

from app.deps import get_now
from tests.conftest import NOW
from tests.test_master_data import API, logs
from tests.test_network import ONWARD, connect
from tests.test_schedules_flights import LEG, book, create, flights

WED_0930 = [{"departureTime": "09:30", "arrivalTime": "10:20", "arrivalDayOffset": 0}]


def split(client, sid, **body):
    return client.post(f"{API}/flight-schedules/{sid}/split", json={"mode": "days", "days": [3]} | body)


def preview(client, sid, **body):
    r = client.post(f"{API}/flight-schedules/{sid}/split/preview", json={"mode": "days", "days": [3]} | body)
    assert r.status_code == 200
    return r.json()


def test_split_wednesdays_with_new_times(master):
    s = create(master, offerTemplateId=102)
    r = split(master, s["id"], legs=WED_0930)
    assert r.status_code == 200, r.json()
    kept, new = r.json()
    assert (kept["operatingDays"], kept["legs"][0]["departureTime"]) == ([1, 5], "07:00")
    # Everything but the days and times is copied.
    assert (new["operatingDays"], new["legs"][0]["departureTime"], new["legs"][0]["arrivalTime"]) == ([3], "09:30", "10:20")
    for k in ("flightNumber", "aircraftRegistration", "offerTemplateId", "salesOpen", "webCheckin", "startDate", "endDate", "connectionTimeOverrides"):
        assert new[k] == kept[k], k
    # The Wednesday flights moved and were re-timed (09:30 local = 03:30Z); the others didn't change.
    by_id = {f["id"]: f for f in flights(master, flightNumber="BS901")}
    assert by_id["BS901-2026-10-07"]["scheduleId"] == new["id"] and by_id["BS901-2026-10-07"]["legs"][0]["departureTime"] == "09:30"
    assert by_id["BS901-2026-10-05"]["scheduleId"] == kept["id"] and by_id["BS901-2026-10-05"]["legs"][0]["departureTime"] == "07:00"
    with master.session() as db:
        from sqlalchemy import select

        from app.models import DatedFlight
        wed = db.scalar(select(DatedFlight).where(DatedFlight.code == "BS901-2026-10-07"))
        leg = wed.legs[0]
        assert leg.std.replace(tzinfo=None) == datetime(2026, 10, 7, 3, 30)
        # Check-in and boarding follow the new departure: same minutes before STD from DAC's DCS configuration.
        assert (leg.check_in_opens_min, leg.check_in_closes_min) == (master_leg_windows(db, "BS901-2026-10-05"))
    # The offer template is applied to the new schedule's flights by a background job.
    jobs = master.get(f"{API}/background-jobs", params={"scheduleId": new["id"]}).json()
    assert jobs["total"] >= 1


def master_leg_windows(db, code):
    from sqlalchemy import select

    from app.models import DatedFlight
    leg = db.scalar(select(DatedFlight).where(DatedFlight.code == code)).legs[0]
    return leg.check_in_opens_min, leg.check_in_closes_min


def test_bookings_move_with_their_flights_and_are_counted(master):
    s = create(master)
    book(master, "BS901-2026-10-07", 3)
    p = preview(master, s["id"], legs=WED_0930)
    assert p["ok"] and (p["moved"]["flights"], p["moved"]["bookedFlights"], p["moved"]["passengers"]) == (2, 1, 3)
    assert p["kept"]["flights"] == 4 and p["moved"]["firstUpcoming"]["stdUtc"].startswith("2026-10-07T03:30")
    # Preview changes nothing.
    assert {f["legs"][0]["departureTime"] for f in flights(master, flightNumber="BS901")} == {"07:00"}
    r = split(master, s["id"], legs=WED_0930)
    assert r.status_code == 200, r.json()
    wed = next(f for f in flights(master, flightNumber="BS901") if f["id"] == "BS901-2026-10-07")
    assert (wed["booked"], wed["legs"][0]["departureTime"]) == (3, "09:30")


def test_new_times_follow_every_schedule_rule(master):
    s = create(master)
    # Malformed or impossible times: refused, and nothing is split.
    r = split(master, s["id"], legs=[{"departureTime": "9:30", "arrivalTime": "10:20"}])
    assert r.status_code == 400 and "legs.0.departureTime" in r.json()["errors"]
    r = split(master, s["id"], legs=[{"departureTime": "11:00", "arrivalTime": "10:00", "arrivalDayOffset": 0}])
    assert r.status_code == 400 and r.json()["errors"]["legs.0.arrivalTime"].startswith("Arrival must be after departure")
    assert split(master, s["id"], legs=[]).json()["errors"] == {"legs": "Give times for all 1 leg(s)"}
    assert master.get(f"{API}/flight-schedules/{s['id']}").json()["operatingDays"] == [1, 3, 5]


def test_new_times_on_a_busy_aircraft_are_a_warning(master):
    s = create(master)
    # The aircraft is busy at the new time on Wednesdays: only a warning, in the preview and on the split.
    create(master, flightNumber="BS950", aircraftRegistration="S2-AGF", operatingDays=[3], legs=[LEG | {"departureTime": "09:45", "arrivalTime": "10:35"}])
    msg = "Aircraft S2-AGF is also flying BS950 at 09:45–10:35 on 2026-10-07 and 1 more date (the flights overlap)"
    p = preview(master, s["id"], legs=WED_0930)
    assert (p["ok"], p["errors"], p["warnings"], p["moved"]["flights"]) == (True, {}, [msg], 2)
    # Times unchanged (a plain split): nothing new to warn about.
    assert preview(master, s["id"])["warnings"] == []
    r = split(master, s["id"], legs=WED_0930)
    assert r.status_code == 200, r.json()
    kept, new = r.json()
    assert (kept["warnings"], new["warnings"], new["legs"][0]["departureTime"]) == ([], [msg], "09:30")
    assert logs(master, "flight-schedule", new["id"])[0]["details"] == f"Created by splitting schedule #{s['id']} moving Wed with new times DAC-CGP 09:30-10:20. Warning: {msg}"


def test_flown_dates_keep_their_times_and_date_retimes_are_cleared(master):
    s = create(master)
    # A Wednesday with its own times, and the clock moved past the first Wednesday.
    r = master.patch(f"{API}/dated-flights/BS901-2026-10-14", json={"legTimes": [{"departureTime": "08:00", "arrivalTime": "08:50", "arrivalDayOffset": 0}], "remarks": "Slot"})
    assert r.status_code == 200, r.json()
    master.app.dependency_overrides[get_now] = lambda: NOW + timedelta(days=14)  # 2026-10-08 06:00Z
    p = preview(master, s["id"], legs=WED_0930)
    assert (p["moved"]["departedKeptTimes"], p["moved"]["dateRetimesCleared"]) == (1, 1)
    assert split(master, s["id"], legs=WED_0930).status_code == 200
    by_id = {f["id"]: f for f in flights(master, flightNumber="BS901")}
    assert by_id["BS901-2026-10-07"]["legs"][0]["departureTime"] == "07:00"  # flown: as it flew
    assert by_id["BS901-2026-10-14"]["legs"][0]["departureTime"] == "09:30"  # its own 08:00 replaced


def test_date_retimes_can_be_kept(master):
    s = create(master)
    master.patch(f"{API}/dated-flights/BS901-2026-10-14", json={"legTimes": [{"departureTime": "08:00", "arrivalTime": "08:50", "arrivalDayOffset": 0}], "remarks": "Slot"})
    assert split(master, s["id"], legs=WED_0930, keepDateRetimes=True).status_code == 200
    by_id = {f["id"]: f for f in flights(master, flightNumber="BS901")}
    assert (by_id["BS901-2026-10-07"]["legs"][0]["departureTime"], by_id["BS901-2026-10-14"]["legs"][0]["departureTime"]) == ("09:30", "08:00")


def test_preview_shows_connections_the_new_times_break(master):
    s = create(master)
    create(master, flightNumber="BS902", aircraftRegistration="S2-AGT", legs=[ONWARD])  # leaves CGP 70 min after BS901 lands
    assert connect(master).status_code == 201
    p = preview(master, s["id"], legs=WED_0930)  # Wednesdays now land at 10:20, after BS902 has left
    assert p["ok"], p
    assert len(p["connections"]) == 1
    c = p["connections"][0]
    assert (c["first"], c["second"], c["issuesBefore"]) == ("BS901", "BS902", []) and c["issuesAfter"]
    # Times unchanged: nothing breaks.
    assert preview(master, s["id"])["connections"] == []
