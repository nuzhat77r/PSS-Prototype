"""Background Jobs: /background-jobs (read-only). Jobs are queued by schedule and offer-template changes."""

import re
from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Request
from sqlalchemy import func, select

from app.crud import page_params, where_all
from app.deps import Db
from app.errors import ApiError
from app.models import BackgroundJob, FlightSchedule
from app.schemas import ApiModel, Paginated

STATUSES = ("queued", "processing", "succeeded", "partial", "failed")


class JobFlightResult(ApiModel):
    flight_id: str
    outcome: Literal["applied", "skipped", "failed"]
    message: str


class BackgroundJobOut(ApiModel):
    id: int
    type: str
    schedule_id: int
    flight_number: str
    template_id: int
    template_name: str
    created_at: datetime
    created_by: str
    started_at: datetime | None
    finished_at: datetime | None
    status: str
    progress_pct: int
    total: int
    applied: int
    skipped: int
    failed: int
    #: Per-flight outcomes, once the job has finished.
    results: list[JobFlightResult]
    error: str | None
    #: The schedule's validity now (None once the schedule is deleted).
    schedule_start: date | None = None
    schedule_end: date | None = None


def out(j: BackgroundJob, validity: dict[int, tuple[date, date]] | None = None) -> BackgroundJobOut:
    done = j.status not in ("queued", "processing")
    start, end = (validity or {}).get(j.schedule_id, (None, None))
    return BackgroundJobOut.model_validate(j).model_copy(update={"results": [JobFlightResult.model_validate(r) for r in j.results] if done else [], "schedule_start": start, "schedule_end": end})


router = APIRouter(prefix="/background-jobs", tags=["Background Jobs"])


@router.get("", response_model=Paginated[BackgroundJobOut], response_model_by_alias=True)
def list_jobs(db: Db, request: Request):
    """Newest first. Filters: status, flightNumber (contains), scheduleId."""
    q = request.query_params
    fn = re.sub(r"\s", "", q.get("flightNumber") or "").upper()
    sid = q.get("scheduleId") or ""
    stmt = where_all(
        select(BackgroundJob),
        BackgroundJob.status == q["status"] if q.get("status") in STATUSES else None,
        BackgroundJob.flight_number.contains(fn) if fn else None,
        BackgroundJob.schedule_id == (int(sid) if sid.isdigit() else -1) if sid else None,
    )
    page, size = page_params(request)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(BackgroundJob.id.desc()).offset((page - 1) * size).limit(size)).all()
    validity = {i: (a, b) for i, a, b in db.execute(select(FlightSchedule.id, FlightSchedule.start_date, FlightSchedule.end_date).where(FlightSchedule.id.in_({j.schedule_id for j in rows}))).all()} if rows else {}
    return Paginated[BackgroundJobOut](items=[out(j, validity) for j in rows], total=total, page=page, page_size=size)


@router.get("/{id_}", response_model=BackgroundJobOut, response_model_by_alias=True)
def get_job(db: Db, id_: int):
    j = db.get(BackgroundJob, id_)
    if j is None:
        raise ApiError(404, "Job not found")
    return out(j)
