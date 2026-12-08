"""SSR groups (named sets of special service request codes): /ssr-groups."""

from datetime import datetime
from typing import Any

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, Tracked, where_all
from app.models import SsrCode, SsrGroup
from app.schemas import ApiModel


class SsrGroupOut(ApiModel):
    id: int
    name: str
    description: str
    codes: list[str]
    #: How often the group is applied (the list shows the most used first).
    usage: int = 0
    created_at: datetime
    updated_at: datetime
    updated_by: str


class SsrGroupIn(ApiModel):
    name: Any = None
    description: Any = None
    codes: list[Any] = []


def _codes(i: SsrGroupIn) -> list[str]:
    return list(dict.fromkeys(c.strip().upper() for c in i.codes if isinstance(c, str) and c.strip()))


def validate(db: Session, i: SsrGroupIn, existing: SsrGroup | None) -> Errors:
    e: Errors = {}
    name = i.name.strip() if isinstance(i.name, str) else ""
    if not name:
        e["name"] = "Group name is required"
    elif len(name) > 60:
        e["name"] = "Keep the name under 60 characters"
    else:
        clash = db.scalar(select(SsrGroup).where(func.lower(SsrGroup.name) == name.lower()))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["name"] = Conflict(f'A group named "{name}" already exists')
    if len((i.description or "").strip() if isinstance(i.description, str) else "") > 200:
        e["description"] = "Description must be 200 characters or fewer"
    codes = _codes(i)
    known = set(db.scalars(select(SsrCode.code)).all())
    unknown = [c for c in codes if c not in known]
    if not codes:
        e["codes"] = "Select at least one SSR code"
    elif unknown:
        e["codes"] = f"Unknown SSR codes: {', '.join(unknown)}"
    return e


def apply(db: Session, row: SsrGroup, i: SsrGroupIn) -> None:
    row.name, row.description, row.codes = i.name.strip(), (i.description or "").strip(), _codes(i)
    if row.id is None:
        # A new group is ranked at the top so it is immediately visible.
        row.usage = (db.scalar(select(func.max(SsrGroup.usage))) or 0) + 1


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    wanted = [c.strip().upper() for c in (q.get("codes") or "").split(",") if c.strip()]
    return where_all(
        stmt,
        or_(SsrGroup.name.ilike(f"%{s}%"), SsrGroup.description.ilike(f"%{s}%"), cast(SsrGroup.codes, String).ilike(f"%{s}%")) if s else None,
        # Any of the requested codes; codes are a JSON list of quoted strings.
        or_(*(cast(SsrGroup.codes, String).like(f'%"{c}"%') for c in wanted)) if wanted else None,
    )


def _describe_update(row: SsrGroup, default: str) -> str:
    """Wording of the prototype's activity log: a codes-only change is a "Code Update"."""
    if default.startswith("Codes:") and ";" not in default:
        return f'Updated codes of "{row.name}" ({len(row.codes)} code{"" if len(row.codes) == 1 else "s"})'
    what = "name" if default.startswith("Name:") else "description" if "Description:" in default else "codes"
    return f'Modified SSR group "{row.name}" - Updated {what} ({default})'


resource = Resource(
    path="/ssr-groups",
    entity_type="ssr-group",
    tag="SSR Groups",
    model=SsrGroup,
    out=SsrGroupOut,
    inp=SsrGroupIn,
    label=lambda r: r.name,
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: (SsrGroup.name.desc() if q.get("dir") == "desc" else SsrGroup.name,) if q.get("sort") == "name" else (SsrGroup.usage.desc(), SsrGroup.name),
    tracked=[Tracked("name", "Name"), Tracked("description", "Description"), Tracked("codes", "Codes", lambda v: ", ".join(v))],
    describe_create=lambda r: f'Created new SSR group "{r.name}" with ID {r.id}',
    describe_delete=lambda r: f'Deleted SSR group "{r.name}"',
    describe_update=_describe_update,
)
