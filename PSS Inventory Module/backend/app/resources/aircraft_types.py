"""Aircraft Types (standard passenger weights per model): /aircraft-types."""

from datetime import datetime
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, Tracked, is_number
from app.models import AircraftModel, AircraftType
from app.schemas import ApiModel

WEIGHTS = (("man_weight", "manWeight", "Man"), ("woman_weight", "womanWeight", "Woman"), ("child_weight", "childWeight", "Child"), ("infant_weight", "infantWeight", "Infant"))


class AircraftTypeOut(ApiModel):
    id: int
    code: str
    description: str
    man_weight: float
    woman_weight: float
    child_weight: float
    infant_weight: float
    created_at: datetime
    updated_at: datetime
    updated_by: str


class AircraftTypeIn(ApiModel):
    code: Any = None
    man_weight: Any = None
    woman_weight: Any = None
    child_weight: Any = None
    infant_weight: Any = None


def validate(db: Session, i: AircraftTypeIn, existing: AircraftType | None) -> Errors:
    e: Errors = {}
    if not isinstance(i.code, str) or db.get(AircraftModel, i.code) is None:
        e["code"] = "Select an aircraft type from the list"
    else:
        clash = db.scalar(select(AircraftType).where(AircraftType.code == i.code))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["code"] = Conflict(f"Weights for {i.code} already exist — edit that record instead")
    for key, alias, label in WEIGHTS:
        v = getattr(i, key)
        if not is_number(v):
            e[alias] = f"{label} weight is required"
        elif v <= 0 or v > 200:
            e[alias] = f"{label} weight must be between 0 and 200 kg"
    return e


def apply(db: Session, row: AircraftType, i: AircraftTypeIn) -> None:
    row.code = i.code
    for key, _, _ in WEIGHTS:
        setattr(row, key, float(getattr(i, key)))
    # The description always comes from the catalogue.
    row.model = db.get(AircraftModel, i.code)


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    if not s:
        return stmt
    like = f"%{s}%"
    return stmt.join(AircraftModel, AircraftModel.code == AircraftType.code).where(or_(AircraftType.code.ilike(like), AircraftModel.description.ilike(like)))


kg = lambda v: f"{v:g} kg"  # noqa: E731

resource = Resource(
    path="/aircraft-types",
    entity_type="aircraft-type",
    tag="Aircraft Types",
    model=AircraftType,
    out=AircraftTypeOut,
    inp=AircraftTypeIn,
    label=lambda r: f"{r.code} - {r.description}",
    validate=validate,
    apply=apply,
    filters=filters,
    tracked=[Tracked("code", "Type"), *(Tracked(key, label, kg) for key, _, label in WEIGHTS)],
    describe_create=lambda r: "; ".join(f"{label}: {kg(getattr(r, key))}" for key, _, label in WEIGHTS),
)
