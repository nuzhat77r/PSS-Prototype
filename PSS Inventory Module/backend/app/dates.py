"""Date ranges in the business time zone, as the contract defines them (inclusive `from`/`to`, default today)."""

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from app.errors import ApiError

MAX_RANGE_DAYS = 366


@dataclass(frozen=True)
class DayRange:
    start: date
    end: date

    @property
    def days(self) -> int:
        return (self.end - self.start).days + 1

    def previous(self) -> "DayRange":
        """The period of equal length just before this one (09-18…09-24 → 09-11…09-17)."""
        return DayRange(self.start - timedelta(days=self.days), self.start - timedelta(days=1))

    def each_day(self) -> Iterator[date]:
        for i in range(self.days):
            yield self.start + timedelta(days=i)

    def utc_bounds(self, tz: ZoneInfo) -> tuple[datetime, datetime]:
        """[start of `start`, start of the day after `end`) in local time, as UTC instants."""
        lo = datetime.combine(self.start, time.min, tz).astimezone(UTC)
        hi = datetime.combine(self.end + timedelta(days=1), time.min, tz).astimezone(UTC)
        return lo, hi


def today_local(now: datetime, tz: ZoneInfo) -> date:
    return now.astimezone(tz).date()


def parse_date(value: str | None, field: str, default: date) -> date:
    if value is None or value == "":
        return default
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ApiError(400, "Validation failed", {field: "Use a date like 2026-09-24"}) from None


def parse_range(from_: str | None, to: str | None, today: date) -> DayRange:
    start = parse_date(from_, "from", today)
    end = parse_date(to, "to", today)
    if end < start:
        raise ApiError(400, "Validation failed", {"to": "End date must be on or after the start date"})
    if (end - start).days + 1 > MAX_RANGE_DAYS:
        raise ApiError(400, "Validation failed", {"to": f"A range can span at most {MAX_RANGE_DAYS} days"})
    return DayRange(start, end)


def local_date_of(ts: datetime, tz: ZoneInfo) -> date:
    return ts.astimezone(tz).date()


def utc_now() -> datetime:
    return datetime.now(UTC)
