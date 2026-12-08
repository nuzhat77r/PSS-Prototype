from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="SALES_", env_file=BACKEND_DIR / ".env", extra="ignore")

    database: Path = BACKEND_DIR / "sales.db"
    seed_file: Path = BACKEND_DIR.parent / "db.json"
    inventory_api_url: str = "http://127.0.0.1:8080/api/v1"
    inventory_timeout_seconds: float = 8
    # The Pricing module's API: every fare, tax, penalty, ancillary price and exchange rate Sales shows or stores.
    pricing_api_url: str = "http://127.0.0.1:8081/api/v1"
    pricing_timeout_seconds: float = 8
    # Search results (/shop) are cached this long per journey, RBDs, passengers, channel, currency and pricingDataVersion.
    pricing_shop_cache_seconds: float = 60
    # Point of sale sent to Pricing (ISO country).
    pricing_pos: str = "BD"
    sync_bookings: bool = True
    # How often PNRs are checked against Inventory (bookings it cancelled at the ticketing time limit). 0 = never.
    reconcile_seconds: float = 60
    # Copy db.json's demo flights and bookings into a new database (users, agencies and customers are always copied).
    seed_demo_data: bool = False
    # Time zone of time limits entered without one (the date-time pickers), as in Inventory (PSS_BUSINESS_TZ).
    timezone: str = "Asia/Dhaka"
    cors_origins: list[str] = ["http://localhost:5174", "http://localhost:5173"]


@lru_cache
def get_settings() -> Settings:
    return Settings()
