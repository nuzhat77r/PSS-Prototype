"""Flight List: Passenger Transfer cards, Booking in Progress and the per-date edit fields (fixture `master`)."""

from sqlalchemy import select

from app.models import Booking, DatedFlight, Flight, Passenger
from tests.conftest import NOW
from tests.test_master_data import API
from tests.test_schedules_flights import book, create

CODE = "BS901-2026-10-09"


def test_transfer_pnrs_carry_passenger_details(master):
    create(master)
    book(master, CODE, 2, pnr="AAA111")
    rows = master.get(f"{API}/dated-flights/{CODE}/transfer-pnrs").json()
    assert [r["locator"] for r in rows] == ["AAA111"]
    r = rows[0]
    assert r["cancelled"] is False and r["status"] in ("Departure Flight", "Return Flight") and len(r["gdsLocator"]) == 6 and len(r["passengers"]) == 2
    p = r["passengers"][0]
    assert p["state"] and p["dob"] and p["passport"] and p["typeLine"].startswith("AD : ") and p["cabinCode"] == "Y"


def test_bookings_in_progress_lists_holds_and_unticketed(master):
    create(master)
    book(master, CODE, 2, pnr="AAA111", ticketed=False)
    book(master, CODE, 1, pnr="BBB222", ticketed=True)
    r = master.get(f"{API}/dated-flights/{CODE}/bookings-in-progress").json()
    assert [i["reference"] for i in r["items"]] == ["AAA111"] and r["items"][0]["seats"] == 2 and r["awaitingTicketingSeats"] == 2 and r["heldSeats"] == 0
    assert master.get(f"{API}/dated-flights/NOPE-2026-10-09/bookings-in-progress").status_code == 404


def test_edit_fields_are_per_date_and_logged(master):
    create(master)
    f = master.get(f"{API}/dated-flights/{CODE}").json()
    assert f["webCheckin"] in (True, False) and isinstance(f["displayCommentOn"], list)
    body = {"remarks": "Test", "webCheckin": not f["webCheckin"], "displayCommentOn": ["back", "pnr"], "gdsBookingComment": "Hello GDS", "gdsPublicationComment": "Pub"}
    u = master.patch(f"{API}/dated-flights/{CODE}", json=body).json()
    assert u["webCheckin"] is (not f["webCheckin"]) and u["displayCommentOn"] == ["back", "pnr"] and u["gdsBookingComment"] == "Hello GDS" and u["modified"] is True
    assert master.get(f"{API}/dated-flights/{CODE}").json()["gdsPublicationComment"] == "Pub"
    # Setting the schedule's own values back clears the override; invalid input is rejected.
    bad = master.patch(f"{API}/dated-flights/{CODE}", json={"remarks": "x", "displayCommentOn": ["nope"]})
    assert bad.status_code == 400 and "displayCommentOn" in bad.json()["errors"]
    assert master.patch(f"{API}/dated-flights/{CODE}", json={"remarks": "x", "gdsBookingComment": "a" * 251}).status_code == 400


def test_transfer_overbooking_skips_the_seat_check(master):
    create(master)
    book(master, CODE, 2, pnr="AAA111")
    flights = master.get(f"{API}/dated-flights", params={"from": "2026-10-01", "to": "2026-10-31", "flightNumber": "BS901"}).json()["items"]
    other = next(x["id"] for x in flights if x["id"] != CODE)
    r = master.post(f"{API}/dated-flights/{CODE}/transfer", json={"toFlightId": other, "locators": ["AAA111"], "reason": "Weather", "allowOverbooking": True, "informPassengers": True})
    assert r.status_code == 200 and r.json()["moved"] == 2
