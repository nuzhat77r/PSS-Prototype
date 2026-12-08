"""Errors in the contract's shape: `{ "message": str, "errors"?: { field: str }, "code"?: str, ... }`.

Engine errors add a machine-readable `code` (INVALID_ITINERARY, NO_APPLICABLE_FARE, …) and, for
NO_APPLICABLE_FARE, `reasons: [{step, category, component, fareBasis, reason}]`.
"""

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("pricing.errors")


class ApiError(Exception):
    def __init__(self, status: int, message: str, errors: dict[str, str] | None = None, code: str | None = None, **extra: Any) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.errors = errors
        self.code = code
        self.extra = extra


def body(message: str, errors: dict[str, str] | None = None, code: str | None = None, **extra: Any) -> dict:
    return {"message": message, **({"code": code} if code else {}), **({"errors": errors} if errors else {}), **extra}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def api_error(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(body(exc.message, exc.errors, exc.code, **exc.extra), status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        errors: dict[str, str] = {}
        for e in exc.errors():
            loc = [str(p) for p in e["loc"] if p not in ("query", "body", "path")]
            msg = e["msg"]
            if msg.startswith("Value error, "):
                msg = msg[len("Value error, "):]
            errors.setdefault(".".join(loc) or "request", msg)
        return JSONResponse(body("Validation failed", errors), status_code=400)

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed"
        if exc.status_code == 404 and message == "Not Found":
            message = "Not found"
        return JSONResponse(body(message), status_code=exc.status_code)

    @app.exception_handler(Exception)
    async def unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled error on %s %s", request.method, request.url.path, exc_info=(type(exc), exc, exc.__traceback__))
        return JSONResponse(body(f"Internal error: {type(exc).__name__}"), status_code=500)
