"""The activity log every mutation writes to, and GET /activity-logs."""

from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.deps import Db, Now
from app.models import ActivityLog
from app.schemas import ApiModel

Action = Literal["create", "update", "status", "delete", "export", "view"]
MAX_ENTRIES = 1000


def current_user(x_user: Annotated[str | None, Header(alias="X-User", include_in_schema=False)] = None) -> str:
    """Who is making the change. Until authentication is added, an X-User header or the configured default."""
    return (x_user or "").strip()[:80] or get_settings().default_user


User = Annotated[str, Depends(current_user)]


def log(db: Session, entity_type: str, entity_id: object, label: str, action: Action, details: str, user: str, now: datetime) -> None:
    db.add(ActivityLog(entity_type=entity_type, entity_id=str(entity_id), entity_label=label, action=action, details=details, user=user, timestamp=now))


class ActivityLogEntry(ApiModel):
    id: int
    entity_type: str
    entity_id: str
    entity_label: str
    action: Action
    details: str
    user: str
    timestamp: datetime


router = APIRouter(tags=["Activity logs"])


@router.get("/activity-logs", response_model=list[ActivityLogEntry], response_model_by_alias=True)
def activity_logs(
    db: Db,
    entity_type: Annotated[str | None, Query(alias="entityType")] = None,
    entity_id: Annotated[str | None, Query(alias="entityId")] = None,
    search: str | None = None,
):
    """Newest first, at most 1,000 entries. `search` matches label, details, user or action."""
    q = select(ActivityLog)
    if entity_type:
        q = q.where(ActivityLog.entity_type == entity_type)
    if entity_id:
        q = q.where(ActivityLog.entity_id == entity_id)
    if search and search.strip():
        like = f"%{search.strip()}%"
        q = q.where(or_(ActivityLog.entity_label.ilike(like), ActivityLog.details.ilike(like), ActivityLog.user.ilike(like), ActivityLog.action.ilike(like)))
    return db.scalars(q.order_by(ActivityLog.timestamp.desc(), ActivityLog.id.desc()).limit(MAX_ENTRIES)).all()


class ActivityEventIn(ApiModel):
    """A non-mutating event worth recording: a data export, or a record/log being viewed."""

    entity_type: str
    entity_label: str
    action: Literal["export", "view"]
    details: str = ""
    entity_id: str | None = None


@router.post("/activity-logs", response_model=ActivityLogEntry, response_model_by_alias=True, status_code=201)
def record_activity(body: ActivityEventIn, db: Db, user: User, now: Now):
    """Record an export/view event (mutations are logged by their own endpoints)."""
    row = ActivityLog(
        entity_type=body.entity_type[:40], entity_id=(body.entity_id or body.entity_type)[:40], entity_label=body.entity_label[:200],
        action=body.action, details=body.details, user=user, timestamp=now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row
