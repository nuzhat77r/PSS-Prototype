"""Standard REST collections (see "Standard collection pattern" in API_CONTRACT.md).

A `Resource` describes one entity; `build_router` turns it into:

    GET    {path}?page&pageSize&…filters   → Paginated<T>
    GET    {path}/{id}                     → T
    POST   {path}                          → 201 T
    PUT    {path}/{id}                     → T
    PATCH  {path}/{id}/status {status}     → T
    DELETE {path}/{id}                     → 204

Every mutation writes an activity-log entry. Validation errors are 400, or 409 when a validator
reports a clash with an existing record (a `Conflict` message).
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, Field, create_model
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.audit import User, log
from app.deps import Db, Now
from app.errors import ApiError
from app.schemas import ApiModel, Paginated

Errors = dict[str, str]


class Conflict(str):
    """An error message meaning "clashes with an existing record": the response becomes 409."""


Operation = Literal["list", "get", "create", "update", "status", "delete"]
ALL_OPERATIONS: frozenset[Operation] = frozenset({"list", "get", "create", "update", "status", "delete"})


class StatusChange(BaseModel):
    status: str | None = None


def fmt_default(v: Any) -> str:
    return "—" if v is None or v == "" else str(v)


@dataclass(frozen=True)
class Tracked:
    """A field whose changes are described in update log entries."""

    key: str
    label: str
    fmt: Callable[[Any], str] = fmt_default


def page_params(request: Request) -> tuple[int, int]:
    """Lenient, like the contract: bad values fall back to page 1 / 15 per page; at most 1,000."""

    def num(name: str, default: int) -> int:
        try:
            return int(request.query_params.get(name) or default)
        except ValueError:
            return default

    return max(num("page", 1), 1), min(max(num("pageSize", 15), 1), 1000)


@dataclass(kw_only=True)
class Resource:
    path: str
    entity_type: str
    model: type
    out: type[ApiModel]
    #: Request body for create/update (None for read-only resources).
    inp: type[ApiModel] | None = None
    label: Callable[[Any], str]
    #: Field errors for `data`; `existing` is the row being updated (None on create).
    validate: Callable[[Session, Any, Any | None], Errors] = lambda db, data, existing: {}
    #: Copy validated input (plus any derived values) onto the row.
    apply: Callable[[Session, Any, Any], None] = lambda db, row, data: None
    filters: Callable[[Select, Any], Select] = lambda stmt, q: stmt
    #: ORDER BY for lists, given the query params (for ?sort=&dir=); default newest first.
    order_by: Callable[[Any], Sequence] | None = None
    tracked: Sequence[Tracked] = ()
    describe_create: Callable[[Any], str] | None = None
    #: Final text of an update log entry, given the row and the default "Label: old → new" text.
    describe_update: Callable[[Any, str], str] | None = None
    describe_delete: Callable[[Any], str] | None = None
    status_label: Callable[[str], str] = lambda s: s
    #: Runs after a create/update is applied, before commit (raise ApiError to abort):
    #: (db, row, before, user, now), where `before` is the previous snapshot, or None on create.
    #: E.g. regenerating dependent records.
    after_save: Callable[[Session, Any, dict | None, str, datetime], None] | None = None
    #: A message refusing a status change (400), e.g. activating a draft that isn't complete.
    before_status: Callable[[Session, Any, str], str | None] | None = None
    #: A message refusing deletion (409), e.g. the record is still referenced.
    before_delete: Callable[[Session, Any], str | None] | None = None
    operations: frozenset[Operation] = ALL_OPERATIONS
    not_found: str = "Record not found"
    tag: str = ""
    extra: list[Callable[[APIRouter], None]] = field(default_factory=list)


def _snapshot(res: Resource, row: Any) -> dict[str, Any]:
    return res.out.model_validate(row).model_dump()


#: Not compared for update log entries: audit fields, and `warnings`, a computed response-only field.
AUDIT_KEYS = frozenset({"id", "created_at", "updated_at", "updated_by", "warnings"})


def _changed_keys(before: dict, after: dict) -> list[str]:
    return [k for k in after if k not in AUDIT_KEYS and before.get(k) != after.get(k)]


def _describe_update(res: Resource, before: dict, after: dict, changed: list[str]) -> str:
    """Tracked fields as "Label: old → new"; any other changed fields are named."""
    tracked = {t.key for t in res.tracked}
    parts = [f"{t.label}: {t.fmt(before.get(t.key))} → {t.fmt(after.get(t.key))}" for t in res.tracked if t.key in changed]
    others = [res.out.model_fields[k].alias or k for k in changed if k not in tracked]
    if others:
        parts.append(f"Also changed: {', '.join(others)}")
    return "; ".join(parts)


def _raise_invalid(res: Resource, errors: Errors) -> None:
    if errors:
        status = 409 if any(isinstance(m, Conflict) for m in errors.values()) else 400
        raise ApiError(status, "Validation failed", errors)


def build_router(res: Resource) -> APIRouter:
    router = APIRouter(prefix=res.path, tags=[res.tag or res.entity_type])
    model, out, ops = res.model, res.out, res.operations
    by_alias = {"response_model_by_alias": True}

    def get_or_404(db: Session, id_: int) -> Any:
        row = db.get(model, id_)
        if row is None:
            raise ApiError(404, res.not_found)
        return row

    if "list" in ops:

        @router.get("", response_model=Paginated[out], summary=f"List {res.entity_type} records", **by_alias)
        def list_rows(db: Db, request: Request):
            page, size = page_params(request)
            stmt = res.filters(select(model), request.query_params)
            total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
            order = res.order_by(request.query_params) if res.order_by else (model.id.desc(),)
            rows = db.scalars(stmt.order_by(*order).offset((page - 1) * size).limit(size)).unique().all()
            return Paginated[out](items=[out.model_validate(r) for r in rows], total=total, page=page, page_size=size)

    if "get" in ops:

        @router.get("/{id_}", response_model=out, **by_alias)
        def get_row(db: Db, id_: int):
            return get_or_404(db, id_)

    if "create" in ops and res.inp is not None:
        Inp = res.inp

        @router.post("", response_model=out, status_code=201, **by_alias)
        def create_row(db: Db, now: Now, user: User, body: Inp):  # type: ignore[valid-type]
            _raise_invalid(res, res.validate(db, body, None))
            row = model(created_at=now, updated_at=now, updated_by=user)
            res.apply(db, row, body)
            db.add(row)
            db.flush()
            log(db, res.entity_type, row.id, res.label(row), "create", res.describe_create(row) if res.describe_create else f"Created {res.label(row)}", user, now)
            if res.after_save:
                res.after_save(db, row, None, user, now)
            db.commit()
            db.refresh(row)
            return row

    if "update" in ops and res.inp is not None:
        Inp = res.inp

        @router.put("/{id_}", response_model=out, **by_alias)
        def update_row(db: Db, now: Now, user: User, id_: int, body: Inp):  # type: ignore[valid-type]
            row = get_or_404(db, id_)
            _raise_invalid(res, res.validate(db, body, row))
            before = _snapshot(res, row)
            res.apply(db, row, body)
            db.flush()
            if res.after_save:
                res.after_save(db, row, before, user, now)
            after = _snapshot(res, row)
            changed = _changed_keys(before, after)
            # Saving without changes leaves the record (and its history) untouched.
            if changed:
                row.updated_at, row.updated_by = now, user
                log(db, res.entity_type, row.id, res.label(row), "update", res.describe_update(row, _describe_update(res, before, after, changed)) if res.describe_update else _describe_update(res, before, after, changed), user, now)
            db.commit()
            db.refresh(row)
            return row

    if "status" in ops:

        @router.patch("/{id_}/status", response_model=out, **by_alias)
        def set_status(db: Db, now: Now, user: User, id_: int, body: StatusChange):
            row = get_or_404(db, id_)
            if body.status not in ("active", "inactive"):
                raise ApiError(400, "Invalid status")
            if res.before_status and (reason := res.before_status(db, row, body.status)):
                raise ApiError(400, reason)
            previous = row.status
            row.status, row.updated_at, row.updated_by = body.status, now, user
            log(db, res.entity_type, row.id, res.label(row), "status", f"Status: {res.status_label(previous)} → {res.status_label(body.status)}", user, now)
            db.commit()
            db.refresh(row)
            return row

    if "delete" in ops:

        @router.delete("/{id_}", status_code=204)
        def delete_row(db: Db, now: Now, user: User, id_: int):
            row = get_or_404(db, id_)
            if res.before_delete and (reason := res.before_delete(db, row)):
                raise ApiError(409, reason)
            label = res.label(row)
            log(db, res.entity_type, row.id, label, "delete", res.describe_delete(row) if res.describe_delete else f"Deleted {label}", user, now)
            db.delete(row)
            db.commit()
            return Response(status_code=204)

    for add in res.extra:
        add(router)
    return router


# ---------- small helpers for resources ----------


def input_model(out: type[ApiModel], name: str, exclude: frozenset[str] = frozenset({"id", "created_at", "updated_at", "updated_by"})) -> type[ApiModel]:
    """A request body with the same fields and aliases as `out`, typed loosely so the resource's
    validator (not Pydantic) produces the contract's error messages."""
    fields = {k: (Any, Field(None, alias=f.alias)) for k, f in out.model_fields.items() if k not in exclude}
    return create_model(name, __base__=ApiModel, **fields)


def sort_param(q: Any, columns: dict[str, Any], default: str) -> tuple:
    """`?sort=<field>&dir=asc|desc` over the allowed columns."""
    col = columns.get(q.get("sort") or "", columns[default])
    return (col.desc() if q.get("dir") == "desc" else col.asc(),)


def is_int(v: Any) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def is_number(v: Any) -> bool:
    return isinstance(v, int | float) and not isinstance(v, bool)


def yes_no(v: Any) -> str:
    return "Yes" if v else "No"


def contains(column, value: str | None):
    """Case-insensitive substring filter, or None when the param is empty."""
    v = (value or "").strip()
    return column.ilike(f"%{v}%") if v else None


def where_all(stmt: Select, *conditions) -> Select:
    for c in conditions:
        if c is not None:
            stmt = stmt.where(c)
    return stmt
