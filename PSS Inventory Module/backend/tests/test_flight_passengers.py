"""Flight List passenger screens: manifest, PNRGOV and seat-map state (fixture `master`; clock frozen at 2026-09-24 06:00Z)."""

from decimal import Decimal

from sqlalchemy import select

from app.models import Booking, DatedFlight, Flight, FlightPassengerInfo, Passenger
from tests.conftest import NOW
from tests.test_master_data import API
from tests.test_schedules_flights import book, create

CODE = "BS901-2026-10-09"


def setup(master) -> None:
    create(master)
    book(master, CODE, 3, pnr="AAA111")
    book(master, CODE, 2, cabin="J", pnr="BBB222", ticketed=False)


def pax_ids(master) -> list[int]:
    with master.session() as db:
        return [p.id for p in db.scalars(select(Passenger).order_by(Passenger.id)).all()]


def test_manifest_has_every_column_and_is_stable(master):
    setup(master)
    m = master.get(f"{API}/dated-flights/{CODE}/passengers").json()
    assert [l["origin"] + l["destination"] for l in m["legs"]] == ["DACCGP"] and m["airports"]["DAC"] == "Dhaka"
    rows = m["rows"]
    assert [r["nr"] for r in rows] == [1, 2, 3, 4, 5] and [r["pnr"] for r in rows] == ["AAA111"] * 3 + ["BBB222"] * 2
    r = rows[0]
    for k in ("title", "name", "weight", "cabin", "rbd", "fareClass", "webClass", "ticket", "seat", "baggage", "gdsLocator", "origin", "destination", "status", "issuingAgency", "direction", "ssr", "dob", "passport"):
        assert k in r
    assert (r["name"], r["cabin"], r["rbd"], r["kind"], r["origin"], r["destination"]) == ("TEST PAX0", "Y", "Y", "Adult", "DAC", "CGP")
    assert r["fareClass"].startswith("Y") and len(r["fareClass"]) == 6 and r["baggage"] == "30Kg"
    assert rows[3]["cabin"] == "J" and rows[3]["ticket"] == "" and rows[3]["status"] in ("Booked (HK)", "Option (HK)", "Waiting (HL)", "No Show (NS)")
    # Generated details are persisted once and identical on the next read.
    assert master.get(f"{API}/dated-flights/{CODE}/passengers").json()["rows"] == rows
    with master.session() as db:
        assert len(db.scalars(select(FlightPassengerInfo)).all()) == 5


def test_manifest_includes_voided_and_skips_future_bookings(master):
    setup(master)
    with master.session() as db:
        leg = db.scalar(select(Flight).join(DatedFlight, DatedFlight.id == Flight.dated_flight_id).where(DatedFlight.code == CODE))
        db.add(Booking(id=90, pnr="CCC333", channel="AGENCY", created_at=NOW.replace(day=1), cancelled_at=NOW.replace(day=3), currency="BDT"))
        db.add(Booking(id=91, pnr="DDD444", channel="WEB", created_at=NOW.replace(day=29), currency="BDT"))
        for b, ticketed in ((90, True), (91, False)):
            db.add(Passenger(booking_id=b, flight_id=leg.id, name="LATE/PAX", pax_type="ADT", cabin_code="Y", rbd="Y", fare_amount=Decimal(1), ticket_number="779999999999" if ticketed else None, ticketed_at=NOW.replace(day=2) if ticketed else None))
        db.commit()
    rows = master.get(f"{API}/dated-flights/{CODE}/passengers").json()["rows"]
    assert sorted(r["pnr"] for r in rows) == ["AAA111"] * 3 + ["BBB222"] * 2 + ["CCC333"]
    voided = next(r for r in rows if r["pnr"] == "CCC333")
    assert voided["cancelled"] and voided["status"] == "Cancelled (XX)" and voided["seat"] == ""


def test_pnrgov_items_send_and_log(master):
    setup(master)
    p = master.get(f"{API}/dated-flights/{CODE}/pnrgov").json()
    assert [i["type"] for i in p["items"]] == ["APIS Bangladesh H-24.1", "APIS Bangladesh H-2.1"]
    assert p["items"][0]["departsLocal"] == "09/10/2026 07:00:00" and p["items"][0]["sentCount"] == 0 and p["log"] == []
    r = master.post(f"{API}/dated-flights/{CODE}/pnrgov/send", json={"itemId": p["items"][0]["id"]})
    assert r.status_code == 200
    m = r.json()
    assert (m["status"], m["recordCount"], m["passengerCount"]) == ("Not sent", 2, 5) and m["error"].startswith("An unexpected error has occured")
    lines = m["raw"].split("\n")
    assert lines[0].startswith("UNB+IATA:1+BS+BDADAPIS+261009:") and lines[-1] == "UNZ+1+0010711447442B'" and m["segmentCount"] == len(lines)
    assert lines.count("SRC'") == 2 and sum(1 for l in lines if l.startswith("TIF+")) == 5 and sum(1 for l in lines if l.startswith("TKT+")) == 3
    assert "RCI+BS:AAA111:1:" in m["raw"] and "TVL+091026:0700:091026:0750:0+DAC+CGP+BS+901'" in m["raw"]
    again = master.get(f"{API}/dated-flights/{CODE}/pnrgov").json()
    assert again["items"][0]["sentCount"] == 1 and again["items"][0]["lastStatus"] == "Not sent" and [x["id"] for x in again["log"]] == [m["id"]]
    assert master.get(f"{API}/dated-flights/{CODE}/pnrgov/messages/{m['id']}").json()["raw"] == m["raw"]
    assert master.post(f"{API}/dated-flights/{CODE}/pnrgov/send", json={"itemId": "nope"}).status_code == 404
    assert master.get(f"{API}/dated-flights/BS901-2026-10-05/pnrgov/messages/{m['id']}").status_code == 404


def test_seat_map_state_validation_and_persistence(master):
    setup(master)
    url = f"{API}/dated-flights/{CODE}/seat-map"
    s = master.get(url).json()
    assert s["saved"] is False and s["assign"] == {} and s["rules"] == {"minor": True, "assist": True, "chars": []} and s["auto"][0]["id"] == "R0"
    a, b = pax_ids(master)[:2]
    body = {"assign": {str(a): "A12", str(b): "B12"}, "blocked": ["C1"], "reasons": {"C1": "C"}, "auto": [], "rules": {"minor": False, "assist": True, "chars": ["A", "W"]}}
    assert master.put(url, json=body | {"assign": {str(a): "A12", str(b): "A12"}}).json()["errors"] == {"assign": "A seat can only be given to one passenger"}
    assert master.put(url, json=body | {"blocked": ["A12"], "reasons": {"A12": "C"}}).json()["errors"] == {"blocked": "A blocked seat can't be allocated: A12"}
    assert master.put(url, json=body | {"reasons": {}}).json()["errors"] == {"reasons": "Every blocked seat needs a valid blocking reason"}
    assert master.put(url, json=body | {"assign": {"999999": "A1"}}).json()["errors"] == {"assign": "Some passengers are no longer on this flight"}
    r = master.put(url, json=body)
    assert r.status_code == 200
    saved = master.get(url).json()
    assert saved["saved"] and saved["assign"] == {str(a): "A12", str(b): "B12"} and saved["blocked"] == ["C1"] and saved["rules"]["chars"] == ["A", "W"] and saved["auto"][0]["id"] == "R0"
    rows = master.get(f"{API}/dated-flights/{CODE}/passengers").json()["rows"]
    assert {r["passengerId"]: r["seat"] for r in rows if r["seat"]} == {a: "A12", b: "B12"}
    assert master.get(f"{url}?leg=5").status_code == 404
    logs = master.get(f"{API}/activity-logs", params={"entityType": "dated-flight", "entityId": CODE}).json()
    assert logs[0]["details"].startswith("Seat map leg 1: 3 changes confirmed (2 seated, 1 blocked)")
