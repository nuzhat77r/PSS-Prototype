"""Background jobs that apply a schedule's offer template to its flights that haven't departed yet.

A job is queued in the same transaction as the change that needs it (a schedule save, split or extend,
or a template's allocation changing). Once that transaction commits it runs on a single worker thread,
so jobs run one at a time in the order they were queued; progress is committed every CHUNK flights.
Jobs left queued or half-done by a restart are picked up again on startup (`resume_pending`).

With `PSS_JOBS_INLINE=true` (the tests) a job runs immediately inside the request instead.
"""

import logging
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import and_, event, func, or_, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, selectinload

from app.audit import log
from app.config import get_settings
from app.dates import utc_now
from app.flights.generation import cabin_layout, effective_aircraft
from app.models import (
    Aircraft,
    BackgroundJob,
    Booking,
    DatedFlight,
    Flight,
    FlightSchedule,
    OfferTemplate,
    Passenger,
)
from app.offers.allocation import check_applicability, group_by_key, rbd_offer

logger = logging.getLogger("pss.jobs")
CHUNK = 50
_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="pss-jobs")


def modified(df: DatedFlight) -> bool:
    """Edited individually in the Flight List (aircraft, times or sales)."""
    return bool(df.aircraft_registration or df.leg_times or df.sales_open is not None)


def _route(legs: list[dict]) -> str:
    return "-".join([legs[0]["origin"], *(l["destination"] for l in legs)]) if legs else ""


def pending_flights(db: Session, schedule_id: int, after: datetime) -> list[DatedFlight]:
    """The schedule's dated flights whose first leg departs after `after`, in date order."""
    first_std = select(Flight.std).where(Flight.dated_flight_id == DatedFlight.id, Flight.leg_index == 0).scalar_subquery()
    stmt = select(DatedFlight).where(DatedFlight.schedule_id == schedule_id, first_std > after).order_by(DatedFlight.date).options(selectinload(DatedFlight.legs))
    return list(db.scalars(stmt).unique().all())


def enqueue(db: Session, schedule: FlightSchedule, user: str, now: datetime, *, inline: bool | None = None) -> BackgroundJob | None:
    """Queue applying the schedule's template (none assigned: nothing to do). `inline` overrides the setting (the seed runs jobs at once)."""
    template = db.get(OfferTemplate, schedule.offer_template_id) if schedule.offer_template_id else None
    if template is None:
        return None
    total = len(pending_flights(db, schedule.id, now))
    job = BackgroundJob(
        schedule_id=schedule.id, flight_number=schedule.flight_number, template_id=template.id, template_name=template.name,
        created_at=now, created_by=user, status="queued", progress_pct=0, total=total, applied=0, skipped=0, failed=0, results=[],
    )
    db.add(job)
    db.flush()
    log(db, "flight-schedule", schedule.id, f"{schedule.flight_number} {_route(schedule.legs)}", "update",
        f"Offer template {template.id} {template.name} queued for {total} flights (job #{job.id})", user, now)
    if get_settings().jobs_inline if inline is None else inline:
        run(db, job, now)
    else:
        _submit_after_commit(db, job.id)
    return job


def _submit_after_commit(db: Session, job_id: int) -> None:
    ids: list[int] = db.info.setdefault("pss_jobs", [])
    ids.append(job_id)
    if len(ids) > 1:
        return
    bind = db.get_bind()

    def submit(session: Session) -> None:
        for i in session.info.pop("pss_jobs", []):
            _executor.submit(_work, bind, i)

    def forget(session: Session) -> None:
        session.info.pop("pss_jobs", None)

    event.listen(db, "after_commit", submit, once=True)
    event.listen(db, "after_rollback", forget, once=True)


def _work(bind: Engine, job_id: int) -> None:
    try:
        with Session(bind=bind, autoflush=False, expire_on_commit=False) as db:
            job = db.get(BackgroundJob, job_id)
            if job is not None and job.status in ("queued", "processing"):
                run(db, job, utc_now(), commit=True)
    except Exception:
        logger.exception("Background job %s failed", job_id)
        with Session(bind=bind) as db:
            job = db.get(BackgroundJob, job_id)
            if job is not None:
                job.status, job.error, job.finished_at = "failed", "Internal error while applying the template", utc_now()
                db.commit()


def resume_pending(bind: Engine) -> int:
    """On startup: re-run jobs a restart interrupted (they start over; applying twice is harmless)."""
    with Session(bind=bind) as db:
        ids = list(db.scalars(select(BackgroundJob.id).where(BackgroundJob.status.in_(("queued", "processing"))).order_by(BackgroundJob.id)).all())
    for i in ids:
        _executor.submit(_work, bind, i)
    return len(ids)


# ---------- applying ----------


@dataclass
class Fleet:
    """What applying needs to know about the fleet and the clock, loaded once per job."""

    db: Session
    now: datetime
    #: registration → [(cabin, seats)]
    layouts: dict[str, list[tuple[str, int]]]
    #: registration → IATA aircraft type (e.g. "738")
    types: dict[str, str]

    @classmethod
    def load(cls, db: Session, now: datetime) -> "Fleet":
        fleet = db.scalars(select(Aircraft)).all()
        return cls(db, now, {a.registration: cabin_layout(a) for a in fleet}, {a.registration: a.aircraft_code for a in fleet})


def booked_seats(db: Session, df: DatedFlight, now: datetime) -> tuple[dict[str, int], dict[str, int]]:
    """Seats booked per RBD and per cabin on the flight's busiest leg (active bookings, infants excluded, as the RBD Offer counts them)."""
    leg_ids = [f.id for f in df.legs]
    if not leg_ids:
        return {}, {}
    active = and_(Booking.created_at <= now, or_(Booking.cancelled_at.is_(None), Booking.cancelled_at > now))
    rows = db.execute(
        select(Passenger.flight_id, Passenger.cabin_code, Passenger.rbd, func.count())
        .join(Booking, Booking.id == Passenger.booking_id)
        .where(Passenger.flight_id.in_(leg_ids), Passenger.pax_type != "INF", active)
        .group_by(Passenger.flight_id, Passenger.cabin_code, Passenger.rbd)
    ).all()
    per_leg_rbd: dict[int, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    per_leg_cabin: dict[int, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for leg, cabin, rbd, n in rows:
        per_leg_rbd[leg][rbd] += n
        per_leg_cabin[leg][cabin] += n
    by_rbd: dict[str, int] = {}
    by_cabin: dict[str, int] = {}
    for counts, out in ((per_leg_rbd, by_rbd), (per_leg_cabin, by_cabin)):
        for leg in counts.values():
            for k, n in leg.items():
                out[k] = max(out.get(k, 0), n)
    return by_rbd, by_cabin


def overbooked(template: OfferTemplate, caps: dict[str, int], booked: tuple[dict[str, int], dict[str, int]]) -> list[str]:
    """Where the flight already has more bookings than the template now authorizes, e.g. "D: 5 booked, 3 authorized".

    Authorized is as on the RBD Offer screen: an RBD's offer + its overbook offer (0 when force-closed);
    a cabin's capacity (as capped for this aircraft) + its overbook seats.
    """
    by_rbd, by_cabin = booked
    a = {**template.allocation, "cabins": [{**c, "capacity": caps.get(c["cabinCode"], c["capacity"])} for c in template.allocation["cabins"]]}
    out = []
    for c in a["cabins"]:
        authorized = c["capacity"] + c["overbookSeats"]
        if by_cabin.get(c["cabinCode"], 0) > authorized:
            out.append(f"Cabin {c['cabinCode']}: {by_cabin[c['cabinCode']]} booked, {authorized} authorized")
    for r in a["rbds"]:
        if group_by_key(a, r["groupKey"]) is None:
            continue
        authorized = 0 if r["forceClosing"] else rbd_offer(a, r) + r["overbookOffer"]
        if by_rbd.get(r["rbdCode"], 0) > authorized:
            out.append(f"{r['rbdCode']}: {by_rbd[r['rbdCode']]} booked, {authorized} authorized")
    return out


def apply_to_flight(template: OfferTemplate, schedule: FlightSchedule, df: DatedFlight, fleet: Fleet) -> dict:
    """One flight's outcome. Stores the template and the capacities used on the flight when applied.

    The template's restrictions are checked against the flight itself: the aircraft flying that date (a per-date
    swap included), the route and the flight number. A flight they don't allow fails and keeps what it had.
    Bookings above what the template now authorizes don't stop it being applied; they're listed as warnings.
    """
    options = schedule.offer_options or {}
    if df.status == "cancelled":
        return {"flightId": df.code, "outcome": "skipped", "message": "Cancelled"}
    if modified(df) and not options.get("overwriteManualChanges"):
        return {"flightId": df.code, "outcome": "skipped", "message": "Edited individually; not overwritten"}
    reg = effective_aircraft(schedule, df)
    route = [schedule.legs[0]["origin"], *(l["destination"] for l in schedule.legs)] if schedule.legs else []
    allowed = check_applicability(template.restrictions, fleet.types.get(reg, ""), route, schedule.flight_number)
    if not allowed["applies"]:
        return {"flightId": df.code, "outcome": "failed", "message": "Not authorized by the template's restrictions: " + "; ".join(allowed["reasons"])}
    seats = dict(fleet.layouts.get(reg, []))
    problems, caps = [], {}
    for c in template.allocation["cabins"]:
        have = seats.get(c["cabinCode"])
        if have is None:
            problems.append(f"aircraft {reg} has no {c['cabinCode']} cabin")
        elif c["capacity"] > have and not options.get("limitToAircraftCapacity"):
            problems.append(f"template needs {c['capacity']} {c['cabinCode']} seats, aircraft has {have}")
        else:
            caps[c["cabinCode"]] = min(c["capacity"], have)
    if problems:
        return {"flightId": df.code, "outcome": "failed", "message": "; ".join(problems)}
    df.offer_template_id, df.offer_capacities = template.id, caps
    capped = [c for c in template.allocation["cabins"] if caps[c["cabinCode"]] < c["capacity"]]
    message = "Capped " + ", ".join(f"{c['cabinCode']} {c['capacity']}→{caps[c['cabinCode']]}" for c in capped) if capped else "Applied"
    warnings = overbooked(template, caps, booked_seats(fleet.db, df, fleet.now))
    if warnings:
        return {"flightId": df.code, "outcome": "applied", "message": "; ".join([message, *warnings]), "warnings": warnings}
    return {"flightId": df.code, "outcome": "applied", "message": message}


def final_status(job: BackgroundJob) -> str:
    """Skipped flights (cancelled, edited individually) don't make a job fail. Failed flights, or applied ones
    left with more bookings than the template authorizes, make it "partial" ("failed" when nothing was applied)."""
    warned = any(r.get("warnings") for r in job.results or [])
    if job.failed == 0 and not warned:
        return "succeeded"
    return "partial" if job.applied else "failed"


def superseded_reason(db: Session, job: BackgroundJob) -> str | None:
    """Why the job must not (or no longer) apply its template, or None while it still should.

    Re-reads the schedule from the database, so a change committed by another request after the job was
    queued is seen. The job doesn't store offer options: they're read from the schedule as each flight is
    applied, so a change to them alone never makes the job stale.
    """
    db.flush()  # never let the re-read below discard this session's own pending changes
    schedule = db.get(FlightSchedule, job.schedule_id, populate_existing=True)
    if schedule is None:
        return "The schedule was deleted"
    if schedule.status != "active":
        return "Cancelled: the schedule was deactivated after this job was queued"
    if schedule.offer_template_id is None:
        return "Cancelled: the schedule's offer template was removed after this job was queued"
    if schedule.offer_template_id != job.template_id:
        return f"Superseded: the schedule now uses offer template {schedule.offer_template_id}"
    return None


def _stop(db: Session, job: BackgroundJob, reason: str, finished_at: datetime, commit: bool) -> None:
    """Ends a job that can't (or can no longer) apply its template; flights already done stay as they are."""
    job.status, job.error, job.finished_at = "failed", reason, finished_at
    logger.info("Background job %s stopped: %s", job.id, reason)
    if commit:
        db.commit()
    else:
        db.flush()


def run(db: Session, job: BackgroundJob, now: datetime, commit: bool = False) -> None:
    """Apply the job's template to the flights of its schedule not yet departed when it was queued.

    Before starting and before each chunk the job checks it is still current (`superseded_reason`): once the
    schedule is deleted or deactivated, or its template changed or cleared, the job stops as "failed" with the
    reason in `error` rather than re-applying a template the schedule no longer uses.
    """
    finished = lambda: utc_now() if commit else now  # noqa: E731
    job.status, job.started_at, job.progress_pct = "processing", now, 0
    job.results, job.applied, job.skipped, job.failed, job.error = [], 0, 0, 0, None
    reason = superseded_reason(db, job)
    if reason is not None:
        _stop(db, job, reason, finished(), commit)
        return
    schedule = db.get(FlightSchedule, job.schedule_id)
    template = db.get(OfferTemplate, job.template_id)
    if template is None:
        _stop(db, job, "The offer template was deleted", finished(), commit)
        return
    if commit:
        db.commit()
    fleet = Fleet.load(db, now)
    flights = pending_flights(db, schedule.id, job.created_at)
    job.total = len(flights)
    results: list[dict] = []
    for n, df in enumerate(flights, 1):
        if n > 1 and (n - 1) % CHUNK == 0:
            # A new chunk: everything before it is committed; check the schedule hasn't moved on meanwhile.
            reason = superseded_reason(db, job)
            if reason is not None:
                job.results, job.progress_pct = list(results), (n - 1) * 100 // len(flights)
                _stop(db, job, reason, finished(), commit)
                return
            schedule = db.get(FlightSchedule, job.schedule_id)
        r = apply_to_flight(template, schedule, df, fleet)
        results.append(r)
        setattr(job, r["outcome"], getattr(job, r["outcome"]) + 1)
        if commit and n % CHUNK == 0 and n < len(flights):
            job.progress_pct = n * 100 // len(flights)
            job.results = list(results)
            db.commit()
    job.results, job.progress_pct = results, 100
    job.status, job.finished_at = final_status(job), finished()
    if commit:
        db.commit()
    else:
        db.flush()
