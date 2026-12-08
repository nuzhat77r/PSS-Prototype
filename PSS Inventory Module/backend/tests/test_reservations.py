"""Holds, bookings, tickets and cancellations (fixture `master`; clock 2026-09-24 06:00Z unless moved).

BS901-2026-10-05 DAC-CGP departs 01:00Z on a 737-800 with template 102 (K: 68 + 3 overbook = 71).
"""

from datetime import timedelta

from app.deps import get_now
from tests.conftest import NOW
from tests.test_master_data import API, logs
from tests.test_offers import FIRST, offer, seats
from tests.test_schedules_flights import LEG, book, create

ADULTS = [{"name": "KHAN/ARIF", "type": "ADT"}, {"name": "KHAN/NADIA", "type": "ADT"}]


def hold(client, *segments, channel="WEB", **extra):
    return client.post(f"{API}/holds", json={"channel": channel, "segments": list(segments)} | extra)


def seg(flight=FIRST, rbd="K", n=2, **kw) -> dict:
    return {"flightId": flight, "rbd": rbd, "seats": n} | kw


def at(client, when) -> None:
    client.app.dependency_overrides[get_now] = lambda: when


def flight(client, code=FIRST) -> dict:
    return client.get(f"{API}/dated-flights/{code}").json()


def confirmed(client, h: dict, pax=ADULTS, fares=None) -> dict:
    r = client.post(f"{API}/holds/{h['id']}/confirm", json={"passengers": pax, "fares": fares or [{"ADT": 5200}] * len(h["segments"])})
    assert r.status_code == 201, r.json()
    return r.json()


def test_hold_takes_seats_until_released_or_expired(master):
    create(master, offerTemplateId=102)
    r = hold(master, seg(n=5))
    assert r.status_code == 201, r.json()
    h = r.json()
    assert (h["status"], h["channel"], h["createdBy"], h["expiresAt"]) == ("active", "WEB", "Admin User", "2026-09-24T06:15:00Z")
    assert h["segments"] == [{"flightId": FIRST, "flightNumber": "BS901", "date": "2026-10-05", "origin": "DAC", "destination": "CGP", "cabinCode": "Y", "rbd": "K", "seats": 5}]
    o = offer(master)
    k = next(x for x in o["rbds"] if x["rbdCode"] == "K")
    assert (k["authorized"], k["booked"], k["held"], k["available"]) == (71, 0, 5, 66)
    assert o["cabins"][1] == {"cabinCode": "Y", "capacity": 150, "booked": 0, "held": 5, "available": 145}
    # Held seats aren't bookings.
    assert flight(master)["booked"] == 0

    assert master.delete(f"{API}/holds/{h['id']}").status_code == 204
    assert master.get(f"{API}/holds/{h['id']}").json()["status"] == "released"
    assert seats(offer(master))["K"] == (71, 0, 71)

    h = hold(master, seg(n=5), ttlMinutes=5).json()
    at(master, NOW + timedelta(minutes=6))
    assert master.get(f"{API}/holds/{h['id']}").json()["status"] == "expired"
    assert seats(offer(master))["K"] == (71, 0, 71)
    assert master.post(f"{API}/holds/{h['id']}/confirm", json={"passengers": ADULTS, "fares": [{"ADT": 1}]}).json()["message"] == "This hold is expired"


def test_hold_validation_and_seat_limits(master):
    create(master, offerTemplateId=102)
    r = hold(master, seg(flight="BS999-2026-10-05"), seg(rbd="C", n=0), channel="FAX", ttlMinutes=90)
    assert (r.status_code, r.json()["errors"]) == (400, {
        "channel": "Channel is one of BO, FO, AGENCY, GDS, WEB, MOBILE", "ttlMinutes": "Hold for 1–60 minutes",
        "segments.0.flightId": "Unknown flight", "segments.1.rbd": "C isn’t active in RBDs Setup", "segments.1.seats": "Seats must be 1–9",
    })
    assert hold(master, seg(rbd="M")).json()["errors"] == {"segments.0.rbd": "RBD M isn’t offered on BS901 2026-10-05 (template 102)"}
    assert hold(master, seg(cabinCode="J")).json()["errors"] == {"segments.0.cabinCode": "RBD K sells cabin Y on this flight"}
    assert hold(master, seg(), seg()).json()["errors"] == {"segments.1.flightId": f"{FIRST} is listed twice"}

    # 65 booked in K (and 5 held) leave 1; the Saver group caps L too.
    book(master, FIRST, 65, rbd="K", pnr="KKKKK1")
    assert hold(master, seg(n=5)).status_code == 201
    r = hold(master, seg(n=2))
    assert (r.status_code, r.json()["errors"]) == (409, {"segments.0": "Only 1 seat(s) left in K on BS901 2026-10-05 DAC-CGP"})
    assert hold(master, seg(rbd="L", n=5)).json()["errors"] == {"segments.0": "Only 4 seat(s) left in L on BS901 2026-10-05 DAC-CGP"}

    master.patch(f"{API}/dated-flights/{FIRST}/sales", json={"salesOpen": False, "remarks": "Hold"})
    assert hold(master, seg(n=1)).json()["errors"] == {"segments.0": "Sales are closed on BS901 2026-10-05"}


def test_sales_close_with_check_in(master):
    # 12:30 in Dhaka = 06:30Z; DAC check-in closes 45 minutes before, at 05:45Z (before NOW).
    create(master, startDate="2026-09-24", endDate="2026-09-24", operatingDays=[4], legs=[LEG | {"departureTime": "12:30", "arrivalTime": "13:20"}], offerTemplateId=102)
    r = hold(master, seg(flight="BS901-2026-09-24"))
    assert (r.status_code, r.json()["errors"]) == (409, {"segments.0": "Sales on BS901 2026-09-24 DAC-CGP closed with check-in at 2026-09-24 05:45Z"})


def test_confirm_ticket_and_cancel(master):
    create(master, offerTemplateId=102)
    h = hold(master, seg(n=2)).json()
    pax = ADULTS + [{"name": "khan/  baby", "type": "INF"}]
    b = confirmed(master, h, pax, [{"ADT": 5200, "INF": 520}])
    # WEB, 10 days 19 hours out: ticket within 10 days of booking and 9 days before departure → 2026-09-26 01:00Z.
    assert (b["status"], b["channel"], b["ticketTimeLimit"], b["totalFare"], b["currency"]) == ("booked", "WEB", "2026-09-26T01:00:00Z", "10920.00", "BDT")
    assert [(p["name"], p["type"], p["fare"], p["tickets"]) for p in b["passengers"]] == [("KHAN/ARIF", "ADT", "5200.00", []), ("KHAN/NADIA", "ADT", "5200.00", []), ("KHAN/BABY", "INF", "520.00", [])]
    assert b["segments"][0] | {"departureAt": None} == {"flightId": FIRST, "flightNumber": "BS901", "date": "2026-10-05", "origin": "DAC", "destination": "CGP", "departureAt": None, "cabinCode": "Y", "rbd": "K"}
    assert master.get(f"{API}/holds/{h['id']}").json() | {"segments": None} == h | {"status": "confirmed", "bookingPnr": b["pnr"], "segments": None}
    assert seats(offer(master))["K"] == (71, 2, 69)
    f = flight(master)
    assert (f["booked"], f["ticketed"], f["unticketed"]) == (2, 0, 2)
    assert [p["locator"] for p in master.get(f"{API}/dated-flights/{FIRST}/pnrs").json()] == [b["pnr"]]
    assert logs(master, "booking", b["pnr"])[0]["details"] == f"3 passenger(s) on BS901 2026-10-05 DAC-CGP K, BDT 10,920.00; ticket by 2026-09-26 01:00Z (hold {h['id']}, WEB)"
    assert master.post(f"{API}/holds/{h['id']}/confirm", json={"passengers": pax, "fares": [{"ADT": 1, "INF": 1}]}).json()["message"] == "This hold is confirmed"
    assert master.delete(f"{API}/holds/{h['id']}").status_code == 409

    t = master.post(f"{API}/bookings/{b['pnr']}/tickets").json()
    assert t["status"] == "ticketed" and [len(p["tickets"]) for p in t["passengers"]] == [1, 1, 1]
    assert t["passengers"][0]["tickets"] == ["7792500000001"]
    assert flight(master)["ticketed"] == 2

    c = master.post(f"{API}/bookings/{b['pnr']}/cancel", json={"reason": "Passenger request"}).json()
    assert (c["status"], c["cancelReason"], c["cancelledAt"]) == ("cancelled", "Passenger request", "2026-09-24T06:00:00Z")
    f = flight(master)
    assert (f["booked"], f["voided"]) == (0, 2)
    assert seats(offer(master))["K"] == (71, 0, 71)
    assert master.post(f"{API}/bookings/{b['pnr']}/cancel", json={}).status_code == 409
    assert master.get(f"{API}/bookings/NOPNR1").status_code == 404


def test_time_limits_by_channel_and_lapse(master):
    create(master, offerTemplateId=102)
    ttl = lambda ch: confirmed(master, hold(master, seg(n=2), channel=ch).json())["ticketTimeLimit"]  # noqa: E731
    # GDS: ticket within a day; agencies: 9 days before departure (the band's cut-off; it used to be 20 days, already passed).
    assert (ttl("GDS"), ttl("AGENCY")) == ("2026-09-25T06:00:00Z", "2026-09-26T01:00:00Z")
    b = confirmed(master, hold(master, seg(n=2)).json())
    assert seats(offer(master))["K"] == (71, 6, 65)

    at(master, NOW + timedelta(hours=20))  # 2026-09-25 02:00Z: nothing has lapsed yet
    assert seats(offer(master))["K"] == (71, 6, 65)
    at(master, NOW + timedelta(hours=44))  # 2026-09-26 02:00Z, past the WEB limit of 01:00Z
    view = master.get(f"{API}/bookings/{b['pnr']}").json()
    assert (view["status"], view["cancelledAt"], view["cancelReason"]) == ("cancelled", "2026-09-26T01:00:00Z", "Ticketing time limit passed")
    r = master.post(f"{API}/bookings/{b['pnr']}/tickets")
    assert (r.status_code, r.json()["message"]) == (409, f"PNR {b['pnr']} is cancelled (Ticketing time limit passed)")
    # All three lapsed and were swept: GDS at 2026-09-25 06:00Z, WEB and AGENCY at 2026-09-26 01:00Z.
    assert seats(offer(master))["K"] == (71, 0, 71)
    assert logs(master, "booking", b["pnr"])[0]["details"] == "Cancelled: Ticketing time limit passed (2026-09-26 01:00Z)"



def test_move_ticket_time_limit(master):
    create(master, offerTemplateId=102)
    b = confirmed(master, hold(master, seg(n=2)).json())  # WEB: ticket by 2026-09-26 01:00Z
    move = lambda when: master.put(f"{API}/bookings/{b['pnr']}/ticket-time-limit", json={"ticketTimeLimit": when})
    r = move("2026-10-01T12:00:00Z")
    assert (r.status_code, r.json()["ticketTimeLimit"]) == (200, "2026-10-01T12:00:00Z")
    assert logs(master, "booking", b["pnr"])[0]["details"] == "Ticketing time limit: 2026-09-26 01:00Z → 2026-10-01 12:00Z"
    # Naive times are UTC; the past, after departure (2026-10-05 01:00Z) and garbage are refused.
    assert move("2026-10-02T08:30").json()["ticketTimeLimit"] == "2026-10-02T08:30:00Z"
    assert move("2026-09-24T05:00:00Z").json()["errors"] == {"ticketTimeLimit": "The time limit must be in the future"}
    assert move("2026-10-05T02:00:00Z").json()["errors"] == {"ticketTimeLimit": "The time limit can't be after departure (2026-10-05 01:00Z)"}
    assert move("soon").status_code == 400
    # The moved limit is what the lapse sweep uses: still booked after the old limit.
    at(master, NOW + timedelta(days=2))
    assert master.get(f"{API}/bookings/{b['pnr']}").json()["status"] == "booked"
    master.post(f"{API}/bookings/{b['pnr']}/tickets")
    assert move("2026-10-03T00:00:00Z").json()["message"] == f"PNR {b['pnr']} is already ticketed"
    master.post(f"{API}/bookings/{b['pnr']}/cancel", json={})
    assert move("2026-10-03T00:00:00Z").json()["message"] == f"PNR {b['pnr']} is cancelled"
    assert master.put(f"{API}/bookings/NOPNR1/ticket-time-limit", json={"ticketTimeLimit": "2026-10-03T00:00:00Z"}).status_code == 404
    # The seller can also set its own time limit when confirming; it's checked the same way.
    r = master.post(f"{API}/holds/{hold(master, seg(n=1)).json()['id']}/confirm", json={"passengers": ADULTS[:1], "fares": [{"ADT": 5200}], "ticketTimeLimit": "2026-10-04T10:00:00Z"})
    assert (r.status_code, r.json()["ticketTimeLimit"]) == (201, "2026-10-04T10:00:00Z")
    r = master.post(f"{API}/holds/{hold(master, seg(n=1)).json()['id']}/confirm", json={"passengers": ADULTS[:1], "fares": [{"ADT": 5200}], "ticketTimeLimit": "2026-10-09T10:00:00Z"})
    assert (r.status_code, r.json()["errors"]) == (400, {"ticketTimeLimit": "The time limit can't be after departure (2026-10-05 01:00Z)"})

def test_passenger_and_fare_rules(master):
    create(master, offerTemplateId=102)
    h = hold(master, seg(n=2)).json()
    post = lambda pax, fares: master.post(f"{API}/holds/{h['id']}/confirm", json={"passengers": pax, "fares": fares}).json()["errors"]  # noqa: E731
    assert post([{"name": "Arif Khan", "type": "ADT"}, {"name": "KHAN/X", "type": "SNR"}], [{"ADT": 1}]) == {
        "passengers.0.name": "Enter the name as SURNAME/GIVEN NAMES", "passengers.1.type": "Type is ADT, CHD or INF",
    }
    assert post(ADULTS[:1], [{"ADT": 1}]) == {"passengers": "1 passenger(s) need a seat, but the hold has 2 seat(s) per segment"}
    assert post([ADULTS[0], {"name": "KHAN/RAFI", "type": "CHD"}, {"name": "KHAN/A", "type": "INF"}, {"name": "KHAN/B", "type": "INF"}], [{"ADT": 1}]) == {"passengers": "Each infant travels on an adult's lap"}
    assert post([ADULTS[0], {"name": "KHAN/RAFI", "type": "CHD"}], [{"ADT": 5000}]) == {"fares.0.CHD": "Enter the CHD fare"}
    assert post(ADULTS, []) == {"fares": "Give one fare per segment (1)"}


def test_cabin_sale_without_template_and_multi_leg_segments(master):
    create(master)  # no template
    r = hold(master, seg(rbd="M"))
    assert r.json()["errors"] == {"segments.0.cabinCode": "Choose a cabin: BS901 2026-10-05 has no offer template"}
    book(master, FIRST, 145, rbd="M")
    assert hold(master, seg(rbd="M", n=6, cabinCode="Y")).json()["errors"] == {"segments.0": "Only 5 seat(s) left in M on BS901 2026-10-05 DAC-CGP"}
    assert hold(master, seg(rbd="M", n=5, cabinCode="Y")).status_code == 201

    # DAC-CGP-CXB: sell CGP-CXB only; the fare of a through segment is split by distance.
    legs = [LEG, LEG | {"origin": "CGP", "destination": "CXB", "departureTime": "08:30", "arrivalTime": "09:10"}]
    create(master, flightNumber="BS903", legs=legs, offerTemplateId=102, aircraftRegistration="S2-AGT")
    code = "BS903-2026-10-05"
    assert hold(master, seg(flight=code, origin="CXB")).json()["errors"] == {"segments.0.destination": "BS903 flies DAC-CGP-CXB"}
    part = hold(master, seg(flight=code, origin="CGP", n=3)).json()
    assert (part["segments"][0]["origin"], part["segments"][0]["destination"]) == ("CGP", "CXB")
    k = next(x for x in offer(master, code)["rbds"] if x["rbdCode"] == "K")
    assert (k["held"], k["available"]) == (3, 68)  # the tightest leg (CGP-CXB)
    through = hold(master, seg(flight=code, n=1)).json()
    b = confirmed(master, through, ADULTS[:1], [{"ADT": 10000}])
    assert b["segments"][0]["origin"] == "DAC" and b["segments"][0]["destination"] == "CXB" and b["passengers"][0]["fare"] == "10000.00"
    with master.session() as db:
        from sqlalchemy import select

        from app.models import Booking, Passenger

        fares = db.scalars(select(Passenger.fare_amount).join(Booking).where(Booking.pnr == b["pnr"]).order_by(Passenger.id)).all()
    assert len(fares) == 2 and sum(fares) == 10000 and fares[0] > fares[1]  # DAC-CGP is the longer leg


def test_parallel_holds_never_oversell(tmp_path):
    """Eight requests at once for the last 3 seats in K: exactly 3 get one."""
    from concurrent.futures import ThreadPoolExecutor

    from fastapi.testclient import TestClient
    from sqlalchemy.orm import sessionmaker

    from app.db import Base, get_db, make_engine
    from app.main import create_app
    from app.seed.master import seed_master
    from tests.conftest import _no_lifespan

    engine = make_engine(f"sqlite:///{tmp_path / 'race.db'}")
    Base.metadata.create_all(engine)
    Local = sessionmaker(bind=engine, expire_on_commit=False)
    with Local() as db:
        seed_master(db)
        db.commit()

    def session():
        with Local() as db:
            yield db

    app = create_app()
    app.dependency_overrides[get_db] = session
    app.dependency_overrides[get_now] = lambda: NOW
    app.router.lifespan_context = _no_lifespan
    with TestClient(app) as c:
        c.session = Local
        create(c, offerTemplateId=102)
        book(c, FIRST, 68, rbd="K", pnr="KKKKK1")
        with ThreadPoolExecutor(8) as pool:
            codes = list(pool.map(lambda _: hold(c, seg(n=1)).status_code, range(8)))
        assert sorted(codes) == [201] * 3 + [409] * 5
        assert seats(offer(c))["K"] == (71, 68, 0)
    engine.dispose()
