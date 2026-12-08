from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_db


def utc_now() -> datetime:
    return datetime.now(UTC)


def get_now() -> datetime:
    """The clock. Tests override this to freeze time."""
    return utc_now()


Db = Annotated[Session, Depends(get_db)]
Now = Annotated[datetime, Depends(get_now)]
Config = Annotated[Settings, Depends(get_settings)]
