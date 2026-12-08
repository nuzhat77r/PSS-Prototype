"""Schedule rules: renames, extend, UTC block times, one aircraft at a time, aircraft changes that must fit the
bookings, flight-number format, repeated airports, cabinless aircraft and since-deactivated master data.

Fixture `master`; clock frozen at 2026-09-24 06:00Z. BS901 is DAC-CGP 07:00-07:50 Mon/Wed/Fri 2026-10-05..18
on S2-AGF (see tests/test_schedules_flights.py).
"""

from sqlalchemy import select

from app.models import Aircraft, Airport, DatedFlight, FlightSchedule
from tests.test_master_data import API, logs
from tests.test_schedules_flights import LEG, SCHEDULE, book, create, flights

FS = f"{API}/flight-schedules"
SERVER_FIELDS = ("id", "aircraftType", "flightCount", "createdAt", "updatedAt", "updatedBy")


def body(s: dict) -> dict:
    return {k: v for k, v in s.items() if k not in SERVER_FIELDS}


def post(client, **changes):
    return client.post(FS, json=SCHEDULE | changes)


def codes(client, number: str) -> list[str]:
    return [f["id"] for f in flights(client, flightNumber=number)]


def set_status(client, model, key, value: str, status: str) -> None:
    with client.session() as db:
        db.scalar(select(model).where(key == value)).status = status
        db.commit()


# ---------- 1. renaming the flight number ----------


def test_rename_recomputes_codes_and_frees_the_old_number(master):
    s = create(master)
    r = master.put(f"{FS}/{s['id']}", json=body(s) | {"flightNumber": "BS902"})
    assert r.status_code == 200, r.json()
    assert codes(master, "BS902")[:2] == ["BS902-2026-10-05", "BS902-2026-10-07"] and codes(master, "BS901") == []
    # The old number can be used again on the same dates (this was a 500: duplicate dated-flight code).
    assert create(master, aircraftRegistration="S2-AGT")["flightCount"] == 6


def test_codes_that_collide_with_another_schedules_flights_are_refused(master):
    s = create(master)
    with master.session() as db:  # e.g. a flight left with a stale code by an earlier rename
        db.scalar(select(FlightSchedule).where(FlightSchedule.id == s["id"])).flight_number = "BS902"
        db.scalar(select(DatedFlight).where(DatedFlight.code == "BS901-2026-10-07")).flight_number = "BS902"
        db.commit()
    r = post(master, aircraftRegistration="S2-AGT", startDate="2026-10-07", endDate="2026-10-07", operatingDays=[3])
    assert (r.status_code, r.json()["errors"]) == (409, {"flightNumber": f"Dated flight BS901-2026-10-07 already exists on schedule #{s['id']}"})


def test_rename_is_refused_for_booked_or_held_flights(master):
    s = create(master)
    book(master, "BS901-2026-10-09", 2)
    r = master.put(f"{FS}/{s['id']}", json=body(s) | {"flightNumber": "BS902"})
    assert r.status_code == 409 and r.json()["message"].startswith("BS901 2026-10-09 flight has bookings; ")
    assert codes(master, "BS901")[2] == "BS901-2026-10-09"

    other = create(master, flightNumber="BS903", aircraftRegistration="S2-AGT")
    held = master.post(f"{API}/holds", json={"channel": "WEB", "segments": [{"flightId": "BS903-2026-10-12", "rbd": "M", "cabinCode": "Y", "seats": 1}]})
    assert held.status_code == 201, held.json()
    r = master.put(f"{FS}/{other['id']}", json=body(other) | {"flightNumber": "BS904"})
    assert r.status_code == 409 and r.json()["message"].startswith("BS903 2026-10-12 flight has seats on hold; ")
    master.delete(f"{API}/holds/{held.json()['id']}")
    assert master.put(f"{FS}/{other['id']}", json=body(other) | {"flightNumber": "BS904"}).status_code == 200


# ---------- 2. extend ----------


def test_extend_validates_days_and_keeps_them(master):
    s = create(master)
    url = f"{FS}/{s['id']}/extend"
    r = master.post(url, json={"endDate": "2026-10-25", "operatingDays": [2, 9]})
    assert (r.status_code, r.json()["errors"]) == (400, {"operatingDays": "Operating days are 1 (Mon) to 7 (Sun)"})
    r = master.post(url, json={"endDate": "2026-10-25", "operatingDays": [1, 3]})
    assert (r.status_code, r.json()["errors"]) == (400, {"operatingDays": "Extend keeps the schedule's days (Mon Wed Fri). To fly different days from a date, extend first and then split by days."})
    # A plain validation error from the schedule's checks is 400, not 409.
    with master.session() as db:
        db.scalar(select(FlightSchedule)).comment = {"general": "x" * 1001}
        db.commit()
    r = master.post(url, json={"endDate": "2026-10-25", "operatingDays": [1, 3, 5]})
    assert (r.status_code, r.json()["errors"]) == (400, {"comment.general": "Max 1000 characters"})
    with master.session() as db:
        db.scalar(select(FlightSchedule)).comment = {"general": ""}
        db.commit()
    # The frontend modal sends the current days (in any order); leaving them out keeps them too.
    r = master.post(url, json={"endDate": "2026-10-21", "operatingDays": [5, 1, 3]})
    assert (r.status_code, r.json()["operatingDays"], r.json()["flightCount"]) == (200, [1, 3, 5], 8)
    assert master.post(url, json={"endDate": "2026-10-23"}).json()["flightCount"] == 9


def test_extend_into_another_schedule_is_a_conflict(master):
    s = create(master)
    create(master, startDate="2026-10-19", endDate="2026-10-31")
    r = master.post(f"{FS}/{s['id']}/extend", json={"endDate": "2026-10-25", "operatingDays": [1, 3, 5]})
    assert (r.status_code, r.json()["errors"]) == (409, {"flightNumber": "BS901 already operates on some of these days (2026-10-19 → 2026-10-31, Mon Wed Fri)"})


# ---------- 3. block time in UTC ----------


def test_block_time_is_checked_in_utc(master):
    # AUH (UTC+4) 23:00 → DAC (UTC+6) 00:30 +1 lands at 18:30Z, before it leaves at 19:00Z.
    auh = LEG | {"origin": "AUH", "destination": "DAC", "departureTime": "23:00", "arrivalTime": "00:30", "arrivalDayOffset": 1}
    assert post(master, legs=[auh]).json()["errors"] == {"legs.0.arrivalTime": "Arrival must be after departure (set +1 day for overnight legs)"}
    assert create(master, flightNumber="BS911", legs=[auh | {"arrivalTime": "05:30"}])["flightCount"] == 6
    # Westbound DAC (UTC+6) 10:00 → CCU (UTC+5:30) 09:50 the same day is a 20-minute block.
    assert create(master, flightNumber="BS912", legs=[LEG | {"destination": "CCU", "departureTime": "10:00", "arrivalTime": "09:50"}])["flightCount"] == 6
    # DAC 01:00 (19:00Z the day before) → LHR (UTC+1 in summer) 16:30 is 20 h 30 min, though 15 h 30 min by the clocks.
    lhr = LEG | {"destination": "LHR", "departureTime": "01:00", "arrivalTime": "16:30"}
    assert post(master, flightNumber="BS913", aircraftRegistration="S2-AGK", legs=[lhr]).json()["errors"] == {"legs.0.arrivalTime": "Block time over 20 hours; check the times"}
    assert create(master, flightNumber="BS913", aircraftRegistration="S2-AGK", legs=[lhr | {"arrivalTime": "15:30"}])["flightCount"] == 6


# ---------- 4. one aircraft, one flight at a time ----------

RETURN = LEG | {"origin": "CGP", "destination": "DAC"}


TURN = "less than 30 min between landing and the next departure"


def test_aircraft_already_flying_another_flight_is_a_warning_not_an_error(master):
    first = create(master)
    assert first["warnings"] == []
    r = post(master, flightNumber="BS902", legs=[RETURN | {"departureTime": "08:10", "arrivalTime": "09:00"}])
    assert (r.status_code, r.json()["warnings"]) == (201, [f"Aircraft S2-AGF is also flying BS901 at 07:00–07:50 on 2026-10-05 and 5 more dates ({TURN})"])
    # Saved, flights generated, and the warning traceable in the activity log.
    assert r.json()["flightCount"] == 6
    assert logs(master, "flight-schedule", r.json()["id"])[0]["details"] == f"Warning: {r.json()['warnings'][0]}"
    # Warnings are only on the save's response, not on get or list.
    assert master.get(f"{FS}/{r.json()['id']}").json()["warnings"] == []
    assert {tuple(s["warnings"]) for s in master.get(FS).json()["items"]} == {()}
    # 30 minutes on the ground (after BS902 lands at 09:00) is enough; so are other days, or another aircraft.
    assert post(master, flightNumber="BS903", legs=[LEG | {"departureTime": "09:30", "arrivalTime": "10:20"}]).json()["warnings"] == []
    assert post(master, flightNumber="BS904", legs=[RETURN], operatingDays=[2, 4]).json()["warnings"] == []
    assert post(master, flightNumber="BS905", aircraftRegistration="S2-AGT").json()["warnings"] == []
    # An inactive schedule doesn't hold the aircraft; reactivating it warns about both flights it clashes with.
    master.patch(f"{FS}/{first['id']}/flags", json={"flag": "status", "value": False, "remarks": "Stop"})
    assert post(master, flightNumber="BS906", legs=[LEG | {"departureTime": "06:30", "arrivalTime": "07:20"}]).json()["warnings"] == []
    r = master.patch(f"{FS}/{first['id']}/flags", json={"flag": "status", "value": True, "remarks": "Back"})
    warnings = [
        "Aircraft S2-AGF is also flying BS906 at 06:30–07:20 on 2026-10-05 and 5 more dates (the flights overlap)",
        f"Aircraft S2-AGF is also flying BS902 at 08:10–09:00 on 2026-10-05 and 5 more dates ({TURN})",
    ]
    assert (r.status_code, r.json()["status"], r.json()["warnings"]) == (200, "active", warnings)
    assert logs(master, "flight-schedule", first["id"])[0]["details"] == f"Flight: Inactive → Active. Remarks: Back. Warning: {'; '.join(warnings)}"


def test_update_with_a_busy_aircraft_warns_and_logs(master):
    create(master)
    s = create(master, flightNumber="BS902", legs=[RETURN | {"departureTime": "09:00", "arrivalTime": "09:50"}])
    assert s["warnings"] == []
    r = master.put(f"{FS}/{s['id']}", json=body(s) | {"legs": [RETURN | {"departureTime": "07:30", "arrivalTime": "08:20"}]})
    msg = "Aircraft S2-AGF is also flying BS901 at 07:00–07:50 on 2026-10-05 and 5 more dates (the flights overlap)"
    assert (r.status_code, r.json()["warnings"]) == (200, [msg])
    entries = [e["details"] for e in logs(master, "flight-schedule", s["id"])]
    assert entries[:2] == ["Legs: CGP-DAC 09:00-09:50 → CGP-DAC 07:30-08:20", f"Warning: {msg}"]
    # Saving again without changes still warns, but writes nothing to the history.
    again = master.put(f"{FS}/{s['id']}", json=body(r.json()))
    assert again.json()["warnings"] == [msg] and len(logs(master, "flight-schedule", s["id"])) == len(entries)
    # Moving it to another aircraft clears the warning.
    assert master.put(f"{FS}/{s['id']}", json=body(r.json()) | {"aircraftRegistration": "S2-AGT"}).json()["warnings"] == []


def test_extend_warns_about_the_added_dates_only(master):
    s = create(master)
    other = create(master, flightNumber="BS950", startDate="2026-10-19", endDate="2026-10-31")
    assert other["warnings"] == []
    r = master.post(f"{FS}/{s['id']}/extend", json={"endDate": "2026-10-25", "operatingDays": [1, 3, 5]})
    msg = "Aircraft S2-AGF is also flying BS950 at 07:00–07:50 on 2026-10-19 and 2 more dates (the flights overlap)"
    assert (r.status_code, r.json()["flightCount"], r.json()["warnings"]) == (200, 9, [msg])
    assert logs(master, "flight-schedule", s["id"])[0]["details"] == f"Extended to 2026-10-25 (Mon Wed Fri): +3 flights. Warning: {msg}"


def test_warnings_list_at_most_five_flights(master):
    one_day = {"startDate": "2026-10-05", "endDate": "2026-10-05", "operatingDays": [1]}
    for n in range(7):
        create(master, flightNumber=f"BS91{n}", **one_day)
    w = create(master, flightNumber="BS920", **one_day)["warnings"]
    assert len(w) == 6 and w[0] == "Aircraft S2-AGF is also flying BS910 at 07:00–07:50 on 2026-10-05 (the flights overlap)"
    assert w[-1] == "…and 2 more clashing flights on S2-AGF"


def test_per_date_swaps_count_for_the_aircraft_they_fly(master):
    create(master)
    r = master.patch(f"{API}/dated-flights/BS901-2026-10-05", json={"aircraftRegistration": "S2-AGT", "remarks": "Swap"})
    assert r.status_code == 200, r.json()
    # On 10-05 S2-AGT flies BS901 and S2-AGF is free.
    one_day = {"startDate": "2026-10-05", "endDate": "2026-10-05", "operatingDays": [1]}
    r = post(master, flightNumber="BS902", aircraftRegistration="S2-AGT", **one_day)
    assert (r.status_code, r.json()["warnings"]) == (201, ["Aircraft S2-AGT is also flying BS901 at 07:00–07:50 on 2026-10-05 (the flights overlap)"])
    assert post(master, flightNumber="BS903", aircraftRegistration="S2-AGF", **one_day).json()["warnings"] == []


def test_overnight_flights_clash_with_the_next_days_flights(master):
    # DAC 22:00 → AUH 01:30 +1 (21:30Z the day before) holds S2-AGF until 21:30Z on the next local morning.
    create(master, legs=[LEG | {"destination": "AUH", "departureTime": "22:00", "arrivalTime": "01:30", "arrivalDayOffset": 1}])
    # A Tuesday 03:30 Dhaka departure is 21:30Z on Monday, when the aircraft is only just landing.
    r = post(master, flightNumber="BS902", legs=[LEG | {"departureTime": "03:30", "arrivalTime": "04:20"}], operatingDays=[2])
    assert (r.status_code, r.json()["warnings"]) == (201, [f"Aircraft S2-AGF is also flying BS901 at 22:00–01:30 on 2026-10-05 and 1 more date ({TURN})"])


# ---------- 5. changing the schedule's aircraft must fit the bookings ----------


def test_schedule_aircraft_change_must_fit_bookings(master):
    s = create(master)
    book(master, "BS901-2026-10-09", 158)
    r = master.put(f"{FS}/{s['id']}", json=body(s) | {"aircraftRegistration": "S2-AGE"})
    assert r.status_code == 409
    assert r.json()["message"] == "S2-AGE doesn’t fit current bookings on BS901 2026-10-09: Y 158 booked / 70 seats. Swap that date to another aircraft or transfer passengers first."
    assert next(f for f in flights(master, flightNumber="BS901") if f["id"] == "BS901-2026-10-09")["aircraftRegistration"] == "S2-AGF"
    # A date with its own swap keeps it, so it doesn't stop the change.
    assert master.patch(f"{API}/dated-flights/BS901-2026-10-09", json={"aircraftRegistration": "S2-AGG", "remarks": "Swap"}).status_code == 200
    r = master.put(f"{FS}/{s['id']}", json=body(s) | {"aircraftRegistration": "S2-AGE"})
    assert r.status_code == 200, r.json()
    tails = {f["id"]: (f["aircraftRegistration"], f["available"]) for f in flights(master, flightNumber="BS901")}
    assert tails["BS901-2026-10-09"] == ("S2-AGG", 42) and tails["BS901-2026-10-05"] == ("S2-AGE", 70)


# ---------- 6. flight-number format ----------


def test_flight_number_format_and_leading_zeros(master):
    bad = "Flight number must be an airline code + number, e.g. BS101"
    for number in ("12901", "BSX901", "BS12345", "B-901", "BS"):
        assert post(master, flightNumber=number).json()["errors"] == {"flightNumber": bad}, number
    s = create(master, flightNumber="bs 0901")
    assert s["flightNumber"] == "BS901" and codes(master, "BS901")[0] == "BS901-2026-10-05"
    r = post(master, flightNumber="BS0901", aircraftRegistration="S2-AGT")
    assert (r.status_code, r.json()["errors"]) == (409, {"flightNumber": "BS901 already operates on some of these days (2026-10-05 → 2026-10-18, Mon Wed Fri)"})
    # A designator with a digit, and a suffix letter, are fine.
    assert create(master, flightNumber="9W012A", aircraftRegistration="S2-AGT")["flightNumber"] == "9W12A"
    # A number stored with leading zeros before this rule still counts.
    with master.session() as db:
        db.scalar(select(FlightSchedule).where(FlightSchedule.id == s["id"])).flight_number = "BS0901"
        db.commit()
    assert post(master, aircraftRegistration="S2-AGP").status_code == 409


# ---------- 7. repeated airports ----------


def test_route_cannot_visit_an_airport_twice(master):
    legs = [LEG, RETURN | {"departureTime": "08:30", "arrivalTime": "09:20"}, LEG | {"departureTime": "10:00", "arrivalTime": "10:50"}]
    r = post(master, legs=legs)
    assert (r.status_code, r.json()["errors"]) == (400, {
        "legs.1.destination": "DAC is already on this route; a flight can’t call at an airport twice",
        "legs.2.destination": "CGP is already on this route; a flight can’t call at an airport twice",
    })


# ---------- 8. aircraft without a cabin layout ----------


def test_aircraft_without_cabins_is_refused(master):
    r = post(master, aircraftRegistration="S2-AGV")
    assert (r.status_code, r.json()["errors"]) == (400, {"aircraftRegistration": "S2-AGV has no cabin layout; set its cabins in Aircraft Configuration"})


# ---------- 9. master data deactivated since it was chosen ----------


def test_deactivated_aircraft_and_airports_dont_block_unrelated_edits(master):
    s = create(master)
    set_status(master, Aircraft, Aircraft.registration, "S2-AGF", "inactive")
    set_status(master, Airport, Airport.iata_code, "CGP", "inactive")
    r = master.put(f"{FS}/{s['id']}", json=body(s) | {"salesOpen": False})
    assert r.status_code == 200, r.json()
    # New choices must be active.
    assert master.put(f"{FS}/{s['id']}", json=body(s) | {"aircraftRegistration": "S2-AGL"}).json()["errors"] == {"aircraftRegistration": "S2-AGL is deactivated"}
    r = master.put(f"{FS}/{s['id']}", json=body(s) | {"legs": [LEG, RETURN | {"destination": "DXB", "departureTime": "08:30", "arrivalTime": "11:00"}]})
    assert r.json()["errors"] == {"legs.1.destination": "DXB is deactivated"}
    assert post(master, flightNumber="BS902", aircraftRegistration="S2-AGT", legs=[RETURN]).json()["errors"] == {"legs.0.origin": "CGP is deactivated"}
    # Reactivating the schedule chooses its aircraft and airports again.
    master.patch(f"{FS}/{s['id']}/flags", json={"flag": "status", "value": False, "remarks": "Stop"})
    r = master.patch(f"{FS}/{s['id']}/flags", json={"flag": "status", "value": True, "remarks": "Back"})
    assert (r.status_code, r.json()["errors"]) == (400, {"aircraftRegistration": "S2-AGF is deactivated", "legs.0.destination": "CGP is deactivated"})
    assert master.get(f"{FS}/{s['id']}").json()["status"] == "inactive"
