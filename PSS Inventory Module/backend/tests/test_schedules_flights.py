"""Flight schedules and the dated flights they generate (fixture `master`; clock frozen at 2026-09-24 06:00Z)."""

from datetime import date
from decimal import Decimal
from types import SimpleNamespace

from sqlalchemy import func, select

from app.flights.timing import to_utc, utc_offset_hours
from app.models import Booking, DatedFlight, Flight, Passenger
from tests.conftest import NOW
from tests.test_master_data import API, logs

LEG = {"origin": "DAC", "destination": "CGP", "departureTime": "07:00", "arrivalTime": "07:50", "arrivalDayOffset": 0, "departureTerminal": "T1", "arrivalTerminal": ""}
SCHEDULE = {
    "flightNumber": "bs 901", "aircraftRegistration": "S2-AGF", "startDate": "2026-10-05", "endDate": "2026-10-18", "operatingDays": [1, 3, 5],
    "legs": [LEG], "status": "active", "salesOpen": True, "webCheckin": True, "published": True,
}


def create(client, **overrides) -> dict:
    """Creates a schedule (S2-AGF unless `aircraftRegistration` is given). An aircraft already flying another flight
    at the same time doesn't refuse it (it's a warning), so tests that need separate aircraft name them."""
    r = client.post(f"{API}/flight-schedules", json=SCHEDULE | overrides)
    assert r.status_code == 201, r.json()
    return r.json()


def flights(client, **params) -> list[dict]:
    q = {"from": "2026-10-01", "to": "2026-10-31", "pageSize": 1000} | params
    return client.get(f"{API}/dated-flights", params=q).json()["items"]


def book(client, code: str, seats: int, cabin: str = "Y", *, pnr: str = "TEST01", ticketed: bool = True, rbd: str | None = None) -> None:
    """Adds one booking of `seats` adults on the dated flight's first leg."""
    with client.session() as db:
        leg = db.scalar(select(Flight).join(DatedFlight, DatedFlight.id == Flight.dated_flight_id).where(DatedFlight.code == code, Flight.leg_index == 0))
        n = (db.scalar(select(func.max(Booking.id))) or 0) + 1
        db.add(Booking(id=n, pnr=pnr, channel="WEB", created_at=NOW.replace(day=1), currency="BDT"))
        for i in range(seats):
            db.add(Passenger(booking_id=n, flight_id=leg.id, name=f"TEST/PAX{i}", pax_type="ADT", cabin_code=cabin, rbd=rbd or cabin, fare_amount=Decimal(5000), ticket_number=f"77{n:04d}{i:05d}" if ticketed else None, ticketed_at=NOW.replace(day=2) if ticketed else None))
        db.commit()


# ---------- schedules ----------


def test_create_generates_dated_flights(master):
    s = create(master)
    assert (s["flightNumber"], s["aircraftType"], s["flightCount"]) == ("BS901", "Boeing 737-800", 6)
    fl = flights(master, flightNumber="BS901")
    assert [f["id"] for f in fl] == ["BS901-2026-10-05", "BS901-2026-10-07", "BS901-2026-10-09", "BS901-2026-10-12", "BS901-2026-10-14", "BS901-2026-10-16"]
    f = fl[0]
    assert (f["capacity"], f["booked"], f["available"], f["salesOpen"], f["modified"]) == (162, 0, 162, True, False)
    assert [(c["cabinCode"], c["capacity"]) for c in f["cabins"]] == [("J", 12), ("Y", 150)]
    # 07:00 in Dhaka (UTC+6) departs at 01:00 UTC, with DAC's DCS check-in window.
    with master.session() as db:
        leg = db.scalar(select(Flight).join(DatedFlight).where(DatedFlight.code == "BS901-2026-10-05"))
        assert leg.std.isoformat() == "2026-10-05T01:00:00+00:00" and leg.route.distance_km == 263 and leg.check_in_opens_min == 120
    assert logs(master, "flight-schedule", s["id"])[0]["details"] == "2026-10-05 → 2026-10-18, Mon Wed Fri, S2-AGF: 6 flights"


def test_schedule_validation(master):
    bad = SCHEDULE | {
        "flightNumber": "BSX901", "aircraftRegistration": "S2-AGL", "startDate": "2026-10-05", "endDate": "2026-10-06", "operatingDays": [6],
        "legs": [LEG, LEG | {"origin": "CXB", "destination": "CXB", "departureTime": "07:55", "arrivalTime": "7pm"}],
    }
    assert master.post(f"{API}/flight-schedules", json=bad).json()["errors"] == {
        "flightNumber": "Flight number must be an airline code + number, e.g. BS101",
        "aircraftRegistration": "S2-AGL is deactivated",
        "operatingDays": "None of the selected days fall within the validity period",
        "legs.1.destination": "Arrival must differ from departure",
        "legs.1.origin": "Leg 2 must depart from CGP",
        "legs.1.arrivalTime": "Use HH:mm",
    }
    # (A route can't call at an airport twice, so this one is DAC-CGP-CXB-JSR, all in UTC+6.)
    tight = SCHEDULE | {"legs": [LEG, {**LEG, "origin": "CGP", "destination": "CXB", "departureTime": "08:00", "arrivalTime": "08:50"}, {**LEG, "origin": "CXB", "destination": "JSR", "departureTime": "09:30", "arrivalTime": "06:00", "arrivalDayOffset": 1}]}
    assert master.post(f"{API}/flight-schedules", json=tight).json()["errors"] == {
        "legs.1.departureTime": "Needs at least 20 min ground time after the previous leg",
        "legs.2.arrivalTime": "Block time over 20 hours; check the times",
    }


def test_same_flight_number_on_the_same_day_is_a_conflict(master):
    create(master)
    r = master.post(f"{API}/flight-schedules", json=SCHEDULE | {"startDate": "2026-10-10", "endDate": "2026-10-30", "operatingDays": [5, 6]})
    assert r.status_code == 409
    assert r.json()["errors"] == {"flightNumber": "BS901 already operates on some of these days (2026-10-05 → 2026-10-18, Mon Wed Fri)"}
    # Different days in the overlap are fine.
    assert master.post(f"{API}/flight-schedules", json=SCHEDULE | {"startDate": "2026-10-10", "endDate": "2026-10-30", "operatingDays": [6, 7]}).status_code == 201


def test_edits_keep_and_protect_bookings(master):
    s = create(master)
    book(master, "BS901-2026-10-16", 3)
    body = {k: v for k, v in s.items() if k not in ("id", "aircraftType", "flightCount", "createdAt", "updatedAt", "updatedBy")}
    # Dropping Fridays would remove the booked 10-16 flight.
    r = master.put(f"{API}/flight-schedules/{s['id']}", json=body | {"operatingDays": [1, 3]})
    assert r.status_code == 409 and r.json()["message"].startswith("1 flight with bookings would be removed (first: BS901 2026-10-16)")
    assert len(flights(master, flightNumber="BS901")) == 6
    # A different route for booked flights is refused too.
    moved = master.put(f"{API}/flight-schedules/{s['id']}", json=body | {"legs": [LEG | {"destination": "CXB"}]})
    assert moved.status_code == 409 and "would change route" in moved.json()["message"]
    # Retiming is fine and moves every flight, including the booked one.
    r = master.put(f"{API}/flight-schedules/{s['id']}", json=body | {"legs": [LEG | {"departureTime": "08:00", "arrivalTime": "08:50"}], "startDate": "2026-10-06"})
    assert r.status_code == 200 and r.json()["flightCount"] == 5
    fl = flights(master, flightNumber="BS901")
    assert len(fl) == 5 and all(f["legs"][0]["departureTime"] == "08:00" for f in fl)
    assert next(f for f in fl if f["id"] == "BS901-2026-10-16")["booked"] == 3
    assert master.delete(f"{API}/flight-schedules/{s['id']}").json()["message"] == "BS901 has 1 flight with bookings; deactivate the schedule instead"


def test_flags_split_extend(master):
    s = create(master)
    assert master.patch(f"{API}/flight-schedules/{s['id']}/flags", json={"flag": "salesOpen", "value": False, "remarks": ""}).json()["errors"] == {"remarks": "Remarks are required for status changes"}
    r = master.patch(f"{API}/flight-schedules/{s['id']}/flags", json={"flag": "status", "value": False, "remarks": "Seasonal stop"})
    assert r.json()["status"] == "inactive"
    assert flights(master, flightNumber="BS901") == [] and master.get(f"{API}/dated-flights/BS901-2026-10-05").status_code == 404
    assert logs(master, "flight-schedule", s["id"])[0]["details"] == "Flight: Active → Inactive. Remarks: Seasonal stop"
    master.patch(f"{API}/flight-schedules/{s['id']}/flags", json={"flag": "status", "value": True, "remarks": "Back"})

    book(master, "BS901-2026-10-14", 2)
    parts = master.post(f"{API}/flight-schedules/{s['id']}/split", json={"mode": "date", "splitDate": "2026-10-12"}).json()
    assert [(p["startDate"], p["endDate"], p["flightCount"]) for p in parts] == [("2026-10-05", "2026-10-11", 3), ("2026-10-12", "2026-10-18", 3)]
    moved = master.get(f"{API}/dated-flights/BS901-2026-10-14").json()
    assert moved["scheduleId"] == parts[1]["id"] and moved["booked"] == 2

    bad = master.post(f"{API}/flight-schedules/{parts[1]['id']}/extend", json={"endDate": "2026-10-10", "operatingDays": [1, 3, 5]})
    assert bad.json()["errors"] == {"endDate": "New end date must be after 2026-10-18"}
    ext = master.post(f"{API}/flight-schedules/{parts[1]['id']}/extend", json={"endDate": "2026-10-25", "operatingDays": [1, 3, 5]}).json()
    assert ext["endDate"] == "2026-10-25" and ext["flightCount"] == 6
    assert logs(master, "flight-schedule", parts[1]["id"])[0]["details"] == "Extended to 2026-10-25 (Mon Wed Fri): +3 flights"


def test_multi_leg_schedule(master):
    legs = [LEG, {**LEG, "origin": "CGP", "destination": "DXB", "departureTime": "08:40", "arrivalTime": "12:10"}]
    r = master.post(f"{API}/flight-schedules", json=SCHEDULE | {"legs": legs})
    assert r.json()["errors"] == {"legs.1.destination": "DXB is deactivated"}
    create(master, legs=[LEG, {**LEG, "origin": "CGP", "destination": "AUH", "departureTime": "08:40", "arrivalTime": "12:10"}])
    f = flights(master, flightNumber="BS901")[0]
    assert [l["destination"] for l in f["legs"]] == ["CGP", "AUH"]
    with master.session() as db:
        legs_ = db.scalars(select(Flight).join(DatedFlight).where(DatedFlight.code == f["id"]).order_by(Flight.leg_index)).all()
        # AUH is UTC+4: 12:10 local = 08:10 UTC.
        assert [(x.route.origin, x.std.strftime("%H:%M"), x.sta.strftime("%H:%M")) for x in legs_] == [("DAC", "01:00", "01:50"), ("CGP", "02:40", "08:10")]


# ---------- dated flights ----------


def test_dated_flight_edits(master):
    create(master)
    code = "BS901-2026-10-05"
    book(master, code, 158)
    assert master.patch(f"{API}/dated-flights/{code}", json={"aircraftRegistration": "S2-AGE", "remarks": ""}).json()["errors"] == {"remarks": "Remarks are required"}
    r = master.patch(f"{API}/dated-flights/{code}", json={"aircraftRegistration": "S2-AGE", "remarks": "Swap"})
    assert r.json()["errors"] == {"aircraftRegistration": "Doesn’t fit current bookings: Y 158 booked / 70 seats. Transfer passengers first."}
    r = master.patch(f"{API}/dated-flights/{code}", json={"legTimes": [{"departureTime": "09:15", "arrivalTime": "10:05", "arrivalDayOffset": 0}], "remarks": "Slot change"})
    body = r.json()
    assert r.status_code == 200 and body["modified"] and body["legs"][0]["departureTime"] == "09:15"
    with master.session() as db:
        assert db.scalar(select(Flight.std).join(DatedFlight).where(DatedFlight.code == code)).strftime("%H:%M") == "03:15"
    assert logs(master, "dated-flight", code)[0]["details"] == "Times 09:15-10:05. Remarks: Slot change"
    assert master.patch(f"{API}/dated-flights/{code}/sales", json={"salesOpen": False, "remarks": "Hold"}).json()["salesOpen"] is False
    master.patch(f"{API}/dated-flights/{code}/lock", json={"locked": True, "remarks": "Incident"})
    assert master.patch(f"{API}/dated-flights/{code}", json={"legTimes": [], "remarks": "x"}).json()["message"] == "BS901 on 2026-10-05 is locked; unlock it first"
    master.patch(f"{API}/dated-flights/{code}/lock", json={"locked": False, "remarks": "Clear"})
    assert master.post(f"{API}/dated-flights/{code}/cancel", json={"remarks": "Ops"}).json()["message"] == "158 passengers are still booked on BS901 2026-10-05. Transfer them before cancelling."
    empty = "BS901-2026-10-07"
    c = master.post(f"{API}/dated-flights/{empty}/cancel", json={"remarks": "Ops"}).json()
    assert (c["status"], c["salesOpen"]) == ("cancelled", False)
    assert master.post(f"{API}/dated-flights/{empty}/reinstate", json={"remarks": "Back"}).json()["status"] == "scheduled"


def test_inventory_counts_and_pnrs(master):
    create(master)
    code = "BS901-2026-10-09"
    book(master, code, 3, pnr="AAA111")
    book(master, code, 2, cabin="J", pnr="BBB222", ticketed=False)
    f = master.get(f"{API}/dated-flights/{code}").json()
    assert {c["cabinCode"]: (c["booked"], c["ticketed"], c["unticketed"], c["available"]) for c in f["cabins"]} == {"J": (2, 0, 2, 10), "Y": (3, 3, 0, 147)}
    assert (f["booked"], f["loadFactorPct"]) == (5, 3)
    pnrs = master.get(f"{API}/dated-flights/{code}/pnrs").json()
    assert [(p["locator"], p["cabinCode"], len(p["passengers"]), p["bookedBy"]) for p in pnrs] == [("AAA111", "Y", 3, "Website"), ("BBB222", "J", 2, "Website")]
    assert pnrs[0]["passengers"][0] == {"name": "TEST/PAX0", "type": "ADT", "ticketNumber": pnrs[0]["passengers"][0]["ticketNumber"]} and pnrs[1]["passengers"][0]["ticketNumber"] is None


def test_transfer(master):
    create(master)
    a, b = "BS901-2026-10-12", "BS901-2026-10-14"
    book(master, a, 2, cabin="J", pnr="MOVEJ1")
    book(master, b, 11, cabin="J", pnr="FULLJ1")
    req = {"toFlightId": b, "locators": ["MOVEJ1"], "reason": "Schedule change", "remarks": ""}
    r = master.post(f"{API}/dated-flights/{a}/transfer", json=req)
    assert r.status_code == 409 and r.json()["message"] == "Not enough seats in cabin J on BS901 2026-10-14 for PNR MOVEJ1 (2 pax)"
    r = master.post(f"{API}/dated-flights/{a}/transfer", json=req | {"reason": "Involuntary downgrade"})
    assert r.status_code == 200, r.json()
    body = r.json()
    assert body["moved"] == 2 and body["from"]["booked"] == 0
    assert {c["cabinCode"]: c["booked"] for c in body["to"]["cabins"]} == {"J": 11, "Y": 2}
    assert logs(master, "dated-flight", a)[0]["details"] == "Transferred 2 pax to BS901 2026-10-14: MOVEJ1 (J→Y). Involuntary downgrade"
    assert master.post(f"{API}/dated-flights/{a}/transfer", json=req | {"toFlightId": "BS999-2026-10-14"}).json()["errors"] == {"toFlightId": "Select a destination flight"}


def test_window_rules(master):
    assert master.get(f"{API}/dated-flights?from=2026-10-10&to=2026-10-01").json()["errors"] == {"to": '"To" must be on or after "From"'}
    assert master.get(f"{API}/dated-flights?from=2026-10-01&to=2027-02-01").json()["errors"] == {"to": "Choose a window of at most 92 days"}


def test_summer_time_offsets():
    london = SimpleNamespace(gmt_offset_hours=0, summer_time_hours=1, summer_start="2026-03-29", summer_end="2026-10-25")
    assert utc_offset_hours(london, date(2026, 7, 1)) == 1 and utc_offset_hours(london, date(2026, 12, 1)) == 0
    assert to_utc(date(2026, 7, 1), 9 * 60, london).isoformat() == "2026-07-01T08:00:00+00:00"


def test_dcs_windows_follow_the_airport_configuration(master):
    create(master)
    dac = master.get(f"{API}/dcs-airports?search=DAC").json()["items"][0]
    body = {k: v for k, v in dac.items() if k not in ("id", "createdAt", "updatedAt", "updatedBy")}
    assert master.put(f"{API}/dcs-airports/{dac['id']}", json=body | {"startCheckinMin": 150}).status_code == 200
    with master.session() as db:
        opens = set(db.scalars(select(Flight.check_in_opens_min).join(DatedFlight).where(DatedFlight.flight_number == "BS901")).all())
    assert opens == {150}
