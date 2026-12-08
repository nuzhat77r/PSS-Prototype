"""Stale offer-template jobs, summer-time switches and the catch-all JSON error handler (fixture `master`; clock 2026-09-24 06:00Z)."""

import logging
from datetime import date
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel
from sqlalchemy import select

from app.errors import ApiError, install_error_handlers
from app.flights.timing import SUMMER_SWITCH_UTC, to_utc, utc_offset_hours
from app.models import BackgroundJob, DatedFlight, FlightSchedule
from app.offers import jobs as runner
from tests.conftest import NOW
from tests.test_master_data import API
from tests.test_schedules_flights import create

TEMPLATE = 102  # "CGP-Domestic BOEING", fits S2-AGF


# ---------- stale jobs ----------


def _templates(db, schedule_id: int) -> set:
    return set(db.scalars(select(DatedFlight.offer_template_id).where(DatedFlight.schedule_id == schedule_id)).all())


def _queue(db, schedule: FlightSchedule) -> BackgroundJob:
    """A job queued for the schedule's current template but not yet run (as when the worker is busy)."""
    job = BackgroundJob(
        schedule_id=schedule.id, flight_number=schedule.flight_number, template_id=schedule.offer_template_id, template_name="CGP-Domestic BOEING",
        created_at=NOW, created_by="Tester", status="queued", progress_pct=0, total=0, applied=0, skipped=0, failed=0, results=[],
    )
    db.add(job)
    db.flush()
    return job


def _schedule_without_applied_template(master) -> int:
    """A schedule using TEMPLATE whose flights don't carry it yet, so any re-application would show."""
    s = create(master, offerTemplateId=TEMPLATE)
    with master.session() as db:
        for df in db.scalars(select(DatedFlight).where(DatedFlight.schedule_id == s["id"])):
            df.offer_template_id, df.offer_capacities = None, None
        db.commit()
    return s["id"]


def test_job_for_a_cleared_template_does_not_reapply_it_on_the_worker(master):
    sid = _schedule_without_applied_template(master)
    with master.session() as db:
        schedule = db.get(FlightSchedule, sid)
        job = _queue(db, schedule)
        schedule.offer_template_id = None  # cleared before the worker gets to the job
        db.commit()
        job_id = job.id
    runner._work(master.session.kw["bind"], job_id)
    with master.session() as db:
        job = db.get(BackgroundJob, job_id)
        assert (job.status, job.applied, job.results) == ("failed", 0, [])
        assert job.error == "Cancelled: the schedule's offer template was removed after this job was queued"
        assert _templates(db, sid) == {None}
    api = master.get(f"{API}/background-jobs/{job_id}").json()
    assert (api["status"], api["error"]) == ("failed", job.error)


@pytest.mark.parametrize(
    ("change", "reason"),
    [
        ({"offer_template_id": 101}, "Superseded: the schedule now uses offer template 101"),
        ({"status": "inactive"}, "Cancelled: the schedule was deactivated after this job was queued"),
    ],
)
def test_job_stops_when_the_schedule_moved_on(master, change, reason):
    sid = _schedule_without_applied_template(master)
    with master.session() as db:
        schedule = db.get(FlightSchedule, sid)
        job = _queue(db, schedule)
        for k, v in change.items():
            setattr(schedule, k, v)
        runner.run(db, job, NOW)
        assert (job.status, job.error, job.applied) == ("failed", reason, 0)
        assert _templates(db, sid) == {None}


def test_job_for_a_deleted_schedule_fails(master):
    sid = _schedule_without_applied_template(master)
    with master.session() as db:
        job = _queue(db, db.get(FlightSchedule, sid))
        job.schedule_id = 999_999
        runner.run(db, job, NOW)
        assert (job.status, job.error) == ("failed", "The schedule was deleted")


def test_job_stops_between_chunks_once_the_template_is_cleared(master, monkeypatch):
    """The check is repeated before each chunk: flights done before the change keep the template, later ones don't get it."""
    sid = _schedule_without_applied_template(master)
    monkeypatch.setattr(runner, "CHUNK", 2)
    real_apply = runner.apply_to_flight
    calls = []

    def apply_then_clear(template, schedule, df, layouts):
        calls.append(df.code)
        r = real_apply(template, schedule, df, layouts)
        if len(calls) == 1:  # another request clears the template while the first chunk is running
            with master.session() as other:
                other.get(FlightSchedule, sid).offer_template_id = None
                other.commit()
        return r

    monkeypatch.setattr(runner, "apply_to_flight", apply_then_clear)
    with master.session() as db:
        job = _queue(db, db.get(FlightSchedule, sid))
        db.commit()
        runner.run(db, job, NOW, commit=True)
        assert len(calls) == 2  # the first chunk (2 flights), then it stopped
        assert (job.status, job.applied, len(job.results), job.progress_pct) == ("failed", 2, 2, 33)
        assert job.error == "Cancelled: the schedule's offer template was removed after this job was queued"
    with master.session() as db:
        templated = db.scalars(select(DatedFlight.offer_template_id).where(DatedFlight.schedule_id == sid).order_by(DatedFlight.date)).all()
        assert templated == [TEMPLATE, TEMPLATE, None, None, None, None]


def test_current_job_still_applies(master):
    sid = _schedule_without_applied_template(master)
    with master.session() as db:
        job = _queue(db, db.get(FlightSchedule, sid))
        runner.run(db, job, NOW)
        assert (job.status, job.applied, job.error) == ("succeeded", 6, None)
        assert _templates(db, sid) == {TEMPLATE}


# ---------- summer time ----------

LONDON = SimpleNamespace(gmt_offset_hours=0, summer_time_hours=1, summer_start="2026-03-29", summer_end="2026-10-25")


def utc_of(day: date, hhmm: str, airport=LONDON) -> str:
    return to_utc(day, int(hhmm[:2]) * 60 + int(hhmm[3:]), airport).strftime("%m-%d %H:%M")


def test_switch_time_is_one_utc():
    assert SUMMER_SWITCH_UTC.isoformat() == "01:00:00"


def test_summer_time_ends_at_one_utc_on_the_end_date():
    end = date(2026, 10, 25)
    assert utc_of(end, "09:00") == "10-25 09:00"  # the audited case: standard time again by then
    assert utc_of(end, "00:30") == "10-24 23:30"  # still summer time
    assert utc_of(end, "01:30") == "10-25 00:30"  # repeated hour: its first (summer-time) occurrence
    assert utc_of(end, "02:00") == "10-25 02:00"  # the clocks went back at 02:00 BST = 01:00Z
    assert utc_of(date(2026, 10, 24), "23:00") == "10-24 22:00"
    assert utc_offset_hours(LONDON, end) == 0  # whole-day query: the offset at local noon


def test_summer_time_starts_at_one_utc_on_the_start_date():
    start = date(2026, 3, 29)
    assert utc_of(start, "00:30") == "03-29 00:30"  # still standard time
    assert utc_of(start, "00:59") == "03-29 00:59"
    assert utc_of(start, "02:00") == "03-29 01:00"  # the clocks went forward at 01:00Z
    assert utc_of(start, "09:00") == "03-29 08:00"
    assert utc_of(date(2026, 3, 28), "09:00") == "03-28 09:00"
    assert utc_offset_hours(LONDON, start) == 1
    assert utc_offset_hours(LONDON, start, 30) == 0 and utc_offset_hours(LONDON, start, 120) == 1


def test_switch_is_in_utc_for_other_offsets_and_overflowing_minutes():
    athens = SimpleNamespace(gmt_offset_hours=2, summer_time_hours=1, summer_start="2026-03-29", summer_end="2026-10-25")
    assert utc_of(date(2026, 10, 25), "03:30", athens) == "10-25 00:30"  # 03:30 EEST
    assert utc_of(date(2026, 10, 25), "04:00", athens) == "10-25 02:00"  # 04:00 EET
    # A leg arriving the next day: minutes past 24h are placed on the following local date.
    assert to_utc(date(2026, 10, 24), 24 * 60 + 9 * 60, LONDON).isoformat() == "2026-10-25T09:00:00+00:00"
    assert utc_of(date(2026, 7, 1), "09:00", SimpleNamespace(gmt_offset_hours=6, summer_time_hours=0, summer_start=None, summer_end=None)) == "07-01 03:00"
    assert to_utc(date(2026, 7, 1), 9 * 60, None).isoformat() == "2026-07-01T03:00:00+00:00"


# ---------- errors ----------


class Body(BaseModel):
    n: int


def _app() -> FastAPI:
    app = FastAPI()
    install_error_handlers(app)

    @app.get("/boom")
    def boom():
        raise KeyError("x")

    @app.get("/api-error")
    def api_error():
        raise ApiError(409, "Already exists", {"name": "Taken"})

    @app.post("/validate")
    def validate(body: Body):
        return body

    return app


def test_unhandled_error_is_json_and_logged(caplog):
    with caplog.at_level(logging.ERROR, logger="pss.errors"):
        r = TestClient(_app(), raise_server_exceptions=False).get("/boom")
    assert r.status_code == 500 and r.headers["content-type"] == "application/json"
    assert r.json() == {"message": "Internal error: KeyError"}
    [record] = [x for x in caplog.records if x.name == "pss.errors"]
    assert "GET /boom" in record.getMessage() and record.exc_info and record.exc_info[0] is KeyError


def test_existing_handlers_still_apply():
    c = TestClient(_app(), raise_server_exceptions=False)
    assert c.get("/api-error").json() == {"message": "Already exists", "errors": {"name": "Taken"}}
    r = c.post("/validate", json={"n": "x"})
    assert r.status_code == 400 and r.json()["message"] == "Validation failed" and "n" in r.json()["errors"]
    assert c.get("/missing").json() == {"message": "Not found"}


def test_real_app_returns_json_for_a_failing_resource(master, monkeypatch):
    import app.resources.background_jobs as background_jobs

    def broken(*_a, **_k):
        raise RuntimeError("db exploded")

    create(master, offerTemplateId=TEMPLATE)  # runs a job, so the list has one to serialise
    monkeypatch.setattr(background_jobs, "out", broken)
    master_no_raise = TestClient(master.app, raise_server_exceptions=False)
    r = master_no_raise.get(f"{API}/background-jobs")
    assert (r.status_code, r.json()) == (500, {"message": "Internal error: RuntimeError"})
