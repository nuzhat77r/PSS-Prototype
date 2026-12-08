"""Settings, all from environment variables so the same build runs on a laptop and on a server."""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path


#: Used when IBE_SECRET isn't set: member sessions then last until the service restarts.
_PROCESS_SECRET = secrets.token_hex(32)


def _list(raw: str) -> list[str]:
    return [x.strip() for x in raw.split(",") if x.strip()]


@dataclass(frozen=True)
class Settings:
    #: Sales API (PNRs, priced flight search). Sales in turn asks Inventory and Pricing.
    sales_url: str = field(default_factory=lambda: os.getenv("IBE_SALES_API_URL", "http://127.0.0.1:3000").rstrip("/"))
    #: Inventory API, read only: which days each route flies (for the date picker).
    inventory_url: str = field(default_factory=lambda: os.getenv("IBE_INVENTORY_API_URL", "http://127.0.0.1:8080/api/v1").rstrip("/"))
    #: FFP API: SkyStar membership checks and enrolment.
    ffp_url: str = field(default_factory=lambda: os.getenv("IBE_FFP_API_URL", "http://127.0.0.1:8082/api/v1").rstrip("/"))
    #: The FFP admin account the booking engine signs in with. Use a dedicated account with Members: Edit in production.
    ffp_login: str = field(default_factory=lambda: os.getenv("IBE_FFP_LOGIN", "ADM001"))
    ffp_password: str = field(default_factory=lambda: os.getenv("IBE_FFP_PASSWORD", "admin123"))
    #: This service's own database: web bookings' add-ons and payments.
    database: Path = field(default_factory=lambda: Path(os.getenv("IBE_DATABASE", str(Path(__file__).resolve().parent.parent / "ibe.db"))))
    #: Browser origins allowed to call the API directly (the website normally calls it through its own server).
    cors_origins: list[str] = field(default_factory=lambda: _list(os.getenv("IBE_CORS_ORIGINS", "http://localhost:5176,http://127.0.0.1:5176")))
    currency: str = field(default_factory=lambda: os.getenv("IBE_CURRENCY", "BDT"))
    #: Seconds to wait for another service.
    timeout: float = field(default_factory=lambda: float(os.getenv("IBE_UPSTREAM_TIMEOUT", "30")))
    #: "simulated" approves every payment except test card 4000 0000 0000 0002. Connect a real gateway before going live.
    payment_mode: str = field(default_factory=lambda: os.getenv("IBE_PAYMENT_MODE", "simulated"))
    #: Sample flights where the PSS has no priced flight yet (see app/demo.py). Turn off in production.
    demo_flights: bool = field(default_factory=lambda: os.getenv("IBE_DEMO_FLIGHTS", "true").lower() not in ("false", "0", "no"))
    #: Signs SkyStar member sessions on the website. Set a long random value in production; changing it signs everyone out.
    secret: str = field(default_factory=lambda: os.getenv("IBE_SECRET") or _PROCESS_SECRET)
    #: How long a SkyStar member stays signed in on the website.
    member_session_minutes: int = field(default_factory=lambda: int(os.getenv("IBE_MEMBER_SESSION_MINUTES", "120")))
    #: Booking and payment calls allowed per client address per minute.
    rate_limit: int = field(default_factory=lambda: int(os.getenv("IBE_RATE_LIMIT_PER_MINUTE", "30")))


@lru_cache
def get_settings() -> Settings:
    return Settings()
