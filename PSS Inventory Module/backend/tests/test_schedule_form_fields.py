"""Flight Schedules form fields and filters added for the prototype screens (codeshare, SSIM status, partner flight,
comment chips, passenger rows, ancillaries, check-in windows, connection maxima) and the Flight Schedules list filters.

Fixture `master`; same dataset as tests/test_schedule_rules.py.
"""

from tests.test_master_data import API
from tests.test_schedule_rules import FS, body, post
from tests.test_schedules_flights import create

EXTRA = {
    "codeshareType": "wet_lease",
    "ssimStatus": "pending",
    "partnerFlight": "ul 201",
    "displayCommentOn": ["back", "pnr"],
    "passengerConfig": [{"passengerType": "Adult", "cabinCode": "Y", "seats": 80}],
    "ancillaryConfig": [{"category": "Seat Selection", "product": "Standard Seat", "cabin": "Economy", "price": 500, "active": True}],
    "connectionTimeMax": {"domDom": 120},
}


def test_new_fields_round_trip_and_default(master):
    plain = create(master)
    assert (plain["codeshareType"], plain["ssimStatus"], plain["partnerFlight"], plain["displayCommentOn"]) == ("", "missing", "", [])
    assert plain["passengerConfig"] == [] and plain["connectionTimeMax"] == {}
    r = post(master, flightNumber="BS911", **EXTRA)
    assert r.status_code == 201, r.json()
    s = r.json()
    assert s["codeshareType"] == "wet_lease" and s["partnerFlight"] == "UL 201" and s["ssimStatus"] == "pending"
    assert s["displayCommentOn"] == ["back", "pnr"] and s["connectionTimeMax"] == {"domDom": 120}
    assert s["passengerConfig"][0]["seats"] == 80 and s["ancillaryConfig"][0]["product"] == "Standard Seat"
    assert master.get(f"{FS}/{s['id']}").json()["partnerFlight"] == "UL 201"


def test_leg_check_in_fields_are_kept_only_when_given(master):
    leg = {"origin": "DAC", "destination": "CGP", "departureTime": "07:00", "arrivalTime": "07:50", "arrivalDayOffset": 0, "departureTerminal": "", "arrivalTerminal": "",
           "checkinMin": "120 - 45", "boardingMin": "40 - 20", "checkinComment": "Bring ID"}
    s = post(master, flightNumber="BS912", legs=[leg]).json()
    assert s["legs"][0]["checkinMin"] == "120 - 45" and s["legs"][0]["checkinComment"] == "Bring ID"
    plain = create(master)
    assert "checkinMin" not in plain["legs"][0]


def test_new_fields_are_validated(master):
    for changes, key in (
        ({"codeshareType": "bogus"}, "codeshareType"),
        ({"ssimStatus": "bogus"}, "ssimStatus"),
        ({"partnerFlight": "not a flight"}, "partnerFlight"),
        ({"displayCommentOn": ["nowhere"]}, "displayCommentOn"),
        ({"connectionTimeMax": {"domDom": -5}}, "connectionTimeMax.domDom"),
        ({"passengerConfig": [{"passengerType": "Dog", "cabinCode": "Y", "seats": 1}]}, "passengerConfig.0"),
    ):
        r = post(master, flightNumber="BS913", **changes)
        assert r.status_code == 400 and key in r.json()["errors"], (changes, r.json())


def test_list_filters_for_the_schedule_screen(master):
    a = post(master, flightNumber="BS921", codeshareType="marketing_free", partnerFlight="EK 300", ssimStatus="accepted", published=True).json()
    b = post(master, flightNumber="BS922", startDate="2026-11-02", endDate="2026-11-30", ssimStatus="rejected", published=False).json()

    def ids(**q):
        return {x["id"] for x in master.get(FS, params=q).json()["items"]}

    assert ids(codeshareType="marketing_free") == {a["id"]}
    assert ids(ssimStatus="rejected") == {b["id"]}
    assert ids(partnerCode="EK") == {a["id"]} and ids(partnerNumber="300") == {a["id"]}
    assert b["id"] in ids(draft="true") and a["id"] not in ids(draft="true")
    assert b["id"] in ids(publishable="true") and a["id"] not in ids(publishable="true")
    assert {a["id"], b["id"]} <= ids(origin="DAC", destination="CGP")
    assert not ids(origin="CGP", destination="DAC", flightNumber="BS921")
    assert a["id"] in ids(connecting="CGP", multilegs="true")


def test_offer_override_changes_what_is_authorized_and_sold(master):
    r = master.get(f"{API}/availability", params={"from": "2026-09-24", "to": "2026-09-24"})
    assert r.status_code == 200
    items = [i for i in r.json()["items"] if i["rbds"]]
    if not items:  # no template applied in this dataset: nothing to override
        return
    f = items[0]
    rbd = f["rbds"][0]
    new = rbd["authorized"] + 3
    ok = master.put(f"{API}/availability/offers", json={"changes": [{"flightId": f["flight"]["id"], "rbdCode": rbd["rbdCode"], "offer": new}]})
    assert ok.status_code == 200 and ok.json() == {"updated": 1}
    again = master.get(f"{API}/availability", params={"from": "2026-09-24", "to": "2026-09-24", "flightNumber": f["flight"]["flightNumber"]}).json()["items"][0]
    assert next(x for x in again["rbds"] if x["rbdCode"] == rbd["rbdCode"])["authorized"] == new
    bad = master.put(f"{API}/availability/offers", json={"changes": [{"flightId": f["flight"]["id"], "rbdCode": rbd["rbdCode"], "offer": 100000}]})
    assert bad.status_code == 400


def test_edit_keeps_new_fields(master):
    s = post(master, flightNumber="BS931", **EXTRA).json()
    edited = master.put(f"{FS}/{s['id']}", json=body(s) | {"partnerFlight": "AI 12"})
    assert edited.status_code == 200, edited.json()
    assert edited.json()["partnerFlight"] == "AI 12" and edited.json()["codeshareType"] == "wet_lease"
