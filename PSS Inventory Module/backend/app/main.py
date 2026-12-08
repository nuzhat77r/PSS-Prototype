import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from sqlalchemy import func, inspect, select

from app import audit, resources
from app.config import get_settings
from app.db import SessionLocal, engine
from app.errors import install_error_handlers
from app.models import Airport, BackgroundJob
from app.offers import jobs
from app.reservations import service as reservations
from app.routers import router

log = logging.getLogger("pss")


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    if not inspect(engine).has_table(Airport.__tablename__):
        log.error("The database has no tables yet. Run `alembic upgrade head` in backend/ (then restart).")
    elif settings.auto_seed:
        with SessionLocal() as db:
            empty = (db.scalar(select(func.count(Airport.id))) or 0) == 0
        if empty:
            from app.seed import seed

            log.warning("Database is empty; generating demo data (set PSS_AUTO_SEED=false to disable)")
            seed()
    if inspect(engine).has_table(BackgroundJob.__tablename__) and (n := jobs.resume_pending(engine)):
        log.warning("Resuming %d background job(s) interrupted by a restart", n)
    stop = reservations.start_sweeper(engine, settings.ticketing_sweep_seconds) if settings.ticketing_sweep_seconds > 0 else None
    yield
    if stop:
        stop.set()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="PSS Inventory API",
        version="1.0.0",
        description="PSS Inventory API: master data (cabins, aircraft, airports, city pairs), activity logs, and Sales, Revenue, DCS and Inventory analytics. Contract: frontend/API_CONTRACT.md.",
        lifespan=lifespan,
        docs_url=f"{settings.api_prefix}/docs",
        openapi_url=f"{settings.api_prefix}/openapi.json",
    )
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["*"], allow_headers=["*"])
    install_error_handlers(app)
    app.include_router(router, prefix=settings.api_prefix)
    app.include_router(audit.router, prefix=settings.api_prefix)
    for r in resources.routers():
        app.include_router(r, prefix=settings.api_prefix)

    @app.get(f"{settings.api_prefix}/health", tags=["Health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    # Opening the server's address in a browser lands on the interactive docs.
    def to_docs() -> RedirectResponse:
        return RedirectResponse(f"{settings.api_prefix}/docs")

    for path in {"/", "/api", settings.api_prefix}:
        app.add_api_route(path, to_docs, methods=["GET"], include_in_schema=False)

    return app


app = create_app()
