"""Errors in the contract's shape: `{ "message": str, "errors"?: { field: str } }`."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


logger = logging.getLogger("pss.errors")


class ApiError(Exception):
    def __init__(self, status: int, message: str, errors: dict[str, str] | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.errors = errors


def _body(message: str, errors: dict[str, str] | None = None) -> dict:
    return {"message": message, **({"errors": errors} if errors else {})}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def api_error(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(_body(exc.message, exc.errors), status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        errors: dict[str, str] = {}
        for e in exc.errors():
            # Drop the "query"/"body" prefix; nested paths use dots, as in the contract.
            loc = [str(p) for p in e["loc"] if p not in ("query", "body", "path")]
            errors.setdefault(".".join(loc) or "request", e["msg"])
        return JSONResponse(_body("Validation failed", errors), status_code=400)

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed"
        if exc.status_code == 404 and message == "Not Found":
            message = "Not found"
        return JSONResponse(_body(message), status_code=exc.status_code)

    @app.exception_handler(Exception)
    async def unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        # Anything the handlers above don't catch (a bug): JSON in the contract's shape instead of Starlette's
        # plain-text "Internal Server Error". Starlette runs this as the outermost (server-error) handler, so the
        # ApiError/validation/HTTP handlers still take precedence for their exceptions.
        logger.error("Unhandled error on %s %s", request.method, request.url.path, exc_info=(type(exc), exc, exc.__traceback__))
        return JSONResponse(_body(f"Internal error: {type(exc).__name__}"), status_code=500)
