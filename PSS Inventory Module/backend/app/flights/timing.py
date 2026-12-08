"""Dates, weekdays, leg timing and local ↔ UTC conversion for schedules and dated flights."""

import math
import re
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta

from app.models import Airport

TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
WEEKDAY_SHORT = {1: "M", 2: "T", 3: "W", 4: "T", 5: "F", 6: "S", 7: "S"}
WEEKDAY_NAME = {1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun"}


def minutes_of(hhmm: str) -> int:
    return int(hhmm[:2]) * 60 + int(hhmm[3:5])


def operating_dates(start: date, end: date, days: list[int]) -> Iterator[date]:
    wanted = set(days)
    d = start
    while d <= end:
        if d.isoweekday() in wanted:
            yield d
        d += timedelta(days=1)


def count_flights(start: date, end: date, days: list[int]) -> int:
    if end < start or not days:
        return 0
    return sum(1 for _ in operating_dates(start, end, days))


def days_text(days: list[int]) -> str:
    """"Daily", or e.g. "Mon Wed Fri" (as the frontend shows it)."""
    return "Daily" if len(set(days)) == 7 else " ".join(WEEKDAY_NAME[d] for d in sorted(set(days)))


def departure_day_offset(leg: dict) -> int:
    """Days after the flight date the (first) leg departs: 0, or 1 for a next-day departure. Stored only when set."""
    v = leg.get("departureDayOffset")
    return v if isinstance(v, int) and not isinstance(v, bool) else 0


@dataclass(frozen=True)
class LegTiming:
    """A leg's local departure/arrival, as day offsets from the flight date plus minutes."""

    departure_day: int
    departure_min: int
    arrival_day: int
    arrival_min: int

    @property
    def block_minutes(self) -> int:
        return (self.arrival_day * 1440 + self.arrival_min) - (self.departure_day * 1440 + self.departure_min)


def chain_timings(legs: list[dict]) -> list[LegTiming]:
    """Places each leg on the timeline from the flight date's midnight. A leg that departs "earlier"
    than the previous arrival is taken to be the next day (the frontend's rule). The first leg's
    `departureDayOffset` (0 or 1, SSIM-style) makes it depart the day after the flight date: the flight keeps
    its operating date (and dated-flight code) but leaves e.g. at 01:00 the next morning."""
    out: list[LegTiming] = []
    prev_arrival: int | None = None
    for leg in legs:
        if prev_arrival is None:
            dep = minutes_of(leg["departureTime"]) + departure_day_offset(leg) * 1440
        else:
            dep = minutes_of(leg["departureTime"]) + (prev_arrival // 1440) * 1440
        if prev_arrival is not None and dep < prev_arrival:
            dep += 1440
        arr = (dep // 1440) * 1440 + minutes_of(leg["arrivalTime"]) + int(leg.get("arrivalDayOffset") or 0) * 1440
        out.append(LegTiming(dep // 1440, dep % 1440, arr // 1440, arr % 1440))
        prev_arrival = arr
    return out


#: ASSUMPTION: airports store `summerStart`/`summerEnd` as dates only, so the moment of the switch is taken
#: to be this time of day in UTC on both dates (the EU convention: clocks change at 01:00 UTC everywhere).
#: Summer time applies from 01:00 UTC on the start date until (not including) 01:00 UTC on the end date.
SUMMER_SWITCH_UTC = time(1, 0)


def _summer_switches(airport: Airport) -> tuple[datetime, datetime] | None:
    """The UTC instants summer time starts and ends at the airport, or None when it doesn't observe it."""
    if not (airport.summer_time_hours and airport.summer_start and airport.summer_end):
        return None
    try:
        begin, finish = date.fromisoformat(airport.summer_start), date.fromisoformat(airport.summer_end)
    except ValueError:
        return None
    return datetime.combine(begin, SUMMER_SWITCH_UTC), datetime.combine(finish, SUMMER_SWITCH_UTC)


def _offset_at_local(airport: Airport, local: datetime) -> float:
    """The airport's UTC offset at a local wall-clock time (naive).

    Summer time applies when the local time read as summer time falls inside [start, end) in UTC. So a local
    time skipped at the spring switch is read as standard time, and one repeated at the autumn switch as its
    first (summer-time) occurrence.
    """
    offset = airport.gmt_offset_hours
    switches = _summer_switches(airport)
    if switches is not None:
        as_summer_utc = local - timedelta(hours=offset + airport.summer_time_hours)
        if switches[0] <= as_summer_utc < switches[1]:
            offset += airport.summer_time_hours
    return offset


def utc_offset_hours(airport: Airport | None, local_day: date, minutes: int | None = None) -> float:
    """Standard offset plus summer time when the airport observes it at that local time.

    `minutes` is the local time as minutes after midnight on `local_day`; without it the offset at local noon
    is given (on a switch date the offset differs either side of the switch, see SUMMER_SWITCH_UTC).
    """
    if airport is None:
        return 6.0  # Asia/Dhaka, the home base
    local = datetime.combine(local_day, time.min) + timedelta(minutes=12 * 60 if minutes is None else minutes)
    return _offset_at_local(airport, local)


def to_utc(local_day: date, minutes: int, airport: Airport | None) -> datetime:
    """`minutes` after local midnight on `local_day` (may exceed a day) at the airport, in UTC."""
    local = datetime.combine(local_day, time.min) + timedelta(minutes=minutes)
    offset = 6.0 if airport is None else _offset_at_local(airport, local)
    return (local - timedelta(hours=offset)).replace(tzinfo=UTC)


_DMS = re.compile(r"([NSEW])\s*(\d+)°\s*(\d+)'\s*(\d+)")


def _degrees(dms: str | None) -> float | None:
    m = _DMS.search(dms or "")
    if not m:
        return None
    value = int(m[2]) + int(m[3]) / 60 + int(m[4]) / 3600
    return -value if m[1] in "SW" else value


def great_circle_km(a: Airport | None, b: Airport | None) -> int | None:
    """Distance between two airports from their coordinates, or None when either is unknown."""
    if a is None or b is None:
        return None
    lat1, lon1, lat2, lon2 = (_degrees(a.latitude), _degrees(a.longitude), _degrees(b.latitude), _degrees(b.longitude))
    if None in (lat1, lon1, lat2, lon2):
        return None
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * 6371 * math.asin(math.sqrt(h)))
