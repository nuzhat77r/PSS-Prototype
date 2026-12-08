from datetime import date, datetime
from typing import Annotated

from fastapi import Depends, Query
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.dates import DayRange, parse_date, parse_range, today_local, utc_now
from app.db import get_db


def get_now() -> datetime:
    """The clock. Tests override this to freeze time."""
    return utc_now()


Db = Annotated[Session, Depends(get_db)]
Now = Annotated[datetime, Depends(get_now)]
Config = Annotated[Settings, Depends(get_settings)]


def date_range(
    now: Now,
    settings: Config,
    from_: Annotated[str | None, Query(alias="from", description="YYYY-MM-DD, inclusive; default today")] = None,
    to: Annotated[str | None, Query(description="YYYY-MM-DD, inclusive; default today")] = None,
) -> DayRange:
    return parse_range(from_, to, today_local(now, settings.tz))


def one_day(now: Now, settings: Config, date_: Annotated[str | None, Query(alias="date", description="YYYY-MM-DD; default today")] = None) -> date:
    return parse_date(date_, "date", today_local(now, settings.tz))


Range = Annotated[DayRange, Depends(date_range)]
Day = Annotated[date, Depends(one_day)]
