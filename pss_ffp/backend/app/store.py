"""SQLite storage for the FFP API.

Every collection (members, transactions, claims, …) is a table of JSON records in `records`, kept in display order by
`pos`; single documents (settings, expiry policy, roles, programme rules) live in `docs`. Each request runs in one
transaction under a lock, and collects what it changed in `Changes` so the screens can update without reloading.
"""

from __future__ import annotations

import json
import os
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

DB_PATH = Path(os.environ.get("FFP_DATABASE", Path(__file__).resolve().parent.parent / "ffp.db"))

#: The field that identifies a record in each collection (default "id").
KEYS = {"levels": "name", "rbds": "rbd", "tierChanges": "rowId", "tierHistory": "rowId"}
#: Collections whose new records go at the end (the others are newest first).
APPEND = {"households", "templates", "admins", "levels", "awards", "redemptionRules", "partners", "campaigns", "emds", "tierHistory"}
COLLECTIONS = [
    "members", "rbds", "tx", "claims", "adjustments", "cases", "households", "billing", "fraud", "jobs", "templates", "admins",
    "audit", "levels", "awards", "redemptionRules", "partners", "campaigns", "emds", "tierChanges", "tierHistory",
]
DOCS = ["settings", "expiry", "roles", "programmeRules"]
#: Server-only collections/documents: admin password hashes, sign-in sessions, the schema version.
PRIVATE = {"credentials", "sessions", "schemaVersion"}


def key_of(collection: str) -> str:
    return KEYS.get(collection, "id")


class Changes:
    """What a request changed, returned to the screen as {upsert: {collection: [records]}, remove: {...}, set: {doc: value}}."""

    def __init__(self) -> None:
        self.upsert: dict[str, list[dict]] = {}
        self.remove: dict[str, list[str]] = {}
        self.set: dict[str, Any] = {}

    def as_dict(self) -> dict:
        """Never includes the private collections (password hashes, sessions)."""
        return {"upsert": {k: v for k, v in self.upsert.items() if k not in PRIVATE},
                "remove": {k: v for k, v in self.remove.items() if k not in PRIVATE},
                "set": {k: v for k, v in self.set.items() if k not in PRIVATE}}


class Store:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.conn = sqlite3.connect(path, check_same_thread=False)
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS records (collection TEXT NOT NULL, id TEXT NOT NULL, pos INTEGER NOT NULL, data TEXT NOT NULL,"
            " PRIMARY KEY (collection, id))"
        )
        self.conn.execute("CREATE INDEX IF NOT EXISTS records_order ON records (collection, pos)")
        self.conn.execute("CREATE TABLE IF NOT EXISTS docs (name TEXT PRIMARY KEY, data TEXT NOT NULL)")
        self.conn.commit()
        self.lock = threading.RLock()
        self.changes: Changes | None = None

    # ── transactions ──
    @contextmanager
    def write(self) -> Iterator[Changes]:
        """One request's changes: committed together, rolled back on any error."""
        with self.lock:
            self.changes = Changes()
            try:
                yield self.changes
                self.conn.commit()
            except BaseException:
                self.conn.rollback()
                raise
            finally:
                self.changes = None

    def is_empty(self) -> bool:
        with self.lock:
            return self.conn.execute("SELECT COUNT(*) FROM docs").fetchone()[0] == 0

    def clear(self) -> None:
        self.conn.execute("DELETE FROM records")
        self.conn.execute("DELETE FROM docs")

    # ── reads ──
    def rows(self, collection: str) -> list[dict]:
        with self.lock:
            cur = self.conn.execute("SELECT data FROM records WHERE collection = ? ORDER BY pos", (collection,))
            return [json.loads(r[0]) for r in cur]

    def get(self, collection: str, id: Any) -> dict | None:
        with self.lock:
            row = self.conn.execute("SELECT data FROM records WHERE collection = ? AND id = ?", (collection, str(id))).fetchone()
            return json.loads(row[0]) if row else None

    def ids(self, collection: str) -> list[str]:
        with self.lock:
            return [r[0] for r in self.conn.execute("SELECT id FROM records WHERE collection = ?", (collection,))]

    def doc(self, name: str) -> Any:
        with self.lock:
            row = self.conn.execute("SELECT data FROM docs WHERE name = ?", (name,)).fetchone()
            return json.loads(row[0]) if row else None

    # ── writes (inside `write()`) ──
    def put(self, collection: str, record: dict, *, front: bool | None = None) -> dict:
        """Insert or replace a record. New records go first (newest-first lists) or last (APPEND collections)."""
        key = str(record[key_of(collection)])
        existing = self.conn.execute("SELECT pos FROM records WHERE collection = ? AND id = ?", (collection, key)).fetchone()
        if existing:
            pos = existing[0]
        else:
            at_front = (collection not in APPEND) if front is None else front
            agg = "MIN(pos) - 1" if at_front else "MAX(pos) + 1"
            pos = self.conn.execute(f"SELECT COALESCE({agg}, 0) FROM records WHERE collection = ?", (collection,)).fetchone()[0]
        self.conn.execute(
            "INSERT OR REPLACE INTO records (collection, id, pos, data) VALUES (?, ?, ?, ?)",
            (collection, key, pos, json.dumps(record, ensure_ascii=False)),
        )
        if self.changes is not None:
            bucket = self.changes.upsert.setdefault(collection, [])
            bucket[:] = [r for r in bucket if str(r[key_of(collection)]) != key] + [record]
        return record

    def load(self, collection: str, records: list[dict]) -> None:
        """Seed a collection in the given order."""
        k = key_of(collection)
        self.conn.executemany(
            "INSERT OR REPLACE INTO records (collection, id, pos, data) VALUES (?, ?, ?, ?)",
            [(collection, str(r[k]), i, json.dumps(r, ensure_ascii=False)) for i, r in enumerate(records)],
        )

    def delete(self, collection: str, id: Any) -> None:
        self.conn.execute("DELETE FROM records WHERE collection = ? AND id = ?", (collection, str(id)))
        if self.changes is not None:
            self.changes.remove.setdefault(collection, []).append(str(id))

    def set_doc(self, name: str, data: Any) -> Any:
        self.conn.execute("INSERT OR REPLACE INTO docs (name, data) VALUES (?, ?)", (name, json.dumps(data, ensure_ascii=False)))
        if self.changes is not None:
            self.changes.set[name] = data
        return data


store = Store(DB_PATH)
