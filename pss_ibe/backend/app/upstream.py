"""Calls to the other PSS services: Sales, Inventory (read only) and FFP.

A service that is down or answers with an error becomes an `Upstream` error, which the API turns into a clear
502 (or the service's own 4xx, such as Sales' 409 when seats have just sold out).
"""

from __future__ import annotations

import logging
import threading
import time
from typing import Any

import httpx

from app.config import get_settings

log = logging.getLogger("ibe.upstream")


class Upstream(Exception):
    def __init__(self, service: str, message: str, status: int = 502, detail: Any = None):
        super().__init__(message)
        self.service, self.message, self.status, self.detail = service, message, status, detail


_client: httpx.Client | None = None
_lock = threading.Lock()


def client() -> httpx.Client:
    global _client
    with _lock:
        if _client is None:
            _client = httpx.Client(timeout=get_settings().timeout)
        return _client


def _call(service: str, method: str, url: str, **kw) -> Any:
    try:
        r = client().request(method, url, **kw)
    except httpx.HTTPError as e:
        log.warning("%s unreachable: %s %s (%s)", service, method, url, e)
        raise Upstream(service, f"The {service} service can't be reached right now. Please try again in a moment.") from e
    body: Any = None
    if r.headers.get("content-type", "").startswith("application/json"):
        body = r.json()
    if r.status_code >= 400:
        msg = (body or {}).get("message") or (body or {}).get("detail") if isinstance(body, dict) else None
        status = r.status_code if r.status_code in (400, 401, 403, 404, 409, 422) else 502
        raise Upstream(service, str(msg or f"The {service} service answered {r.status_code}"), status, body)
    return body


# ── Sales ────────────────────────────────────────────────────────────────────
def sales(method: str, path: str, **kw) -> Any:
    return _call("sales", method, get_settings().sales_url + path, **kw)


# ── Inventory (read only) ──────────────────────────────────────────────────────
def inventory(path: str, **params) -> Any:
    return _call("inventory", "GET", get_settings().inventory_url + path, params=params)


# ── FFP, signed in as the booking engine's service account ────────────────────
_ffp_token: dict[str, Any] = {"value": None, "at": 0.0}


def _ffp_sign_in() -> str:
    s = get_settings()
    body = _call("loyalty", "POST", f"{s.ffp_url}/auth/login", json={"login": s.ffp_login, "password": s.ffp_password})
    _ffp_token.update(value=body["token"], at=time.time())
    return body["token"]


def ffp(method: str, path: str, **kw) -> Any:
    s = get_settings()
    token = _ffp_token["value"] if _ffp_token["value"] and time.time() - _ffp_token["at"] < 6 * 3600 else _ffp_sign_in()
    try:
        return _call("loyalty", method, s.ffp_url + path, headers={"Authorization": f"Bearer {token}"}, **kw)
    except Upstream as e:
        if e.status == 401:  # the session expired or the FFP API restarted
            token = _ffp_sign_in()
            return _call("loyalty", method, s.ffp_url + path, headers={"Authorization": f"Bearer {token}"}, **kw)
        raise
