"""Aircraft Cabins: /aircraft-cabins."""

from datetime import datetime
from typing import Any

from pydantic import Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, Tracked, contains, is_int, sort_param, where_all
from app.models import Aircraft, AircraftCabin, SeatMap
from app.schemas import ApiModel

YES_NO = ("yes", "no")


class CabinOut(ApiModel):
    id: int
    name: str
    code: str
    show_bo: str = Field(alias="showBO")
    show_fo: str = Field(alias="showFO")
    show_agency: str = Field(alias="showAgency")
    status: str
    position: int | None = None
    created_at: datetime
    updated_at: datetime
    updated_by: str


class CabinIn(ApiModel):
    name: Any = None
    code: Any = None
    show_bo: Any = Field(None, alias="showBO")
    show_fo: Any = Field(None, alias="showFO")
    show_agency: Any = Field(None, alias="showAgency")
    status: Any = None
    position: Any = None


def validate(db: Session, i: CabinIn, existing: AircraftCabin | None) -> Errors:
    e: Errors = {}
    if not isinstance(i.name, str) or not i.name.strip():
        e["name"] = "Cabin name is required"
    elif len(i.name.strip()) > 60:
        e["name"] = "Cabin name must be 60 characters or fewer"
    if not isinstance(i.code, str) or len(i.code) != 1 or not ("A" <= i.code <= "Z"):
        e["code"] = "Cabin code must be a single letter A–Z"
    else:
        clash = db.scalar(select(AircraftCabin).where(AircraftCabin.code == i.code))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["code"] = Conflict(f"Cabin code {i.code} is already in use")
    if i.status not in ("active", "inactive"):
        e["status"] = "Status is required"
    if i.position not in (None, "") and not (is_int(i.position) and 1 <= i.position <= 99):
        e["position"] = "Position must be a whole number from 1 to 99"
    for key, alias in (("show_bo", "showBO"), ("show_fo", "showFO"), ("show_agency", "showAgency")):
        if getattr(i, key) not in YES_NO:
            e[alias] = "Must be yes or no"
    return e


def apply(db: Session, row: AircraftCabin, i: CabinIn) -> None:
    row.name, row.code, row.status = i.name.strip(), i.code, i.status
    row.show_bo, row.show_fo, row.show_agency = i.show_bo, i.show_fo, i.show_agency
    # Older clients don't send a position: keep the saved one.
    if "position" in i.model_fields_set or row.position is None:
        row.position = i.position if is_int(i.position) else None


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    if s:
        stmt = stmt.where(or_(AircraftCabin.name.ilike(f"%{s}%"), AircraftCabin.code.ilike(f"%{s}%")))
    return where_all(
        stmt,
        AircraftCabin.status == q["status"] if q.get("status") else None,
        contains(AircraftCabin.name, q.get("name")),
        contains(AircraftCabin.code, (q.get("code") or "").upper()),
        *(getattr(AircraftCabin, col) == q[param] if q.get(param) else None for col, param in (("show_bo", "showBO"), ("show_fo", "showFO"), ("show_agency", "showAgency"))),
    )


def in_use(db: Session, cabin: AircraftCabin) -> str | None:
    """A cabin can't be deleted while aircraft are configured with it."""
    tails = [a.registration for a in db.scalars(select(Aircraft)).all() if any(c.get("cabinCode") == cabin.code for c in a.cabins or [])]
    if tails:
        shown = ", ".join(tails[:3]) + (f" and {len(tails) - 3} more" if len(tails) > 3 else "")
        return f"Cabin {cabin.code} is configured on {shown}. Remove it from those aircraft or deactivate it instead"
    maps = [m.name for m in db.scalars(select(SeatMap)).all() if cabin.code in m.seats_by_cabin]
    if maps:
        return f"Cabin {cabin.code} is used by seat map “{maps[0]}”{f' and {len(maps) - 1} more' if len(maps) > 1 else ''}. Remove it there or deactivate it instead"
    return None


yn = lambda v: "Yes" if v == "yes" else "No"  # noqa: E731

resource = Resource(
    path="/aircraft-cabins",
    entity_type="aircraft-cabin",
    tag="Aircraft Cabins",
    model=AircraftCabin,
    out=CabinOut,
    inp=CabinIn,
    label=lambda c: f"{c.name} ({c.code})",
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: sort_param(q, {"id": AircraftCabin.id, "position": AircraftCabin.position, "name": AircraftCabin.name}, "id") if q.get("sort") else (AircraftCabin.id.desc(),),
    tracked=[
        Tracked("name", "Name"),
        Tracked("code", "Code"),
        Tracked("status", "Status"),
        Tracked("position", "Position"),
        Tracked("show_bo", "Show BO", yn),
        Tracked("show_fo", "Show FO", yn),
        Tracked("show_agency", "Show Agency", yn),
    ],
    describe_create=lambda c: f"Created cabin {c.name} with code {c.code}",
    describe_delete=lambda c: f"Deleted cabin {c.name} ({c.code})",
    before_delete=in_use,
    not_found="Cabin not found",
)
