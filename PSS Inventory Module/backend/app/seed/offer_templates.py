"""The 20 offer templates the frontend mocks start from (ids 101–120), with the same allocation and
restrictions (a port of seedAllocation / seedRestrictions in frontend/src/mocks/handlers/offerTemplates.ts)."""

import re
from datetime import UTC, datetime

from app.offers.allocation import CODESHARE_TYPES, empty_restrictions
from app.offers.sample_data import sample_load_factor, sample_log, sample_period, sample_used

#: (name, category, status, aircraft family the starting allocation is sized for): the prototype's 20 templates.
SEED = [
    ("BS321 INT DAC-CGP-MCT", "Boeing 737-800", "active", "Boeing 737-800"),
    ("CGP-Domestic BOEING", "Boeing 737-800", "active", "Boeing 737-800"),
    ("BS217 / 218 S2 AJD", "Eid Flight", "inactive", "Boeing 737-800"),
    ("BS307 DAC-SIN", "DHC-8 Q400", "active", "DHC-8 Q400"),
    ("BS308 SIN-DAC", "BOEING-738", "inactive", "Boeing 737-800"),
    ("BS201 INTL DAC CCU", "Boeing 737-800", "active", "Boeing 737-800"),
    ("CGP 2024", "Seasonal", "active", "ATR72-600"),
    ("JSR 2024", "ATR72-600", "inactive", "ATR72-600"),
    ("BS334 DOH-CGP/DAC", "DOH-DAC/CGP", "active", "Boeing 737-800"),
    ("MLE BS337", "Summer Holiday", "active", "Boeing 737-800"),
    ("MLE-DAC BS338", "", "inactive", "Boeing 737-800"),
    ("BS-333 Domestic CGP", "BOEING-737", "active", "Boeing 737-800"),
    ("S2AJE AJF BS321 INTL DAC-CGP-MCT", "Eid Flight", "active", "Boeing 737-800"),
    ("S2-AJE/AJF BS346", "SHJ-DAC", "inactive", "Boeing 737-800"),
    ("S2-AJE/AJF BS201 Dhaka-Kolkata", "DAC-CCU", "active", "Boeing 737-800"),
    ("DAC-CAN ALL ECO", "Boeing 737-800", "active", "Boeing 737-800"),
    ("307 E & F DAC-SIN 2023", "Seasonal", "inactive", "Boeing 737-800"),
    ("DAC-DXB/SHJ/AUH A330", "UAE", "active", "Airbus A330-300"),
    ("MLE BS337 S2-AJE/AJF-ADDITIONAL", "", "inactive", "Boeing 737-800"),
    ("AUH DAC/CGP-ALL ECO", "Eid Flight", "active", "Boeing 737-800"),
]
FIRST_ID = 101
TS = datetime(2026, 2, 10, 9, tzinfo=UTC)


def _group(cabin: str, n: int, name: str, value: int) -> dict:
    return {"key": f"{cabin}-{n}", "cabinCode": cabin, "name": name, "mode": "PERCENT", "value": value, "nestingType": "CLASSICAL", "transferSeats": 0, "transferMinutes": 0, "transferAvailable": False}


def _rbd(code: str, group_key: str, level: int, value: int, overbook: int = 0) -> dict:
    return {"rbdCode": code, "groupKey": group_key, "nestingLevel": level, "mode": "PERCENT", "value": value, "limitToLegAvailability": True, "forceClosing": False, "overbookOffer": overbook, "waitlistOffer": 0}


def _cabin(code: str, capacity: int, overbook: int, waitlist: int) -> dict:
    return {"cabinCode": code, "capacity": capacity, "ignoreForLeg": False, "overbookSeats": overbook, "waitlistSeats": waitlist}


def allocation(name: str, category: str) -> dict:
    """A starting allocation per aircraft family; RBD codes are active ones from RBDs Setup."""
    text = f"{name} {category}".upper()
    if "ATR" in text:
        return {
            "cabins": [_cabin("Y", 70, 3, 5)],
            "groups": [_group("Y", 1, "Flex", 0), _group("Y", 2, "Saver", 45)],
            "rbds": [_rbd("B", "Y-1", 1, 100), _rbd("H", "Y-1", 2, 60, 2), _rbd("K", "Y-2", 1, 100), _rbd("L", "Y-2", 2, 60, 1), _rbd("T", "Y-2", 3, 25)],
        }
    # No W cabin: Premium Economy is deactivated in Aircraft Cabins.
    if "A330" in text:
        return {
            "cabins": [_cabin("J", 30, 1, 4), _cabin("Y", 270, 10, 20)],
            "groups": [_group("J", 1, "Business", 0), _group("Y", 1, "Flex", 0), _group("Y", 2, "Saver", 50)],
            "rbds": [_rbd("J", "J-1", 1, 100), _rbd("D", "J-1", 2, 50, 1), _rbd("B", "Y-1", 1, 100, 4), _rbd("H", "Y-1", 2, 70), _rbd("K", "Y-2", 1, 100, 4), _rbd("Q", "Y-2", 2, 60, 2), _rbd("T", "Y-2", 3, 30)],
        }
    # Boeing 737-800 (J12 / Y150), or all-economy 162 seats.
    if "ALL ECO" in text:
        return {
            "cabins": [_cabin("Y", 162, 6, 10)],
            "groups": [_group("Y", 1, "Flex", 0), _group("Y", 2, "Saver", 45)],
            "rbds": [_rbd("B", "Y-1", 1, 100, 3), _rbd("H", "Y-1", 2, 70), _rbd("K", "Y-2", 1, 100, 3), _rbd("L", "Y-2", 2, 60), _rbd("T", "Y-2", 3, 25)],
        }
    return {
        "cabins": [_cabin("J", 12, 1, 2), _cabin("Y", 150, 6, 10)],
        "groups": [_group("J", 1, "Business", 0), _group("Y", 1, "Flex", 0), _group("Y", 2, "Saver", 45)],
        "rbds": [_rbd("J", "J-1", 1, 100), _rbd("D", "J-1", 2, 50, 1), _rbd("B", "Y-1", 1, 100, 3), _rbd("H", "Y-1", 2, 70), _rbd("K", "Y-2", 1, 100, 3), _rbd("L", "Y-2", 2, 60), _rbd("T", "Y-2", 3, 25)],
    }


def restrictions(name: str, category: str) -> dict:
    """Inferred from the template name: aircraft, route, flight number."""
    text = f"{name} {category}".upper()
    aircraft_code = "ATT" if "ATR" in text else "333" if "A330" in text else "738"
    # "ALL" isn't an airport: "AUH DAC/CGP-ALL ECO" (template 120) is all-economy, not a route to "ALL",
    # and restrictions have no wildcard airport (the Restrictions screen only offers real airports).
    route = re.search(r"\b(?!ALL\b)([A-Z]{3})-(?!ALL\b)([A-Z]{3})(?:[-/](?!ALL\b)([A-Z]{3}))?\b", name.upper())
    flight = re.search(r"BS[- ]?(\d{3})", name.upper())
    r = empty_restrictions()
    r["aircraftTypes"] = [{"aircraftCode": aircraft_code, "status": "authorized"}]
    if route:
        a, b, c = route.groups()
        r["cityPairs"] = [{"origin": a, "connection": b, "destination": c, "status": "authorized"}] if c else [{"origin": a, "connection": None, "destination": b, "status": "authorized"}]
    if flight:
        r["flightNumbers"] = [f"BS{flight.group(1)}"]
    r["partners"] = [
        {"airlineCode": "QR", "name": "Qatar Airways", "status": "authorized"},
        {"airlineCode": "EK", "name": "Emirates", "status": "authorized"},
        {"airlineCode": "GF", "name": "Gulf Air", "status": "unauthorized"},
    ]
    r["codeshareTypes"] = [{"type": t, "status": "unauthorized" if t == "Wet Lease" else "authorized"} for t in CODESHARE_TYPES]
    return r


def rows() -> list[dict]:
    out = []
    for i, (n, c, s, aircraft) in enumerate(SEED):
        tid = FIRST_ID + i
        period, days = sample_period(tid)
        low, high = sample_load_factor(tid)
        out.append(dict(
            id=tid, name=n, category=c, status=s, allocation=allocation(n, aircraft), restrictions=restrictions(n, aircraft),
            period=period, days=days, load_factor_from=low, load_factor_to=high, used=sample_used(tid), restriction_log=sample_log(tid, n),
            created_at=TS, updated_at=TS, updated_by="Admin"))
    return out
