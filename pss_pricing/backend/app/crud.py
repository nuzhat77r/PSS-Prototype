"""Standard REST collections, as in the Inventory module.

A `Resource` describes one entity; `build_router` turns it into:

    GET    {path}?page&pageSize&…filters   → {items, total, page, pageSize}
    GET    {path}/{id}                     → T
    POST   {path}                          → 201 T
    PUT    {path}/{id}                     → T
    PATCH  {path}/{id}/status {status}     → T      (DRAFT | ACTIVE | INACTIVE)
    DELETE {path}/{id}                     → 204

Every mutation writes a history row (before/after snapshots) and bumps pricingDataVersion. Field errors are
400 `{message, errors: {field: msg}}`, or 409 when a validator reports a clash (a `Conflict` message).
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.deps import Db, Now
from app.errors import ApiError
from app.history import User, log
from app.schemas import ApiModel, Paginated

Errors = dict[str, str]
STATUSES = ("DRAFT", "ACTIVE", "INACTIVE")


class Conflict(str):
    """An error message meaning "clashes with an existing record": the response becomes 409."""


Operation = Literal["list", "get", "create", "update", "status", "delete"]
ALL_OPERATIONS: frozenset[Operation] = frozenset({"list", "get", "create", "update", "status", "delete"})


class StatusChange(BaseModel):
    status: str | None = None


def page_params(request: Request) -> tuple[int, int]:
    """Lenient: bad values fall back to page 1 / 25 per page; at most 1,000 per page."""

    def num(name: str, default: int) -> int:
        try:
            return int(request.query_params.get(name) or default)
        except ValueError:
            return default

    return max(num("page", 1), 1), min(max(num("pageSize", 25), 1), 1000)


@dataclass(kw_only=True)
class Resource:
    path: str
    entity: str
    model: type
    out: type[ApiModel]
    inp: type[ApiModel] | None = None
    label: Callable[[Any], str]
    #: Field errors for `data`; `existing` is the row being updated (None on create).
    validate: Callable[[Session, Any, Any | None], Errors] = lambda db, data, existing: {}
    #: Copy validated input onto the row. Default: every input field with the same name.
    apply: Callable[[Session, Any, Any], None] | None = None
    #: Non-blocking warnings returned with the saved row (e.g. "Inventory unreachable: RBD not validated").
    warnings: Callable[[Session, Any], list[str]] | None = None
    filters: Callable[[Select, Any], Select] = lambda stmt, q: stmt
    order_by: Callable[[Any], Sequence] | None = None
    after_save: Callable[[Session, Any, dict | None, str, datetime], None] | None = None
    before_status: Callable[[Session, Any, str], str | None] | None = None
    before_delete: Callable[[Session, Any], str | None] | None = None
    statuses: tuple[str, ...] = STATUSES
    operations: frozenset[Operation] = ALL_OPERATIONS
    not_found: str = "Record not found"
    tag: str = ""
    extra: list[Callable[[APIRouter], None]] = field(default_factory=list)


def snapshot(out: type[ApiModel], row: Any) -> dict[str, Any]:
    d = out.model_validate(row).model_dump(mode="json", by_alias=True)
    d.pop("warnings", None)
    return d


AUDIT_KEYS = frozenset({"id", "createdAt", "createdBy", "updatedAt", "updatedBy", "warnings", "version"})


def changed_keys(before: dict, after: dict) -> list[str]:
    return [k for k in after if k not in AUDIT_KEYS and before.get(k) != after.get(k)]


def describe_changes(before: dict, after: dict, keys: list[str]) -> str:
    def short(v: Any) -> str:
        s = "—" if v is None or v == "" else str(v)
        return s if len(s) <= 60 else s[:57] + "…"

    return "; ".join(f"{k}: {short(before.get(k))} → {short(after.get(k))}" for k in keys)


def raise_invalid(errors: Errors) -> None:
    if errors:
        status = 409 if any(isinstance(m, Conflict) for m in errors.values()) else 400
        raise ApiError(status, "Validation failed", errors)


def default_apply(db: Session, row: Any, data: BaseModel) -> None:
    from decimal import Decimal

    for k, v in data.model_dump().items():
        if hasattr(type(row), k):
            setattr(row, k, Decimal(str(v)) if isinstance(v, float) else v)


def build_router(res: Resource) -> APIRouter:
    router = APIRouter(prefix=res.path, tags=[res.tag or res.entity])
    model, out, ops = res.model, res.out, res.operations
    by_alias = {"response_model_by_alias": True}
    apply = res.apply or default_apply

    def get_or_404(db: Session, id_: int) -> Any:
        row = db.get(model, id_)
        if row is None:
            raise ApiError(404, res.not_found)
        return row

    def with_warnings(db: Session, row: Any, data: Any) -> Any:
        if res.warnings is not None:
            row.warnings = res.warnings(db, data)
        return row

    for add in res.extra:  # extra routes first: e.g. /fares/check must win over /fares/{id}
        add(router)

    if "list" in ops:

        @router.get("", response_model=Paginated[out], summary=f"List {res.entity} records", **by_alias)
        def list_rows(db: Db, request: Request):
            page, size = page_params(request)
            stmt = res.filters(select(model), request.query_params)
            total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
            order = res.order_by(request.query_params) if res.order_by else (model.id.desc(),)
            rows = db.scalars(stmt.order_by(*order).offset((page - 1) * size).limit(size)).unique().all()
            return Paginated[out](items=[out.model_validate(r) for r in rows], total=total, page=page, page_size=size)

    if "get" in ops:

        @router.get("/{id_}", response_model=out, summary=f"Get one {res.entity}", **by_alias)
        def get_row(db: Db, id_: int):
            return get_or_404(db, id_)

    if "create" in ops and res.inp is not None:
        Inp = res.inp

        @router.post("", response_model=out, status_code=201, summary=f"Create a {res.entity}", **by_alias)
        def create_row(db: Db, now: Now, user: User, body: Inp):  # type: ignore[valid-type]
            raise_invalid(res.validate(db, body, None))
            row = model(created_at=now, created_by=user, updated_at=now, updated_by=user)
            apply(db, row, body)
            db.add(row)
            db.flush()
            if res.after_save:
                res.after_save(db, row, None, user, now)
            db.flush()
            log(db, res.entity, row.id, res.label(row), "create", f"Created {res.label(row)}", user, now, after=snapshot(out, row))
            db.commit()
            db.refresh(row)
            return with_warnings(db, row, body)

    if "update" in ops and res.inp is not None:
        Inp = res.inp

        @router.put("/{id_}", response_model=out, summary=f"Update a {res.entity}", **by_alias)
        def update_row(db: Db, now: Now, user: User, id_: int, body: Inp):  # type: ignore[valid-type]
            row = get_or_404(db, id_)
            raise_invalid(res.validate(db, body, row))
            before = snapshot(out, row)
            apply(db, row, body)
            db.flush()
            if res.after_save:
                res.after_save(db, row, before, user, now)
            db.flush()
            after = snapshot(out, row)
            keys = changed_keys(before, after)
            if keys:  # saving without changes leaves the record and its history untouched
                row.updated_at, row.updated_by = now, user
                if isinstance(getattr(row, "version", None), int):
                    row.version += 1
                log(db, res.entity, row.id, res.label(row), "update", describe_changes(before, after, keys), user, now, before=before, after=after)
            db.commit()
            db.refresh(row)
            return with_warnings(db, row, body)

    if "status" in ops:

        @router.patch("/{id_}/status", response_model=out, summary=f"Change the status of a {res.entity}", **by_alias)
        def set_status(db: Db, now: Now, user: User, id_: int, body: StatusChange):
            row = get_or_404(db, id_)
            status = (body.status or "").upper()
            if status not in res.statuses:
                raise ApiError(400, "Validation failed", {"status": f"Status must be one of {', '.join(res.statuses)}"})
            if res.before_status and (reason := res.before_status(db, row, status)):
                raise ApiError(400, reason, {"status": reason})
            previous = row.status
            if previous != status:
                before = snapshot(out, row)
                row.status, row.updated_at, row.updated_by = status, now, user
                db.flush()
                log(db, res.entity, row.id, res.label(row), "status", f"Status: {previous} → {status}", user, now, before=before, after=snapshot(out, row))
                db.commit()
                db.refresh(row)
            return row

    if "delete" in ops:

        @router.delete("/{id_}", status_code=204, summary=f"Delete a {res.entity}")
        def delete_row(db: Db, now: Now, user: User, id_: int):
            row = get_or_404(db, id_)
            if res.before_delete and (reason := res.before_delete(db, row)):
                raise ApiError(409, reason)
            label = res.label(row)
            log(db, res.entity, row.id, label, "delete", f"Deleted {label}", user, now, before=snapshot(out, row))
            db.delete(row)
            db.commit()
            return Response(status_code=204)

    return router


# ---------- helpers for resources ----------


def sort_param(q: Any, columns: dict[str, Any], default: str) -> tuple:
    """`?sort=<field>&dir=asc|desc` over the allowed columns."""
    col = columns.get(q.get("sort") or "", columns[default])
    return (col.desc() if q.get("dir") == "desc" else col.asc(),)


def contains(column, value: str | None):
    v = (value or "").strip()
    return column.ilike(f"%{v}%") if v else None


def equals_upper(column, value: str | None):
    v = (value or "").strip().upper()
    return column == v if v else None


def where_all(stmt: Select, *conditions) -> Select:
    for c in conditions:
        if c is not None:
            stmt = stmt.where(c)
    return stmt


def status_filter(model, q):
    s = (q.get("status") or "").upper()
    return model.status == s if s in STATUSES else None


def check_dates(e: Errors, start, end, start_key: str = "effectiveFrom", end_key: str = "effectiveTo") -> None:
    if start is not None and end is not None and end < start:
        e[end_key] = f'"{end_key}" must be on or after "{start_key}"'
