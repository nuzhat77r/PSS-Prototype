"""DCS Airports (departure-control configuration per airport): /dcs-airports."""

import re
from datetime import datetime
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.crud import (
    Conflict,
    Errors,
    Resource,
    Tracked,
    input_model,
    is_int,
    where_all,
    yes_no,
)
from app.models import Airport, DcsAirport, Flight, Route
from app.schemas import ApiModel

TYPE_B_RE = re.compile(r"^[A-Z0-9]{7}$")
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
KINDS = ("domDom", "intlDom", "domIntl", "intlIntl")
TYPE_B_FIELDS = ("type_b_address1", "type_b_address2", "type_b_address_man", "pal_type_b_address1", "pal_type_b_address2", "pal_type_b_address_man")
EMAIL_FIELDS = ("email", "pal_email", "apis_email")
MINUTE_FIELDS = ("pnl_time_limit_min", "adl_time_limit_min", "pal_time_limit_min", "cal_time_limit_min", "start_checkin_min", "end_checkin_min", "start_boarding_min", "end_boarding_min", "airport_control_time_min")
SALES_CLOSING_FIELDS = ("sales_closing_bo_min", "sales_closing_extranet_min", "sales_closing_web_min", "sales_closing_gds_min")
TEXT_FIELDS = ("departure_terminal", "arrival_terminal", "apis_contact_name", "apis_phone")
BOOL_FIELDS = (
    "show_in_agency", "multiple_adl", "auto_reload_pnl", "pnl_capital_letters", "order_by_class_of_service", "allow_space_in_names", "send_ssr_doc",
    "priority_to_mvt", "classic_boarding", "barcode_reader", "real_weight", "allow_go_show", "group_checkin", "same_pnr_only",
    "authorize_through_checkin", "special_baggage_counter", "group_baggage_pooling", "excess_baggage_payment",
)


class DcsAirportOut(ApiModel):
    id: int
    airport_code: str
    status: str
    external_dcs: str
    show_in_agency: bool
    type_b_address1: str
    type_b_address2: str
    type_b_address_man: str
    email: str
    pnl_time_limit_min: int
    adl_time_limit_min: int
    multiple_adl: bool
    auto_reload_pnl: bool
    pnl_capital_letters: bool
    order_by_class_of_service: bool
    allow_space_in_names: bool
    send_ssr_doc: bool
    priority_to_mvt: bool
    pal_time_limit_min: int
    cal_time_limit_min: int
    pal_type_b_address1: str
    pal_type_b_address2: str
    pal_type_b_address_man: str
    pal_email: str
    start_checkin_min: int
    end_checkin_min: int
    start_boarding_min: int
    end_boarding_min: int
    airport_control_time_min: int
    departure_terminal: str
    arrival_terminal: str
    classic_boarding: bool
    barcode_reader: bool
    real_weight: bool
    allow_go_show: bool
    go_show_limit_days: int
    #: {"domDom": {"min": 30, "max": 1440}, …}
    connection_times: dict
    bag_tag: str
    group_checkin: bool
    same_pnr_only: bool
    authorize_through_checkin: bool
    special_baggage_counter: bool
    group_baggage_pooling: bool
    excess_baggage_payment: bool
    apis_contact_name: str
    apis_phone: str
    apis_email: str
    #: Sales closing time per channel (minutes before departure); optional on input, default 2.
    sales_closing_bo_min: int = 2
    sales_closing_extranet_min: int = 2
    sales_closing_web_min: int = 2
    sales_closing_gds_min: int = 2
    created_at: datetime
    updated_at: datetime
    updated_by: str


DcsAirportIn = input_model(DcsAirportOut, "DcsAirportIn")


def _alias(key: str) -> str:
    return DcsAirportOut.model_fields[key].alias


def _up(v: Any) -> str:
    return v.strip().upper() if isinstance(v, str) else ""


def _int_in(v: Any, hi: int) -> bool:
    return is_int(v) and 0 <= v <= hi


def validate(db: Session, i: Any, existing: DcsAirport | None) -> Errors:
    e: Errors = {}
    code = _up(i.airport_code)
    if db.scalar(select(Airport).where(Airport.iata_code == code)) is None:
        e["airportCode"] = "Select an operating airport"
    else:
        clash = db.scalar(select(DcsAirport).where(DcsAirport.airport_code == code))
        if clash is not None and (existing is None or clash.id != existing.id):
            e["airportCode"] = Conflict(f"{code} already has a DCS configuration")
    for key in TYPE_B_FIELDS:
        v = _up(getattr(i, key))
        if v and not TYPE_B_RE.match(v):
            e[_alias(key)] = "Type B address must be 7 letters/digits, e.g. DACKKBS"
    if not _up(i.type_b_address1):
        e["typeBAddress1"] = "Primary Type B address is required"
    for key in EMAIL_FIELDS:
        v = getattr(i, key)
        if v and not (isinstance(v, str) and EMAIL_RE.match(v.strip())):
            e[_alias(key)] = "Enter a valid email address"
    for key in MINUTE_FIELDS:
        if not _int_in(getattr(i, key), 10080):
            e[_alias(key)] = "Enter whole minutes (0–10080)"
    # Timeline, in minutes before departure: check-in opens > closes ≥ boarding starts > boarding ends.
    if "startCheckinMin" not in e and "endCheckinMin" not in e and i.start_checkin_min <= i.end_checkin_min:
        e["endCheckinMin"] = "Check-in must close after it opens (fewer minutes before departure)"
    if "endCheckinMin" not in e and "startBoardingMin" not in e and i.start_boarding_min > i.end_checkin_min:
        e["startBoardingMin"] = "Boarding can’t start before check-in closes"
    if "startBoardingMin" not in e and "endBoardingMin" not in e and i.start_boarding_min <= i.end_boarding_min:
        e["endBoardingMin"] = "Boarding must end after it starts"
    for key in SALES_CLOSING_FIELDS:
        v = getattr(i, key)
        if v is not None and not _int_in(v, 10080):
            e[_alias(key)] = "Enter whole minutes (0–10080)"
    if not _int_in(i.go_show_limit_days, 365):
        e["goShowLimitDays"] = "Enter days (0–365)"
    times = i.connection_times if isinstance(i.connection_times, dict) else {}
    for k in KINDS:
        c = times.get(k)
        if not isinstance(c, dict) or not _int_in(c.get("min"), 2880) or not _int_in(c.get("max"), 2880):
            e[f"connectionTimes.{k}"] = "Enter minutes (0–2880)"
        elif c["min"] > c["max"]:
            e[f"connectionTimes.{k}"] = "Minimum can’t exceed maximum"
    if i.bag_tag not in ("automated", "manual", "mixed"):
        e["bagTag"] = "Select a bag-tag mode"
    if i.external_dcs not in ("NONE", "ALTEA", "QUICK_DCS"):
        e["externalDcs"] = "Select an external DCS"
    if i.status not in ("active", "inactive"):
        e["status"] = "Status is required"
    for key in BOOL_FIELDS:
        if not isinstance(getattr(i, key), bool):
            e[_alias(key)] = "Must be true or false"
    return e


def apply(db: Session, row: DcsAirport, i: Any) -> None:
    row.airport_code, row.status, row.external_dcs, row.bag_tag = _up(i.airport_code), i.status, i.external_dcs, i.bag_tag
    for key in TYPE_B_FIELDS:
        setattr(row, key, _up(getattr(i, key)))
    for key in EMAIL_FIELDS:
        setattr(row, key, (getattr(i, key) or "").strip())
    for key in (*MINUTE_FIELDS, "go_show_limit_days", *BOOL_FIELDS):
        setattr(row, key, getattr(i, key))
    for key in TEXT_FIELDS:
        setattr(row, key, (getattr(i, key) or "").strip())
    for key in SALES_CLOSING_FIELDS:
        v = getattr(i, key)
        setattr(row, key, 2 if v is None else v)
    row.connection_times = {k: {"min": i.connection_times[k]["min"], "max": i.connection_times[k]["max"]} for k in KINDS}


def refresh_windows(db: Session, row: DcsAirport, before: dict | None, user: str, now: datetime) -> None:
    """Future departures from this airport take its check-in and boarding windows (defaults once deactivated)."""
    from app.flights.generation import DEFAULT_WINDOWS

    windows = (row.start_checkin_min, row.end_checkin_min, row.start_boarding_min) if row.status == "active" else DEFAULT_WINDOWS
    # `now` is the request's clock (the injected `Now` dependency), not the wall clock.
    legs = db.scalars(select(Flight).join(Route, Route.id == Flight.route_id).where(Route.origin == row.airport_code, Flight.std > now)).all()
    for f in legs:
        f.check_in_opens_min, f.check_in_closes_min, f.boarding_starts_min = windows


def filters(stmt, q):
    s = (q.get("search") or "").strip()
    if s:
        like = f"%{s}%"
        stmt = stmt.join(Airport, Airport.iata_code == DcsAirport.airport_code).where(
            or_(DcsAirport.airport_code.ilike(like), Airport.name.ilike(like), Airport.city.ilike(like), DcsAirport.type_b_address1.ilike(like), DcsAirport.email.ilike(like))
        )
    return where_all(stmt, DcsAirport.status == q["status"] if q.get("status") else None, DcsAirport.external_dcs == q["externalDcs"] if q.get("externalDcs") else None)


def times_text(t: dict) -> str:
    return "/".join(f"{t[k]['min']}-{t[k]['max']}" for k in KINDS if k in t)


resource = Resource(
    path="/dcs-airports",
    entity_type="dcs-airport",
    tag="DCS Airports",
    model=DcsAirport,
    out=DcsAirportOut,
    inp=DcsAirportIn,
    label=lambda r: f"{r.airport_code} DCS",
    validate=validate,
    apply=apply,
    after_save=refresh_windows,
    filters=filters,
    order_by=lambda q: (DcsAirport.airport_code,),
    status_label=lambda s: "Active" if s == "active" else "Deactivated",
    tracked=[
        Tracked("external_dcs", "External DCS"),
        Tracked("type_b_address1", "Type B 1"),
        Tracked("email", "Email"),
        Tracked("pnl_time_limit_min", "PNL limit"),
        Tracked("adl_time_limit_min", "ADL limit"),
        Tracked("start_checkin_min", "Check-in opens"),
        Tracked("end_checkin_min", "Check-in closes"),
        Tracked("start_boarding_min", "Boarding starts"),
        Tracked("end_boarding_min", "Boarding ends"),
        Tracked("connection_times", "Connection times", times_text),
        Tracked("bag_tag", "Bag tag"),
        Tracked("send_ssr_doc", "Send SSR DOC", yes_no),
        Tracked("allow_go_show", "Go-show", yes_no),
        Tracked("go_show_limit_days", "Go-show limit (days)"),
        Tracked("sales_closing_bo_min", "Sales closing BO"),
        Tracked("sales_closing_extranet_min", "Sales closing Extranet"),
        Tracked("sales_closing_web_min", "Sales closing Web"),
        Tracked("sales_closing_gds_min", "Sales closing GDS"),
    ],
    describe_create=lambda r: f"Check-in {r.start_checkin_min}→{r.end_checkin_min} min, boarding {r.start_boarding_min}→{r.end_boarding_min} min, {r.external_dcs}",
)
