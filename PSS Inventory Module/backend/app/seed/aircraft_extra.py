"""Sample content of the Aircraft Cabins, Types, Configuration and Seat Mapping screens, as the prototypes show it:
their activity histories and Seat Mapping's list of aircraft."""

from datetime import UTC, datetime

from sqlalchemy import insert
from sqlalchemy.orm import Session

from app.models import ActivityLog, SeatConfiguration


def _ts(s: str) -> datetime:
    return datetime.strptime(s, "%Y-%m-%d %H:%M:%S").replace(tzinfo=UTC)


# Aircraft Cabins: (action, cabin name, code, user, timestamp, details)
CABIN_LOGS = [
    ("create", "Premium Economy", "W", "Admin", "2024-03-15 10:30:45", "Created new cabin Premium Economy with code Y"),
    ("update", "Business Class", "J", "Super Admin", "2024-03-14 14:20:30", "Updated status from inactive to active"),
    ("update", "Economy", "Y", "Admin", "2024-03-13 09:15:22", "Changed Show FO setting from No to Yes"),
    ("delete", "First Class", "F", "Super Admin", "2024-03-12 16:45:10", "Deleted cabin First Class (F)"),
    ("update", "Premium Economy", "W", "Admin", "2024-03-10 13:25:40", "Updated cabin name from Business Premium to Premium Economy"),
    ("create", "Business Class", "J", "Super Admin", "2024-03-09 15:40:25", "Created new cabin Business Class with code J"),
    ("update", "Economy", "Y", "Admin", "2024-03-08 10:10:10", "Changed Show BO setting from Yes to No"),
    ("create", "First Class", "F", "Admin", "2024-03-07 12:35:50", "Created new cabin First Class with code F"),
]
CABIN_IDS = {"F": 1, "J": 2, "Y": 3, "W": 4}

# Aircraft Types: display-only rows (entity_id "-", the label is the entry's title): (action, title, time, details)
TYPE_LOGS = [
    ("create", "Aircraft Type Added", "2026-06-15 10:12:00", "ATT - ATR 72-600 (Man: 80kg, Woman: 75kg, Child: 35kg, Infant: 10kg)"),
    ("create", "Aircraft Type Added", "2026-06-15 10:18:00", "738 - Boeing 737-800 (Man: 82kg, Woman: 77kg, Child: 36kg, Infant: 11kg)"),
    ("create", "Aircraft Type Added", "2026-06-14 09:30:00", "7M8 - Boeing 737 MAX 8 (Man: 81kg, Woman: 76kg, Child: 36kg, Infant: 10kg)"),
    ("create", "Aircraft Type Added", "2026-06-14 09:45:00", "DH4 - DHC8-Q400 (Man: 79kg, Woman: 74kg, Child: 34kg, Infant: 9kg)"),
    ("create", "Aircraft Type Added", "2026-06-13 11:20:00", "333 - Airbus A330-300 (Man: 83kg, Woman: 78kg, Child: 37kg, Infant: 11kg)"),
    ("create", "Aircraft Type Added", "2026-06-13 11:35:00", "312 - Airbus A310-200 Passenger (Man: 80kg, Woman: 75kg, Child: 35kg, Infant: 10kg)"),
    ("update", "Aircraft Type Edited", "2026-06-12 14:10:00", "ATT - ATR 72-600 weight config updated"),
    ("update", "Aircraft Type Edited", "2026-06-11 09:05:00", "333 - Airbus A330-300 (Man: 84kg, Woman: 79kg, Child: 38kg, Infant: 12kg)"),
    ("delete", "Aircraft Type Deleted", "2026-06-10 15:50:00", "312 - Airbus A310-200 Passenger (old config)"),
    ("export", "Data Exported", "2026-06-09 13:30:00", "15 aircraft types exported to CSV"),
]

# Aircraft Configuration: (action, aircraft, registration, time, details)
CONFIG_LOGS = [
    ("create", "ATR 72-600", "S2-AGE", "2026-06-15 10:12:05", "Added new turboprop aircraft to fleet"),
    ("create", "Boeing 737-800", "S2-AGF", "2026-06-15 10:15:30", "Added new narrow-body aircraft"),
    ("create", "Boeing 737 MAX 8", "S2-AGG", "2026-06-14 09:40:18", "Added fuel-efficient MAX variant"),
    ("create", "DHC8-Q400", "S2-AGH", "2026-06-14 09:55:44", "Added regional turboprop aircraft"),
    ("create", "Airbus A330-300", "S2-AGI", "2026-06-13 11:22:09", "Added wide-body long-haul aircraft"),
    ("create", "Airbus A310-200 Passenger", "S2-AGJ", "2026-06-13 11:38:55", "Added medium-haul wide-body aircraft"),
    ("update", "Boeing 777-300ER", "S2-AGK", "2026-06-12 14:05:22", "Updated total seat configuration"),
    ("update", "Airbus A320-200", "S2-AGL", "2026-06-12 14:30:47", "Status changed to Not available"),
    ("create", "Boeing 787-9 Dreamliner", "S2-AGM", "2026-06-11 08:50:13", "Added Dreamliner to long-haul fleet"),
    ("update", "Airbus A350-900", "S2-AGN", "2026-06-11 09:10:36", "Updated jump seat count"),
    ("update", "ATR 72-600", "S2-AGO", "2026-06-10 15:45:02", "Status changed to Not available"),
    ("create", "Airbus A321neo", "S2-AGP", "2026-06-10 16:00:19", "Added new-engine option variant"),
    ("delete", "Boeing 747-8i", "S2-AGQ", "2026-06-09 13:25:58", "Retired jumbo jet from service"),
    ("create", "DHC8-Q400", "S2-AGR", "2026-06-09 13:50:41", "Added second Q400 to regional fleet"),
    ("create", "Airbus A380-800 Passenger", "S2-AGS", "2026-06-08 10:05:33", "Added superjumbo to long-haul fleet"),
]

# Seat Mapping: display-only rows like the Aircraft Types ones: (action, title, time, details)
SEAT_LOGS = [
    ("create", "Seat Map Added", "2025-01-15 09:23:45", "Added new seat map for Airbus A330-300 (Y436 config)"),
    ("update", "Configuration Updated", "2025-01-15 08:47:10", "Added Business cabin (Rows 1–3, 2-2) to Boeing 787-8 seat map"),
    ("delete", "Emergency Exit Removed", "2025-01-14 16:38:55", "Deleted emergency exit at Row 14 on Boeing 737-800 (S2-BGA)"),
    ("update", "Configuration Updated", "2025-01-14 14:12:30", "Modified Row 13 availability for Boeing 737-800 (S2-BGA)"),
    ("export", "Seat Map Exported", "2025-01-14 10:05:18", "Exported seat map CSV for Airbus A330-300 (S2-ALA)"),
    ("create", "Seat Map Added", "2025-01-13 15:52:41", "Added new seat map for ATR 72-600 (Y72 config)"),
    ("update", "Aircraft Type Edited", "2025-01-13 11:05:22", 'Renamed ATR72 seat map to "ATR72 - 02. 600-Y78"'),
    ("update", "Zone Updated", "2025-01-12 17:20:09", 'Assigned "Premium" zone to Rows 4–8 on Airbus A330-300'),
    ("create", "Lavatory Added", "2025-01-12 13:44:33", "Added 1 lavatory section after Row 20 on Boeing 787-8"),
    ("delete", "Seat Map Deleted", "2025-01-11 09:58:27", "Removed saved configuration for Boeing 737-700 (S2-AGZ)"),
    ("update", "Configuration Updated", "2025-01-10 18:11:50", "Blocked 6 seats (Rows 30–31) on Airbus A330-300 (S2-ALB)"),
    ("create", "Seat Map Added", "2025-01-10 12:03:14", "Added new seat map for Boeing 787-8 (J28 / Y246 config)"),
]

# Seat Mapping's aircraft in the prototype's order: (aircraft type, seat map, registration, row 13 available, prototype id); none is configured yet.
SEAT_CONFIGS = [
    ("Boeing 737-800", "Boeing737 - 08. 800-Y189", "S2-BGH", False, 39),
    ("Boeing 737-800", "Boeing737 - 06. 800-Y189", "S2-BGF", False, 37),
    ("Airbus A330-300", "Airbus330 - 02. 300-Y436", "S2-ALB", False, 10),
    ("ATR 72-600", "ATR72 - 08. 600-Y72", "S2-AKG", True, 18),
    ("ATR 72-600", "ATR72 - 03. 600-Y72", "S2-AKH", False, 13),
    ("Airbus A330-300", "Airbus330 - 01. 300-Y436", "S2-ALA", True, 9),
    ("ATR 72-600", "ATR72 - 04. 600-Y72", "S2-AKJ", True, 14),
    ("ATR 72-600", "ATR72 - 07. 600-Y72", "S2-AKL", True, 17),
    ("Airbus A330-300", "Airbus330 - 03. 300-Y436", "S2-ALC", True, 31),
    ("Boeing 737-800", "Boeing737 - 02. 800-Y189", "S2-BGB", False, 20),
    ("Boeing 737-800", "Boeing737 - 07. 800-Y189", "S2-BGG", True, 38),
    ("ATR 72-600", "ATR72 - 05. 600-Y72", "S2-AKI", True, 15),
    ("Boeing 737-800", "Boeing737 - 04. 800-Y189", "S2-BGD", False, 35),
    ("Boeing 737-800", "Boeing737 - 03. 800-Y189", "S2-BGC", True, 34),
    ("ATR 72-600", "ATR72 - 10. 600-Y72", "S2-AKO", True, 33),
    ("ATR 72-600", "ATR72 - 09. 600-Y72", "S2-AKN", False, 32),
    ("Boeing 737-800", "Boeing737 - 09. 800-Y189", "S2-BGI", True, 40),
    ("ATR 72-600", "ATR72 - 02. 600-Y78", "S2-AKP", True, 12),
    ("ATR 72-600", "ATR72 - 01. 600-Y72", "S2-AKM", True, 11),
    ("Boeing 737-800", "Boeing737 - 01. 800-Y189", "S2-BGA", True, 19),
    ("ATR 72-600", "ATR72 - 06. 600-Y72", "S2-AKK", False, 16),
    ("Boeing 737-800", "Boeing737 - 05. 800-Y189", "S2-BGE", True, 36),
]
SEAT_CONFIG_USER = "Admin User"
SEAT_CONFIG_TS = "2025-01-10 12:00:00"


def seat_config_rows() -> list[dict]:
    ts = _ts(SEAT_CONFIG_TS)
    return [
        dict(id=n, aircraft_type=t, seat_map=m, registration=r, row13_available=r13, status="", jump_seats=None, config=None, created_at=ts, updated_at=ts, updated_by=SEAT_CONFIG_USER)
        for n, (t, m, r, r13, _) in enumerate(SEAT_CONFIGS, start=1)
    ]


def _display_rows(entity_type: str, logs: list, user: str) -> list[dict]:
    return [dict(entity_type=entity_type, entity_id="-", entity_label=title, action=action, details=details, user=user, timestamp=_ts(time)) for action, title, time, details in logs]


def log_rows() -> list[dict]:
    rows = [
        dict(entity_type="aircraft-cabin", entity_id=str(CABIN_IDS[code]), entity_label=f"{name} ({code})", action=action, details=details, user=user, timestamp=_ts(ts))
        for action, name, code, user, ts, details in CABIN_LOGS
    ]
    rows += _display_rows("aircraft-type", TYPE_LOGS, "Admin User")
    rows += [
        dict(entity_type="aircraft-config", entity_id=reg, entity_label=f"{ac} ({reg})", action=action, details=details, user="Admin User", timestamp=_ts(ts))
        for action, ac, reg, ts, details in CONFIG_LOGS
    ]
    rows += _display_rows("seat-configuration", SEAT_LOGS, "Admin User")
    return rows


def seed_extra(db: Session) -> None:
    db.execute(insert(SeatConfiguration), seat_config_rows())
    db.execute(insert(ActivityLog), log_rows())
