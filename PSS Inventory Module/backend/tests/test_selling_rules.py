"""Selling rules shared by the RBD Offer screen, /availability, NAVS and holds (fixture `master`; clock 2026-09-24 06:00Z).

Template 102 on BS901-2026-10-05 (737-800 S2-AGF, J12 / Y150):
    J  Business 12 (+1 overbook):  J 12,  D 6 + 1 = 7
    Y  Flex 82, Saver 68 (+6 cabin overbook; classical nesting K 1 > L 2 > T 3):
       B 82 + 3 = 85,  H 57,  K 68 + 3 = 71,  L 41,  T 17

RBD settings (status, maxAvailability, broadcastToGds, time limits) are pinned here, so the tests don't
depend on the seed's RBDs Setup.
"""

from datetime import timedelta

from sqlalchemy import select

from app.models import DatedFlight, FlightSchedule, OfferTemplate, Rbd
from app.offers.inventory import rbd_rows
from app.reservations.service import time_limit
from tests.conftest import NOW, utc
from tests.test_master_data import API, logs
from tests.test_offers import FIRST, offer, seats
from tests.test_reservations import at, confirmed, hold, seg
from tests.test_schedules_flights import LEG, book, create

GDS = set("DHKLT")


def pin_rbds(client, **per_code: dict) -> None:
    """Template 102's RBDs active, without maxAvailability, D H K L T broadcast to GDS; then `per_code` overrides."""
    with client.session() as db:
        for r in db.scalars(select(Rbd).where(Rbd.code.in_(set("JDBHKLT")))).all():
            r.status, r.max_availability, r.broadcast_to_gds = "active", None, r.code in GDS
            for k, v in per_code.get(r.code, {}).items():
                setattr(r, k, v)
        db.commit()


def restrict_102(client, aircraft: list[dict]) -> None:
    with client.session() as db:
        t = db.get(OfferTemplate, 102)
        t.restrictions = {**t.restrictions, "aircraftTypes": aircraft}
        db.commit()


def row(o: dict, code: str) -> dict:
    return next(r for r in o["rbds"] if r["rbdCode"] == code)


def availability(client, day: str = "2026-10-05", **params) -> dict:
    items = client.get(f"{API}/availability", params={"from": day, "to": day} | params).json()["items"]
    return next(a for a in items if a["flight"]["id"].startswith("BS901"))


# ---------- 1. nesting ----------


def test_classical_nesting_in_display_and_selling(master):
    pin_rbds(master)
    create(master, offerTemplateId=102)
    book(master, FIRST, 10, rbd="L", pnr="LLLLL1")
    book(master, FIRST, 5, rbd="T", pnr="TTTTT1")
    assert hold(master, seg(rbd="T", n=2)).status_code == 201
    o = offer(master)
    # T counts itself; L counts L + T; K counts K + L + T (17 taken). Booked / held stay per RBD.
    assert seats(o)["T"] == (17, 5, 17 - 7)
    assert seats(o)["L"] == (41, 10, 41 - 17)
    assert seats(o)["K"] == (71, 0, 71 - 17)
    assert (row(o, "T")["held"], row(o, "L")["held"]) == (2, 0)
    # The Flex and Business groups are untouched.
    assert {k: v for k, v in seats(o).items() if k in "JDBH"} == {"J": (12, 0, 12), "D": (7, 0, 7), "B": (85, 0, 85), "H": (57, 0, 57)}

    # Selling follows the same numbers: 9 more in T leave 1 there, and use up L and K too.
    assert hold(master, seg(rbd="T", n=9)).status_code == 201
    assert {k: seats(offer(master))[k][2] for k in "KLT"} == {"K": 45, "L": 15, "T": 1}
    assert hold(master, seg(rbd="T", n=2)).json()["errors"] == {"segments.0": "Only 1 seat(s) left in T on BS901 2026-10-05 DAC-CGP"}
    # Selling the top RBD (K) uses up only K.
    book(master, FIRST, 20, rbd="K", pnr="KKKKK1")
    assert {k: seats(offer(master))[k][2] for k in "KLT"} == {"K": 25, "L": 15, "T": 1}
    # /availability shows the same seats.
    a = availability(master)
    assert {r["rbdCode"]: r["available"] for r in a["rbds"] if r["rbdCode"] in "KLT"} == {"K": 25, "L": 15, "T": 1}


def test_no_nesting_counts_each_rbd_alone():
    a = {
        "cabins": [{"cabinCode": "Y", "capacity": 100, "overbookSeats": 0}],
        "groups": [{"key": "Y-1", "cabinCode": "Y", "name": "Saver", "mode": "PERCENT", "value": 0, "nestingType": "NONE"}],
        "rbds": [
            {"rbdCode": "K", "groupKey": "Y-1", "nestingLevel": 1, "mode": "PERCENT", "value": 50, "forceClosing": False, "overbookOffer": 0},
            {"rbdCode": "L", "groupKey": "Y-1", "nestingLevel": 2, "mode": "PERCENT", "value": 30, "forceClosing": False, "overbookOffer": 0},
        ],
    }
    legs = [({("Y", "L"): 10}, {})]
    avail = lambda alloc: {r["rbdCode"]: r["available"] for r in rbd_rows(alloc, legs)}  # noqa: E731
    assert avail(a) == {"K": 50, "L": 20}
    classical = a | {"groups": [a["groups"][0] | {"nestingType": "CLASSICAL"}]}
    assert avail(classical) == {"K": 40, "L": 20}


# ---------- 2. aircraft swap ----------


def test_swap_refused_when_template_not_authorized_for_the_aircraft(master):
    pin_rbds(master)
    restrict_102(master, [{"aircraftCode": "738", "status": "authorized"}])
    create(master, offerTemplateId=102)
    r = master.patch(f"{API}/dated-flights/{FIRST}", json={"aircraftRegistration": "S2-AGE", "remarks": "Swap"})
    msg = "Template 102 isn’t authorized for ATT; change the schedule’s template or choose another aircraft"
    assert (r.status_code, r.json()["errors"]) == (409, {"aircraftRegistration": msg})
    assert master.get(f"{API}/dated-flights/{FIRST}").json()["aircraftRegistration"] == "S2-AGF"


def test_swap_to_smaller_aircraft_never_oversells(master):
    pin_rbds(master)
    restrict_102(master, [])
    create(master, offerTemplateId=102)
    r = master.patch(f"{API}/dated-flights/{FIRST}", json={"aircraftRegistration": "S2-AGE", "remarks": "Swap"})
    assert r.status_code == 200, r.json()
    # The ATR has no J cabin, so the template can't be re-applied; selling is capped to the ATR anyway.
    assert logs(master, "dated-flight", FIRST)[0]["details"] == (
        "Aircraft S2-AGF → S2-AGE; Offer template 102 not re-applied (aircraft S2-AGE has no J cabin); selling is capped to S2-AGE’s seats. Remarks: Swap"
    )
    r = hold(master, seg(rbd="J", n=1))
    assert (r.status_code, r.json()["errors"]) == (409, {"segments.0": "RBD J sells cabin J, which aircraft S2-AGE on BS901 2026-10-05 doesn’t have"})
    o = offer(master)
    assert all(row(o, c)["closed"] and row(o, c)["available"] == 0 for c in "JD")
    assert "Aircraft S2-AGE has no J cabin; J, D can’t be sold." in o["notes"]
    # Y: 70 seats + the 6-seat overbook pool, whatever the 150-seat capacities say.
    assert seats(o)["B"][2] == 76
    book(master, FIRST, 70, rbd="B", pnr="BBBBB1")
    assert seats(offer(master))["B"][2] == 6
    assert hold(master, seg(rbd="B", n=7)).json()["errors"] == {"segments.0": "Only 6 seat(s) left in B on BS901 2026-10-05 DAC-CGP"}
    assert hold(master, seg(rbd="B", n=6)).status_code == 201
    assert hold(master, seg(rbd="K", n=1)).json()["errors"] == {"segments.0": "Only 0 seat(s) left in K on BS901 2026-10-05 DAC-CGP"}


def test_swap_reapplies_template_for_the_new_layout(master):
    pin_rbds(master)
    restrict_102(master, [])
    create(master, offerTemplateId=102, offerOptions={"overwriteManualChanges": False, "limitToAircraftCapacity": True})
    # The 737 MAX 8 has J8 / Y192: J is capped to 8, Y stays 150.
    r = master.patch(f"{API}/dated-flights/{FIRST}", json={"aircraftRegistration": "S2-AGG", "remarks": "Swap"})
    assert r.status_code == 200, r.json()
    assert logs(master, "dated-flight", FIRST)[0]["details"] == "Aircraft S2-AGF → S2-AGG; Offer template 102 re-applied (Capped J 12→8). Remarks: Swap"
    with master.session() as db:
        assert db.scalar(select(DatedFlight.offer_capacities).where(DatedFlight.code == FIRST)) == {"J": 8, "Y": 150}
    s = seats(offer(master))
    assert (s["J"], s["D"], s["B"]) == ((8, 0, 8), (5, 0, 5), (85, 0, 85))


# ---------- 3 / 4. RBDs Setup: inactive RBDs and maxAvailability ----------


def test_inactive_rbd_is_shown_closed_and_left_out_of_navs(master):
    pin_rbds(master, L={"status": "inactive"})
    create(master, offerTemplateId=102)
    book(master, FIRST, 3, rbd="L", pnr="LLLLL1")
    lrow = row(offer(master), "L")
    assert (lrow["closed"], lrow["available"], lrow["booked"]) == (True, 0, 3)
    a = availability(master)
    assert a["navs"] == "D7 H9 K9 T9"
    assert row(a, "L")["closed"] is True and row(a, "L")["broadcastToGds"] is False
    assert hold(master, seg(rbd="L", n=1)).json()["errors"] == {"segments.0.rbd": "L isn’t active in RBDs Setup"}


def test_max_availability_caps_display_and_selling(master):
    pin_rbds(master, K={"max_availability": 5})
    create(master, offerTemplateId=102)
    assert seats(offer(master))["K"] == (71, 0, 5)
    assert availability(master)["navs"] == "D7 H9 K5 L9 T9"
    assert hold(master, seg(rbd="K", n=6)).json()["errors"] == {"segments.0": "Only 5 seat(s) left in K on BS901 2026-10-05 DAC-CGP"}
    assert hold(master, seg(rbd="K", n=5)).status_code == 201
    # A cap on what's offered at a time (as a GDS display limit), not a total: K still has 66 behind it.
    assert seats(offer(master))["K"] == (71, 0, 5)
    # Below the cap, the usual bounds decide.
    book(master, FIRST, 63, rbd="K", pnr="KKKKK1")
    assert seats(offer(master))["K"] == (71, 63, 3)


# ---------- 5. NAVS ----------


def test_navs_lists_gds_rbds_and_zero_unless_open(master):
    pin_rbds(master)
    create(master, offerTemplateId=102)
    a = availability(master)
    assert (a["status"], a["navs"]) == ("OPEN", "D7 H9 K9 L9 T9")
    # The airline's own view still has every RBD.
    assert [r["rbdCode"] for r in offer(master)["rbds"]] == list("JDBHKLT")
    assert [r["rbdCode"] for r in a["rbds"]] == list("JDBHKLT")

    master.patch(f"{API}/dated-flights/{FIRST}/sales", json={"salesOpen": False, "remarks": "Hold"})
    a = availability(master)
    assert (a["status"], a["navs"]) == ("SALES_CLOSED", "D0 H0 K0 L0 T0")
    assert row(a, "K")["available"] == 71  # the seats are still shown; only the GDS sees 0
    # Filtering keeps the rule.
    assert availability(master, rbd="K")["navs"] == "K0"

    master.post(f"{API}/dated-flights/BS901-2026-10-07/cancel", json={"remarks": "Ops"})
    a = availability(master, "2026-10-07", includeCancelled="true")
    assert (a["status"], a["navs"]) == ("CANCELLED", "D0 H0 K0 L0 T0")


# ---------- 6. ticketing time limits ----------


def agency_band(client, after: int, before: int) -> None:
    pin_rbds(client, K={"time_limits": {"enabled": True, "channels": {"extranetAgency": [
        {"fromMinutes": 100000, "toMinutes": 0, "afterBookingMinutes": after, "beforeFlightMinutes": before},
    ]}}})


def test_time_limit_inside_the_cut_off_is_never_overdue_at_birth(master):
    create(master, offerTemplateId=102)
    ttl = lambda: confirmed(master, hold(master, seg(n=2), channel="AGENCY").json())  # noqa: E731
    # Ticket 20 days before a departure 11 days away: already passed, so the band's 60 minutes after booking.
    agency_band(master, 60, 28800)
    b = ttl()
    assert b["ticketTimeLimit"] == "2026-09-24T07:00:00Z"
    # A band with no time after booking: 15 minutes.
    agency_band(master, 0, 28800)
    assert ttl()["ticketTimeLimit"] == "2026-09-24T06:15:00Z"
    # Never swept at once: still booked, and ticketable, 30 seconds later.
    at(master, NOW + timedelta(seconds=30))
    assert master.get(f"{API}/bookings/{b['pnr']}").json()["status"] == "booked"
    assert master.post(f"{API}/bookings/{b['pnr']}/tickets").json()["status"] == "ticketed"


def test_time_limit_fallback_stops_at_check_in_close(master):
    # 13:00 in Dhaka = 07:00Z today; DAC check-in closes 45 minutes before, at 06:15Z.
    create(master, startDate="2026-09-24", endDate="2026-09-24", operatingDays=[4], legs=[LEG | {"departureTime": "13:00", "arrivalTime": "13:50"}], offerTemplateId=102)
    agency_band(master, 120, 28800)
    b = confirmed(master, hold(master, seg(flight="BS901-2026-09-24", n=2), channel="AGENCY").json())
    assert b["ticketTimeLimit"] == "2026-09-24T06:15:00Z"
    # Confirmed after check-in closed (the hold was made before): the departure itself.
    with master.session() as db:
        assert time_limit(db, "AGENCY", [("K", utc(24, 7), utc(24, 5, 30))], NOW) == utc(24, 7)


# ---------- 7. a flight left on an old template ----------


def test_flight_on_another_template_than_its_schedule_says_so(master):
    pin_rbds(master)
    s = create(master, offerTemplateId=102)
    with master.session() as db:
        db.get(FlightSchedule, s["id"]).offer_template_id = 101  # as if re-applying 101 failed or was skipped
        db.commit()
    assert "This flight still uses template 102; the schedule now uses 101 (re-apply failed or was skipped: see Background Jobs)." in offer(master)["notes"]
