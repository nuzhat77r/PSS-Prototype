from collections.abc import Iterator
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import DateTime, Numeric, create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.types import TypeDecorator

from app.config import get_settings


class UTCDateTime(TypeDecorator[datetime]):
    """Stores timestamps as naive UTC and returns them timezone-aware, on SQLite and PostgreSQL alike."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Timestamps must be timezone-aware")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        return value.replace(tzinfo=UTC) if value is not None else None


def Money() -> Numeric:  # noqa: N802
    """Numeric(12,2) money column (DESIGN §2)."""
    return Numeric(12, 2, asdecimal=True)


def Rate() -> Numeric:  # noqa: N802
    """Numeric(18,8) rate column."""
    return Numeric(18, 8, asdecimal=True)


class Base(DeclarativeBase):
    type_annotation_map = {Decimal: Numeric(12, 2, asdecimal=True)}


def make_engine(url: str) -> Engine:
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    return create_engine(url, connect_args=connect_args)


engine = make_engine(get_settings().database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session
