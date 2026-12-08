"""RBDs Setup and Offer Template rules found in the RBD audit (fixture `master`; clock 2026-09-24 06:00Z).

FIRST (BS901-2026-10-05) departs 2026-10-05 01:00Z, 10 days 19 hours after NOW. Template 102 is J12 / Y150,
restricted to 737-800s (738), with D = 50% of Business 12 + 1 overbook = 7 authorized.
"""

import copy
import json
from datetime import timedelta
from pathlib import Path

from sqlalchemy import select

from app.models import (
    AircraftModel,
    Airport,
    DatedFlight,
    Flight,
    SeatHold,
    SeatHoldLeg,
)
from app.offers.allocation import check_applicability, validate_restrictions
from app.seed.offer_templates import rows as seeded_templates
from tests.conftest import NOW
from tests.test_master_data import API
from tests.test_master_data_more import BAND, RBD, body_of
from tests.test_offers import FIRST, jobs, offer, seats
from tests.test_reservations import confirmed, hold, seg
from tests.test_schedules_flights import book, create

SEED_LIMITS = json.loads((Path(__file__).parent.parent / "app" / "seed_data" / "rbd_time_limits.json").read_text(encoding="utf-8"))


def rbd(client, code: str) -> dict:
    return next(r for r in client.get(f"{API}/rbds", params={"pageSize": 100}).json()["items"] if r["code"] == code)


def bands_errors(client, **channels) -> dict:
    k = rbd(client, "K")
    limits = {"enabled": True, "channels": {"backOffice": [], "frontOffice": [], "extranetAgency": [], "gds": []} | channels}
    r = client.put(f"{API}/rbds/{k['id']}", json=body_of(k) | {"timeLimits": limits})
    return r.json().get("errors", {}) if r.status_code != 200 else {}


def allocation(client, template_id: int = 102) -> dict:
    return copy.deepcopy(client.get(f"{API}/offer-templates/{template_id}").json()["allocation"])


def capacities(client, code: str) -> dict | None:
    with client.session() as db:
        return db.scalar(select(DatedFlight).where(DatedFlight.code == code)).offer_capacities


# ---------- 1. time-limit bands ----------


def test_cut_off_must_fall_inside_its_band(master):
    assert bands_errors(master, backOffice=[BAND(432000, 43200, 43200, 43200), BAND(43200, 4320, 43200, 43200), BAND(4320, 0, 15, 60)]) == {
        "timeLimits.backOffice.0": "Cut-off before departure (30 days) must be shorter than this band's end (30 days), or tickets would be due at once",
        "timeLimits.backOffice.1": "Cut-off before departure (30 days) must be shorter than this band's end (3 days), or tickets would be due at once",
        "timeLimits.backOffice.2": "Cut-off before departure (1 hour) must be 0 in the band that ends at departure, or tickets would be due at once",
    }
    # A band with a bad cut-off still covers its window: the next band isn't reported as leaving a gap.
    assert bands_errors(master, gds=[BAND(4320, 0), BAND(43200, 4320, 1440, 4320)]) == {
        "timeLimits.gds.1": "Cut-off before departure (3 days) must be shorter than this band's end (3 days), or tickets would be due at once",
    }
    assert bands_errors(master, backOffice=[BAND(432000, 43200, 43200, 41760), BAND(43200, 4320, 43200, 2880), BAND(4320, 0, 15, 0)]) == {}


def test_bands_must_be_contiguous_and_never_overlap(master):
    # A gap between 7 days and 3 days before departure (given out of order: keys are the input's indexes).
    assert bands_errors(master, gds=[BAND(4320, 0), BAND(43200, 10080)]) == {
        "timeLimits.gds.0": "Leaves a gap after the 30 days – 7 days band: bands must be contiguous, so “From” should be 7 days",
    }
    # Bands inside a wider one overlap it even when they don't overlap each other (every pair is compared).
    assert bands_errors(master, frontOffice=[BAND(14400, 0), BAND(11520, 10080), BAND(8640, 7200)]) == {
        "timeLimits.frontOffice.1": "Overlaps the 10 days – 0 days band",
        "timeLimits.frontOffice.2": "Overlaps the 10 days – 0 days band",
    }
    # Touching bands are contiguous; a channel may stop short of departure.
    assert bands_errors(master, frontOffice=[BAND(14400, 1440, 120, 120), BAND(144000, 14400, 14400, 12960)]) == {}


def test_seeded_bands_are_valid_and_every_rbd_can_be_saved(master):
    for ch, rules in SEED_LIMITS.items():
        for r in rules:
            assert r["beforeFlightMinutes"] < r["toMinutes"] or r["beforeFlightMinutes"] == r["toMinutes"] == 0, (ch, r)
    for row in master.get(f"{API}/rbds", params={"pageSize": 100}).json()["items"]:
        assert row["timeLimits"]["channels"] == SEED_LIMITS
        r = master.put(f"{API}/rbds/{row['id']}", json=body_of(row))
        assert r.status_code == 200, (row["code"], r.json())


def test_back_office_booking_gets_time_to_ticket(master):
    """C1: the BO 30 days – 3 days band had a 30-day cut-off, so its bookings were due (and swept) at once."""
    create(master, offerTemplateId=102)
    b = confirmed(master, hold(master, seg(n=2), channel="BO").json())
    # Within 30 days of booking and 2 days before departure.
    assert b["ticketTimeLimit"] == "2026-10-03T01:00:00Z"
    t = master.post(f"{API}/bookings/{b['pnr']}/tickets").json()
    assert t["status"] == "ticketed"


# ---------- 2. seeded restrictions ----------


def test_seeded_template_restrictions_are_valid(master):
    with master.session() as db:
        models, airports = set(db.scalars(select(AircraftModel.code)).all()), set(db.scalars(select(Airport.iata_code)).all())
    errors = {t["id"]: e for t in seeded_templates() if (e := validate_restrictions(t["restrictions"], models, airports))}
    # Known, left as is: Malé and Sharjah aren't among the seeded Operating Airports (app/seed_data/airports.json).
    assert errors == {111: {"cityPairs.0": "Unknown airport: MLE"}, 118: {"cityPairs.0": "Unknown airport: SHJ"}}
    # "AUH DAC/CGP-ALL ECO" is all-economy, not a route to an airport "ALL".
    t120 = master.get(f"{API}/offer-templates/120").json()
    assert t120["restrictions"]["cityPairs"] == []



def test_all_is_a_wildcard_city_pair(master):
    """"ALL" as origin or destination matches any airport; an exact pair still decides before a wildcard one."""
    put = lambda pairs: master.put(f"{API}/offer-templates/120/restrictions", json=master.get(f"{API}/offer-templates/120").json()["restrictions"] | {"cityPairs": pairs})  # noqa: E731
    assert put([{"origin": "CGP", "destination": "ALL", "status": "authorized"}]).status_code == 200
    r = {"aircraftTypes": [], "flightNumbers": [], "partners": [], "codeshareTypes": [],
         "cityPairs": [{"origin": "CGP", "destination": "ALL", "connection": None, "status": "authorized"}]}
    assert check_applicability(r, "738", ["CGP", "DAC"], "BS901")["applies"]
    assert check_applicability(r, "738", ["CGP", "JSR"], "BS901")["applies"]
    assert not check_applicability(r, "738", ["DAC", "CGP"], "BS901")["applies"]
    # An exact "unauthorized" pair beats the wildcard.
    r["cityPairs"].append({"origin": "CGP", "destination": "JSR", "connection": None, "status": "unauthorized"})
    assert not check_applicability(r, "738", ["CGP", "JSR"], "BS901")["applies"]
    assert check_applicability(r, "738", ["CGP", "CXB"], "BS901")["applies"]
    # Not both ends, and not as the connection point.
    assert put([{"origin": "ALL", "destination": "ALL", "status": "authorized"}]).json()["errors"] == {"cityPairs.0": "Origin and destination can't both be ALL"}
    assert put([{"origin": "CGP", "connection": "ALL", "destination": "DAC", "status": "authorized"}]).json()["errors"] == {"cityPairs.0": "Unknown airport: ALL"}


# ---------- 3. RBD guards ----------


def test_rbd_used_by_templates_bookings_or_holds_cant_be_deleted(master):
    t = rbd(master, "T")
    using = [x["id"] for x in master.get(f"{API}/offer-templates", params={"pageSize": 100}).json()["items"] if any(r["rbdCode"] == "T" for r in x["allocation"]["rbds"])]
    assert 102 in using
    r = master.delete(f"{API}/rbds/{t['id']}")
    assert (r.status_code, r.json()["message"]) == (409, f"T is used by templates {', '.join(map(str, using))}; deactivate it instead")
    # Deactivating stays allowed.
    assert master.put(f"{API}/rbds/{t['id']}", json=body_of(t) | {"status": "inactive"}).status_code == 200

    # P is in no template: bookings alone keep it.
    create(master, offerTemplateId=102)
    p = rbd(master, "P")
    book(master, FIRST, 2, rbd="P", pnr="PPPPP1")
    book(master, FIRST, 1, rbd="P", pnr="PPPPP2")
    r = master.delete(f"{API}/rbds/{p['id']}")
    assert (r.status_code, r.json()["message"]) == (409, "P is used by 2 bookings; deactivate it instead")

    # O: an active hold keeps it until it expires.
    o = rbd(master, "O")
    with master.session() as db:
        leg = db.scalar(select(Flight).join(DatedFlight, DatedFlight.id == Flight.dated_flight_id).where(DatedFlight.code == FIRST))
        db.add(SeatHold(id="HTEST0001", channel="WEB", created_at=NOW, created_by="Test", expires_at=NOW + timedelta(minutes=15), status="active", segments=[],
                        legs=[SeatHoldLeg(segment_index=0, flight_id=leg.id, cabin_code="Y", rbd="O", seats=1)]))
        db.commit()
    r = master.delete(f"{API}/rbds/{o['id']}")
    assert (r.status_code, r.json()["message"]) == (409, "O is used by 1 active seat hold; deactivate it instead")
    with master.session() as db:
        db.get(SeatHold, "HTEST0001").expires_at = NOW - timedelta(minutes=1)
        db.commit()
    assert master.delete(f"{API}/rbds/{o['id']}").status_code == 204


def test_rbd_code_is_fixed_once_used(master):
    # Free two letters no template uses; a new, unused RBD may still change its letter.
    for code in ("O", "P"):
        assert master.delete(f"{API}/rbds/{rbd(master, code)['id']}").status_code == 204
    new = master.post(f"{API}/rbds", json=RBD).json()  # "P"
    r = master.put(f"{API}/rbds/{new['id']}", json=body_of(new) | {"code": "O"})
    assert (r.status_code, r.json()["code"]) == (200, "O")

    create(master, offerTemplateId=102)
    book(master, FIRST, 1, rbd="O", pnr="OOOOO1")
    r = master.put(f"{API}/rbds/{new['id']}", json=body_of(new) | {"code": "P"})
    assert (r.status_code, r.json()["errors"]) == (409, {"code": "O is used by 1 booking; its code can't change. Create a new RBD instead"})
    k = rbd(master, "K")
    r = master.put(f"{API}/rbds/{k['id']}", json=body_of(k) | {"code": "P"})
    assert r.status_code == 409 and r.json()["errors"]["code"].startswith("K is used by templates 101, 102, ")
    # Other edits of a used RBD are fine.
    assert master.put(f"{API}/rbds/{new['id']}", json=body_of(new) | {"code": "O", "name": "Promo 2"}).status_code == 200


# ---------- 4. re-applying respects the restrictions ----------


def test_reapplying_checks_each_flights_restrictions(master):
    create(master, offerTemplateId=102, offerOptions={"overwriteManualChanges": True, "limitToAircraftCapacity": False})
    # A per-date swap of FIRST to an A321neo (312, J20 / Y220): big enough, but not a 737-800.
    with master.session() as db:
        db.scalar(select(DatedFlight).where(DatedFlight.code == FIRST)).aircraft_registration = "S2-AGJ"
        db.commit()
    a = allocation(master)
    a["cabins"][1]["capacity"] = 140
    assert master.put(f"{API}/offer-templates/102/allocation", json=a).status_code == 200
    job = jobs(master)[0]
    assert (job["status"], job["applied"], job["failed"]) == ("partial", 5, 1)
    assert job["results"][0] == {"flightId": FIRST, "outcome": "failed", "message": "Not authorized by the template's restrictions: Aircraft type 312 is not authorized"}
    assert capacities(master, FIRST) == {"J": 12, "Y": 150}
    assert capacities(master, "BS901-2026-10-07") == {"J": 12, "Y": 140}

    # Restricted to ATRs: no flight qualifies any more, and none is changed.
    assert master.put(f"{API}/offer-templates/102/restrictions", json={"aircraftTypes": [{"aircraftCode": "ATT", "status": "authorized"}]}).status_code == 200
    a["cabins"][1]["capacity"] = 130
    master.put(f"{API}/offer-templates/102/allocation", json=a)
    job = jobs(master)[0]
    assert (job["status"], job["applied"], job["failed"]) == ("failed", 0, 6)
    assert job["results"][1]["message"] == "Not authorized by the template's restrictions: Aircraft type 738 is not authorized"
    assert capacities(master, "BS901-2026-10-07") == {"J": 12, "Y": 140}


def test_deactivated_templates_changes_arent_reapplied(master):
    s = create(master, offerTemplateId=102)
    assert master.patch(f"{API}/offer-templates/102/status", json={"status": "inactive"}).status_code == 200
    a = allocation(master)
    a["cabins"][1]["capacity"] = 140
    r = master.put(f"{API}/offer-templates/102/allocation", json=a)
    assert r.status_code == 200
    assert r.json()["note"] == "Template 102 is deactivated, so the change wasn't re-applied to the 1 schedule(s) using it"
    assert len(jobs(master, scheduleId=s["id"])) == 1
    assert capacities(master, FIRST) == {"J": 12, "Y": 150}
    # An active template's change says nothing extra.
    master.patch(f"{API}/offer-templates/102/status", json={"status": "active"})
    a["cabins"][1]["capacity"] = 130
    r = master.put(f"{API}/offer-templates/102/allocation", json=a)
    assert r.json()["note"] is None and len(jobs(master, scheduleId=s["id"])) == 2


# ---------- 5. bookings above a reduced allocation ----------


def test_bookings_above_a_reduced_allocation_are_a_warning(master):
    create(master, offerTemplateId=102)
    book(master, FIRST, 5, "J", rbd="D", pnr="DDDDD1")
    a = allocation(master)
    d = next(r for r in a["rbds"] if r["rbdCode"] == "D")
    d["mode"], d["value"] = "SEATS", 2  # 2 + 1 overbook = 3 authorized
    assert master.put(f"{API}/offer-templates/102/allocation", json=a).status_code == 200
    job = jobs(master)[0]
    assert (job["status"], job["applied"], job["failed"]) == ("partial", 6, 0)
    assert job["results"][0] == {"flightId": FIRST, "outcome": "applied", "message": "Applied; D: 5 booked, 3 authorized"}
    assert job["results"][1]["message"] == "Applied"
    assert seats(offer(master))["D"] == (3, 5, 0)


# ---------- 6. flight numbers in restrictions ----------


def test_restriction_flight_numbers_are_normalized_like_schedules(master):
    r = master.put(f"{API}/offer-templates/102/restrictions", json={"aircraftTypes": [{"aircraftCode": "738", "status": "authorized"}], "flightNumbers": ["BS0901", "bs 0123", "BS901"]})
    assert r.json()["errors"] == {"flightNumbers.2": "BS901 is listed twice"}
    t = master.put(f"{API}/offer-templates/102/restrictions", json={"flightNumbers": ["BS0901", "bs 0123"]}).json()
    assert t["restrictions"]["flightNumbers"] == ["BS901", "BS123"]
    check = lambda f: master.get(f"{API}/offer-templates/102/applicability", params={"aircraftCode": "738", "route": "DAC-CGP", "flightNumber": f}).json()["applies"]  # noqa: E731
    assert (check("BS0901"), check("BS901"), check("BS902")) == (True, True, False)
    # Restrictions saved before the rule (still "BS0901") match too, on a schedule and when re-applied.
    assert check_applicability({"aircraftTypes": [], "cityPairs": [], "flightNumbers": ["BS0901"]}, "738", ["DAC", "CGP"], "BS901")["applies"] is True
    create(master, flightNumber="BS0901", offerTemplateId=102)
    a = allocation(master)
    a["cabins"][1]["capacity"] = 140
    master.put(f"{API}/offer-templates/102/allocation", json=a)
    assert (jobs(master)[0]["status"], jobs(master)[0]["applied"]) == ("succeeded", 6)


def test_allocation_save_reports_queued_jobs(master):
    from tests.test_schedules_flights import create
    t = master.get(f"{API}/offer-templates/102").json()
    assert master.put(f"{API}/offer-templates/102/allocation", json=t["allocation"]).json()["jobsQueued"] == 0
    create(master, offerTemplateId=102)
    alloc = t["allocation"] | {"rbds": [r | ({"value": 20} if r["rbdCode"] == "T" else {}) for r in t["allocation"]["rbds"]]}
    assert master.put(f"{API}/offer-templates/102/allocation", json=alloc).json()["jobsQueued"] == 1
