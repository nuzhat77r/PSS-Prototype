"""Ancillary catalogue: /ancillary-categories, /ancillaries (+ /ancillaries/counts) and /uploads (product images)."""

import secrets
from datetime import datetime
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Request, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import String, cast, or_, select
from sqlalchemy.orm import Session

from app.catalog.ancillary import KIND_META, format_price, pick_attributes, validate_ancillary, validate_category
from app.audit import User, log
from app.config import get_settings
from app.crud import Errors, Resource, Tracked, input_model, is_int, where_all, yes_no
from app.deps import Config, Db, Now
from app.errors import ApiError
from app.models import Airport, Ancillary, AncillaryCategory, CityPair, SeatPricing
from app.resources import ancillary_seat_prices
from app.schemas import ApiModel

CATEGORY, PRODUCT = "ancillary-category", "ancillary"


class Subcategory(ApiModel):
    code: str
    label: str


class CategoryOut(ApiModel):
    id: int
    code: str
    name: str
    icon: str
    group_label: str
    description: str
    kind: str
    subcategories: list[Subcategory]
    status: str
    system: bool
    sort_order: int
    created_at: datetime
    updated_at: datetime
    updated_by: str


CategoryIn = input_model(CategoryOut, "CategoryIn", frozenset({"id", "system", "created_at", "updated_at", "updated_by"}))


class ProductOut(ApiModel):
    id: int
    category_id: int
    code: str
    name: str
    description: str
    subcategory: str | None
    tags: list[str]
    image_url: str | None
    price: float | None
    currency: str
    status: str
    featured: bool
    allow_partial_booking: bool
    booking_cutoff_hours: int | None
    attributes: dict
    applicability: dict
    tier_discount: dict
    created_at: datetime
    updated_at: datetime
    updated_by: str


ProductIn = input_model(ProductOut, "ProductIn")


class Count(ApiModel):
    category_id: int
    total: int
    active: int
    draft: int
    featured: int


class UploadResult(ApiModel):
    url: str
    bytes: int
    content_type: str


def _s(v: Any) -> str:
    return v.strip() if isinstance(v, str) else ""


# ---------- categories ----------


def normalize_category(i: Any) -> dict:
    subs = i.subcategories if isinstance(i.subcategories, list) else []
    return {
        "code": _s(i.code).lower(), "name": _s(i.name), "icon": _s(i.icon), "group_label": _s(i.group_label), "description": _s(i.description),
        "kind": i.kind, "status": i.status, "sort_order": i.sort_order if i.sort_order is not None else 0,
        "subcategories": [{"code": _s(s.get("code")).upper(), "label": _s(s.get("label"))} for s in subs if isinstance(s, dict)],
    }


def products_in(db: Session, category_id: int) -> list[Ancillary]:
    return list(db.scalars(select(Ancillary).where(Ancillary.category_id == category_id)).all())


def validate_category_in(db: Session, i: Any, existing: AncillaryCategory | None) -> Errors:
    d = normalize_category(i)
    others = [c for c in db.scalars(select(AncillaryCategory)).all() if existing is None or c.id != existing.id]
    e = validate_category(d, others)
    if existing is not None:
        # Changes that would strand existing products.
        products = products_in(db, existing.id)
        if d["code"] != existing.code:
            e["code"] = "The code can’t change after creation"
        if products and d["kind"] != existing.kind:
            e["kind"] = f"{len(products)} products depend on this kind; move or delete them first"
        kept = {s["code"] for s in d["subcategories"]}
        stranded = [s["label"] for s in existing.subcategories if s["code"] not in kept and any(p.subcategory == s["code"] for p in products)]
        if stranded:
            e["subcategories"] = f"Still used by products: {', '.join(stranded)}"
    return e


def apply_category(db: Session, row: AncillaryCategory, i: Any) -> None:
    for k, v in normalize_category(i).items():
        setattr(row, k, v)
    if row.system is None:
        row.system = False


def category_delete_guard(db: Session, c: AncillaryCategory) -> str | None:
    if c.system:
        return f"{c.name} is built in; deactivate it instead"
    n = len(products_in(db, c.id))
    return f"{c.name} still has {n} products" if n else None


categories = Resource(
    path="/ancillary-categories",
    entity_type=CATEGORY,
    tag="Ancillaries",
    model=AncillaryCategory,
    out=CategoryOut,
    inp=CategoryIn,
    label=lambda c: c.name,
    validate=validate_category_in,
    apply=apply_category,
    filters=lambda stmt, q: where_all(stmt, AncillaryCategory.status == q["status"] if q.get("status") else None),
    order_by=lambda q: (AncillaryCategory.sort_order, AncillaryCategory.name),
    before_delete=category_delete_guard,
    status_label=lambda s: "Active" if s == "active" else "Inactive",
    tracked=[
        Tracked("name", "Name"), Tracked("icon", "Icon"), Tracked("group_label", "Group"), Tracked("sort_order", "Order"),
        Tracked("subcategories", "Subcategories", lambda v: ", ".join(s["code"] for s in v) or "—"),
    ],
    describe_create=lambda c: f"{KIND_META.get(c.kind, ('Other',))[0]} category with {len(c.subcategories)} subcategories",
)


# ---------- products ----------


def next_code(db: Session, category: AncillaryCategory | None) -> str:
    """A free SKU for the category, e.g. BAG-0007."""
    prefix = (category.code if category else "ANC")[:3].upper()
    used = set(db.scalars(select(Ancillary.code)).all())
    n = 1
    while f"{prefix}-{n:04d}" in used:
        n += 1
    return f"{prefix}-{n:04d}"


def _num(v: Any) -> Any:
    if v is None or v == "":
        return None
    if isinstance(v, str):
        try:
            v = float(v)
        except ValueError:
            return v
    return int(v) if isinstance(v, float) and v.is_integer() else v


def normalize_product(db: Session, i: Any) -> tuple[dict, AncillaryCategory | None]:
    cat_id = i.category_id if is_int(i.category_id) else (int(i.category_id) if isinstance(i.category_id, str) and i.category_id.isdigit() else None)
    category = db.get(AncillaryCategory, cat_id) if cat_id is not None else None
    tags: list[str] = []
    for t in i.tags if isinstance(i.tags, list) else []:
        t = _s(t)
        if t and t.lower() not in {x.lower() for x in tags}:
            tags.append(t)
    app_ = i.applicability if isinstance(i.applicability, dict) else {}
    tier = i.tier_discount if isinstance(i.tier_discount, dict) else {}
    pairs: list = []
    for x in app_.get("cityPairIds") or []:
        x = _num(x)
        if x not in pairs:
            pairs.append(x)
    d = {
        "category_id": cat_id if cat_id is not None else -1,
        "code": _s(i.code).upper() or next_code(db, category),
        "name": _s(i.name), "description": _s(i.description),
        "subcategory": i.subcategory or None, "tags": tags, "image_url": _s(i.image_url) or None,
        "price": _num(i.price), "currency": i.currency, "status": i.status,
        "featured": bool(i.featured), "allow_partial_booking": bool(i.allow_partial_booking),
        "booking_cutoff_hours": _num(i.booking_cutoff_hours),
        "attributes": pick_attributes(category.kind if category else "generic", i.attributes),
        "applicability": {"cityPairIds": pairs, "passengerType": app_.get("passengerType") or ""},
        "tier_discount": {"tier": tier.get("tier") or "", "pct": _num(tier.get("pct"))},
    }
    return d, category


def _context(db: Session) -> tuple[set[str], set[int]]:
    airports = set(db.scalars(select(Airport.iata_code).where(Airport.status == "active")).all())
    pairs = set(db.scalars(select(CityPair.id).where(CityPair.status == "active")).all())
    return airports, pairs


def validate_product(db: Session, i: Any, existing: Ancillary | None) -> Errors:
    d, category = normalize_product(db, i)
    if d["status"] not in ("active", "inactive"):
        return {"status": "Status is required"}
    others = [p for p in db.scalars(select(Ancillary)).all() if existing is None or p.id != existing.id]
    return validate_ancillary(d, category, others, *_context(db))


def apply_product(db: Session, row: Ancillary, i: Any) -> None:
    d, _ = normalize_product(db, i)
    for k, v in d.items():
        setattr(row, k, v)


def as_dict(p: Ancillary) -> dict:
    return {c.key: getattr(p, c.key) for c in Ancillary.__table__.columns} | {"price": float(p.price) if p.price is not None else None}


def before_activate(db: Session, p: Ancillary, status: str) -> str | None:
    """Activating a draft runs the completeness checks it skipped."""
    if status != "active":
        return None
    others = [o for o in db.scalars(select(Ancillary)).all() if o.id != p.id]
    errors = validate_ancillary(as_dict(p) | {"status": "active"}, db.get(AncillaryCategory, p.category_id), others, *_context(db))
    return f"Can’t activate {p.code}: {'; '.join(errors.values())}" if errors else None


def used_by_seat_pricing(db: Session, p: Ancillary) -> str | None:
    for sp in db.scalars(select(SeatPricing)).all():
        plans = [sp.draft, *([sp.published] if sp.published else [])]
        if any(r.get("ancillaryId") == p.id for plan in plans for r in plan["rules"]):
            return f"{p.code} is used by seat pricing; remove it from the seat prices or make it a draft instead"
    return None


def product_filters(stmt, q):
    s = (q.get("search") or "").strip()
    like = f"%{s}%"
    featured = q.get("featured")
    cat = q.get("categoryId") or ""
    return where_all(
        stmt,
        Ancillary.category_id == (int(cat) if cat.isdigit() else -1) if cat else None,
        Ancillary.subcategory == q["subcategory"] if q.get("subcategory") else None,
        Ancillary.status == q["status"] if q.get("status") else None,
        Ancillary.featured == (featured == "true") if featured in ("true", "false") else None,
        or_(Ancillary.name.ilike(like), Ancillary.code.ilike(like), Ancillary.description.ilike(like), cast(Ancillary.tags, String).ilike(like)) if s else None,
    )


def product_order(q):
    sort = q.get("sort")
    if sort == "price":
        return (Ancillary.price.is_(None), Ancillary.price, Ancillary.name)
    if sort == "updated":
        return (Ancillary.updated_at.desc(), Ancillary.id.desc())
    if sort == "name":
        return (Ancillary.name,)
    return (Ancillary.featured.desc(), Ancillary.name)


products = Resource(
    path="/ancillaries",
    entity_type=PRODUCT,
    tag="Ancillaries",
    model=Ancillary,
    out=ProductOut,
    inp=ProductIn,
    label=lambda p: f"{p.code} {p.name}",
    validate=validate_product,
    apply=apply_product,
    filters=product_filters,
    order_by=product_order,
    before_status=before_activate,
    before_delete=used_by_seat_pricing,
    status_label=lambda s: "Active" if s == "active" else "Draft",
    tracked=[
        Tracked("name", "Name"), Tracked("code", "Code"), Tracked("category_id", "Category"),
        Tracked("price", "Price", lambda v: format_price(v, "")),
        Tracked("currency", "Currency"), Tracked("status", "Status", lambda v: "Active" if v == "active" else "Draft"),
        Tracked("featured", "Featured", yes_no), Tracked("subcategory", "Subcategory", lambda v: v or "—"),
        Tracked("booking_cutoff_hours", "Booking cut-off (h)", lambda v: "—" if v is None else str(v)),
        Tracked("tags", "Tags", lambda v: ", ".join(v) or "—"), Tracked("image_url", "Image", lambda v: "set" if v else "none"),
        Tracked("attributes", "Details", lambda v: ", ".join(f"{k}: {x}" for k, x in v.items()) or "—"),
        Tracked("applicability", "Applicability", lambda v: f"{len(v['cityPairIds']) or 'all'} routes, {v['passengerType'] or 'all passengers'}"),
        Tracked("tier_discount", "Tier discount", lambda v: f"{v['tier']} {v['pct']}%" if v.get("tier") else "none"),
    ],
    describe_create=lambda p: f"{p.code}, {format_price(float(p.price) if p.price is not None else None, p.currency)}{', saved as draft' if p.status == 'inactive' else ''}",
)

#: Registered before the /ancillaries collection so /counts isn't taken for an id.
extra = APIRouter(tags=["Ancillaries"])
extra.include_router(ancillary_seat_prices.router)


@extra.get("/ancillaries/counts", response_model=list[Count], response_model_by_alias=True)
def counts(db: Db):
    """Products per category: total, active, draft (inactive) and featured."""
    out = []
    for c in db.scalars(select(AncillaryCategory).order_by(AncillaryCategory.sort_order, AncillaryCategory.name)).all():
        mine = products_in(db, c.id)
        out.append(Count(category_id=c.id, total=len(mine), active=sum(p.status == "active" for p in mine), draft=sum(p.status == "inactive" for p in mine), featured=sum(p.featured for p in mine)))
    return out


class ResetResult(ApiModel):
    restored: int
    removed: int
    kept: int


@extra.post("/ancillaries/reset", response_model=ResetResult, response_model_by_alias=True)
def reset_to_defaults(db: Db, now: Now, user: User):
    """The prototype's "Reset to default data": restores every built-in product to its seeded state and removes the
    products added since, except those seat pricing still refers to (kept, and reported)."""
    import json

    from app.seed.catalog import DATA

    seeds = json.loads((DATA / "ancillaries.json").read_text(encoding="utf-8"))
    by_code = {p.code: p for p in db.scalars(select(Ancillary)).all()}
    restored = 0
    for s in seeds:
        row = by_code.pop(s["code"], None)
        if row is None:
            row = Ancillary(created_at=now)
            db.add(row)
        for col, val in dict(
            category_id=s["categoryId"], code=s["code"], name=s["name"], description=s.get("description", ""), subcategory=s.get("subcategory"), tags=s.get("tags", []),
            image_url=s.get("imageUrl"), price=s.get("price"), currency=s["currency"], status=s["status"], featured=s.get("featured", False),
            allow_partial_booking=s.get("allowPartialBooking", False), booking_cutoff_hours=s.get("bookingCutoffHours"), attributes=s.get("attributes", {}),
            applicability=s.get("applicability", {"cityPairIds": [], "passengerType": ""}), tier_discount=s.get("tierDiscount", {"tier": "", "pct": None}),
        ).items():
            setattr(row, col, val)
        row.updated_at, row.updated_by = now, user
        restored += 1
    removed = kept = 0
    for row in by_code.values():
        if used_by_seat_pricing(db, row):
            kept += 1
        else:
            db.delete(row)
            removed += 1
    log(db, PRODUCT, "all", "Ancillary catalogue", "update", f"Reset to default data: {restored} restored, {removed} removed, {kept} kept", user, now)
    db.commit()
    return ResetResult(restored=restored, removed=removed, kept=kept)


# ---------- uploads ----------

IMAGE_TYPES = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp"}
MAX_UPLOAD_BYTES = 2 * 1024 * 1024


def upload_dir() -> Path:
    d = Path(get_settings().upload_dir)
    d.mkdir(parents=True, exist_ok=True)
    return d


@extra.post("/uploads", response_model=UploadResult, status_code=201, response_model_by_alias=True)
async def upload(request: Request, settings: Config, file: UploadFile | None = None):
    """A product image (PNG, JPEG or WebP, at most 2 MB). Returns the URL it's served at."""
    if file is None:
        raise ApiError(400, 'Attach a file in the "file" field')
    if file.content_type not in IMAGE_TYPES:
        raise ApiError(400, "Only PNG, JPEG or WebP images are accepted")
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise ApiError(400, "Images must be 2 MB or smaller")
    if not _looks_like(data, file.content_type):
        raise ApiError(400, "The file isn’t a valid PNG, JPEG or WebP image")
    name = secrets.token_hex(12) + IMAGE_TYPES[file.content_type]
    (upload_dir() / name).write_bytes(data)
    base = settings.public_url.rstrip("/") if settings.public_url else str(request.base_url).rstrip("/")
    return UploadResult(url=f"{base}{settings.api_prefix}/uploads/{name}", bytes=len(data), content_type=file.content_type)


def _looks_like(data: bytes, content_type: str) -> bool:
    """Check the file's signature, not just the declared type."""
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    return data[:4] == b"RIFF" and data[8:12] == b"WEBP"


@extra.get("/uploads/{name}", include_in_schema=False)
def get_upload(name: str):
    ext = Path(name).suffix
    if not name.replace(ext, "").isalnum() or ext not in IMAGE_TYPES.values():
        raise ApiError(404, "Not found")
    path = upload_dir() / name
    if not path.is_file():
        raise ApiError(404, "Not found")
    media = next(t for t, x in IMAGE_TYPES.items() if x == ext)
    return FileResponse(path, media_type=media, headers={"Cache-Control": "public, max-age=31536000, immutable"})

