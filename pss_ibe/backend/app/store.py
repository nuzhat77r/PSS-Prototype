"""The booking engine's own records: what was booked on the website, its add-ons and the payment.

The PNR itself lives in Sales; this keeps the website's side (the booking request as priced, the payment
reference) so a booking can be looked up by reference and last name and paid only once.
"""

from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from typing import Any

from app.config import get_settings

_lock = threading.Lock()
_conn: sqlite3.Connection | None = None

SCHEMA = """
CREATE TABLE IF NOT EXISTS bookings (
    pnr        TEXT PRIMARY KEY,
    sales_id   TEXT NOT NULL,
    last_name  TEXT NOT NULL,
    email      TEXT NOT NULL,
    status     TEXT NOT NULL,          -- HELD, TICKETED, CANCELLED
    quote      TEXT NOT NULL,          -- the server-side price, JSON
    request    TEXT NOT NULL,          -- what the traveller chose, JSON (no card data)
    payment    TEXT,                   -- gateway result, JSON (no card data)
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS seats (
    flight_id TEXT NOT NULL,           -- Inventory dated flight, e.g. BS101-2026-12-20
    seat      TEXT NOT NULL,
    pnr       TEXT NOT NULL,
    PRIMARY KEY (flight_id, seat)
);
"""


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def db() -> sqlite3.Connection:
    global _conn
    with _lock:
        if _conn is None:
            path = get_settings().database
            path.parent.mkdir(parents=True, exist_ok=True)
            _conn = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
            _conn.row_factory = sqlite3.Row
            _conn.execute("PRAGMA journal_mode=WAL")
            _conn.executescript(SCHEMA)
        return _conn


def reset() -> None:
    """Close the connection (tests point IBE_DATABASE at a fresh file)."""
    global _conn
    with _lock:
        if _conn is not None:
            _conn.close()
        _conn = None


def _row(r: sqlite3.Row | None) -> dict | None:
    if r is None:
        return None
    d = dict(r)
    for k in ("quote", "request", "payment"):
        d[k] = json.loads(d[k]) if d.get(k) else None
    return d


def exists(pnr: str) -> bool:
    return db().execute("SELECT 1 FROM bookings WHERE pnr=?", (pnr,)).fetchone() is not None


def add(pnr: str, sales_id: str, last_name: str, email: str, quote: dict, request: dict, seats: list[tuple[str, str]]) -> None:
    c = db()
    with _lock:
        c.execute("BEGIN")
        try:
            c.execute("INSERT INTO bookings VALUES (?,?,?,?,?,?,?,?,?,?)",
                      (pnr, sales_id, last_name, email, "HELD", json.dumps(quote), json.dumps(request), None, now(), now()))
            c.executemany("INSERT INTO seats VALUES (?,?,?)", [(f, s, pnr) for f, s in seats])
            c.execute("COMMIT")
        except Exception:
            c.execute("ROLLBACK")
            raise


def get(pnr: str) -> dict | None:
    return _row(db().execute("SELECT * FROM bookings WHERE pnr=?", (pnr.upper(),)).fetchone())


def set_status(pnr: str, status: str, payment: dict | None = None) -> None:
    db().execute("UPDATE bookings SET status=?, payment=COALESCE(?, payment), updated_at=? WHERE pnr=?",
                 (status, json.dumps(payment) if payment is not None else None, now(), pnr))
    if status == "CANCELLED":
        release_seats(pnr)


def release_seats(pnr: str) -> None:
    db().execute("DELETE FROM seats WHERE pnr=?", (pnr,))


def taken_seats(flight_id: str) -> set[str]:
    return {r[0] for r in db().execute("SELECT seat FROM seats WHERE flight_id=?", (flight_id,))}


def seats_free(pairs: list[tuple[str, str]]) -> list[str]:
    """Which of (flight, seat) are already taken."""
    out = []
    for f, s in pairs:
        if db().execute("SELECT 1 FROM seats WHERE flight_id=? AND seat=?", (f, s)).fetchone():
            out.append(f"{s} on {f.split('-')[0]}")
    return out


def stale_holds(before_iso: str) -> list[dict[str, Any]]:
    return [_row(r) for r in db().execute("SELECT * FROM bookings WHERE status='HELD' AND created_at < ?", (before_iso,))]
