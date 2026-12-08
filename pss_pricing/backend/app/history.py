"""History rows for every master-data write, pricingDataVersion, and GET /history."""

from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, Query, Request
from sqlalchemy import event, func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.deps import Db
from app.models import DataVersion, History
from app.schemas import ApiModel, Paginated


def current_user(x_user: Annotated[str | None, Header(alias="X-User", include_in_schema=False)] = None) -> str:
    """Who is making the change: the X-User header, or the configured default until authentication is added."""
    return (x_user or "").strip()[:80] or get_settings().default_user


User = Annotated[str, Depends(current_user)]


def current_version(db: Session) -> int:
    v = db.get(DataVersion, 1)
    return v.version if v else 1


def _reset(session: Session) -> None:
    session.info.pop("pricing_version_bumped", None)


def bump_version(db: Session, now: datetime) -> int:
    """Called by every master-data write, in the same transaction. Invalidates the engine's master-data cache."""
    v = db.get(DataVersion, 1)
    if v is None:
        v = DataVersion(id=1, version=1, updated_at=now)
        db.add(v)
    if not db.info.get("pricing_version_bumped"):  # one bump per transaction is enough
        v.version += 1
        v.updated_at = now
        db.info["pricing_version_bumped"] = True
        event.listen(db, "after_commit", _reset, once=True)
        event.listen(db, "after_rollback", _reset, once=True)
    db.flush()
    return v.version


def log(db: Session, entity: str, entity_id: Any, label: str, action: str, details: str, user: str, now: datetime,
        before: Any = None, after: Any = None, job_id: int | None = None) -> None:
    version = bump_version(db, now)
    db.add(History(entity=entity, entity_id=str(entity_id), label=label[:200], action=action, details=details, before=before, after=after,
                   user=user, at=now, job_id=job_id, pricing_data_version=version))


class HistoryOut(ApiModel):
    id: int
    entity: str
    entity_id: str
    label: str
    action: str
    details: str
    before: Any
    after: Any
    user: str
    at: datetime
    job_id: int | None
    pricing_data_version: int


class VersionOut(ApiModel):
    pricing_data_version: int
    updated_at: datetime | None


router = APIRouter(tags=["History"])


@router.get("/history", response_model=Paginated[HistoryOut], response_model_by_alias=True)
def history(
    db: Db,
    request: Request,
    entity: str | None = None,
    id_: Annotated[str | None, Query(alias="id")] = None,
    action: str | None = None,
    user: str | None = None,
):
    """Every master-data write, newest first. Filter by `entity` (e.g. `fare`, `fare-class`), `id`, `action`, `user`."""
    from app.crud import page_params

    q = select(History)
    if entity:
        q = q.where(History.entity == entity)
    if id_:
        q = q.where(History.entity_id == id_)
    if action:
        q = q.where(History.action == action)
    if user:
        q = q.where(History.user.ilike(f"%{user}%"))
    page, size = page_params(request)
    total = db.scalar(select(func.count()).select_from(q.subquery())) or 0
    rows = db.scalars(q.order_by(History.at.desc(), History.id.desc()).offset((page - 1) * size).limit(size)).all()
    return Paginated[HistoryOut](items=[HistoryOut.model_validate(r) for r in rows], total=total, page=page, page_size=size)


@router.get("/pricing-data-version", response_model=VersionOut, response_model_by_alias=True, tags=["Health"])
def pricing_data_version(db: Db):
    """The current pricingDataVersion. Every master-data write bumps it; quotes store the version they used."""
    v = db.get(DataVersion, 1)
    return VersionOut(pricing_data_version=v.version if v else 1, updated_at=v.updated_at if v else None)
