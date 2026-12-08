"""Reference content for the Inventory home page blocks that have no source table yet.

Airport weather, interline partners, the waitlist queue, special-service request counts and the
passenger-satisfaction score would come from external feeds (METAR, interline settlement, a waitlist
workflow, the SSR desk, a survey tool). Until those exist the API serves these illustrative values so the
page is complete; the response lists them under `demoBlocks`. Values are deterministic per day.
"""

from datetime import date

SATISFACTION_PCT = 92.8
WAITLIST_NEW = 8

_WEATHER: dict[str, tuple[str, str, int, str]] = {
    # IATA: (condition, FontAwesome icon, temp C, detail)
    "DAC": ("Partly Cloudy", "fa-cloud-sun", 32, "Wind: 8kt · Vis: 10km · RVR OK"),
    "CGP": ("Light Rain", "fa-cloud-rain", 29, "Wind: 12kt · Vis: 6km · CAVOK"),
    "LHR": ("Overcast", "fa-cloud", 16, "Wind: 18kt · Vis: 8km · CAVOK"),
    "DXB": ("Clear", "fa-sun", 41, "Wind: 5kt · Vis: 9km · CAVOK"),
    "SIN": ("Thunderstorm", "fa-cloud-bolt", 28, "Wind: 22kt · Vis: 4km · TS WARN"),
    "JFK": ("Clear", "fa-sun", 22, "Wind: 14kt · Vis: 10km · CAVOK"),
}
_DEFAULT_WEATHER = ("Fair", "fa-cloud-sun", 30, "Wind: 6kt · Vis: 10km · CAVOK")

_WAITLIST = [
    ("XP3K9A", "Rahman, Mahbub", "F", 1, "09:15", "Confirm"),
    ("TN7Q2R", "Islam, Nadia", "C", 1, "10:02", "Confirm"),
    ("WL8M4Z", "Hossain, Farhan", "Y", 2, "10:44", "Hold"),
    ("BZ2P5V", "Ahmed, Sara", "Y", 3, "11:05", "Hold"),
    ("QJ9X6T", "Chowdhury, Rana", "Q", 4, "11:31", "Hold"),
    ("MK4T8L", "Karim, Nusrat", "F", 2, "11:48", "Hold"),
    ("RF9D2Y", "Uddin, Kamal", "Y", 5, "12:10", "Hold"),
    ("HT6B3X", "Sultana, Nasrin", "Y", 6, "12:36", "Hold"),
]
_FALLBACK_FLIGHTS = ["BS123", "BS321", "BS456", "BS654", "BS987", "BS189", "BS501", "BS612"]

_ANCILLARY_STYLE = {
    "baggage": ("fa-suitcase", "Extra Baggage"),
    "meal": ("fa-utensils", "Pre-ordered Meals"),
    "seat": ("fa-chair", "Seat Selection Fees"),
    "insurance": ("fa-shield-halved", "Travel Insurance"),
    "transfer": ("fa-car", "Airport Transfer"),
}


def waitlist(day: date, flight_numbers: list[str] | None = None) -> list[dict]:
    flights = (flight_numbers or []) + _FALLBACK_FLIGHTS
    return [
        {"pnr": pnr, "passenger": name, "flight": flights[i % len(flights)], "cabinClass": cls, "position": pos, "since": since, "action": action}
        for i, (pnr, name, cls, pos, since, action) in enumerate(_WAITLIST)
    ]


def ssr_summary(day: date) -> dict:
    return {
        "counts": [
            {"code": "WCHR", "label": "WCHR Requests", "count": 47, "tone": "primary"},
            {"code": "SPML", "label": "SPML (Special Meal)", "count": 23, "tone": "warning"},
            {"code": "UMNR", "label": "UMNR (Unaccompanied)", "count": 15, "tone": "info"},
            {"code": "PETC", "label": "PETC (Pet in Cabin)", "count": 8, "tone": "success"},
        ],
        "pending": [
            "BS321 (DAC-LHR): 3 WCHR not confirmed by ground handler",
            "BS456 (DAC-JFK): 2 SPML — catering order missing",
        ],
    }


def interline(day: date) -> dict:
    partners = [("EK", "Emirates", 124), ("SQ", "Singapore Airlines", 86), ("TG", "Thai Airways", 61), ("MH", "Malaysia Airlines", 39)]
    return {
        "partners": [{"code": c, "name": n, "paxToday": p} for c, n, p in partners],
        "totalPax": sum(p for _, _, p in partners),
    }


def seasons(day: date) -> list[dict[str, str]]:
    y = day.year
    summer = f"Summer IATA {y}" if day.month in range(3, 11) else f"Summer IATA {y + 1}"
    winter = f"Winter IATA {y}/{str(y + 1)[2:]}" if day.month >= 10 else f"Winter IATA {y - 1}/{str(y)[2:]}"
    active_summer = 3 <= day.month <= 10
    return [
        {"name": summer if active_summer else winter, "status": "Active"},
        {"name": winter if active_summer else summer, "status": "Planning"},
        {"name": "Special Eid Season", "status": "Draft"},
    ]


def weather_for(iata: str, icao: str | None) -> dict:
    cond, icon, temp, detail = _WEATHER.get(iata, _DEFAULT_WEATHER)
    return {"airport": f"{iata} · {icao}" if icao else iata, "condition": cond, "icon": icon, "tempC": temp, "detail": detail}


def ancillary_style(code: str, name: str | None) -> tuple[str, str]:
    key = (code or "").lower()
    for k, (icon, label) in _ANCILLARY_STYLE.items():
        if k in key or (name and k in name.lower()):
            return icon, name or label
    return "fa-bag-shopping", name or code
