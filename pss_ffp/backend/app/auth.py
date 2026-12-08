"""Admin sign-in and permissions.

Admins sign in with their id (ADM001) or e-mail and password and get a bearer token (a session, valid for 12 hours).
Every other endpoint needs `Authorization: Bearer <token>` (or the token in X-FFP-Session); the signed-in admin is the one recorded in the audit log
and checked by the four-eyes rule. Changes also need the admin's role to allow them (Users & roles matrix:
None / View / Edit / Approve per area). Passwords are stored as salted PBKDF2 hashes, never returned.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import APIKeyHeader, HTTPAuthorizationCredentials, HTTPBearer

from app.rules import PERMISSION_AREAS, PERMISSION_LEVELS
from app.store import store

SESSION_HOURS = 12
#: Password every demo admin starts with (change it on the Users & roles page).
DEMO_PASSWORD = "admin123"
LEVEL = {name: i for i, name in enumerate(PERMISSION_LEVELS)}
bearer = HTTPBearer(auto_error=False, description="Token from POST /api/v1/auth/login")
#: The screens send the token here instead (in Wi-Fi mode the browser's shared Basic sign-in uses Authorization).
session_header = APIKeyHeader(name="X-FFP-Session", auto_error=False, description="Token from POST /api/v1/auth/login")


def session_token(cred: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
                  header: Annotated[str | None, Depends(session_header)]) -> str | None:
    return header or (cred.credentials if cred else None)


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 200_000).hex()
    return f"pbkdf2_sha256${salt}${digest}"


def check_password(password: str, stored: str) -> bool:
    try:
        _, salt, _ = stored.split("$")
    except ValueError:
        return False
    return hmac.compare_digest(hash_password(password, salt), stored)


def set_password(admin_id: str, password: str) -> None:
    store.put("credentials", {"id": admin_id, "hash": hash_password(password)})


def find_admin(login: str) -> dict | None:
    login = login.strip().lower()
    return next((a for a in store.rows("admins") if a["id"].lower() == login or a.get("email", "").lower() == login), None)


def open_session(admin_id: str) -> str:
    token = secrets.token_urlsafe(32)
    store.put("sessions", {"id": token, "admin": admin_id, "expires": (datetime.now() + timedelta(hours=SESSION_HOURS)).isoformat(timespec="seconds")})
    return token


def current_admin(token: Annotated[str | None, Depends(session_token)]) -> str:
    if not token:
        raise HTTPException(401, "Sign in first", headers={"WWW-Authenticate": "Bearer"})
    s = store.get("sessions", token)
    if not s or s["expires"] < datetime.now().isoformat(timespec="seconds"):
        raise HTTPException(401, "Your session has expired; sign in again", headers={"WWW-Authenticate": "Bearer"})
    a = store.get("admins", s["admin"])
    if not a or a.get("status") != "Active":
        raise HTTPException(401, "This admin account is disabled", headers={"WWW-Authenticate": "Bearer"})
    return a["id"]


CurrentAdmin = Annotated[str, Depends(current_admin)]


def level_of(admin_id: str, area: str) -> int:
    a = store.get("admins", admin_id)
    row = (store.doc("roles") or {}).get(a["role"] if a else "", [])
    i = PERMISSION_AREAS.index(area)
    return row[i] if i < len(row) else 0


def need(admin_id: str, area: str, level: str = "Edit") -> None:
    """Refuses (403) unless the admin's role has at least `level` on `area`."""
    if level_of(admin_id, area) < LEVEL[level]:
        a = store.get("admins", admin_id)
        raise HTTPException(403, f"Your role ({a['role'] if a else '?'}) can't do this: it needs {level} on {area}")


def permissions(admin_id: str) -> dict[str, str]:
    return {area: PERMISSION_LEVELS[level_of(admin_id, area)] for area in PERMISSION_AREAS}
