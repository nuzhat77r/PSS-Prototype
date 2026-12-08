"""Next-day departures (fixture `master`; clock 2026-09-24 06:00Z).

BS141 DAC-CXB 21:00-22:05 daily 2026-11-02 (Mon) .. 2026-11-15 on S2-AGF. Splitting Mondays off to 01:00 (+1) keeps
each Monday flight's date and code but departs it on Tuesday, the day Tuesday's own 21:00 BS141 also operates: a
warning, not a refusal. DAC is UTC+6, so Tuesday 01:00 local is Monday 19:00Z.
"""

from datetime import date, datetime

from sqlalchemy import select

from app.flights.timing import chain_timings
from app.models import DatedFlight
from tests.test_master_data import API, logs
from tests.test_schedules_flights import SCHEDULE, create, flights

FS = f"{API}/flight-schedules"
LEG = {"origin": "DAC", "destination": "CXB", "departureTime": "21:00", "arrivalTime": "22:05", "arrivalDayOffset": 0, "departureTerminal": "", "arrivalTerminal": ""}
DAILY = {"flightNumber": "BS141", "startDate": "2026-11-02", "endDate": "2026-11-15", "operatingDays": [1, 2, 3, 4, 5, 6, 7], "legs": [LEG]}
MON_0100 = [{"departureTime": "01:00", "arrivalTime": "02:05", "arrivalDayOffset": 0, "departureDayOffset": 1}]
WARNING = "BS141 of 2026-11-02 now departs DAC on Tue 2026-11-03 at 01:00, the same day as BS141 of 2026-11-03 (21:00) and 1 more date"
SERVER_FIELDS = ("id", "aircraftType", "flightCount", "createdAt", "updatedAt", "updatedBy", "warnings")


def body(s: dict) -> dict:
    return {k: v for k, v in s.items() if k not in SERVER_FIELDS}


def leg(db, code: str, i: int = 0):
    return db.scalar(select(DatedFlight).where(DatedFlight.code == code)).legs[i]


def test_chain_timings_with_a_next_day_departure():
    legs = [
        {"departureTime": "01:00", "arrivalTime": "02:05", "arrivalDayOffset": 0, "departureDayOffset": 1},
        {"departureTime": "01:30", "arrivalTime": "03:00", "arrivalDayOffset": 0},  # after midnight again: day 2
    ]
    t = chain_timings(legs)
    assert [(x.departure_day, x.departure_min, x.arrival_day, x.arrival_min) for x in t] == [(1, 60, 1, 125), (2, 90, 2, 180)]
    # Without the offset (and without it as a key): the flight date itself.
    assert chain_timings([legs[0] | {"departureDayOffset": 0}])[0].departure_day == 0
    assert chain_timings([{k: v for k, v in legs[0].items() if k != "departureDayOffset"}])[0].departure_day == 0


def test_split_monday_to_next_day_warns_but_splits(master):
    s = create(master, **DAILY)
    p = master.post(f"{FS}/{s['id']}/split/preview", json={"mode": "days", "days": [1], "legs": MON_0100}).json()
    assert (p["ok"], p["errors"], p["warnings"]) == (True, {}, [WARNING])
    first = p["moved"]["firstUpcoming"]
    assert (first["code"], first["date"], first["departureDate"], first["stdUtc"]) == ("BS141-2026-11-02", "2026-11-02", "2026-11-03", "2026-11-02T19:00:00Z")

    r = master.post(f"{FS}/{s['id']}/split", json={"mode": "days", "days": [1], "legs": MON_0100})
    assert r.status_code == 200, r.json()
    kept, new = r.json()
    assert (kept["warnings"], new["warnings"]) == ([], [WARNING])
    assert new["legs"][0]["departureDayOffset"] == 1 and "departureDayOffset" not in kept["legs"][0]
    assert logs(master, "flight-schedule", new["id"])[0]["details"].endswith(f"with new times DAC-CXB 01:00 (+1)-02:05. Warning: {WARNING}")
    # The Monday flight keeps its date and code; it departs Tuesday 01:00 in Dhaka (Monday 19:00Z).
    by_id = {f["id"]: f for f in flights(master, flightNumber="BS141", **{"from": "2026-11-01", "to": "2026-11-30"})}
    mon = by_id["BS141-2026-11-02"]
    assert (mon["scheduleId"], mon["date"], mon["legs"][0]["departureTime"], mon["legs"][0]["departureDayOffset"]) == (new["id"], "2026-11-02", "01:00", 1)
    with master.session() as db:
        m, tue = leg(db, "BS141-2026-11-02"), leg(db, "BS141-2026-11-03")
        assert m.std.replace(tzinfo=None) == datetime(2026, 11, 2, 19, 0) and m.sta.replace(tzinfo=None) == datetime(2026, 11, 2, 20, 5)
        assert m.flight_date == date(2026, 11, 3)  # the local departure date: DCS and the departure lists show it on Tuesday
        assert tue.std.replace(tzinfo=None) == datetime(2026, 11, 3, 15, 0) and tue.flight_date == date(2026, 11, 3)
        # Check-in and boarding follow the new departure (same minutes before STD as DAC's DCS configuration).
        assert (m.check_in_opens_min, m.check_in_closes_min, m.boarding_starts_min) == (tue.check_in_opens_min, tue.check_in_closes_min, tue.boarding_starts_min)


def test_same_flight_number_on_overlapping_days_is_still_refused(master):
    create(master, **DAILY)
    r = master.post(FS, json=SCHEDULE | {
        "flightNumber": "BS141", "aircraftRegistration": "S2-AGT", "startDate": "2026-11-09", "endDate": "2026-11-20", "operatingDays": [2],
        "legs": [LEG | {"departureTime": "06:00", "arrivalTime": "07:05"}], "status": "active", "salesOpen": True, "webCheckin": True, "published": True,
    })
    assert r.status_code == 409 and r.json()["errors"]["flightNumber"].startswith("BS141 already operates on some of these days")


def test_editor_round_trip_keeps_the_offset_and_warns_on_create(master):
    create(master, **DAILY | {"operatingDays": [2, 3, 4, 5, 6, 7]})
    r = master.post(FS, json=SCHEDULE | DAILY | {"operatingDays": [1], "aircraftRegistration": "S2-AGT", "legs": [LEG | {"departureTime": "01:00", "arrivalTime": "02:05", "departureDayOffset": 1}]})
    assert r.status_code == 201, r.json()
    s = r.json()
    assert s["warnings"] == [WARNING] and s["legs"][0]["departureDayOffset"] == 1
    assert logs(master, "flight-schedule", s["id"])[0]["details"].endswith(f"Warning: {WARNING}")
    # Saved again unchanged (as the editor sends it): the offset stays.
    r = master.put(f"{FS}/{s['id']}", json=body(s))
    assert r.status_code == 200 and r.json()["legs"][0]["departureDayOffset"] == 1
    assert master.get(f"{FS}/{s['id']}").json()["legs"][0]["departureDayOffset"] == 1
    # Back to the same day: the key goes, and the Monday flight departs Monday again.
    r = master.put(f"{FS}/{s['id']}", json=body(s) | {"legs": [LEG | {"departureTime": "01:00", "arrivalTime": "02:05", "departureDayOffset": 0}]})
    assert r.status_code == 200 and "departureDayOffset" not in r.json()["legs"][0] and r.json()["warnings"] == []
    with master.session() as db:
        assert leg(db, "BS141-2026-11-02").flight_date == date(2026, 11, 2)


def test_offset_only_on_the_first_leg_and_only_one_day(master):
    legs = [
        {"origin": "DAC", "destination": "CGP", "departureTime": "07:00", "arrivalTime": "07:50", "arrivalDayOffset": 0},
        {"origin": "CGP", "destination": "CXB", "departureTime": "08:30", "arrivalTime": "09:10", "arrivalDayOffset": 0, "departureDayOffset": 1},
    ]
    r = master.post(FS, json=SCHEDULE | {"legs": legs})
    assert r.status_code == 400 and r.json()["errors"] == {"legs.1.departureDayOffset": "Only the first leg can depart the next day; later legs follow the previous arrival"}
    r = master.post(FS, json=SCHEDULE | {"legs": [legs[0] | {"departureDayOffset": 2}]})
    assert r.status_code == 400 and r.json()["errors"] == {"legs.0.departureDayOffset": "Departure day: same day (0) or next day (+1)"}
    # Split refuses it on a later leg too.
    s = create(master, flightNumber="BS777", legs=[{k: v for k, v in legs[1].items() if k != "departureDayOffset"} | {"origin": "DAC", "destination": "CGP"}])
    r = master.post(f"{FS}/{s['id']}/split", json={"mode": "days", "days": [3], "legs": [{"departureTime": "08:30", "arrivalTime": "09:10", "departureDayOffset": 3}]})
    assert r.status_code == 400 and "legs.0.departureDayOffset" in r.json()["errors"]


def test_aircraft_clash_uses_the_next_day_time(master):
    # BS141 Mondays at 01:00 (+1) = Tuesday 01:00. BS300 Tuesdays 01:30 on the same aircraft clashes with it,
    # BS301 Mondays 01:30 doesn't (that's a day earlier).
    create(master, flightNumber="BS300", operatingDays=[2], startDate="2026-11-02", endDate="2026-11-15", legs=[LEG | {"departureTime": "01:30", "arrivalTime": "02:35"}])
    create(master, flightNumber="BS301", operatingDays=[1], startDate="2026-11-02", endDate="2026-11-15", legs=[LEG | {"departureTime": "01:30", "arrivalTime": "02:35"}])
    s = create(master, **DAILY | {"operatingDays": [1], "legs": [LEG | {"departureTime": "01:00", "arrivalTime": "02:05", "departureDayOffset": 1}]})
    assert s["warnings"] == ["Aircraft S2-AGF is also flying BS300 at 01:30–02:35 on 2026-11-03 and 1 more date (the flights overlap)"]


def test_per_date_retime_to_the_next_day(master):
    create(master, **DAILY)
    r = master.patch(f"{API}/dated-flights/BS141-2026-11-02", json={"legTimes": [{"departureTime": "01:00", "arrivalTime": "02:05", "departureDayOffset": 1}], "remarks": "Delay"})
    assert r.status_code == 200, r.json()
    assert r.json()["legs"][0]["departureDayOffset"] == 1
    with master.session() as db:
        assert leg(db, "BS141-2026-11-02").std.replace(tzinfo=None) == datetime(2026, 11, 2, 19, 0)
    r = master.patch(f"{API}/dated-flights/BS141-2026-11-03", json={"legTimes": [{"departureTime": "01:00", "arrivalTime": "02:05", "departureDayOffset": 2}], "remarks": "Delay"})
    assert r.status_code == 400 and "legTimes.0" in r.json()["errors"]
