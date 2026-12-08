"""What each batch job does when it runs (Scheduled Jobs page, POST /jobs/{id}/run).

Each job returns (records, summary). Jobs that would send messages or read partner files report what they found
but send nothing: no e-mail/SMS gateway or partner feed is connected.
"""

from __future__ import annotations

import json
import os
import urllib.request
from datetime import date, timedelta

from app.rules import (ROUTES, active_partners, audit, compute_miles, days_from_today, fmt, js_round, member_name, next_id, now_stamp,
                       post_miles, tier_bonus, today)
from app.store import store

#: Where the Sales API is (its PNRs carry each passenger's FFP number).
SALES_API_URL = os.environ.get("FFP_SALES_API_URL", "http://127.0.0.1:3000").rstrip("/")
EARN_TYPES = ("Accrual", "Partner", "Bonus")


class JobError(Exception):
    """The job could not run (e.g. Sales unreachable); recorded as Failed."""


# ── Post flown segments: miles for flown Sales bookings ─────────────────────
def fetch_sales_pnrs() -> list[dict]:
    try:
        with urllib.request.urlopen(f"{SALES_API_URL}/pnrs", timeout=10) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception as e:  # noqa: BLE001 - any network/parse problem means Sales can't be read
        raise JobError(f"Sales API not reachable at {SALES_API_URL} ({e})") from e


def find_route(origin: str, dest: str) -> tuple[dict | None, str]:
    for r in ROUTES:
        if (r["from"], r["to"]) == (origin, dest):
            return r, f"{origin}–{dest}"
        if (r["from"], r["to"]) == (dest, origin):
            return r, f"{origin}–{dest}"
    return None, f"{origin}–{dest}"


def import_sales_flights(admin: str, pnrs: list[dict] | None = None) -> dict:
    """Credits miles for every flown segment of a ticketed Sales PNR whose passenger gave an FFP number.

    A segment is flown once its date is before today. Each passenger-segment is credited once (its key is kept on the
    ledger line). The passenger's last name must match the member's. Returns {posted, miles, skipped: [...]}.
    """
    pnrs = fetch_sales_pnrs() if pnrs is None else pnrs
    done = {t.get("ref") for t in store.rows("tx") if t.get("ref")}
    rbds, bonus = store.rows("rbds"), tier_bonus()
    posted, miles, skipped = 0, 0, []
    for p in pnrs:
        if str(p.get("status", "")).upper() not in ("TICKETED", "FLOWN"):
            continue
        tickets = (p.get("eticket") or {}).get("ticketNumbers") or []
        for i, pax in enumerate(p.get("passengers") or []):
            number = str(pax.get("ffp") or "").strip().upper()
            if not number:
                continue
            m = store.get("members", number)
            who = f"{p.get('pnr', p.get('id'))} {pax.get('lastName', '')}"
            if not m:
                skipped.append({"pnr": p.get("pnr"), "ffp": number, "reason": "No member with this FFP number"})
                continue
            if str(pax.get("lastName", "")).strip().lower() != m["last"].lower():
                skipped.append({"pnr": p.get("pnr"), "ffp": number, "reason": f"Name mismatch ({pax.get('lastName')} vs {m['last']})"})
                continue
            if m["status"] != "Active":
                skipped.append({"pnr": p.get("pnr"), "ffp": number, "reason": f"Member is {m['status'].lower()}"})
                continue
            for seg in p.get("segments") or []:
                key = f"SALES/{p.get('pnr')}/{seg.get('id')}/{i}"
                if key in done or not seg.get("date") or seg["date"] >= today():
                    continue
                route, label = find_route(str(seg.get("origin", "")).upper(), str(seg.get("destination", "")).upper())
                rbd = str(seg.get("class") or "")[:1].upper()
                if not route:
                    skipped.append({"pnr": p.get("pnr"), "ffp": number, "reason": f"{label} is not in the accrual distance table"})
                    continue
                c = compute_miles(route["code"], rbd, m["tier"], rbds, bonus)
                if c["total"] == 0:
                    skipped.append({"pnr": p.get("pnr"), "ffp": number, "reason": f"Class {rbd or '?'} earns no miles"})
                    continue
                t = post_miles("SYSTEM", m["id"], "Accrual", f"{seg.get('flightNumber', 'BS')} {label} · {rbd}", c["total"], channel="Flight",
                               audit_action="Flown segment credited", audit_detail=f"{who} {seg.get('date')} · +{fmt(c['total'])} miles")
                store.put("tx", {**t, "ref": key, "qualifying": c["qualifying"], "ticket": tickets[i] if i < len(tickets) else None,
                                 "flown": seg["date"], "at": t["at"]})
                done.add(key)
                posted += 1
                miles += c["total"]
    return {"posted": posted, "miles": miles, "skipped": skipped}


# ── Miles expiry ─────────────────────────────────────────────────────────────
def expiry_cutoff(policy: dict, as_of: date | None = None) -> str:
    """Miles earned (Fixed) or last active (Rolling) before this day expire."""
    as_of = as_of or date.today()
    return (as_of - timedelta(days=round(policy["months"] * 30.44) + policy.get("graceDays", 0))).isoformat()


def expirable(member: dict, ledger: list[dict], policy: dict, as_of: date | None = None) -> int:
    """Miles of this member that expire on `as_of` under the policy (0 for exempt tiers)."""
    if member["tier"] in policy.get("exemptTiers", []) or member["miles"] <= 0:
        return 0
    cutoff = expiry_cutoff(policy, as_of)
    rows = [t for t in ledger if t["member"] == member["id"] and t.get("status") != "Reversed"]
    if policy["mode"] == "Rolling":
        # Rolling: the whole balance expires after `months` without earning or redeeming.
        last = max((t["at"][:10] for t in rows if t["type"] in EARN_TYPES + ("Redemption",)), default="0000")
        return member["miles"] if last < cutoff else 0
    # Fixed: miles expire `months` after they were earned, oldest first (FIFO): what was earned before the cutoff
    # and hasn't been used since.
    old_earned = sum(t["miles"] for t in rows if t["miles"] > 0 and t["at"][:10] < cutoff)
    used = -sum(t["miles"] for t in rows if t["miles"] < 0)
    return max(0, min(member["miles"], old_earned - used))


def expiry_run(admin: str) -> tuple[int, str]:
    policy, ledger = store.doc("expiry"), store.rows("tx")
    count, total = 0, 0
    for m in store.rows("members"):
        n = expirable(m, ledger, policy)
        if n > 0:
            post_miles("SYSTEM", m["id"], "Expiry", f"Miles expired ({policy['months']}-month {policy['mode'].lower()} rule)", -n, channel="System",
                       audit_action="Miles expired")
            count, total = count + 1, total + n
    return count, f"{fmt(total)} miles expired for {count} member(s)" if count else "No miles due to expire"


def expiry_warnings(admin: str) -> tuple[int, str]:
    policy, ledger = store.doc("expiry"), store.rows("tx")
    horizon = max(policy.get("warnDays") or [30])
    later = date.today() + timedelta(days=horizon)
    due = [m for m in store.rows("members") if m["status"] == "Active" and expirable(m, ledger, policy, later) > 0]
    return len(due), (f"{len(due)} member(s) have miles expiring within {horizon} days (no e-mail gateway connected, nothing sent)"
                      if due else f"No miles expire within {horizon} days")


# ── Tier review ──────────────────────────────────────────────────────────────
def qualifying_miles(member_id: str, ledger: list[dict]) -> int:
    """Tier-qualifying miles of the last 12 months (flights only; older lines count their earned miles)."""
    since = days_from_today(-365)
    return sum(t.get("qualifying", t["miles"]) for t in ledger
               if t["member"] == member_id and t["type"] == "Accrual" and t["at"][:10] >= since and t.get("status") != "Reversed")


def tier_review(admin: str) -> tuple[int, str]:
    """Upgrades to the tier the qualifying miles reach; downgrades at most one tier per review (soft landing)."""
    levels = sorted(store.rows("levels"), key=lambda l: l["minMiles"])
    names = [l["name"] for l in levels]
    ledger = store.rows("tx")
    up = down = 0
    for m in store.rows("members"):
        if m["status"] != "Active" or m["tier"] not in names:
            continue
        q = qualifying_miles(m["id"], ledger)
        earned = max((i for i, l in enumerate(levels) if q >= l["minMiles"]), default=0)
        cur = names.index(m["tier"])
        new = earned if earned > cur else cur - 1 if earned < cur else cur
        if new == cur:
            continue
        up, down = (up + 1, down) if new > cur else (up, down + 1)
        store.put("members", {**m, "tier": names[new]})
        store.put("tierChanges", {"rowId": next_id("tierChanges", "TC-"), "member": m["id"], "name": member_name(m["id"]), "from": m["tier"],
                                  "to": names[new], "date": today(), "reason": f"Tier review ({fmt(q)} qualifying miles)", "admin": "SYSTEM"})
        audit("SYSTEM", "Auto Tier Up" if new > cur else "Auto Tier Down", m["id"], f"{m['tier']} → {names[new]} ({fmt(q)} qualifying miles)")
    return up + down, f"{up} upgraded, {down} downgraded" if up + down else "No tier changes"


# ── Partner invoices ─────────────────────────────────────────────────────────
def invoice_generation(admin: str) -> tuple[int, str]:
    """Draft invoices for last month: miles each active partner issued to members, at its price per mile."""
    first = date.today().replace(day=1)
    month = (first - timedelta(days=1)).strftime("%Y-%m")
    ledger = [t for t in store.rows("tx") if t["at"].startswith(month)]
    made = 0
    for p in active_partners():
        inv_id = f"INV-{p['id'][3:]}-{month.replace('-', '')}"
        if store.get("billing", inv_id):
            continue
        issued = sum(t["miles"] for t in ledger if t["type"] == "Partner" and t.get("partner") == p["id"])
        store.put("billing", {"id": inv_id, "partner": p["id"], "month": month, "milesIssued": issued, "milesRedeemed": 0,
                              "amount": js_round(issued * p["pricePerMile"]), "status": "Draft"})
        audit("SYSTEM", "Invoice drafted", inv_id, p["name"])
        made += 1
    return made, f"{made} draft invoice(s) for {month}" if made else f"Invoices for {month} already exist"


# ── Fraud rules ──────────────────────────────────────────────────────────────
def fraud_scan(admin: str) -> tuple[int, str]:
    ledger, claims = store.rows("tx"), store.rows("claims")
    open_alerts = {(f["member"], f["rule"]) for f in store.rows("fraud") if f["status"] in ("Open", "Investigating")}
    since30, raised = days_from_today(-30), 0

    def raise_alert(member: str, rule: str, score: int, detail: str) -> None:
        nonlocal raised
        if (member, rule) in open_alerts:
            return
        store.put("fraud", {"id": next_id("fraud", "FR-"), "raised": now_stamp(), "owner": None, "member": member, "rule": rule,
                            "score": score, "status": "Open", "ago": 0, "detail": detail})
        open_alerts.add((member, rule))
        audit("SYSTEM", "Fraud alert raised", member, rule)
        raised += 1

    for m in store.rows("members"):
        n = sum(1 for c in claims if c["member"] == m["id"] and c["submitted"] >= since30)
        if n >= 3:
            raise_alert(m["id"], "Claims velocity", 55 + 5 * n, f"{n} missing-miles claims in 30 days.")
        big = [t for t in ledger if t["member"] == m["id"] and t["type"] == "Adjustment" and t["miles"] >= 10000 and t["at"][:10] >= since30]
        for b in big:
            after = [t for t in ledger if t["member"] == m["id"] and t["type"] == "Redemption" and b["at"] < t["at"] <= (date.fromisoformat(b["at"][:10]) + timedelta(days=7)).isoformat() + "~"]
            if after:
                raise_alert(m["id"], "Redemption within 7 days of a large adjustment", 86,
                            f"{fmt(-after[0]['miles'])}-mile redemption after a {fmt(b['miles'])}-mile adjustment ({b['id']}).")
                break
    return raised, f"{raised} new alert(s)" if raised else "No new alerts"


def flown_segments(admin: str) -> tuple[int, str]:
    r = import_sales_flights(admin)
    msg = f"{r['posted']} flown segment(s) credited, {fmt(r['miles'])} miles"
    if r["skipped"]:
        msg += f"; {len(r['skipped'])} skipped (first: {r['skipped'][0]['pnr']} — {r['skipped'][0]['reason']})"
    return r["posted"], msg


def statements(admin: str) -> tuple[int, str]:
    n = sum(1 for m in store.rows("members") if m["status"] == "Active")
    return n, f"{n} statement(s) prepared (no e-mail gateway connected, nothing sent)"


def partner_import(admin: str) -> tuple[int, str]:
    raise JobError("No partner accrual feed is connected (partners' files would be read here)")


RUNNERS = {
    "Post flown segments": flown_segments,
    "Tier review (qualification)": tier_review,
    "Miles expiry run": expiry_run,
    "Expiry warning e-mails": expiry_warnings,
    "Monthly statements": statements,
    "Partner accrual import": partner_import,
    "Partner invoice generation": invoice_generation,
    "Fraud rules scan": fraud_scan,
}
