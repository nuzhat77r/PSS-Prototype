"""Master data seed: the same reference data the frontend's mocks start from.

Airports, city pairs, aircraft models, RBDs, metropolitan cities and SSR codes/groups come from
app/seed_data/*.json, exported from the frontend by scripts/export_frontend_seed.mjs. Cabins, aircraft
types, the fleet and DCS airport configurations mirror the frontend mocks.
"""

import json
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import insert, text
from sqlalchemy.orm import Session

from app.models import ActivityLog, Aircraft, AircraftCabin, AircraftModel, AircraftType, Airport, CityPair, DcsAirport, MetroCity, OfferTemplate, Rbd, RbdTemplate, RbdTimeLimitHistory, SeatConfiguration, SsrCode, SsrGroup
from app.resources.city_pairs import KM_TO_STATUTE_MILES
from app.seed import aircraft_extra, offer_templates
from app.seed.catalog import CATALOG_TABLES, seed_catalog

DATA = Path(__file__).resolve().parent.parent / "seed_data"


def _ts(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(UTC)


def _json(name: str) -> list[dict]:
    return json.loads((DATA / name).read_text(encoding="utf-8"))


CABINS = [
    # id, name, code, BO, FO, agency, status, created, updated, by, position
    (1, "First Class", "F", "yes", "yes", "no", "active", "2024-01-10T09:00:00Z", "2024-03-15T10:30:45Z", "Admin", 1),
    (2, "Business Class", "J", "yes", "no", "yes", "active", "2024-01-12T09:00:00Z", "2024-03-14T14:20:30Z", "Super Admin", 2),
    (3, "Economy", "Y", "no", "yes", "yes", "active", "2024-01-15T09:00:00Z", "2024-03-13T09:15:22Z", "Admin", 4),
    (4, "Premium Economy", "W", "yes", "yes", "no", "inactive", "2024-02-01T09:00:00Z", "2024-03-10T13:25:40Z", "Admin", 3),
]

# Passenger weights (kg): man, woman, child, infant.
AIRCRAFT_TYPES = [(c, 75, 70, 35, 10) for c in ("ATT", "738", "7M8", "DH4", "333", "312")]

# Model, registration, total seats, jump seats, status, cabin layout.
FLEET = [
    ("ATT", "S2-AGE", 70, 1, "active", [("Y", 70)]),
    ("738", "S2-AGF", 162, 2, "active", [("J", 12), ("Y", 150)]),
    ("7M8", "S2-AGG", 200, 3, "active", [("J", 8), ("Y", 192)]),
    ("DH4", "S2-AGH", 78, 1, "active", [("Y", 78)]),
    ("333", "S2-AGI", 300, 4, "active", [("J", 30), ("W", 24), ("Y", 246)]),
    ("312", "S2-AGJ", 240, 3, "active", [("J", 20), ("Y", 220)]),
    ("77W", "S2-AGK", 396, 5, "active", [("F", 8), ("J", 42), ("W", 28), ("Y", 318)]),
    ("320", "S2-AGL", 180, 2, "inactive", [("Y", 180)]),
    ("789", "S2-AGM", 296, 6, "active", [("J", 30), ("W", 21), ("Y", 245)]),
    ("359", "S2-AGN", 325, 4, "active", [("J", 36), ("W", 24), ("Y", 265)]),
    ("ATT", "S2-AGO", 70, 1, "inactive", [("Y", 70)]),
    ("32Q", "S2-AGP", 240, 5, "active", [("J", 16), ("Y", 224)]),
    ("74H", "S2-AGQ", 410, 8, "inactive", []),
    ("DH4", "S2-AGR", 78, 1, "active", [("Y", 78)]),
    ("388", "S2-AGS", 555, 4, "active", []),
    ("738", "S2-AGT", 162, 2, "active", [("J", 12), ("Y", 150)]),
    ("312", "S2-AGU", 240, 3, "inactive", []),
    ("77W", "S2-AGV", 396, 5, "active", []),
]

MASTER_TABLES = (*CATALOG_TABLES, SeatConfiguration, ActivityLog, OfferTemplate, SsrGroup, SsrCode, MetroCity, DcsAirport, RbdTimeLimitHistory, RbdTemplate, Rbd, CityPair, AircraftType, Aircraft, AircraftCabin, Airport, AircraftModel)

# DCS configurations, as the frontend mock generates them: one per airport, the first 8 domestic.
DCS_AIRPORTS = ["DAC", "CGP", "ZYL", "RJH", "SPD", "BZL", "JSR", "CXB", "KTM", "MAA", "DEL", "KUL", "SIN", "DXB", "DOH", "AUH", "RUH", "JED", "MCT", "BKK", "HKG", "CAN", "KMG"]


def _dcs_row(code: str, i: int, ts: datetime) -> dict:
    addr = lambda dept: f"{code}{dept}BS"  # noqa: E731
    domestic = i < 8
    return dict(
        airport_code=code, status="inactive" if i % 7 == 3 else "active", external_dcs=("ALTEA", "QUICK_DCS", "NONE")[i % 3], show_in_agency=i % 2 == 0,
        type_b_address1=addr("KK"), type_b_address2=addr("TZ") if i % 3 == 0 else "", type_b_address_man=addr("RR") if i % 4 == 0 else "",
        email=f"dcs.{code.lower()}@us-bangla.com", pnl_time_limit_min=(1200, 1440, 900, 1800)[i % 4], adl_time_limit_min=(20, 30, 40, 15)[i % 4],
        multiple_adl=i % 2 == 0, auto_reload_pnl=i % 2 == 0, pnl_capital_letters=i % 2 == 0, order_by_class_of_service=i % 3 == 0, allow_space_in_names=i % 2 == 0,
        send_ssr_doc=not domestic, priority_to_mvt=True, pal_time_limit_min=0, cal_time_limit_min=0,
        pal_type_b_address1=addr("AP") if i % 4 == 0 else "", pal_type_b_address2="", pal_type_b_address_man="",
        pal_email=f"pal.{code.lower()}@us-bangla.com" if i % 3 == 0 else "",
        start_checkin_min=120 if domestic else (180, 240, 180, 210)[i % 4], end_checkin_min=45 if domestic else 60,
        start_boarding_min=30 if domestic else 45, end_boarding_min=10 if domestic else 15, airport_control_time_min=200,
        departure_terminal="" if domestic and code != "DAC" else "T1", arrival_terminal="" if domestic and code != "DAC" else "T1",
        classic_boarding=i % 2 == 0, barcode_reader=i % 3 != 1, real_weight=i % 3 == 0, allow_go_show=i % 2 == 0, go_show_limit_days=(180, 365, 90, 270)[i % 4],
        # Domestic-only airports get tighter domestic connection times.
        connection_times={"domDom": {"min": 30 if domestic else 45, "max": 1440}, "intlDom": {"min": 60, "max": 1440}, "domIntl": {"min": 90, "max": 1440}, "intlIntl": {"min": 60, "max": 1440}},
        bag_tag=("automated", "manual", "mixed")[i % 3], group_checkin=i % 2 == 0, same_pnr_only=i % 3 == 0, authorize_through_checkin=not domestic,
        special_baggage_counter=i % 3 == 0, group_baggage_pooling=i % 2 == 0, excess_baggage_payment=True,
        apis_contact_name="" if domestic else "APIS Desk", apis_phone="" if domestic else "+880 2 5566 7788", apis_email="" if domestic else "apis@us-bangla.com",
        created_at=ts, updated_at=ts, updated_by="Admin",
    )


def seed_master(db: Session) -> dict[str, int]:
    db.execute(insert(AircraftModel), _json("aircraft_models.json"))

    airports = _json("airports.json")
    rows = []
    for a in airports:
        r = {k: a[k] for k in ("id", "name", "status", "city", "country", "currency", "category", "latitude", "longitude", "terminals", "runways", "website")}
        r |= {
            "iata_code": a["iataCode"], "icao_code": a["icaoCode"], "country_code": a["countryCode"], "altitude_m": a["altitudeM"],
            "fly_over_altitude_ft": a["flyOverAltitudeFt"], "runway_length_m": a["runwayLengthM"], "terminal_area_sqm": a["terminalAreaSqm"],
            "gmt_offset_hours": a["gmtOffsetHours"], "summer_time_hours": a["summerTimeHours"], "summer_start": a["summerStart"], "summer_end": a["summerEnd"],
            "destination_code": a["destinationCode"], "hub_for": a["hubFor"], "avg_daily_flights": a["avgDailyFlights"],
            "passenger_capacity": a["passengerCapacity"], "last_renovation": a["lastRenovation"], "contact_phone": a["contactPhone"],
            "updated_at": None, "updated_by": None,
        }
        rows.append(r)
    db.execute(insert(Airport), rows)
    country = {a["iataCode"]: a["countryCode"] for a in airports}

    db.execute(insert(AircraftCabin), [
        dict(id=i, name=n, code=c, show_bo=bo, show_fo=fo, show_agency=ag, status=st, position=pos, created_at=_ts(cr), updated_at=_ts(up), updated_by=by)
        for i, n, c, bo, fo, ag, st, cr, up, by, pos in CABINS
    ])
    ts = _ts("2026-01-10T09:00:00Z")
    db.execute(insert(AircraftType), [
        dict(code=c, man_weight=m, woman_weight=w, child_weight=ch, infant_weight=inf, created_at=ts, updated_at=ts, updated_by="Admin")
        for c, m, w, ch, inf in AIRCRAFT_TYPES
    ])
    ts = _ts("2026-01-12T09:00:00Z")
    db.execute(insert(Aircraft), [
        dict(
            aircraft_code=model, registration=reg, airline="BS", status=st, ops_status="available" if st == "active" else "unavailable",
            restrictions=[], ssr_stock=[], ssr_replace=False, status_schedule=[], status_processed=[], total_seats=seats, jump_seats=jump,
            cabins=[{"cabinCode": c, "seats": n} for c, n in layout], modifiable_by_external=False,
            total_allowed_weight_kg=None, max_weight_kg=None, alert_threshold_pct=None, created_at=ts, updated_at=ts, updated_by="Admin",
        )
        for model, reg, seats, jump, st, layout in FLEET
    ])

    ts = _ts("2026-02-01T09:00:00Z")
    pairs = []
    for p in _json("city_pairs.json"):
        codes = [c for c in (p["origin"], p.get("connection"), p["destination"]) if c]
        pairs.append(dict(
            origin=p["origin"], connection=p.get("connection"), destination=p["destination"],
            departure_terminal=p.get("departureTerminal", ""), connection_terminal=p.get("connectionTerminal", ""), arrival_terminal=p.get("arrivalTerminal", ""),
            check_in_area=p.get("checkInArea", ""), level=p["level"], distance_km=p["distanceKm"], mpm=p.get("mpm"), tpm=p.get("tpm"), ffp_miles=p["ffpMiles"],
            apis=p["apis"], id_card_mandatory=p["idCardMandatory"], displayed_id_card=p["displayedIdCard"], dob_mandatory=p["dobMandatory"],
            nationality_mandatory=p["nationalityMandatory"], leg_used_for_interline=p["legUsedForInterline"], comment_display=p["commentDisplay"],
            language=p["language"], message=p.get("message", ""), status=p.get("status", "active"),
            market="Domestic" if len({country[c] for c in codes}) == 1 else "International",
            distance_miles=round(p["distanceKm"] * KM_TO_STATUTE_MILES), created_at=ts, updated_at=ts, updated_by="Admin",
        ))
    db.execute(insert(CityPair), pairs)

    ts = _ts("2026-01-05T09:00:00Z")
    limits = _json("rbd_time_limits.json")
    rbds = _json("rbds.json")
    db.execute(insert(Rbd), [
        dict(
            code=r["code"], name=r["name"], level=r["level"], broadcast_to_gds=r["broadcastToGds"], status=r["status"], ffp_class=r["ffpClass"],
            max_availability=r["maxAvailability"], combinability=r["combinability"], time_limits={"enabled": True, "channels": limits},
            created_at=ts, updated_at=ts, updated_by="System", created_by="System", template_name=None,
        )
        for r in rbds
    ])
    # RBDs Setup: time-limit templates, the sample time-limit history and the RBDs' initial-load log entries.
    db.execute(insert(RbdTemplate), [dict(name=n, channels={}, created_at=ts, updated_at=ts, updated_by="Admin User") for n in _json("rbd_templates.json")])
    db.execute(insert(RbdTimeLimitHistory), [
        dict(rbd_code=None, channel=h["channel"], from_minutes=h["fromMinutes"], to_minutes=h["toMinutes"], before_flight_minutes=h["beforeFlightMinutes"],
             after_booking_minutes=h["afterBookingMinutes"], creator=h["creator"], created=_ts(h["created"]), modifier=h["modifier"], modified=_ts(h["modified"]))
        for h in _json("rbd_time_limit_history.json")
    ])
    db.execute(insert(ActivityLog), [
        dict(entity_type="rbd", entity_id=str(n), entity_label=f"{r['code']} - {r['name']}", action="create",
             details=f"(Man: {r['level']}, Broadcast: {'Yes' if r['broadcastToGds'] else 'No'}, Status: {'Active' if r['status'] == 'active' else 'Deactivated'})",
             user="System", timestamp=ts)
        for n, r in enumerate(rbds, 1)
    ])
    ts = _ts("2026-01-20T09:00:00Z")
    db.execute(insert(DcsAirport), [_dcs_row(code, i, ts) for i, code in enumerate(DCS_AIRPORTS)])
    ts = _ts("2026-01-08T09:00:00Z")
    metros = _json("metro_cities.json")
    db.execute(insert(MetroCity), [dict(code=m["code"], name=m["name"], country=m["country"], continent=m["continent"], airports=m["airports"], created_at=ts, updated_at=ts, updated_by="Admin") for m in metros])
    db.execute(insert(SsrCode), _json("ssr_codes.json"))
    ts = _ts("2026-01-15T09:00:00Z")
    groups = _json("ssr_groups.json")
    db.execute(insert(SsrGroup), [dict(name=g["name"], description=g["description"], codes=g["codes"], usage=g.get("usage", 0), created_at=ts, updated_at=ts, updated_by="Admin") for g in groups])

    templates = offer_templates.rows()
    db.execute(insert(OfferTemplate), templates)
    if db.get_bind().dialect.name == "postgresql":
        # Explicit ids: move the sequence past them so new templates continue at 121.
        db.execute(text("SELECT setval(pg_get_serial_sequence('offer_templates', 'id'), (SELECT max(id) FROM offer_templates))"))

    # Activity histories of the aircraft screens and Seat Mapping's aircraft list, as the mocks show them.
    aircraft_extra.seed_extra(db)
    return {
        "airports": len(rows), "cityPairs": len(pairs), "aircraft": len(FLEET), "aircraftModels": len(_json("aircraft_models.json")),
        "rbds": len(rbds), "dcsAirports": len(DCS_AIRPORTS), "metroCities": len(metros), "ssrGroups": len(groups),
        "offerTemplates": len(templates),
    } | seed_catalog(db)
