import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from sqlalchemy import func, inspect, select

from app import history, jobs, resources
from app.config import get_settings
from app.db import SessionLocal, engine
from app.deps import Db
from app.errors import install_error_handlers
from app.inventory import InventoryClient, get_inventory
from app.models import ExchangeRate

log = logging.getLogger("pricing")


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    if not inspect(engine).has_table(ExchangeRate.__tablename__):
        log.error("The database has no tables yet. Run `alembic upgrade head` in backend/ (then restart).")
    else:
        if settings.auto_seed:
            with SessionLocal() as db:
                empty = (db.scalar(select(func.count(ExchangeRate.id))) or 0) == 0
            if empty:
                from app.seed import seed

                log.warning("Database is empty; loading the demo seed (set PRICING_AUTO_SEED=false to disable)")
                seed()
        if n := jobs.resume_pending(engine):
            log.warning("Resuming %d background job(s) interrupted by a restart", n)
    yield


def create_app() -> FastAPI:
    from app.engine import api as engine_api

    settings = get_settings()
    app = FastAPI(
        title="PSS Pricing API",
        version="1.0.0",
        description="Fares, rules, taxes, penalties, exchange rates and the pricing engine (shop, quote, reprice, reissue, refund). See README.md.",
        lifespan=lifespan,
        docs_url=f"{settings.api_prefix}/docs",
        openapi_url=f"{settings.api_prefix}/openapi.json",
    )
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["*"], allow_headers=["*"])
    install_error_handlers(app)
    p = settings.api_prefix
    app.include_router(engine_api.router, prefix=p)
    app.include_router(history.router, prefix=p)
    app.include_router(jobs.router, prefix=p)
    for r in resources.routers():
        app.include_router(r, prefix=p)

    @app.get(f"{p}/health", tags=["Health"])
    def health(db: Db, inv: InventoryClient = Depends(get_inventory)) -> dict:
        """Service status, and whether Inventory answers (reference data falls back to the bundled snapshot when not)."""
        from app.history import current_version

        version = current_version(db)
        return {"status": "ok", "service": "pss-pricing", "pricingDataVersion": version, "inventory": inv.health()}

    def to_docs() -> RedirectResponse:
        return RedirectResponse(f"{p}/docs")

    for path in {"/", "/api", p}:
        app.add_api_route(path, to_docs, methods=["GET"], include_in_schema=False)
    return app


app = create_app()
