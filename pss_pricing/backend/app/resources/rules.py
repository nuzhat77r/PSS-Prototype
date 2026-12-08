"""Fare rules: /rules (+ /rules/{code}/categories/{category}), with the 18 categories as validated JSON."""

from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter
from pydantic import Field, computed_field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, contains, raise_invalid, snapshot, sort_param, status_filter, where_all
from app.deps import Db, Now
from app.errors import ApiError
from app.history import User, log
from app.models import FareClass, Rule
from app.resources.common import Status, Upper, check_currency
from app.resources.rule_categories import CATEGORIES, validate_categories
from app.schemas import ApiModel


class RuleOut(ApiModel):
    id: int
    code: str
    carrier: str
    name: str
    description: str
    fare_type: str | None
    rule_type: str | None
    priority: str
    categories: dict
    status: str
    version: int
    created_at: datetime
    created_by: str
    updated_at: datetime
    updated_by: str

    @computed_field
    @property
    def configured(self) -> bool:
        """Set up on Create Rules (has categories); a code only typed on a fare class is "Not Configured"."""
        return bool(self.categories)


class RuleIn(ApiModel):
    code: Annotated[Upper, Field(pattern=r"^[A-Z0-9_-]{2,20}$", description="Rule code, e.g. BD02, SAVER01 (2-20 letters, numbers, - or _)")]
    carrier: Annotated[Upper, Field(pattern=r"^[A-Z0-9]{2}$", description="2-character airline code")] = "BS"
    name: Annotated[str | None, Field(max_length=60)] = None
    description: Annotated[str, Field(max_length=255)] = ""
    fare_type: str | None = None
    rule_type: str | None = None
    priority: Annotated[str, Field(pattern=r"^(high|medium|low)$")] = "medium"
    categories: Annotated[dict[str, Any], Field(description="{categoryId: config}; ids: " + ", ".join(CATEGORIES))] = {}
    status: Status = "ACTIVE"


def validate_rule(db: Session, i: RuleIn, existing) -> Errors:
    norm, e = validate_categories(i.categories)
    i.categories = norm
    clash = db.scalar(select(Rule).where(Rule.code == i.code))
    if clash is not None and (existing is None or clash.id != existing.id):
        e["code"] = Conflict(f"Rule {i.code} already exists")
    if existing is not None and existing.code != i.code and db.scalar(select(FareClass.id).where(FareClass.rule_code == existing.code).limit(1)):
        e["code"] = "Fare classes use this rule; its code cannot be changed"
    if i.status == "ACTIVE" and not norm:
        e["categories"] = "Please select at least one rule category"
    for n, ch in enumerate((norm.get("stopover") or {}).get("charges") or []):
        check_currency(db, e, f"categories.stopover.charges.{n}.currency", ch["currency"])
    return e


def apply_rule(db: Session, row: Rule, i: RuleIn) -> None:
    row.code, row.carrier, row.description, row.fare_type, row.rule_type, row.priority = i.code, i.carrier, i.description, i.fare_type, i.rule_type, i.priority
    row.name = (i.name or i.code)[:120]  # design: the name defaults to the rule code
    row.categories, row.status = i.categories, i.status


def rule_extra(router: APIRouter) -> None:
    @router.put("/{code}/categories/{category}", response_model=RuleOut, response_model_by_alias=True)
    def set_category(db: Db, now: Now, user: User, code: str, category: str, body: dict[str, Any]):
        """Replace one category's configuration (the other categories are kept)."""
        row = db.scalar(select(Rule).where(Rule.code == code.upper()))
        if row is None:
            raise ApiError(404, "Rule not found")
        norm, e = validate_categories({category: body})
        raise_invalid(e)
        before = snapshot(RuleOut, row)
        row.categories = {**(row.categories or {}), **norm}
        row.version += 1
        row.updated_at, row.updated_by = now, user
        db.flush()
        log(db, "rule", row.id, row.code, "update", f"Category {category} configured", user, now, before=before, after=snapshot(RuleOut, row))
        db.commit()
        return row

    @router.delete("/{code}/categories/{category}", response_model=RuleOut, response_model_by_alias=True)
    def remove_category(db: Db, now: Now, user: User, code: str, category: str):
        row = db.scalar(select(Rule).where(Rule.code == code.upper()))
        if row is None or category not in (row.categories or {}):
            raise ApiError(404, "Rule or category not found")
        before = snapshot(RuleOut, row)
        row.categories = {k: v for k, v in row.categories.items() if k != category}
        row.version += 1
        row.updated_at, row.updated_by = now, user
        db.flush()
        log(db, "rule", row.id, row.code, "update", f"Category {category} removed", user, now, before=before, after=snapshot(RuleOut, row))
        db.commit()
        return row

    @router.get("/categories", response_model=dict, tags=["Rules"])
    def category_schemas():
        """JSON schema of every category's configuration (for the rule editor)."""
        return {k: m.model_json_schema(by_alias=True) for k, m in CATEGORIES.items()}


rules = Resource(
    path="/rules", entity="rule", tag="Rules", model=Rule, out=RuleOut, inp=RuleIn, label=lambda r: r.code, validate=validate_rule, apply=apply_rule,
    filters=lambda s, q: where_all(s, status_filter(Rule, q), Rule.fare_type == q["fareType"] if q.get("fareType") else None,
                                   Rule.rule_type == q["ruleType"] if q.get("ruleType") else None,
                                   or_(contains(Rule.code, q.get("search")), contains(Rule.name, q.get("search"))) if q.get("search") else None),
    order_by=lambda q: sort_param(q, {"code": Rule.code, "name": Rule.name, "createdAt": Rule.created_at, "updatedAt": Rule.updated_at}, "code"),
    before_status=lambda db, r, s: "Please select at least one rule category" if s == "ACTIVE" and not r.categories else None,
    not_found="Rule not found", extra=[rule_extra],
)
