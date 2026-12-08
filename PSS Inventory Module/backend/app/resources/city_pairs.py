"""City Pairs (commercial routes): /city-pairs. Market and statute miles are derived by the server."""

from datetime import datetime
from typing import Any

from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud import Conflict, Errors, Resource, Tracked, is_int, is_number, where_all, yes_no
from app.models import Airport, CityPair
from app.schemas import ApiModel

KM_TO_STATUTE_MILES = 0.621371
ID_DOCS = ("All", "Passport", "Driver License", "National ID", "Visa")
LANGUAGES = ("English", "Spanish", "French", "Portuguese")
APIS_PROFILES = (
    "Not Activated", "APIS UAE", "APIS Qatar", "APIS China", "APIS Malaysia", "APIS Oman Inbound", "APIS Oman Outbound",
    "APIS India Inbound", "APIS India Outbound", "APIS Singapore Inbound", "APIS Singapore Outbound", "APIS Thailand Destination",
    "APIS Thailand Departure", "APIS Saudi Arabia Inbound", "APIS Saudi Arabia OutBound", "APIS Document expiration date",
)


class CommentDisplay(ApiModel):
    search_criteria: bool = False
    search_results: bool = False
    e_ticket: bool = Field(False, alias="eTicket")


class CityPairOut(ApiModel):
    id: int
    origin: str
    connection: str | None
    destination: str
    departure_terminal: str
    connection_terminal: str
    arrival_terminal: str
    check_in_area: str
    market: str
    level: int
    distance_km: float
    distance_miles: int
    mpm: int | None
    tpm: int | None
    ffp_miles: int
    apis: str
    id_card_mandatory: bool
    displayed_id_card: str
    dob_mandatory: bool
    nationality_mandatory: bool
    leg_used_for_interline: bool
    comment_display: CommentDisplay
    language: str
    message: str
    status: str
    created_at: datetime
    updated_at: datetime
    updated_by: str


class CityPairIn(ApiModel):
    origin: Any = None
    connection: Any = None
    destination: Any = None
    departure_terminal: str = ""
    connection_terminal: str = ""
    arrival_terminal: str = ""
    check_in_area: str = ""
    level: Any = None
    distance_km: Any = None
    mpm: Any = None
    tpm: Any = None
    ffp_miles: Any = None
    apis: Any = None
    id_card_mandatory: bool = False
    displayed_id_card: Any = None
    dob_mandatory: bool = False
    nationality_mandatory: bool = False
    leg_used_for_interline: bool = False
    comment_display: CommentDisplay = CommentDisplay()
    language: Any = None
    message: str = ""
    status: Any = "active"


def _code(v: Any) -> str | None:
    return v.strip().upper() if isinstance(v, str) and v.strip() else None


def route_label(origin: str | None, connection: str | None, destination: str | None) -> str:
    return " → ".join(x for x in (origin, connection, destination) if x)


def validate(db: Session, i: CityPairIn, existing: CityPair | None) -> Errors:
    e: Errors = {}
    origin, connection, destination = _code(i.origin), _code(i.connection), _code(i.destination)
    airport = lambda code: db.scalar(select(Airport).where(Airport.iata_code == code)) if code else None  # noqa: E731
    for key, code, label in (("origin", origin, "Departure"), ("destination", destination, "Arrival")):
        a = airport(code)
        if not code:
            e[key] = f"{label} airport is required"
        elif a is None:
            e[key] = f"{code} is not an operating airport"
        elif a.status != "active":
            e[key] = f"{code} is deactivated in Operating Airports"
    if connection:
        a = airport(connection)
        if a is None:
            e["connection"] = f"{connection} is not an operating airport"
        elif a.status != "active":
            e["connection"] = f"{connection} is deactivated in Operating Airports"
        elif connection in (origin, destination):
            e["connection"] = "Connection must differ from departure and arrival"
    if "origin" not in e and "destination" not in e and origin == destination:
        e["destination"] = "Arrival must differ from departure"
    if not {"origin", "destination", "connection"} & e.keys():
        clash = db.scalar(select(CityPair).where(CityPair.origin == origin, CityPair.destination == destination, CityPair.connection.is_(None) if connection is None else CityPair.connection == connection))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["destination"] = Conflict(f"Route {route_label(origin, connection, destination)} already exists")

    if not (is_int(i.level) and 1 <= i.level <= 999):
        e["level"] = "Level must be a whole number from 1 to 999"
    if not (is_number(i.distance_km) and 0 < i.distance_km < 25000):
        e["distanceKm"] = "Distance must be between 0 and 25,000 km"
    if i.mpm is not None and not (is_int(i.mpm) and i.mpm >= 0):
        e["mpm"] = "MPM must be a whole number ≥ 0"
    if i.tpm is not None and not (is_int(i.tpm) and i.tpm >= 0):
        e["tpm"] = "TPM must be a whole number ≥ 0"
    if "mpm" not in e and "tpm" not in e and i.mpm is not None and i.tpm is not None and i.mpm < i.tpm:
        e["mpm"] = "MPM (maximum permitted) cannot be less than TPM"
    if not (is_int(i.ffp_miles) and i.ffp_miles >= 0):
        e["ffpMiles"] = "FFP miles must be a whole number ≥ 0"
    if i.apis not in APIS_PROFILES:
        e["apis"] = "Select an APIS profile"
    if i.displayed_id_card not in ID_DOCS:
        e["displayedIdCard"] = "Select a document type"
    if i.language not in LANGUAGES:
        e["language"] = "Select a language"
    if len(i.message or "") > 500:
        e["message"] = "Message must be 500 characters or fewer"
    if i.status not in ("active", "inactive"):
        e["status"] = "Status must be active or inactive"
    return e


def market_of(db: Session, codes: list[str]) -> str:
    countries = set(db.scalars(select(Airport.country_code).where(Airport.iata_code.in_(codes))).all())
    return "Domestic" if len(countries) == 1 else "International"


def apply(db: Session, row: CityPair, i: CityPairIn) -> None:
    row.origin, row.connection, row.destination = _code(i.origin), _code(i.connection), _code(i.destination)
    for key in ("departure_terminal", "connection_terminal", "arrival_terminal", "check_in_area"):
        setattr(row, key, (getattr(i, key) or "").strip())
    row.level, row.distance_km, row.mpm, row.tpm, row.ffp_miles = i.level, float(i.distance_km), i.mpm, i.tpm, i.ffp_miles
    row.apis, row.displayed_id_card, row.language, row.status = i.apis, i.displayed_id_card, i.language, i.status
    row.id_card_mandatory, row.dob_mandatory, row.nationality_mandatory, row.leg_used_for_interline = i.id_card_mandatory, i.dob_mandatory, i.nationality_mandatory, i.leg_used_for_interline
    row.comment_display = i.comment_display.model_dump(by_alias=True)
    row.message = (i.message or "").strip()
    # Derived: the client can't set these.
    row.market = market_of(db, [c for c in (row.origin, row.connection, row.destination) if c])
    row.distance_miles = round(row.distance_km * KM_TO_STATUTE_MILES)


def filters(stmt, q):
    num = lambda k: int(q[k]) if (q.get(k) or "").lstrip("-").isdigit() else None  # noqa: E731
    lo, hi = num("levelMin"), num("levelMax")
    return where_all(
        stmt,
        *(getattr(CityPair, k) == q[k].upper() if q.get(k) else None for k in ("origin", "destination", "connection")),
        CityPair.market == q["market"] if q.get("market") else None,
        CityPair.apis == q["apis"] if q.get("apis") else None,
        CityPair.level >= lo if lo is not None else None,
        CityPair.level <= hi if hi is not None else None,
    )


resource = Resource(
    path="/city-pairs",
    entity_type="city-pair",
    tag="City Pairs",
    model=CityPair,
    out=CityPairOut,
    inp=CityPairIn,
    label=lambda r: route_label(r.origin, r.connection, r.destination),
    validate=validate,
    apply=apply,
    filters=filters,
    tracked=[
        Tracked("connection", "Connection"),
        Tracked("level", "Level"),
        Tracked("distance_km", "Distance km", lambda v: f"{v:g}"),
        Tracked("mpm", "MPM"),
        Tracked("tpm", "TPM"),
        Tracked("ffp_miles", "FFP miles"),
        Tracked("apis", "APIS"),
        Tracked("id_card_mandatory", "ID card mandatory", yes_no),
        Tracked("displayed_id_card", "Displayed ID"),
        Tracked("dob_mandatory", "DOB mandatory", yes_no),
        Tracked("nationality_mandatory", "Nationality mandatory", yes_no),
        Tracked("leg_used_for_interline", "Interline leg", yes_no),
        Tracked("message", "Message"),
    ],
    describe_create=lambda r: f"{r.market}, {r.distance_km:g} km, level {r.level}, {r.apis}",
)
