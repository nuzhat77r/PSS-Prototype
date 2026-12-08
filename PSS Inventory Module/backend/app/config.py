from functools import lru_cache
from zoneinfo import ZoneInfo

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings, read from environment variables prefixed PSS_ (or a .env file)."""

    model_config = SettingsConfigDict(env_prefix="PSS_", env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./pss.db"
    #: Days, "today" and date ranges are bucketed in the airline's home time zone.
    business_tz: str = "Asia/Dhaka"
    currency: str = "BDT"
    api_prefix: str = "/api/v1"
    cors_origins: list[str] = ["http://localhost:5173"]
    #: Fill an empty database with generated demo data on startup (development only).
    auto_seed: bool = True
    #: Recorded as `updatedBy` / activity-log user until authentication is added (an X-User header overrides it).
    default_user: str = "Admin User"
    #: Run background jobs inside the request that queues them instead of on the worker thread (tests).
    jobs_inline: bool = False
    #: How often unticketed bookings past their ticketing time limit are cancelled (0 = never).
    ticketing_sweep_seconds: int = 60
    #: Where uploaded product images are stored, and the public base URL they are linked from
    #: (default: the URL the request came in on, e.g. http://localhost:8080).
    upload_dir: str = "./uploads"
    public_url: str | None = None

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.business_tz)


@lru_cache
def get_settings() -> Settings:
    return Settings()
