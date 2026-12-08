"""Demo data: master data and flight schedules (same as the frontend mocks), the dated flights the
schedules generate, and bookings and DCS events around today.

    python -m app.seed [--past 30] [--future 45] [--master-only]

Replaces all existing data.
"""

from datetime import UTC, datetime

from sqlalchemy import delete

from app.db import SessionLocal
from app.seed.flight_messages import clear as clear_flight_messages
from app.seed.master import MASTER_TABLES, seed_master
from app.seed.operations import OPERATIONS_TABLES, seed_operations


def seed(past_days: int = 30, future_days: int = 45, now: datetime | None = None, master_only: bool = False) -> dict[str, int]:
    now = now or datetime.now(UTC)
    with SessionLocal.begin() as db:
        for model in (*OPERATIONS_TABLES, *MASTER_TABLES):
            db.execute(delete(model))
        clear_flight_messages(db)
        counts = seed_master(db)
        if not master_only:
            counts |= seed_operations(db, now, past_days, future_days)
    return counts
