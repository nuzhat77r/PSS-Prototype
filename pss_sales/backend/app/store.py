"""Sales data: every json-server collection (users, agencies, pnrs, ...) as JSON documents in SQLite.

The first start copies ../db.json in. Queries follow json-server 0.17 so the frontend needs no changes:
field=value (repeat for OR, dots for nested fields), field_ne / _like / _gte / _lte, q, _sort, _order,
_page, _limit, _start, _end.
"""

import json
import re
import secrets
import sqlite3
import threading
from pathlib import Path
from typing import Any

SCHEMA = """
CREATE TABLE IF NOT EXISTS docs (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    collection TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    UNIQUE (collection, id)
);
CREATE TABLE IF NOT EXISTS collections (name TEXT PRIMARY KEY);
"""
RESERVED = {"q", "_sort", "_order", "_page", "_limit", "_start", "_end", "_embed", "_expand"}


class Store:
    def __init__(self, path: Path):
        self.conn = sqlite3.connect(path, check_same_thread=False)
        self.conn.executescript(SCHEMA)
        self.lock = threading.Lock()

    # ── setup ────────────────────────────────────────────────────────────────
    def is_empty(self) -> bool:
        return self.conn.execute("SELECT COUNT(*) FROM collections").fetchone()[0] == 0

    def seed(self, seed_file: Path, skip: tuple[str, ...] = ()) -> int:
        """Copy db.json in. Collections in `skip` are created empty."""
        data = json.loads(seed_file.read_text(encoding="utf-8"))
        n = 0
        with self.lock, self.conn:
            for name, rows in data.items():
                if not isinstance(rows, list):
                    continue
                self.conn.execute("INSERT OR IGNORE INTO collections VALUES (?)", (name,))
                for row in [] if name in skip else rows:
                    if isinstance(row, dict):
                        if row.get("id") is None:
                            row["id"] = secrets.token_hex(4)
                        self.conn.execute("INSERT OR IGNORE INTO docs (collection, id, data) VALUES (?, ?, ?)", (name, str(row["id"]), json.dumps(row)))
                        n += 1
        return n

    def collections(self) -> list[str]:
        return [r[0] for r in self.conn.execute("SELECT name FROM collections ORDER BY name")]

    def has(self, collection: str) -> bool:
        return self.conn.execute("SELECT 1 FROM collections WHERE name = ?", (collection,)).fetchone() is not None

    def export(self) -> dict[str, list]:
        return {c: self.all(c) for c in self.collections()}

    # ── CRUD ─────────────────────────────────────────────────────────────────
    def all(self, collection: str) -> list[dict]:
        rows = self.conn.execute("SELECT data FROM docs WHERE collection = ? ORDER BY seq", (collection,))
        return [json.loads(r[0]) for r in rows]

    def get(self, collection: str, id_: Any) -> dict | None:
        row = self.conn.execute("SELECT data FROM docs WHERE collection = ? AND id = ?", (collection, str(id_))).fetchone()
        return json.loads(row[0]) if row else None

    def insert(self, collection: str, doc: dict) -> dict:
        with self.lock, self.conn:
            self.conn.execute("INSERT OR IGNORE INTO collections VALUES (?)", (collection,))
            if doc.get("id") in (None, ""):
                doc["id"] = self._next_id(collection)
            self.conn.execute("INSERT INTO docs (collection, id, data) VALUES (?, ?, ?)", (collection, str(doc["id"]), json.dumps(doc)))
        return doc

    def replace(self, collection: str, id_: Any, doc: dict) -> dict:
        with self.lock, self.conn:
            self.conn.execute("UPDATE docs SET data = ? WHERE collection = ? AND id = ?", (json.dumps(doc), collection, str(id_)))
        return doc

    def delete(self, collection: str, id_: Any) -> bool:
        with self.lock, self.conn:
            return self.conn.execute("DELETE FROM docs WHERE collection = ? AND id = ?", (collection, str(id_))).rowcount > 0

    def _next_id(self, collection: str) -> Any:
        """Like json-server: the next integer when every id is a number, otherwise a random string."""
        ids = [r[0] for r in self.conn.execute("SELECT id FROM docs WHERE collection = ?", (collection,))]
        if all(i.lstrip("-").isdigit() for i in ids):
            return max((int(i) for i in ids), default=0) + 1
        return secrets.token_hex(4)


# ── json-server query semantics ──────────────────────────────────────────────
def _field(doc: Any, path: str) -> Any:
    for part in path.split("."):
        if isinstance(doc, dict):
            doc = doc.get(part)
        elif isinstance(doc, list) and part.isdigit() and int(part) < len(doc):
            doc = doc[int(part)]
        else:
            return None
    return doc


def _text(v: Any) -> str:
    if isinstance(v, bool):
        return "true" if v else "false"
    return "" if v is None else str(v)


def _num(v: Any) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _matches(doc: dict, key: str, values: list[str]) -> bool:
    for op in ("_ne", "_like", "_gte", "_lte"):
        if key.endswith(op):
            v = _field(doc, key[: -len(op)])
            if op == "_ne":
                return all(_text(v) != x for x in values)
            if op == "_like":
                return any(re.search(x, _text(v), re.I) for x in values)
            a = _num(v)
            return a is not None and all((a >= _num(x)) if op == "_gte" else (a <= _num(x)) for x in values if _num(x) is not None)
    v = _field(doc, key)
    if isinstance(v, list):
        return any(_text(item) in values for item in v)
    return _text(v) in values


def _full_text(doc: Any, needle: str) -> bool:
    if isinstance(doc, dict):
        return any(_full_text(v, needle) for v in doc.values())
    if isinstance(doc, list):
        return any(_full_text(v, needle) for v in doc)
    return doc is not None and needle in _text(doc).lower()


def query(docs: list[dict], params: list[tuple[str, str]]) -> tuple[list[dict], int]:
    """Filter, sort and slice; returns the page and the total before slicing."""
    filters: dict[str, list[str]] = {}
    opts: dict[str, str] = {}
    for k, v in params:
        (opts.__setitem__(k, v) if k in RESERVED else filters.setdefault(k, []).append(v))
    out = [d for d in docs if all(_matches(d, k, vs) for k, vs in filters.items())]
    if q := opts.get("q", "").strip().lower():
        out = [d for d in out if _full_text(d, q)]
    if sort := opts.get("_sort"):
        keys = sort.split(",")
        orders = (opts.get("_order") or "asc").split(",")
        for i in reversed(range(len(keys))):
            desc = (orders[i] if i < len(orders) else orders[-1]).lower() == "desc"
            out.sort(key=lambda d, k=keys[i]: ((n := _num(_field(d, k))) is None, n if n is not None else _text(_field(d, k))), reverse=desc)
    total = len(out)
    if "_start" in opts or "_end" in opts:
        start = int(opts.get("_start") or 0)
        end = int(opts["_end"]) if opts.get("_end") else (start + int(opts["_limit"]) if opts.get("_limit") else None)
        out = out[start:end]
    elif "_page" in opts:
        page, limit = max(int(opts["_page"]), 1), int(opts.get("_limit") or 10)
        out = out[(page - 1) * limit : page * limit]
    elif "_limit" in opts:
        out = out[: int(opts["_limit"])]
    return out, total
