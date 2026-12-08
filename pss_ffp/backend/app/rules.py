"""Programme rules shared by the seed and the API: routes, the miles calculation, ids, time stamps and the audit trail."""

from __future__ import annotations

import math
import random
import re
import time
from datetime import date, datetime, timedelta
from typing import Any

from app.store import store

#: Great-circle miles from Dhaka (approximate).
ROUTES = [
    {"code": "DAC-CGP", "from": "DAC", "to": "CGP", "miles": 133, "zone": "Domestic"},
    {"code": "DAC-CXB", "from": "DAC", "to": "CXB", "miles": 191, "zone": "Domestic"},
    {"code": "DAC-ZYL", "from": "DAC", "to": "ZYL", "miles": 122, "zone": "Domestic"},
    {"code": "DAC-JSR", "from": "DAC", "to": "JSR", "miles": 102, "zone": "Domestic"},
    {"code": "DAC-SPD", "from": "DAC", "to": "SPD", "miles": 175, "zone": "Domestic"},
    {"code": "DAC-CCU", "from": "DAC", "to": "CCU", "miles": 150, "zone": "Regional"},
    {"code": "DAC-KTM", "from": "DAC", "to": "KTM", "miles": 416, "zone": "Regional"},
    {"code": "DAC-MAA", "from": "DAC", "to": "MAA", "miles": 852, "zone": "Regional"},
    {"code": "DAC-BKK", "from": "DAC", "to": "BKK", "miles": 951, "zone": "Regional"},
    {"code": "DAC-CAN", "from": "DAC", "to": "CAN", "miles": 1475, "zone": "Regional"},
    {"code": "DAC-MLE", "from": "DAC", "to": "MLE", "miles": 1530, "zone": "Regional"},
    {"code": "DAC-KUL", "from": "DAC", "to": "KUL", "miles": 1630, "zone": "Medium-haul"},
    {"code": "DAC-SIN", "from": "DAC", "to": "SIN", "miles": 1795, "zone": "Medium-haul"},
    {"code": "DAC-MCT", "from": "DAC", "to": "MCT", "miles": 1964, "zone": "Medium-haul"},
    {"code": "DAC-SHJ", "from": "DAC", "to": "SHJ", "miles": 2190, "zone": "Medium-haul"},
    {"code": "DAC-DXB", "from": "DAC", "to": "DXB", "miles": 2209, "zone": "Medium-haul"},
    {"code": "DAC-DOH", "from": "DAC", "to": "DOH", "miles": 2580, "zone": "Medium-haul"},
    {"code": "DAC-JED", "from": "DAC", "to": "JED", "miles": 3290, "zone": "Medium-haul"},
]

PERMISSION_AREAS = ["Members", "Miles & claims", "Adjustments", "Awards & rules", "Partners & billing", "Communications", "Fraud & risk", "Reports", "Users & settings"]
PERMISSION_LEVELS = ["None", "View", "Edit", "Approve"]
PRICE_PER_MILE = {"Banking": 0.9, "Hotel": 0.75, "Car": 0.7, "Telecom": 0.6}


def js_round(x: float) -> int:
    """Math.round: halves go up (Python's round() goes to even)."""
    return math.floor(x + 0.5)


def fmt(n: int) -> str:
    return f"{n:,}"


# ── dates ──
def iso_day(d: date) -> str:
    return d.strftime("%Y-%m-%d")


def today() -> str:
    return iso_day(date.today())


def days_from_today(n: int) -> str:
    return iso_day(date.today() + timedelta(days=n))


def now_stamp() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def month_keys(count: int) -> list[str]:
    """YYYY-MM of the last `count` months, ending with this one."""
    d = date.today().replace(day=1)
    out = []
    for i in range(count - 1, -1, -1):
        y, m = d.year, d.month - i
        while m <= 0:
            y, m = y - 1, m + 12
        out.append(f"{y}-{m:02d}")
    return out


# ── programme rules ──
def tier_bonus(levels: list[dict] | None = None) -> dict[str, int]:
    """Tier bonus % on base miles, from the Tier Levels page."""
    rows = levels if levels is not None else store.rows("levels")
    out = {}
    for lv in rows:
        m = re.match(r"\s*(\d+)", str(lv.get("bonus", "0")))
        out[lv["name"]] = int(m.group(1)) if m else 0
    return out


def compute_miles(route: str, rbd: str, tier: str, rbds: list[dict], bonus: dict[str, int]) -> dict:
    """Miles for one flight segment under the accrual chart."""
    r = next((x for x in ROUTES if x["code"] == route), None)
    c = next((x for x in rbds if x["rbd"] == rbd), None)
    if not r or not c:
        return {"distance": 0, "base": 0, "bonus": 0, "total": 0, "qualifying": 0, "minApplied": False}
    raw = js_round(r["miles"] * c["earn"] / 100)
    base = max(raw, c["min"]) if c["earn"] > 0 else 0
    b = js_round(base * bonus.get(tier, 0) / 100)
    return {"distance": r["miles"], "base": base, "bonus": b, "total": base + b,
            "qualifying": js_round(r["miles"] * c["qualify"] / 100), "minApplied": base > raw}


def active_partners() -> list[dict]:
    return [{"id": p["id"], "name": p["name"], "type": p["type"], "pricePerMile": PRICE_PER_MILE.get(p["type"], 0.75)}
            for p in store.rows("partners") if p.get("status") == "Active"]


def next_id(collection: str, prefix: str, width: int = 0) -> str:
    nums = [int(re.sub(r"\D", "", i) or 0) for i in store.ids(collection)]
    return prefix + str(max(nums, default=0) + 1).zfill(width)


# ── audit trail ──
def audit(admin: str, action: str, target: str, detail: str) -> dict:
    entry = {"id": f"AUD-L{int(time.time() * 1000):X}{random.randint(10, 99)}", "admin": admin, "action": action,
             "target": target, "detail": detail, "timestamp": now_stamp(), "ip": "10.20.4.18"}
    return store.put("audit", entry)


def post_miles(admin: str, member_id: str, type_: str, source: str, miles: int, channel: str = "Admin",
               audit_action: str = "", audit_detail: str | None = None) -> dict:
    """Posts a ledger line, moves the member's balance and logs it."""
    t = {"id": next_id("tx", "TX"), "at": now_stamp(), "member": member_id, "type": type_, "source": source, "miles": miles,
         "channel": channel, "status": "Posted", "by": admin}
    store.put("tx", t)
    m = store.get("members", member_id)
    if m:
        store.put("members", {**m, "miles": max(0, m["miles"] + miles), "lastActivity": today()})
    detail = audit_detail if audit_detail is not None else f"{'+' if miles > 0 else ''}{fmt(miles)} miles · {source}"
    audit(admin, audit_action or type_, member_id, detail)
    return t


def member_name(member_id: str) -> str:
    m = store.get("members", member_id)
    return f"{m['first']} {m['last']}" if m else member_id


def strip(record: dict[str, Any]) -> dict[str, Any]:
    """Drops None values a client didn't mean to set."""
    return {k: v for k, v in record.items() if v is not None}
