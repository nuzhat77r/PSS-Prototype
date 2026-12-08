"""Background jobs for bulk operations (NFR 3.6), following the Inventory module's job pattern.

A job is queued in the same transaction as the request that needs it. Once that transaction commits it runs
on a single worker thread, so jobs run one at a time in queue order. Jobs left PENDING or PROCESSING by a restart
are picked up again on startup (`resume_pending`). With `PRICING_JOBS_INLINE=true` (the tests) a job runs
inside the request instead.

Handlers are registered with `@handler("TYPE")` and receive `(db, job, ctx)`; they return the job's `result`.
Every master-data write they make goes through `app.history.log` (with `job_id`), so it is audited and bumps
pricingDataVersion like any other write.
"""

import logging
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Request
from sqlalchemy import event, func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.config import get_settings
from app.deps import Db, utc_now
from app.errors import ApiError
from app.models import Job
from app.schemas import ApiModel, Paginated

logger = logging.getLogger("pricing.jobs")
_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="pricing-jobs")
HANDLERS: dict[str, Callable[[Session, Job, "JobContext"], dict]] = {}
STATUSES = ("PENDING", "PROCESSING", "SUCCEEDED", "FAILED")


class JobContext:
    def __init__(self, job: Job, now: datetime) -> None:
        self.job, self.now, self.user = job, now, job.created_by

    def note(self, message: str) -> None:
        self.job.log = [*(self.job.log or []), {"at": utc_now().isoformat(), "message": message}]


def handler(job_type: str):
    def register(fn):
        HANDLERS[job_type] = fn
        return fn

    return register


def enqueue(db: Session, job_type: str, params: dict, description: str, user: str, now: datetime) -> Job:
    job = Job(type=job_type, description=description, status="PENDING", params=params, log=[], created_at=now, created_by=user)
    db.add(job)
    db.flush()
    if get_settings().jobs_inline:
        db.commit()
        run(db, job, now, commit=True)
    else:
        _submit_after_commit(db, job.id)
    return job


def run(db: Session, job: Job, now: datetime, commit: bool = False) -> None:
    fn = HANDLERS[job.type]
    job.status, job.started_at = "PROCESSING", utc_now()
    if commit:
        db.commit()
    ctx = JobContext(job, now)
    job_id = job.id
    try:
        job.result = fn(db, job, ctx)
        job.status = "SUCCEEDED"
    except Exception as e:  # nothing the job changed is kept; the failure is recorded on the job
        if not isinstance(e, ApiError):
            logger.exception("Job %s failed", job_id)
        error = e.message + (f": {e.errors}" if e.errors else "") if isinstance(e, ApiError) else f"Internal error: {type(e).__name__}: {e}"
        log = list(job.log or [])
        db.rollback()
        job = db.get(Job, job_id)
        job.status, job.error, job.log = "FAILED", error, log
    job.finished_at = utc_now()
    db.flush()
    if commit:
        db.commit()


def _submit_after_commit(db: Session, job_id: int) -> None:
    ids: list[int] = db.info.setdefault("pricing_jobs", [])
    ids.append(job_id)
    if len(ids) > 1:
        return
    bind = db.get_bind()

    def submit(session: Session) -> None:
        for i in session.info.pop("pricing_jobs", []):
            _executor.submit(_work, bind, i)

    def forget(session: Session) -> None:
        session.info.pop("pricing_jobs", None)

    event.listen(db, "after_commit", submit, once=True)
    event.listen(db, "after_rollback", forget, once=True)


def _work(bind: Engine, job_id: int) -> None:
    try:
        with Session(bind=bind, autoflush=False, expire_on_commit=False) as db:
            job = db.get(Job, job_id)
            if job is not None and job.status in ("PENDING", "PROCESSING"):
                run(db, job, utc_now(), commit=True)
    except Exception:
        logger.exception("Background job %s failed", job_id)


def resume_pending(bind: Engine) -> int:
    with Session(bind=bind) as db:
        ids = list(db.scalars(select(Job.id).where(Job.status.in_(("PENDING", "PROCESSING"))).order_by(Job.id)).all())
    for i in ids:
        _executor.submit(_work, bind, i)
    return len(ids)


class JobOut(ApiModel):
    id: int
    type: str
    description: str
    status: str
    params: Any
    result: Any
    log: Any
    total: int
    processed: int
    error: str | None
    created_at: datetime
    created_by: str
    started_at: datetime | None
    finished_at: datetime | None


router = APIRouter(prefix="/jobs", tags=["Background jobs"])


@router.get("", response_model=Paginated[JobOut], response_model_by_alias=True)
def list_jobs(db: Db, request: Request):
    """Newest first. Filters: `type` (FARE_GLOBAL_MODIFICATION, TAX_GLOBAL_MODIFICATION, PENALTY_COPY), `status`."""
    from app.crud import page_params

    q = request.query_params
    stmt = select(Job)
    if q.get("type"):
        stmt = stmt.where(Job.type == q["type"])
    if (q.get("status") or "").upper() in STATUSES:
        stmt = stmt.where(Job.status == q["status"].upper())
    page, size = page_params(request)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Job.id.desc()).offset((page - 1) * size).limit(size)).all()
    return Paginated[JobOut](items=[JobOut.model_validate(j) for j in rows], total=total, page=page, page_size=size)


@router.get("/{id_}", response_model=JobOut, response_model_by_alias=True)
def get_job(db: Db, id_: int):
    j = db.get(Job, id_)
    if j is None:
        raise ApiError(404, "Job not found")
    return j


@router.post("/{id_}/retry", response_model=JobOut, response_model_by_alias=True)
def retry_job(db: Db, id_: int):
    """Re-run a FAILED job with the same parameters."""
    j = db.get(Job, id_)
    if j is None:
        raise ApiError(404, "Job not found")
    if j.status != "FAILED":
        raise ApiError(409, "Only a failed job can be retried")
    j.status, j.error, j.result, j.finished_at = "PENDING", None, None, None
    db.flush()
    db.commit()
    if get_settings().jobs_inline:
        run(db, j, utc_now(), commit=True)
    else:
        _executor.submit(_work, db.get_bind(), j.id)
    db.refresh(j)
    return j
