from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings, read from environment variables prefixed PRICING_ (or a .env file)."""

    model_config = SettingsConfigDict(env_prefix="PRICING_", env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./pricing.db"
    api_prefix: str = "/api/v1"
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:5174", "http://localhost:5175", "http://127.0.0.1:5173", "http://127.0.0.1:5174", "http://127.0.0.1:5175"]
    #: Fill an empty database with the demo seed on startup (development only).
    auto_seed: bool = True
    #: Recorded as the history user until authentication is added (an X-User header overrides it).
    default_user: str = "Admin User"
    #: Run background jobs inside the request that queues them instead of on the worker thread (tests).
    jobs_inline: bool = False

    # ---- Inventory (read only) ----
    inventory_api_url: str = "http://127.0.0.1:8080/api/v1"
    inventory_timeout_seconds: float = 4.0
    #: Reference data (airports, city pairs, RBDs) cache lifetime.
    inventory_cache_seconds: int = 300
    #: After a failed call, Inventory is not retried for this long (the bundled snapshot is used meanwhile).
    inventory_retry_seconds: int = 30

    # ---- Engine ----
    carrier: str = "BS"
    #: DUMMY_V1 fallback when no fare is filed (spec 05 §6.4). On by default in this environment.
    fallback_enabled: bool = True
    #: Channels the fallback never applies to.
    fallback_disabled_channels: list[str] = ["GDS"]
    #: Quotes expire at min(ticketing time limit, created + this).
    quote_validity_minutes: int = 30
    #: Partially used reissue: additional fare = factor × (new − old) (SRS 7.5.3, gap G18).
    partial_reissue_factor: float = 0.5
    #: A missing RT amount may be derived as 2 × OW (SRS 2.7 "Apply RT coefficient").
    apply_rt_coefficient: bool = False
    #: When a round trip has no ½RT fare in a direction, price that direction as one-way units (off: spec 05 AT-07b).
    rt_as_ow_units: bool = False
    #: Default ticket validity in days (SRS 7.2).
    ticket_validity_days: int = 365


@lru_cache
def get_settings() -> Settings:
    return Settings()
