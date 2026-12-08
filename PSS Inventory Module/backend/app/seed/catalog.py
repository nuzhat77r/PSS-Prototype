"""The ancillary catalogue, seat maps and seat pricing the frontend mocks start from.

Categories, products and seat maps come from app/seed_data (exported from the mocks); ids follow the
seed order, as in the mocks. Seat pricing mirrors the mock: a published plan for the 737-800 and an
unpublished draft for the 737 MAX 8.
"""

import json
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import insert, select, text
from sqlalchemy.orm import Session

from app.catalog.seatmap import map_totals, normalize_deck, prune_deck, seat_key
from app.models import Ancillary, AncillaryCategory, SeatMap, SeatPricing

DATA = Path(__file__).resolve().parent.parent / "seed_data"
CATALOG_TABLES = (SeatPricing, SeatMap, Ancillary, AncillaryCategory)


def _json(name: str) -> list[dict]:
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def seed_catalog(db: Session) -> dict[str, int]:
    ts = datetime(2026, 2, 10, 9, tzinfo=UTC)
    audit = {"created_at": ts, "updated_at": ts, "updated_by": "Admin"}
    cats = _json("ancillary_categories.json")
    db.execute(insert(AncillaryCategory), [
        dict(id=n, code=c["code"], name=c["name"], icon=c["icon"], group_label=c.get("groupLabel", ""), description=c.get("description", ""), kind=c["kind"],
             subcategories=c.get("subcategories", []), status=c["status"], system=c.get("system", False), sort_order=c.get("sortOrder", 0), **audit)
        for n, c in enumerate(cats, 1)
    ])
    products = _json("ancillaries.json")
    db.execute(insert(Ancillary), [
        dict(id=n, category_id=p["categoryId"], code=p["code"], name=p["name"], description=p.get("description", ""), subcategory=p.get("subcategory"),
             tags=p.get("tags", []), image_url=p.get("imageUrl"), price=p.get("price"), currency=p["currency"], status=p["status"], featured=p.get("featured", False),
             allow_partial_booking=p.get("allowPartialBooking", False), booking_cutoff_hours=p.get("bookingCutoffHours"), attributes=p.get("attributes", {}),
             applicability=p.get("applicability", {"cityPairIds": [], "passengerType": ""}), tier_discount=p.get("tierDiscount", {"tier": "", "pct": None}), **audit)
        for n, p in enumerate(products, 1)
    ])

    ts = datetime(2026, 1, 25, 9, tzinfo=UTC)
    maps = []
    for n, m in enumerate(_json("seat_maps.json"), 1):
        decks = [prune_deck(normalize_deck(d))[0] for d in m["decks"]]
        by_cabin, sellable = map_totals(decks)
        maps.append(dict(id=n, name=m["name"], aircraft_code=m["aircraftCode"], has_row13=m.get("hasRow13", True), decks=decks, registrations=sorted(m.get("registrations", [])),
                         seats_by_cabin=by_cabin, sellable_seats=sellable, created_at=ts, updated_at=ts, updated_by="Admin"))
    db.execute(insert(SeatMap), maps)
    if db.get_bind().dialect.name == "postgresql":
        # Explicit ids: move the sequences past them.
        for table in ("ancillary_categories", "ancillaries", "seat_maps"):
            db.execute(text(f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), (SELECT max(id) FROM {table}))"))
    db.flush()
    _seed_pricing(db)
    return {"ancillaryCategories": len(cats), "ancillaries": len(products), "seatMaps": len(maps)}


def _rule(id_: str, target: dict, price: int, product: int | None, remarks: str, pax: str = "") -> dict:
    return {"id": id_, "deck": 0, "target": target, "price": price, "passengerType": pax, "ancillaryId": product, "remarks": remarks}


def _seed_pricing(db: Session) -> None:
    ts = datetime(2026, 2, 1, 9, tzinfo=UTC)
    product = lambda code: db.scalar(select(Ancillary.id).where(Ancillary.code == code))  # noqa: E731
    by_name = {m.name: m for m in db.scalars(select(SeatMap)).all()}
    b738 = by_name.get("Boeing 737-800 – J12 Y150")
    if b738:
        windows = [seat_key("c2", 13 + i, col) for i in range(12) for col in ("A", "F")]
        plan = {"currency": "BDT", "cityPairIds": [], "rules": [
            _rule("r1", {"kind": "ZONE", "zoneId": "z2"}, 1500, product("SEAT-LEG"), "Extra legroom"),
            _rule("r2", {"kind": "ZONE", "zoneId": "z3"}, 500, None, "Front of the cabin"),
            _rule("r3", {"kind": "ZONE", "zoneId": "z3"}, 250, None, "Child fare", "CHD"),
            _rule("r4", {"kind": "SEATS", "seats": windows}, 300, product("SEAT-WIN"), "Window seat"),
        ]}
        published = json.loads(json.dumps(plan)) | {"version": 1, "publishedAt": "2026-02-01T09:00:00Z", "publishedBy": "Admin"}
        db.add(SeatPricing(seat_map_id=b738.id, draft=plan, published=published, updated_at=ts, updated_by="Admin"))
    max8 = by_name.get("Boeing 737 MAX 8 – J8 Y192")
    if max8:
        plan = {"currency": "BDT", "cityPairIds": [], "rules": [_rule("r1", {"kind": "ZONE", "zoneId": "z2"}, 1200, product("SEAT-LEG"), "Extra legroom")]}
        db.add(SeatPricing(seat_map_id=max8.id, draft=plan, published=None, updated_at=ts, updated_by="Admin"))
