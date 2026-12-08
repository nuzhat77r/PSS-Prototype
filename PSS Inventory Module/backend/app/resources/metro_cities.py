"""Metropolitan Cities (IATA multi-airport city codes): /metro-cities."""

import re
from datetime import datetime
from typing import Any

from sqlalchemy import String, cast, or_, select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, Tracked, where_all
from app.models import MetroCity
from app.schemas import ApiModel

CONTINENTS = ("Africa", "Americas", "Asia", "Europe", "Oceania")
IATA_RE = re.compile(r"^[A-Z]{3}$")


class MetroCityOut(ApiModel):
    id: int
    code: str
    name: str
    country: str
    continent: str
    airports: list[str]
    created_at: datetime
    updated_at: datetime
    updated_by: str


class MetroCityIn(ApiModel):
    code: Any = None
    name: Any = None
    country: Any = None
    continent: Any = None
    airports: list[Any] = []


def _text(v: Any, upper: bool = False) -> str:
    s = v.strip() if isinstance(v, str) else ""
    return s.upper() if upper else s


def _airports(i: MetroCityIn) -> list[str]:
    return list(dict.fromkeys(a.strip().upper() for a in i.airports if isinstance(a, str) and a.strip()))


def validate(db: Session, i: MetroCityIn, existing: MetroCity | None) -> Errors:
    e: Errors = {}
    code = _text(i.code, upper=True)
    others = [m for m in db.scalars(select(MetroCity)).all() if existing is None or m.id != existing.id]
    if not IATA_RE.match(code):
        e["code"] = "Metro code must be 3 letters, e.g. LON"
    elif any(o.code == code for o in others):
        e["code"] = Conflict(f"Metro code {code} already exists")
    if not _text(i.name):
        e["name"] = "City name is required"
    if not _text(i.country):
        e["country"] = "Country is required"
    if i.continent not in CONTINENTS:
        e["continent"] = "Select a continent"
    airports = _airports(i)
    bad = [a for a in airports if not IATA_RE.match(a)] + [str(a) for a in i.airports if not isinstance(a, str)]
    if bad:
        e["airports"] = f"Not valid IATA codes: {', '.join(bad)}"
    elif len(airports) < 1:
        e["airports"] = "Select at least one airport"
    else:
        clashes = [f"{a} already belongs to {o.code}" for a in airports for o in others if a in o.airports]
        if clashes:
            e["airports"] = "; ".join(clashes)
    return e


def apply(db: Session, row: MetroCity, i: MetroCityIn) -> None:
    row.code, row.name, row.country, row.continent, row.airports = _text(i.code, upper=True), _text(i.name), _text(i.country), i.continent, _airports(i)


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    cond = None
    if s:
        like = f"%{s}%"
        # Airports are stored as a JSON list; matching its text finds member codes.
        cond = or_(MetroCity.code.ilike(like), MetroCity.name.ilike(like), MetroCity.country.ilike(like), cast(MetroCity.airports, String).ilike(like))
    return where_all(stmt, cond, MetroCity.continent == q["continent"] if q.get("continent") else None)


resource = Resource(
    path="/metro-cities",
    entity_type="metro-city",
    tag="Metropolitan Cities",
    model=MetroCity,
    out=MetroCityOut,
    inp=MetroCityIn,
    label=lambda r: f"{r.code} - {r.name}",
    validate=validate,
    apply=apply,
    filters=filters,
    order_by=lambda q: (MetroCity.code.desc() if q.get("dir") == "desc" else MetroCity.code,),
    tracked=[
        Tracked("code", "Code"),
        Tracked("name", "Name"),
        Tracked("country", "Country"),
        Tracked("continent", "Continent"),
        Tracked("airports", "Airports", lambda v: ", ".join(v)),
    ],
    describe_create=lambda r: f"Airports: {', '.join(r.airports)}",
)
