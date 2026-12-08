"""Seat maps, seat pricing and the ancillary catalogue (fixture `master`, which seeds them as the mocks do).

Seat map 1 "Boeing 737-800 – J12 Y150" (S2-AGF, S2-AGT): J 3×2-2, Y 25×3-3, exit rows Y row index 11–12,
zones z1 Business (12), z2 Extra legroom (18, incl. the exit rows), z3 Front economy (36), 2 blocked seats.
Seat map 6 "Boeing 737-800 – Y189 (all economy)" has no tails.
"""

import copy

from app.config import get_settings
from tests.test_master_data import API, logs

B738, ALL_ECO = 1, 6


def seat_map(client, id_=B738) -> dict:
    return client.get(f"{API}/seat-maps/{id_}").json()


def body(m: dict, **changes) -> dict:
    keep = ("name", "aircraftCode", "hasRow13", "decks", "registrations")
    return {k: copy.deepcopy(m[k]) for k in keep} | changes


def put_map(client, m: dict, id_=None):
    return client.put(f"{API}/seat-maps/{id_ or m['id']}", json=body(m) if "id" in m else m)


# ---------- seat maps ----------


def test_seeded_maps_and_pricing_pass_the_rules(master):
    maps = master.get(f"{API}/seat-maps", params={"pageSize": 100}).json()["items"]
    assert len(maps) == 6
    m = seat_map(master)
    assert (m["seatsByCabin"], m["sellableSeats"], m["registrations"]) == ({"J": 12, "Y": 150}, 160, ["S2-AGF", "S2-AGT"])
    for x in maps:
        r = master.put(f"{API}/seat-maps/{x['id']}", json=body(x))
        assert r.status_code == 200, (x["name"], r.json())
    # Saving unchanged maps writes no history.
    assert logs(master, "seat-map", B738) == []
    for s in master.get(f"{API}/seat-pricing").json():
        p = master.get(f"{API}/seat-maps/{s['seatMapId']}/pricing").json()
        assert p["issues"] == [] and master.put(f"{API}/seat-maps/{s['seatMapId']}/pricing", json=p["draft"]).status_code == 200


def test_seat_map_validation(master):
    m = seat_map(master)
    bad = body(m, name="ab", aircraftCode="XXX")
    bad["decks"][0]["cabins"][0] |= {"seatFormat": "2-2-2-2-2", "cabinCode": "W"}
    bad["decks"][0]["cabins"][1] |= {"columns": ["A", "B", "C", "D", "E", "E"]}
    assert master.put(f"{API}/seat-maps/{B738}", json=bad).json()["errors"] == {
        "name": "Name must be 3–60 characters", "aircraftCode": "Select an aircraft model",
        "decks.0.cabins.0.cabinCode": "W isn’t an active Aircraft Cabin",
        "decks.0.cabins.0.seatFormat": "Seat format like 3-3 or 2-4-2 (1–4 blocks of 1–9 seats)",
        "decks.0.cabins.1.columns": "Column letters must be unique single letters A–Z",
    }
    check = lambda d: master.put(f"{API}/seat-maps/{B738}", json=d).json().get("errors")  # noqa: E731
    d = body(m)
    d["decks"][0]["seatFeatures"]["c2:3:A"] = ["BASSINET"]
    assert check(d) == {"decks.0.seatFeatures": "Bassinets go in the first row of a cabin (Y)"}
    d = body(m)
    d["decks"][0]["seatFeatures"]["c2:3:A"] = ["WHEELCHAIR"]
    assert check(d) == {"decks.0.seatFeatures": "Wheelchair-accessible seats must be aisle seats"}
    d = body(m)
    d["decks"][0]["seatStates"]["c2:20:A"] = "lav"
    assert check(d) == {"decks.0.seatStates": "A lavatory must fill the whole seat block (ABC) in its row"}
    d = body(m)
    d["decks"][0]["zones"][2]["seats"].append("c2:0:A")
    assert check(d) == {"decks.0.zones": "A seat can be in only one zone (“Front economy” overlaps another)"}
    # Tails: the seats must match, and each tail flies one layout.
    d = body(m)
    d["decks"][0]["seatStates"]["c2:20:A"] = "removed"
    assert check(d) == {"registrations": "S2-AGF doesn’t match this layout: Y: 150 configured, layout has 149"}
    eco = seat_map(master, ALL_ECO)
    r = master.put(f"{API}/seat-maps/{ALL_ECO}", json=body(eco, name="Boeing 737-800 – J12 Y150"))
    assert (r.status_code, r.json()["errors"]) == (409, {"name": "“Boeing 737-800 – J12 Y150” already exists"})
    assert master.put(f"{API}/seat-maps/{ALL_ECO}", json=body(eco, registrations=["S2-AGF"])).json()["errors"] == {"registrations": "S2-AGF already flies “Boeing 737-800 – J12 Y150”"}
    assert master.put(f"{API}/seat-maps/{ALL_ECO}", json=body(eco, registrations=["S2-AGE"])).json()["errors"] == {"registrations": "S2-AGE is model ATT, not 738"}


def test_layout_edits_prune_and_derive_totals(master):
    eco = seat_map(master, ALL_ECO)
    d = body(eco)
    d["decks"][0]["cabins"][0]["rows"] = 14  # drops the exit rows (index 14, 15) and the seat states beyond
    saved = put_map(master, d, ALL_ECO).json()
    assert (saved["seatsByCabin"], saved["decks"][0]["exitRows"]) == ({"Y": 84}, [])
    assert logs(master, "seat-map", ALL_ECO)[0]["details"].startswith("Seats: Y189 → Y84; Sellable: ")


def test_duplicate_lookup_and_delete(master):
    copy1 = master.post(f"{API}/seat-maps/{B738}/duplicate").json()
    assert (copy1["name"], copy1["registrations"], copy1["seatsByCabin"]) == ("Boeing 737-800 – J12 Y150 (copy)", [], {"J": 12, "Y": 150})
    assert master.get(f"{API}/seat-maps/by-registration/s2-agt").json()["id"] == B738
    assert master.get(f"{API}/seat-maps/by-registration/S2-XXX").json()["message"] == "No seat map is assigned to S2-XXX"
    assert [x["id"] for x in master.get(f"{API}/seat-maps", params={"assigned": "false"}).json()["items"]] == [copy1["id"], ALL_ECO]
    r = master.delete(f"{API}/seat-maps/{B738}")
    assert (r.status_code, r.json()["message"]) == (409, "“Boeing 737-800 – J12 Y150” is assigned to S2-AGF, S2-AGT; unassign the tails first")
    assert master.delete(f"{API}/seat-maps/{copy1['id']}").status_code == 204


def test_aircraft_changes_respect_the_seat_map(master):
    a = next(x for x in master.get(f"{API}/aircraft-configurations", params={"pageSize": 100}).json()["items"] if x["registration"] == "S2-AGF")
    fields = ("aircraftCode", "registration", "airline", "status", "totalSeats", "jumpSeats", "cabins", "modifiableByExternal", "totalAllowedWeightKg", "maxWeightKg", "alertThresholdPct")
    new = {k: a[k] for k in fields} | {"cabins": [{"cabinCode": "J", "seats": 16}, {"cabinCode": "Y", "seats": 146}]}
    assert master.put(f"{API}/aircraft-configurations/{a['id']}", json=new).json()["errors"] == {
        "cabins": "S2-AGF flies seat map “Boeing 737-800 – J12 Y150” (J: 16 configured, layout has 12; Y: 146 configured, layout has 150); change the seat map first",
    }
    assert "flies seat map" in master.delete(f"{API}/aircraft-configurations/{a['id']}").json()["message"]
    assert master.delete(f"{API}/aircraft-cabins/2").json()["message"].startswith("Cabin J is configured on")


# ---------- seat pricing ----------


def test_pricing_rules_and_publishing(master):
    p = master.get(f"{API}/seat-maps/{B738}/pricing").json()
    assert (p["published"]["version"], p["unpublishedChanges"], p["issues"]) == (1, False, [])
    summary = next(s for s in master.get(f"{API}/seat-pricing").json() if s["seatMapId"] == B738)
    # z2 (18) + z3 (36) + 24 window seats = 78 priced seats.
    assert (summary["ruleCount"], summary["pricedSeats"], summary["minPrice"], summary["maxPrice"], summary["publishedVersion"]) == (4, 78, 250, 1500, 1)
    assert master.post(f"{API}/seat-maps/{B738}/pricing/publish").json()["message"] == "Version 1 already has these prices"

    draft = p["draft"]
    bad = copy.deepcopy(draft)
    bad["currency"] = "EUR"
    bad["rules"][0] |= {"price": 10.005}
    bad["rules"].append({"id": "r9", "deck": 0, "target": {"kind": "ZONE", "zoneId": "z2"}, "price": 900, "passengerType": "CHD", "ancillaryId": 999, "remarks": ""})
    assert master.put(f"{API}/seat-maps/{B738}/pricing", json=bad).json()["errors"] == {
        "currency": "Select a currency", "rules.0.price": "Price must be 0 or more, with at most 2 decimals",
        "rules.4.ancillaryId": "Pick an active Seat Selection product", "rules.4.target": "Children can’t sit in exit rows (12 seats)",
    }
    dup = copy.deepcopy(draft)
    dup["rules"].append(dup["rules"][3] | {"id": "r5", "price": 350})
    assert master.put(f"{API}/seat-maps/{B738}/pricing", json=dup).json()["errors"] == {"rules.4.target": "A seat has two prices for the same passenger type"}

    changed = copy.deepcopy(draft)
    changed["rules"][0]["price"] = 1800
    v = master.put(f"{API}/seat-maps/{B738}/pricing", json=changed).json()
    assert v["unpublishedChanges"] is True and v["published"]["rules"][0]["price"] == 1500
    assert logs(master, "seat-pricing", B738)[0]["details"] == "Draft: 4 rules, 78 priced seats, BDT 250–BDT 1,500 → 4 rules, 78 priced seats, BDT 250–BDT 1,800"
    v = master.post(f"{API}/seat-maps/{B738}/pricing/publish").json()
    assert (v["published"]["version"], v["unpublishedChanges"], v["published"]["publishedBy"]) == (2, False, "Admin User")

    # Deleting the zone a rule prices leaves an issue: saving works, publishing doesn't.
    m = seat_map(master)
    d = body(m)
    d["decks"][0]["zones"] = [z for z in d["decks"][0]["zones"] if z["id"] != "z3"]
    assert put_map(master, d, B738).status_code == 200
    v = master.get(f"{API}/seat-maps/{B738}/pricing").json()
    assert v["issues"] == ["A BDT 500 rule points at a zone that was deleted", "A BDT 250 rule points at a zone that was deleted"]
    changed["rules"][0]["price"] = 1900
    master.put(f"{API}/seat-maps/{B738}/pricing", json=changed)
    assert master.post(f"{API}/seat-maps/{B738}/pricing/publish").json()["message"].startswith("Fix before publishing: A BDT 500 rule points at a zone that was deleted")


# ---------- ancillaries ----------


def product_body(p: dict, **changes) -> dict:
    drop = {"id", "createdAt", "updatedAt", "updatedBy"}
    return {k: copy.deepcopy(v) for k, v in p.items() if k not in drop} | changes


def test_catalogue_seed_and_counts(master):
    cats = master.get(f"{API}/ancillary-categories", params={"pageSize": 100}).json()["items"]
    assert (len(cats), cats[0]["code"], cats[0]["kind"]) == (8, "seat", "seat")
    page = master.get(f"{API}/ancillaries", params={"pageSize": 100}).json()
    assert page["total"] == 80
    counts = master.get(f"{API}/ancillaries/counts").json()
    assert sum(c["total"] for c in counts) == 80 and all(c["active"] + c["draft"] == c["total"] for c in counts)
    xbag = master.get(f"{API}/ancillaries", params={"search": "xbag05"}).json()["items"]
    assert [x["code"] for x in xbag] == ["XBAG05"] and xbag[0]["price"] == 1200
    cheap = master.get(f"{API}/ancillaries", params={"categoryId": 2, "sort": "price", "pageSize": 3}).json()["items"]
    assert [x["price"] for x in cheap] == sorted(x["price"] for x in cheap)
    # Every seeded product passes the product rules.
    for p in page["items"]:
        r = master.put(f"{API}/ancillaries/{p['id']}", json=product_body(p))
        assert r.status_code == 200, (p["code"], r.json())


def test_product_rules_drafts_and_activation(master):
    base = master.get(f"{API}/ancillaries", params={"search": "XBAG05"}).json()["items"][0]
    draft = product_body(base, code="", name="Test bag", price=None, status="inactive", attributes={"weightKg": None}, bookingCutoffHours=None)
    r = master.post(f"{API}/ancillaries", json=draft)
    assert r.status_code == 201, r.json()
    p = r.json()
    assert (p["code"], p["status"], p["attributes"]) == ("BAG-0001", "inactive", {"weightKg": None, "maxPieces": None, "routeType": ""})
    r = master.patch(f"{API}/ancillaries/{p['id']}/status", json={"status": "active"})
    assert r.json()["message"] == "Can’t activate BAG-0001: Set a price before activating; Weight is required; Set how many hours before departure it can still be booked"
    bad = product_body(base, code="XBAG10", name="x", currency="EUR", tags=["a" * 30], imageUrl="ftp://x", attributes={"weightKg": 80, "routeType": "MARS"}, tierDiscount={"tier": "Gold", "pct": None})
    r = master.post(f"{API}/ancillaries", json=bad)
    assert r.status_code == 409 and r.json()["errors"] == {
        "name": "Name must be 2–80 characters", "code": "XBAG10 is already used by another product", "tags": "Tags must be 1–24 characters",
        "imageUrl": "Image must be an http(s) URL or an uploaded PNG/JPEG/WebP", "currency": "Select a currency",
        "attributes.weightKg": "Weight: whole number 1–50", "attributes.routeType": "Select a route type", "tierDiscount.pct": "Enter the discount for this tier",
    }
    seat_leg = master.get(f"{API}/ancillaries", params={"search": "SEAT-LEG"}).json()["items"][0]
    assert "used by seat pricing" in master.delete(f"{API}/ancillaries/{seat_leg['id']}").json()["message"]
    assert master.delete(f"{API}/ancillaries/{p['id']}").status_code == 204


def test_category_rules(master):
    cat = master.get(f"{API}/ancillary-categories/2").json()
    keep = ("code", "name", "icon", "groupLabel", "description", "kind", "subcategories", "status", "sortOrder")
    b = {k: cat[k] for k in keep}
    assert master.put(f"{API}/ancillary-categories/2", json=b | {"code": "bags", "kind": "meal"}).json()["errors"] == {
        "code": "The code can’t change after creation", "kind": f"{master.get(f'{API}/ancillaries/counts').json()[1]['total']} products depend on this kind; move or delete them first",
    }
    r = master.post(f"{API}/ancillary-categories", json=b | {"code": "baggage", "name": "New"})
    assert (r.status_code, r.json()["errors"]) == (409, {"code": "A category with code “baggage” already exists"})
    new = master.post(f"{API}/ancillary-categories", json=b | {"code": "spa", "name": "Spa", "kind": "generic", "subcategories": [{"code": "MASSAGE", "label": "Massage"}]}).json()
    assert (new["system"], new["subcategories"]) == (False, [{"code": "MASSAGE", "label": "Massage"}])
    assert master.delete(f"{API}/ancillary-categories/2").json()["message"] == "Additional Prepaid Baggage is built in; deactivate it instead"
    assert master.delete(f"{API}/ancillary-categories/{new['id']}").status_code == 204


# ---------- uploads ----------

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def test_uploads(master, tmp_path, monkeypatch):
    monkeypatch.setattr(get_settings(), "upload_dir", str(tmp_path))
    r = master.post(f"{API}/uploads", files={"file": ("bag.png", PNG, "image/png")})
    assert r.status_code == 201, r.json()
    up = r.json()
    assert up["bytes"] == len(PNG) and up["contentType"] == "image/png" and up["url"].startswith("http://testserver/api/v1/uploads/")
    got = master.get(up["url"].replace("http://testserver", ""))
    assert got.status_code == 200 and got.content == PNG and got.headers["content-type"] == "image/png"
    assert master.post(f"{API}/uploads", files={"file": ("a.gif", b"GIF89a", "image/gif")}).json()["message"] == "Only PNG, JPEG or WebP images are accepted"
    assert master.post(f"{API}/uploads", files={"file": ("a.png", b"not a png", "image/png")}).json()["message"] == "The file isn’t a valid PNG, JPEG or WebP image"
    assert master.post(f"{API}/uploads", files={"file": ("big.png", PNG + b"\x00" * (2 * 1024 * 1024), "image/png")}).json()["message"] == "Images must be 2 MB or smaller"
    assert master.get(f"{API}/uploads/..%2Fpss.db").status_code == 404
    # The URL is accepted as a product image.
    base = master.get(f"{API}/ancillaries", params={"search": "XBAG05"}).json()["items"][0]
    assert master.put(f"{API}/ancillaries/{base['id']}", json=product_body(base, imageUrl=up["url"])).status_code == 200
