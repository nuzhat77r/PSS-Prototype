"""Seat Mapping: /seat-maps (+ duplicate, by-registration) and seat-selection pricing
(/seat-pricing, /seat-maps/{id}/pricing, /seat-maps/{id}/pricing/publish)."""

import copy
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Body
from sqlalchemy import String, cast, or_, select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.catalog.ancillary import CURRENCIES
from app.catalog.seat_pricing import coverage, empty_plan, normalize_plan, plan_issues, same_plan, summary, validate_plan
from app.catalog.seatmap import cabins_text, map_totals, normalize_deck, prune_deck, validate_seat_map
from app.crud import Errors, Resource, Tracked, input_model, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.models import Aircraft, AircraftCabin, AircraftModel, Ancillary, AncillaryCategory, CityPair, SeatMap, SeatPricing
from app.schemas import ApiModel

ENTITY, PRICING = "seat-map", "seat-pricing"


class SeatMapOut(ApiModel):
    id: int
    name: str
    aircraft_code: str
    has_row13: bool
    decks: list[dict]
    registrations: list[str]
    seats_by_cabin: dict[str, int]
    sellable_seats: int
    created_at: datetime
    updated_at: datetime
    updated_by: str


SeatMapIn = input_model(SeatMapOut, "SeatMapIn", frozenset({"id", "seats_by_cabin", "sellable_seats", "created_at", "updated_at", "updated_by"}))


def normalize(i: Any) -> dict:
    """Stale references (to rows or seats the layout no longer has) are dropped before validation."""
    regs = sorted({r.strip().upper() for r in (i.registrations or []) if isinstance(r, str) and r.strip()}) if isinstance(i.registrations, list) else []
    return {
        "name": i.name.strip() if isinstance(i.name, str) else "",
        "aircraft_code": i.aircraft_code.strip().upper() if isinstance(i.aircraft_code, str) else "",
        "has_row13": i.has_row13 is not False,
        "decks": [prune_deck(normalize_deck(d))[0] for d in (i.decks if isinstance(i.decks, list) else [])],
        "registrations": regs,
    }


def validate(db: Session, i: Any, existing: SeatMap | None) -> Errors:
    m = normalize(i)
    active = set(db.scalars(select(AircraftCabin.code).where(AircraftCabin.status == "active")).all())
    models = set(db.scalars(select(AircraftModel.code)).all())
    aircraft = {a.registration: a for a in db.scalars(select(Aircraft)).all()}
    others = [o for o in db.scalars(select(SeatMap)).all() if existing is None or o.id != existing.id]
    return validate_seat_map(m, active, models, aircraft, others)


def apply(db: Session, row: SeatMap, i: Any) -> None:
    for k, v in normalize(i).items():
        setattr(row, k, v)
    row.seats_by_cabin, row.sellable_seats = map_totals(row.decks)


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    like = f"%{s}%"
    reg = (q.get("registration") or "").strip().upper()
    assigned = q.get("assigned")
    regs = cast(SeatMap.registrations, String)
    return where_all(
        stmt,
        or_(SeatMap.name.ilike(like), SeatMap.aircraft_code.ilike(like), regs.ilike(like)) if s else None,
        SeatMap.aircraft_code == q["aircraftCode"] if q.get("aircraftCode") else None,
        regs.contains(f'"{reg}"') if reg else None,
        (regs != "[]") if assigned == "true" else (regs == "[]") if assigned == "false" else None,
    )


def layout_text(decks: list[dict]) -> str:
    return f"{len(decks)} deck(s), {sum(len(d['zones']) for d in decks)} zones, {sum(len(d['exitRows']) for d in decks)} exit rows"


resource = Resource(
    path="/seat-maps",
    entity_type=ENTITY,
    tag="Seat Maps",
    model=SeatMap,
    out=SeatMapOut,
    inp=SeatMapIn,
    label=lambda m: m.name,
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: (SeatMap.aircraft_code, SeatMap.name),
    before_delete=lambda db, m: f"“{m.name}” is assigned to {', '.join(m.registrations)}; unassign the tails first" if m.registrations else None,
    operations=frozenset({"list", "get", "create", "update", "delete"}),
    not_found="Seat map not found",
    tracked=[
        Tracked("name", "Name"), Tracked("aircraft_code", "Model"),
        Tracked("has_row13", "Row 13", lambda v: "numbered" if v else "skipped"),
        Tracked("registrations", "Tails", lambda v: ", ".join(v) or "none"),
        Tracked("seats_by_cabin", "Seats", cabins_text), Tracked("sellable_seats", "Sellable"),
        Tracked("decks", "Layout", layout_text),
    ],
    describe_create=lambda m: f"{m.aircraft_code}, {cabins_text(m.seats_by_cabin)}, {len(m.decks)} deck{'s' if len(m.decks) > 1 else ''}",
)


def _map(db: Session, id_: int) -> SeatMap:
    m = db.get(SeatMap, id_)
    if m is None:
        raise ApiError(404, "Seat map not found")
    return m


def add_routes(router: APIRouter) -> None:
    by_alias = {"response_model": SeatMapOut, "response_model_by_alias": True}

    @router.get("/by-registration/{reg}", **by_alias)
    def by_registration(db: Db, reg: str):
        """The seat map a tail flies, for booking and DCS."""
        m = next((s for s in db.scalars(select(SeatMap)).all() if reg.upper() in s.registrations), None)
        if m is None:
            raise ApiError(404, f"No seat map is assigned to {reg}")
        return m

    @router.post("/{id_}/duplicate", status_code=201, **by_alias)
    def duplicate(db: Db, now: Now, user: User, id_: int):
        """The layout under a new name, with no tails assigned."""
        src = _map(db, id_)
        names = {n.lower() for n in db.scalars(select(SeatMap.name)).all()}
        name, n = f"{src.name} (copy)"[:60], 2
        while name.lower() in names:
            name, n = f"{src.name} (copy {n})"[:60], n + 1
        c = SeatMap(
            name=name, aircraft_code=src.aircraft_code, has_row13=src.has_row13, decks=copy.deepcopy(src.decks), registrations=[],
            seats_by_cabin=dict(src.seats_by_cabin), sellable_seats=src.sellable_seats, created_at=now, updated_at=now, updated_by=user,
        )
        db.add(c)
        db.flush()
        log(db, ENTITY, c.id, c.name, "create", f"Duplicated from “{src.name}” ({cabins_text(c.seats_by_cabin)})", user, now)
        db.commit()
        db.refresh(c)
        return c

    add_pricing_routes(router)


resource.extra.append(add_routes)


# ---------- pricing ----------


class PricingOut(ApiModel):
    seat_map_id: int
    draft: dict
    published: dict | None
    unpublished_changes: bool
    issues: list[str]
    updated_at: datetime | None
    updated_by: str | None


class PricingSummary(ApiModel):
    seat_map_id: int
    seat_map_name: str
    aircraft_code: str
    registrations: list[str]
    rule_count: int
    priced_seats: int
    min_price: float | None
    max_price: float | None
    currency: str
    published_version: int | None
    unpublished_changes: bool
    issues: int


def pricing_view(m: SeatMap) -> PricingOut:
    p = m.pricing
    draft = p.draft if p else empty_plan()
    published = p.published if p else None
    changes = not same_plan(draft, published) if published else bool(draft["rules"])
    return PricingOut(seat_map_id=m.id, draft=draft, published=published, unpublished_changes=changes, issues=plan_issues(m.decks, draft), updated_at=p.updated_at if p else None, updated_by=p.updated_by if p else None)


def seat_product_ids(db: Session) -> set[int]:
    return set(db.scalars(select(Ancillary.id).join(AncillaryCategory, AncillaryCategory.id == Ancillary.category_id).where(Ancillary.status == "active", AncillaryCategory.kind == "seat")).all())


def plan_errors(db: Session, m: SeatMap, plan: dict) -> Errors:
    pairs = set(db.scalars(select(CityPair.id).where(CityPair.status == "active")).all())
    return validate_plan(m.decks, plan, set(CURRENCIES), pairs, seat_product_ids(db))


def add_pricing_routes(router: APIRouter) -> None:
    by_alias = {"response_model": PricingOut, "response_model_by_alias": True}

    @router.get("/{id_}/pricing", **by_alias)
    def get_pricing(db: Db, id_: int):
        return pricing_view(_map(db, id_))

    @router.put("/{id_}/pricing", **by_alias)
    def save_draft(db: Db, now: Now, user: User, id_: int, body: Any = Body(None)):
        """Save the draft. References to seats or zones that no longer exist are allowed (reported as issues)
        but block publishing."""
        m = _map(db, id_)
        plan = normalize_plan(body)
        errors = plan_errors(db, m, plan)
        if errors:
            raise ApiError(400, "Validation failed", errors)
        before = m.pricing.draft if m.pricing else empty_plan()
        if m.pricing is None:
            m.pricing = SeatPricing(draft=plan, published=None)
        if plan != before:
            m.pricing.draft, m.pricing.updated_at, m.pricing.updated_by = plan, now, user
            log(db, PRICING, m.id, m.name, "update", f"Draft: {summary(m.decks, before)} → {summary(m.decks, plan)}", user, now)
        db.commit()
        return pricing_view(m)

    @router.post("/{id_}/pricing/publish", **by_alias)
    def publish(db: Db, now: Now, user: User, id_: int):
        """Publish the draft as the next version (what booking channels sell)."""
        m = _map(db, id_)
        p = m.pricing
        if p is None or not p.draft["rules"]:
            raise ApiError(400, "Add at least one price before publishing")
        if issues := plan_issues(m.decks, p.draft):
            raise ApiError(400, f"Fix before publishing: {'; '.join(issues)}")
        if errors := plan_errors(db, m, p.draft):
            raise ApiError(400, f"Fix before publishing: {'; '.join(errors.values())}")
        if p.published and same_plan(p.draft, p.published):
            raise ApiError(409, f"Version {p.published['version']} already has these prices")
        version = (p.published["version"] if p.published else 0) + 1
        p.published = copy.deepcopy(p.draft) | {"version": version, "publishedAt": now.isoformat().replace("+00:00", "Z"), "publishedBy": user}
        log(db, PRICING, m.id, m.name, "status", f"Published version {version}: {summary(m.decks, p.draft)}", user, now)
        db.commit()
        return pricing_view(m)


pricing_router = APIRouter(tags=["Seat Maps"])


@pricing_router.get("/seat-pricing", response_model=list[PricingSummary], response_model_by_alias=True)
def pricing_summaries(db: Db):
    """Every seat map with its draft's coverage and published version."""
    out = []
    for m in db.scalars(select(SeatMap).order_by(SeatMap.aircraft_code, SeatMap.name)).all():
        v = pricing_view(m)
        seats, lo, hi = coverage(m.decks, v.draft)
        out.append(PricingSummary(
            seat_map_id=m.id, seat_map_name=m.name, aircraft_code=m.aircraft_code, registrations=m.registrations, rule_count=len(v.draft["rules"]),
            priced_seats=seats, min_price=lo, max_price=hi, currency=v.draft["currency"], published_version=v.published["version"] if v.published else None,
            unpublished_changes=v.unpublished_changes, issues=len(v.issues),
        ))
    return out
