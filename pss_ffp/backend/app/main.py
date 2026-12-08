"""PSS FFP (Skystar loyalty) API.

Owns the loyalty programme's data: members and their miles ledger, missing-miles claims, miles adjustments (with the
four-eyes rule), service cases, households, the accrual chart, expiry policy, partner invoices, fraud alerts, batch
jobs, message templates, admin users and roles, the audit log, and the programme catalogue (tier levels, awards,
redemption rules, partners, campaigns, EMDs).

Every change that moves miles writes a ledger transaction and an audit entry. Changes answer with
{message, tone, result, changes}: `changes` lists the records that changed, so the screen updates without reloading.
Sign in with POST /auth/login and send the token as `Authorization: Bearer <token>` (the Authorize button here).
Changes are checked against the admin's role (Users & roles) and recorded under that admin.
"""

from __future__ import annotations

import logging
import os
import time
from contextlib import asynccontextmanager
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

from app import jobs as job_runs
from app import rules
from app.auth import check_password, current_admin, find_admin, need, open_session, permissions, session_token, set_password
from app.rules import (PERMISSION_AREAS, PERMISSION_LEVELS, ROUTES, audit, compute_miles, fmt, member_name, next_id, now_stamp,
                       post_miles, tier_bonus, today)
from app.store import Changes, key_of, store

log = logging.getLogger("ffp")
PREFIX = "/api/v1"


def reply(changes: Changes, message: str = "", tone: str = "ok", result: Any = None) -> dict:
    return {"message": message, "tone": tone, "result": result, "changes": changes.as_dict()}


def must(collection: str, id: str, what: str) -> dict:
    row = store.get(collection, id)
    if row is None:
        raise HTTPException(404, f"{what} {id} not found")
    return row


def refuse(message: str, status: int = 409) -> None:
    raise HTTPException(status, message)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if store.is_empty():
        from app.seed import seed

        log.warning("FFP database is empty; loading the demo data")
        seed()
    else:
        from app.migrations import migrate

        migrate()
    yield


app = FastAPI(
    title="PSS FFP API",
    version="1.0.0",
    description=__doc__,
    lifespan=lifespan,
    docs_url=f"{PREFIX}/docs",
    openapi_url=f"{PREFIX}/openapi.json",
)
origins = os.environ.get("FFP_CORS_ORIGINS", "http://localhost:5176,http://127.0.0.1:5176").split(",")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(HTTPException)
async def http_error(_, exc: HTTPException):
    from fastapi.responses import JSONResponse

    return JSONResponse({"message": exc.detail}, status_code=exc.status_code)


#: Public: health, sign-in. Everything else needs a signed-in admin.
public = APIRouter(prefix=PREFIX)
api = APIRouter(prefix=PREFIX, dependencies=[Depends(current_admin)])


# ── system ───────────────────────────────────────────────────────────────────
@public.get("/health", tags=["System"])
def health() -> dict:
    return {"status": "ok", "service": "pss-ffp", "members": len(store.ids("members")), "transactions": len(store.ids("tx"))}


class LoginIn(BaseModel):
    login: str = Field(description="Admin id (ADM001) or e-mail")
    password: str


@public.post("/auth/login", tags=["Sign-in"], summary="Sign in; answers a bearer token")
def login(body: LoginIn) -> dict:
    with store.write():
        a = find_admin(body.login)
        cred = store.get("credentials", a["id"]) if a else None
        if not a or not cred or not check_password(body.password, cred["hash"]):
            raise HTTPException(401, "Wrong user or password")
        if a.get("status") != "Active":
            raise HTTPException(401, "This admin account is disabled")
        token = open_session(a["id"])
        store.put("admins", {**a, "lastLogin": now_stamp()})
        audit(a["id"], "Signed in", a["id"], a["name"])
        return {"token": token, "admin": a, "permissions": permissions(a["id"])}


@api.get("/auth/me", tags=["Sign-in"], summary="The signed-in admin and what their role allows")
def me(admin: str = Depends(current_admin)) -> dict:
    return {"admin": store.get("admins", admin), "permissions": permissions(admin)}


@api.post("/auth/logout", tags=["Sign-in"])
def logout(admin: str = Depends(current_admin), token: str | None = Depends(session_token)) -> dict:
    with store.write():
        store.delete("sessions", token)
    return {"message": "Signed out"}


@api.post("/reset", tags=["System"], summary="Restore the demo data (signs everyone out)")
def reset(admin: str = Depends(current_admin)) -> dict:
    from app.seed import seed

    need(admin, "Users & settings")
    seed()
    return {"message": "Demo data restored", "tone": "ok", "result": None, "changes": None}


@api.get("/reference", tags=["System"], summary="Routes, permission areas and levels")
def reference() -> dict:
    return {"routes": ROUTES, "permissionAreas": PERMISSION_AREAS, "permissionLevels": PERMISSION_LEVELS}


# ── members ──────────────────────────────────────────────────────────────────
class MemberIn(BaseModel):
    first: str = Field(min_length=1)
    last: str = Field(min_length=1)
    email: str = Field(pattern=r".+@.+")
    phone: str = ""
    dob: str = ""
    nationality: str = ""
    tier: str = "Blue"
    passport: str = ""
    gender: str = ""


class StatusIn(BaseModel):
    status: Literal["Active", "Inactive", "Suspended"]
    reason: str = ""


class TierIn(BaseModel):
    tier: str
    reason: str = ""


@api.get("/members", tags=["Members"])
def list_members(q: str = "", tier: str = "", status: str = "") -> list[dict]:
    ql = q.lower()
    return [m for m in store.rows("members")
            if (not tier or m["tier"] == tier) and (not status or m["status"] == status)
            and (not ql or ql in f"{m['id']} {m['first']} {m['last']} {m.get('email', '')} {m.get('phone', '')}".lower())]


@api.get("/members/{member_id}", tags=["Members"])
def get_member(member_id: str) -> dict:
    return must("members", member_id, "Member")


@api.post("/members", tags=["Members"], status_code=201, summary="Enrol a member")
def create_member(body: MemberIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members")
    with store.write() as ch:
        if any(m.get("email", "").lower() == body.email.lower() for m in store.rows("members")):
            refuse(f"A member with e-mail {body.email} already exists")
        m = {**body.model_dump(), "id": next_id("members", "FFP"), "miles": 0, "status": "Active", "joined": today(),
             "lastActivity": today(), "idNumber": body.passport, "lastAdmin": admin, "lastAdminActionDate": today()}
        store.put("members", m, front=False)
        audit(admin, "Member Created", m["id"], f"New enrollment - {m['tier']} tier")
        return reply(ch, f"Member {m['id']} created", result=m)


@api.put("/members/{member_id}/status", tags=["Members"], summary="Suspend or reactivate")
def set_member_status(member_id: str, body: StatusIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members")
    with store.write() as ch:
        m = must("members", member_id, "Member")
        store.put("members", {**m, "status": body.status, "lastAdmin": admin, "lastAdminActionDate": today()})
        audit(admin, "Suspend Member" if body.status == "Suspended" else "Reactivate Member", member_id, body.reason)
        return reply(ch, f"{member_name(member_id)}: {body.status}")


@api.put("/members/{member_id}/tier", tags=["Members"], summary="Change tier (logged in tier history)")
def set_member_tier(member_id: str, body: TierIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members")
    with store.write() as ch:
        m = must("members", member_id, "Member")
        if body.tier not in tier_bonus():
            refuse(f"Unknown tier {body.tier}", 422)
        store.put("members", {**m, "tier": body.tier, "lastAdmin": admin, "lastAdminActionDate": today()})
        store.put("tierChanges", {"rowId": next_id("tierChanges", "TC-"), "member": member_id, "name": member_name(member_id),
                                  "from": m["tier"], "to": body.tier, "date": today(), "reason": body.reason or "Manual", "admin": admin})
        audit(admin, "Tier Change", member_id, f"{m['tier']} → {body.tier} ({body.reason})")
        return reply(ch, f"{member_name(member_id)} moved to {body.tier}")


class ProfileIn(BaseModel):
    first: str | None = Field(None, min_length=1)
    last: str | None = Field(None, min_length=1)
    email: str | None = Field(None, pattern=r".+@.+")
    phone: str | None = None
    dob: str | None = None
    nationality: str | None = None
    passport: str | None = None
    gender: str | None = None
    preferences: dict[str, bool] | None = None


@api.patch("/members/{member_id}", tags=["Members"], summary="Update profile fields and/or communication preferences")
def update_member(member_id: str, body: ProfileIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members")
    with store.write() as ch:
        m = must("members", member_id, "Member")
        patch = rules.strip(body.model_dump())
        if "email" in patch and any(x["id"] != member_id and x.get("email", "").lower() == patch["email"].lower() for x in store.rows("members")):
            refuse(f"Another member already uses {patch['email']}")
        if "preferences" in patch:
            patch["preferences"] = {**m.get("preferences", {}), **patch["preferences"]}
        changed = {k: v for k, v in patch.items() if m.get(k) != v}
        if not changed:
            return reply(ch, "No changes")
        store.put("members", {**m, **changed, "lastAdmin": admin, "lastAdminActionDate": today()})
        detail = "; ".join("preferences updated" if k == "preferences" else f"{k}: {m.get(k) or '—'} → {v}" for k, v in changed.items())
        audit(admin, "Profile Updated", member_id, detail)
        return reply(ch, "Preferences saved" if list(changed) == ["preferences"] else "Profile saved")


class RedemptionIn(BaseModel):
    item: str = Field(min_length=1, description="What the miles buy, e.g. 'Meal with Miles'")
    awardId: str | None = Field(None, description="Award from the catalogue (its miles are used)")
    miles: int | None = Field(None, gt=0, description="Miles, when not an award")


@api.post("/members/{member_id}/redemptions", tags=["Members"], status_code=201,
          summary="Use miles: an award or service; debits the balance and issues a voucher reference")
def redeem(member_id: str, body: RedemptionIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members")
    with store.write() as ch:
        m = must("members", member_id, "Member")
        if m["status"] != "Active":
            refuse(f"{member_name(member_id)} is {m['status'].lower()}; miles can't be used")
        award = None
        if body.awardId:
            award = must("awards", body.awardId, "Award")
            if award["status"] != "Active":
                refuse(f"{award['name']} is not active")
            if m["tier"] not in award.get("eligibleTiers", []):
                refuse(f"{award['name']} is not available to {m['tier']} members")
            miles = award["miles"]
        elif body.miles:
            miles = body.miles
        else:
            refuse("Give an award or a number of miles", 422)
        if miles > m["miles"]:
            refuse(f"Not enough miles: {fmt(miles)} needed, {fmt(m['miles'])} available")
        limit = store.doc("settings")["maxRedemptionsPerDay"]
        used = sum(1 for t in store.rows("tx") if t["member"] == member_id and t["type"] == "Redemption" and t["at"].startswith(today()))
        if used >= limit:
            refuse(f"Daily limit reached: {limit} redemptions per day")
        ref = next_id("tx", "VCH-")
        what = award["name"] if award else body.item
        t = post_miles(admin, member_id, "Redemption", what, -miles, channel="Back office", audit_action="Miles Redeemed",
                       audit_detail=f"-{fmt(miles)} miles · {what} · {ref}")
        store.put("tx", {**t, "ref": ref, "item": body.item, "award": award["id"] if award else None})
        if award:
            store.put("awards", {**award, "redemptions": award.get("redemptions", 0) + 1})
        return reply(ch, f"{what} issued to {member_name(member_id)}: {fmt(miles)} miles ({ref})",
                     result={"ref": ref, "miles": miles, "balance": m["miles"] - miles})


@api.get("/members/{member_id}/transactions", tags=["Members"], summary="The member's miles ledger")
def member_transactions(member_id: str) -> list[dict]:
    must("members", member_id, "Member")
    return [t for t in store.rows("tx") if t["member"] == member_id]


# ── transactions ─────────────────────────────────────────────────────────────
@api.get("/transactions", tags=["Transactions"], summary="Miles ledger, newest first")
def list_transactions(member: str = "", type: str = "", date_from: str = Query("", alias="from"), date_to: str = Query("", alias="to"),
                      limit: int = Query(0, ge=0)) -> list[dict]:
    rows = [t for t in store.rows("tx") if (not member or t["member"] == member) and (not type or t["type"] == type)
            and (not date_from or t["at"][:10] >= date_from) and (not date_to or t["at"][:10] <= date_to)]
    return rows[:limit] if limit else rows


@api.post("/transactions/{tx_id}/reverse", tags=["Transactions"])
def reverse_tx(tx_id: str, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Adjustments", "Approve")
    with store.write() as ch:
        t = must("tx", tx_id, "Transaction")
        if t["status"] == "Reversed":
            refuse(f"{tx_id} is already reversed")
        post_miles(admin, t["member"], "Reversal", f"Reversal of {t['id']} · {t['source']}", -t["miles"], audit_action="Transaction reversed")
        store.put("tx", {**t, "status": "Reversed"})
        return reply(ch, f"{tx_id} reversed")


# ── accrual ──────────────────────────────────────────────────────────────────
class CalcIn(BaseModel):
    route: str
    rbd: str
    tier: str = "Blue"


@api.post("/accrual/calculate", tags=["Accrual chart"], summary="Miles for one flight segment")
def calculate(body: CalcIn) -> dict:
    return compute_miles(body.route, body.rbd, body.tier, store.rows("rbds"), tier_bonus())


@api.get("/accrual-chart", tags=["Accrual chart"])
def accrual_chart() -> list[dict]:
    return store.rows("rbds")


class RbdPatch(BaseModel):
    earn: int | None = Field(None, ge=0, le=500)
    qualify: int | None = Field(None, ge=0, le=500)
    min: int | None = Field(None, ge=0)
    family: str | None = None


@api.patch("/accrual-chart/{rbd}", tags=["Accrual chart"])
def save_rbd(rbd: str, body: RbdPatch, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Awards & rules", "Edit")
    with store.write() as ch:
        r = must("rbds", rbd, "Class")
        patch = rules.strip(body.model_dump())
        store.put("rbds", {**r, **patch})
        audit(admin, "Accrual chart changed", f"RBD {rbd}", ", ".join(f"{k} {v}" for k, v in patch.items()))
        return reply(ch, f"Class {rbd} updated")


# ── missing-miles claims ─────────────────────────────────────────────────────
class ClaimIn(BaseModel):
    member: str
    flight: str
    route: str
    rbd: str
    flown: str
    ticket: str = ""
    note: str = ""


class ReasonIn(BaseModel):
    reason: str = ""


@api.get("/claims", tags=["Missing-miles claims"])
def list_claims(status: str = "", member: str = "") -> list[dict]:
    return [c for c in store.rows("claims") if (not status or c["status"] == status) and (not member or c["member"] == member)]


@api.post("/claims", tags=["Missing-miles claims"], status_code=201)
def create_claim(body: ClaimIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Miles & claims", "Edit")
    with store.write() as ch:
        m = must("members", body.member, "Member")
        claim = {"id": next_id("claims", "CLM-"), "status": "Pending", "submitted": today(), "decided": None, "decidedBy": None, "reason": "",
                 **body.model_dump(), "miles": compute_miles(body.route, body.rbd, m["tier"], store.rows("rbds"), tier_bonus())["total"]}
        store.put("claims", claim)
        audit(admin, "Claim logged", body.member, f"{claim['id']} {body.flight} {body.route}")
        return reply(ch, f"Claim {claim['id']} logged", result=claim)


def _pending_claim(claim_id: str) -> dict:
    c = must("claims", claim_id, "Claim")
    if c["status"] != "Pending":
        refuse(f"Claim {claim_id} is already {c['status'].lower()}")
    return c


@api.post("/claims/{claim_id}/approve", tags=["Missing-miles claims"], summary="Approve and credit the miles")
def approve_claim(claim_id: str, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Miles & claims", "Approve")
    with store.write() as ch:
        c = _pending_claim(claim_id)
        post_miles(admin, c["member"], "Accrual", f"Retro claim {c['flight']} {c['route'].replace('-', '–')} · {c['rbd']}", c["miles"],
                   channel="Claim", audit_action="Retro claim approved")
        store.put("claims", {**c, "status": "Approved", "decided": today(), "decidedBy": admin})
        return reply(ch, f"{fmt(c['miles'])} miles credited to {member_name(c['member'])}")


@api.post("/claims/{claim_id}/reject", tags=["Missing-miles claims"])
def reject_claim(claim_id: str, body: ReasonIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Miles & claims", "Approve")
    with store.write() as ch:
        c = _pending_claim(claim_id)
        store.put("claims", {**c, "status": "Rejected", "reason": body.reason, "decided": today(), "decidedBy": admin})
        audit(admin, "Retro claim rejected", claim_id, body.reason)
        return reply(ch, f"Claim {claim_id} rejected", "warn")


# ── miles adjustments (maker–checker) ────────────────────────────────────────
class AdjustmentIn(BaseModel):
    member: str
    direction: Literal["Credit", "Debit"]
    miles: int = Field(gt=0)
    reason: str
    note: str = ""


@api.get("/adjustments", tags=["Miles adjustments"])
def list_adjustments(status: str = "") -> list[dict]:
    return [a for a in store.rows("adjustments") if not status or a["status"] == status]


@api.post("/adjustments", tags=["Miles adjustments"], status_code=201,
          summary="Request an adjustment (posted at once up to the auto-approval limit, otherwise sent for approval)")
def request_adjustment(body: AdjustmentIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Adjustments", "Edit")
    with store.write() as ch:
        must("members", body.member, "Member")
        limit = store.doc("settings")["autoApproveLimit"]
        auto = body.miles <= limit
        now = now_stamp()
        row = {"id": next_id("adjustments", "ADJ-"), "requestedBy": admin, "requested": now, "status": "Approved" if auto else "Pending",
               "decidedBy": "AUTO" if auto else None, "decided": now if auto else None, **body.model_dump()}
        store.put("adjustments", row)
        if auto:
            post_miles(admin, body.member, "Adjustment", f"{body.reason} · {row['id']}", body.miles if body.direction == "Credit" else -body.miles,
                       audit_action="Miles adjustment")
            msg = f"{row['id']} posted (within the {fmt(limit)}-mile auto-approval limit)"
        else:
            audit(admin, "Adjustment requested", body.member, f"{row['id']} {body.direction} {fmt(body.miles)} miles — awaiting approval")
            msg = f"{row['id']} sent for approval"
        return reply(ch, msg, result=row)


def _pending_adjustment(adj_id: str) -> dict:
    a = must("adjustments", adj_id, "Adjustment")
    if a["status"] != "Pending":
        refuse(f"{adj_id} is already {a['status'].lower()}")
    return a


@api.post("/adjustments/{adj_id}/approve", tags=["Miles adjustments"], summary="Approve and post (not by the requester)")
def approve_adjustment(adj_id: str, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Adjustments", "Approve")
    with store.write() as ch:
        a = _pending_adjustment(adj_id)
        if a["requestedBy"] == admin:
            refuse("You cannot approve your own request (four-eyes rule)", 403)
        post_miles(admin, a["member"], "Adjustment", f"{a['reason']} · {a['id']}", a["miles"] if a["direction"] == "Credit" else -a["miles"],
                   audit_action="Adjustment approved")
        store.put("adjustments", {**a, "status": "Approved", "decidedBy": admin, "decided": now_stamp()})
        return reply(ch, f"{adj_id} approved and posted")


@api.post("/adjustments/{adj_id}/reject", tags=["Miles adjustments"])
def reject_adjustment(adj_id: str, body: ReasonIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Adjustments", "Approve")
    with store.write() as ch:
        a = _pending_adjustment(adj_id)
        store.put("adjustments", {**a, "status": "Rejected", "decidedBy": admin, "decided": now_stamp(), "rejection": body.reason})
        audit(admin, "Adjustment rejected", adj_id, body.reason)
        return reply(ch, f"{adj_id} rejected", "warn")


# ── service cases ────────────────────────────────────────────────────────────
class CaseIn(BaseModel):
    member: str
    subject: str = Field(min_length=1)
    category: str = "Missing miles"
    priority: Literal["Low", "Normal", "High", "Urgent"] = "Normal"
    channel: str = "Phone"
    assignee: str | None = None
    description: str = ""


class CaseUpdate(BaseModel):
    status: str | None = None
    priority: str | None = None
    category: str | None = None
    assignee: str | None = None
    note: str = ""
    internal: bool = False


@api.get("/cases", tags=["Service cases"])
def list_cases(status: str = "", member: str = "") -> list[dict]:
    return [c for c in store.rows("cases") if (not status or c["status"] == status) and (not member or c["member"] == member)]


@api.post("/cases", tags=["Service cases"], status_code=201)
def create_case(body: CaseIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members", "Edit")
    with store.write() as ch:
        must("members", body.member, "Member")
        now = now_stamp()
        data = body.model_dump()
        text = data.pop("description") or body.subject
        row = {"id": next_id("cases", "CS-"), "status": "Open", "opened": now, "updated": now, **data,
               "thread": [{"by": admin, "at": now, "text": text, "internal": True}]}
        store.put("cases", row)
        audit(admin, "Case opened", body.member, f"{row['id']} {body.subject}")
        return reply(ch, f"Case {row['id']} opened", result=row["id"])


@api.patch("/cases/{case_id}", tags=["Service cases"], summary="Change status/priority/assignee and/or add a reply or internal note")
def update_case(case_id: str, body: CaseUpdate, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members", "Edit")
    with store.write() as ch:
        c = must("cases", case_id, "Case")
        patch = rules.strip(body.model_dump(include={"status", "priority", "category"}))
        if "assignee" in body.model_fields_set:
            patch["assignee"] = body.assignee
        thread = c["thread"] + ([{"by": admin, "at": now_stamp(), "text": body.note, "internal": body.internal}] if body.note else [])
        store.put("cases", {**c, **patch, "updated": now_stamp(), "thread": thread})
        if body.status:
            audit(admin, "Case updated", case_id, f"Status → {body.status}")
        return reply(ch, "")


# ── households ───────────────────────────────────────────────────────────────
class HouseholdIn(BaseModel):
    name: str = Field(min_length=1)
    head: str


class HouseholdMemberIn(BaseModel):
    member: str


def _in_household(member: str) -> bool:
    return any(h["status"] == "Active" and member in h["members"] for h in store.rows("households"))


@api.get("/households", tags=["Households"])
def list_households() -> list[dict]:
    return store.rows("households")


@api.post("/households", tags=["Households"], status_code=201)
def create_household(body: HouseholdIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members", "Edit")
    with store.write() as ch:
        must("members", body.head, "Member")
        if _in_household(body.head):
            refuse("That member already belongs to a household")
        h = {"id": next_id("households", "HH-"), "name": body.name, "head": body.head, "members": [body.head], "created": today(), "status": "Active"}
        store.put("households", h)
        audit(admin, "Household created", h["id"], f"{body.name}, head {body.head}")
        return reply(ch, f"{body.name} created", result=h)


@api.post("/households/{hh_id}/members", tags=["Households"])
def add_to_household(hh_id: str, body: HouseholdMemberIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members", "Edit")
    with store.write() as ch:
        h = must("households", hh_id, "Household")
        must("members", body.member, "Member")
        if _in_household(body.member):
            refuse("That member already belongs to a household")
        limit = store.doc("settings")["householdMax"]
        if len(h["members"]) >= limit:
            refuse(f"A household can have at most {limit} members")
        store.put("households", {**h, "members": h["members"] + [body.member]})
        audit(admin, "Household member added", hh_id, body.member)
        return reply(ch, f"{member_name(body.member)} added")


@api.delete("/households/{hh_id}/members/{member_id}", tags=["Households"])
def remove_from_household(hh_id: str, member_id: str, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members", "Edit")
    with store.write() as ch:
        h = must("households", hh_id, "Household")
        store.put("households", {**h, "members": [m for m in h["members"] if m != member_id]})
        audit(admin, "Household member removed", hh_id, member_id)
        return reply(ch, f"{member_name(member_id)} removed")


@api.post("/households/{hh_id}/dissolve", tags=["Households"])
def dissolve_household(hh_id: str, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Members", "Edit")
    with store.write() as ch:
        h = must("households", hh_id, "Household")
        store.put("households", {**h, "status": "Dissolved"})
        audit(admin, "Household dissolved", hh_id, "")
        return reply(ch, f"{hh_id} dissolved", "warn")


# ── policy & settings ────────────────────────────────────────────────────────
class ExpiryIn(BaseModel):
    months: int = Field(ge=1, le=120)
    mode: Literal["Rolling", "Fixed"]
    graceDays: int = Field(ge=0)
    warnDays: list[int]
    exemptTiers: list[str]


SETTING_LABELS = {"programme": "Programme name", "airline": "Airline", "currency": "Currency", "mileValue": "Mile value", "breakage": "Breakage",
                  "autoApproveLimit": "Auto-approval limit", "claimWindowDays": "Claim window", "maxRedemptionsPerDay": "Redemptions per day",
                  "householdMax": "Household size", "statementDay": "Statement day", "supportEmail": "Support e-mail"}


@api.get("/expiry-policy", tags=["Policy & settings"])
def get_expiry() -> dict:
    return store.doc("expiry")


@api.put("/expiry-policy", tags=["Policy & settings"])
def save_expiry(body: ExpiryIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Awards & rules", "Edit")
    with store.write() as ch:
        store.set_doc("expiry", body.model_dump())
        audit(admin, "Expiry policy changed", "POLICY", f"{body.months} months, {body.mode}")
        return reply(ch, "Expiry policy saved")


@api.get("/settings", tags=["Policy & settings"])
def get_settings() -> dict:
    return store.doc("settings")


@api.patch("/settings", tags=["Policy & settings"], summary="Change programme settings (only the fields sent)")
def save_settings(body: dict[str, Any], admin: str = Depends(current_admin)) -> dict:
    need(admin, "Users & settings", "Edit")
    with store.write() as ch:
        current = store.doc("settings")
        unknown = [k for k in body if k not in SETTING_LABELS]
        if unknown:
            refuse(f"Unknown setting(s): {', '.join(unknown)}", 422)
        store.set_doc("settings", {**current, **body})
        audit(admin, "Settings changed", "PROGRAMME", "; ".join(f"{SETTING_LABELS[k]}: {current.get(k)} → {v}" for k, v in body.items()))
        return reply(ch, "Settings saved")


# ── partner invoices ─────────────────────────────────────────────────────────
class InvoiceStatusIn(BaseModel):
    status: Literal["Draft", "Sent", "Paid", "Overdue", "Disputed"]


@api.get("/partner-invoices", tags=["Partners"])
def list_invoices(partner: str = "", status: str = "") -> list[dict]:
    return [b for b in store.rows("billing") if (not partner or b["partner"] == partner) and (not status or b["status"] == status)]


@api.put("/partner-invoices/{inv_id}/status", tags=["Partners"])
def set_invoice_status(inv_id: str, body: InvoiceStatusIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Partners & billing", "Edit")
    with store.write() as ch:
        b = must("billing", inv_id, "Invoice")
        store.put("billing", {**b, "status": body.status})
        audit(admin, f"Invoice {body.status.lower()}", inv_id, "")
        return reply(ch, f"{inv_id} marked {body.status.lower()}")


# ── fraud ────────────────────────────────────────────────────────────────────
class FraudStatusIn(BaseModel):
    status: Literal["Open", "Investigating", "Cleared", "Confirmed"]
    suspendMember: bool = False


@api.get("/fraud-alerts", tags=["Fraud & risk"])
def list_fraud(status: str = "") -> list[dict]:
    return [f for f in store.rows("fraud") if not status or f["status"] == status]


@api.put("/fraud-alerts/{alert_id}/status", tags=["Fraud & risk"], summary="Change status; optionally suspend the member")
def set_fraud_status(alert_id: str, body: FraudStatusIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Fraud & risk", "Edit")
    with store.write() as ch:
        f = must("fraud", alert_id, "Alert")
        store.put("fraud", {**f, "status": body.status, "owner": admin})
        audit(admin, f"Fraud alert {body.status.lower()}", alert_id, f["rule"])
        if body.suspendMember:
            need(admin, "Members")
            m = must("members", f["member"], "Member")
            store.put("members", {**m, "status": "Suspended"})
            audit(admin, "Suspend Member", f["member"], f"Fraud alert {alert_id}")
            return reply(ch, f"{member_name(f['member'])} suspended", "warn")
        return reply(ch, f"Alert {alert_id}: {body.status}")


# ── batch jobs ───────────────────────────────────────────────────────────────
@api.get("/jobs", tags=["Batch jobs"])
def list_jobs() -> list[dict]:
    return store.rows("jobs")


@api.post("/jobs/{job_id}/run", tags=["Batch jobs"], summary="Run a job now (answers when it has finished)")
def run_job(job_id: str, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Users & settings")
    with store.write():
        j = must("jobs", job_id, "Job")
        if j.get("running"):
            refuse(f"{j['name']} is already running")
        store.put("jobs", {**j, "running": True})
    started = time.monotonic()
    runner = job_runs.RUNNERS.get(j["name"])
    with store.write() as ch:
        try:
            if runner is None:
                raise job_runs.JobError(f"No runner for {j['name']}")
            records, summary = runner(admin)
            status, error, tone = "Succeeded", "", "ok"
        except job_runs.JobError as e:
            store.conn.rollback()  # nothing half-done
            ch.upsert.clear(), ch.remove.clear(), ch.set.clear()
            records, summary, status, error, tone = 0, str(e), "Failed", str(e), "err"
        j = must("jobs", job_id, "Job")
        store.put("jobs", {**j, "running": False, "lastRun": now_stamp(), "lastStatus": status, "error": error, "records": records,
                           "dur": max(1, round(time.monotonic() - started)), "lastSummary": summary})
        audit(admin, "Job run manually", job_id, f"{j['name']}: {summary}")
        return reply(ch, f"{j['name']}: {summary}", tone)


@api.post("/accrual/import-sales", tags=["Accrual chart"], summary="Credit miles for flown Sales bookings that carry an FFP number")
def import_sales(admin: str = Depends(current_admin)) -> dict:
    need(admin, "Miles & claims")
    with store.write() as ch:
        try:
            r = job_runs.import_sales_flights(admin)
        except job_runs.JobError as e:
            raise HTTPException(502, str(e)) from e
        return reply(ch, f"{r['posted']} flown segment(s) credited, {fmt(r['miles'])} miles", result=r)


@api.post("/jobs/{job_id}/toggle", tags=["Batch jobs"], summary="Pause or resume the schedule")
def toggle_job(job_id: str, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Users & settings", "Edit")
    with store.write() as ch:
        j = must("jobs", job_id, "Job")
        store.put("jobs", {**j, "enabled": not j["enabled"]})
        audit(admin, "Job paused" if j["enabled"] else "Job resumed", job_id, j["name"])
        return reply(ch, f"{j['name']} {'paused' if j['enabled'] else 'resumed'}")


# ── communications ───────────────────────────────────────────────────────────
class TemplateIn(BaseModel):
    id: str | None = None
    name: str = Field(min_length=1)
    channel: Literal["Email", "SMS", "Push"]
    trigger: str
    status: Literal["Live", "Draft", "Paused"] = "Draft"
    subject: str = ""
    body: str = ""


@api.get("/templates", tags=["Communications"])
def list_templates() -> list[dict]:
    return store.rows("templates")


@api.post("/templates", tags=["Communications"], status_code=201)
@api.put("/templates/{tpl_id}", tags=["Communications"])
def save_template(body: TemplateIn, tpl_id: str | None = None, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Communications", "Edit")
    with store.write() as ch:
        existing = store.get("templates", tpl_id) if tpl_id else None
        if tpl_id and not existing:
            raise HTTPException(404, f"Template {tpl_id} not found")
        data = body.model_dump(exclude={"id"})
        row = {**existing, **data} if existing else {**data, "id": next_id("templates", "TPL-"), "sent30": 0, "openRate": None}
        store.put("templates", row)
        audit(admin, "Template edited" if existing else "Template created", row["id"], row["name"])
        return reply(ch, f'Template "{row["name"]}" saved', result=row)


# ── admin users & roles ──────────────────────────────────────────────────────
class AdminIn(BaseModel):
    id: str | None = None
    name: str = Field(min_length=1)
    email: str = Field(pattern=r".+@.+")
    role: str
    status: Literal["Active", "Disabled"] = "Active"
    mfa: bool = True
    password: str | None = Field(None, min_length=6, description="New password (required for a new user)")


class PermissionIn(BaseModel):
    level: int = Field(ge=0, le=3)


@api.get("/admin-users", tags=["Users & roles"])
def list_admins() -> list[dict]:
    return store.rows("admins")


@api.post("/admin-users", tags=["Users & roles"], status_code=201)
@api.put("/admin-users/{user_id}", tags=["Users & roles"])
def save_admin(body: AdminIn, user_id: str | None = None, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Users & settings", "Edit")
    with store.write() as ch:
        if body.role not in store.doc("roles"):
            refuse(f"Unknown role {body.role}", 422)
        existing = store.get("admins", user_id) if user_id else None
        if user_id and not existing:
            raise HTTPException(404, f"Admin user {user_id} not found")
        if not existing and not body.password:
            refuse("A new user needs a password", 422)
        if user_id == admin and body.status != "Active":
            refuse("You can't disable your own account")
        data = body.model_dump(exclude={"id", "password"})
        row = {**existing, **data} if existing else {**data, "id": next_id("admins", "ADM", 3), "lastLogin": None}
        store.put("admins", row)
        if body.password:
            set_password(row["id"], body.password)
        if row["status"] != "Active":
            for sess in [x for x in store.rows("sessions") if x["admin"] == row["id"]]:
                store.delete("sessions", sess["id"])
        audit(admin, "Admin user changed" if existing else "Admin user created", row["id"], f"{row['name']} · {row['role']}")
        return reply(ch, f"{row['name']} saved", result=row)


@api.get("/roles", tags=["Users & roles"], summary="Permission level per area (index into permissionLevels) for each role")
def get_roles() -> dict:
    return store.doc("roles")


@api.put("/roles/{role}/permissions/{area}", tags=["Users & roles"], summary="Set one role's level for one area (area index)")
def set_permission(role: str, area: int, body: PermissionIn, admin: str = Depends(current_admin)) -> dict:
    need(admin, "Users & settings", "Edit")
    with store.write() as ch:
        roles = store.doc("roles")
        if role not in roles or not 0 <= area < len(PERMISSION_AREAS):
            raise HTTPException(404, "Unknown role or area")
        roles[role] = [body.level if i == area else v for i, v in enumerate(roles[role])]
        store.set_doc("roles", roles)
        audit(admin, "Role permission changed", role, f"{PERMISSION_AREAS[area]} → {PERMISSION_LEVELS[body.level]}")
        return reply(ch, "")


# ── audit log ────────────────────────────────────────────────────────────────
@api.get("/audit-log", tags=["Audit log"], summary="Every admin action, newest first")
def audit_log(admin: str = "", action: str = "", target: str = "", limit: int = Query(0, ge=0)) -> list[dict]:
    rows = [a for a in store.rows("audit") if (not admin or a["admin"] == admin) and (not action or a["action"] == action)
            and (not target or a["target"] == target)]
    return rows[:limit] if limit else rows


# ── programme catalogue (CRUD) ───────────────────────────────────────────────
CATALOGUE = [
    # path, collection, label, id prefix (for records sent without an id), permission area
    ("tier-levels", "levels", "Tier level", None, "Awards & rules"),
    ("awards", "awards", "Award", "AWD", "Awards & rules"),
    ("redemption-rules", "redemptionRules", "Redemption rule", "RR", "Awards & rules"),
    ("partners", "partners", "Partner", "PRT", "Partners & billing"),
    ("campaigns", "campaigns", "Campaign", "CAM", "Awards & rules"),
    ("emds", "emds", "EMD", None, "Members"),
]


def catalogue_router(path: str, collection: str, label: str, prefix: str | None, area: str) -> APIRouter:
    r = APIRouter(prefix=f"{PREFIX}/{path}", tags=[f"Catalogue: {label}s"], dependencies=[Depends(current_admin)])
    key = key_of(collection)

    @r.get("", summary=f"List {label.lower()}s")
    def list_all() -> list[dict]:
        return store.rows(collection)

    @r.get("/{item_id}", summary=f"Get one {label.lower()}")
    def get_one(item_id: str) -> dict:
        return must(collection, item_id, label)

    @r.post("", status_code=201, summary=f"Create a {label.lower()}")
    def create(body: dict[str, Any], admin: str = Depends(current_admin)) -> dict:
        need(admin, area)
        with store.write() as ch:
            if body.get(key) in (None, ""):
                if not prefix:
                    nums = [int(i) for i in store.ids(collection) if i.isdigit()]
                    body[key] = max(nums, default=0) + 1
                else:
                    body[key] = next_id(collection, prefix, 3)
            if store.get(collection, body[key]) is not None:
                refuse(f"{label} {body[key]} already exists")
            store.put(collection, body)
            audit(admin, f"{label} created", str(body[key]), str(body.get("name", "")))
            return reply(ch, f"{label} created", result=body)

    @r.put("/{item_id}", summary=f"Replace a {label.lower()}")
    def replace(item_id: str, body: dict[str, Any], admin: str = Depends(current_admin)) -> dict:
        need(admin, area)
        with store.write() as ch:
            old = must(collection, item_id, label)
            row = {**body, key: old[key]}
            store.put(collection, row)
            changed = [k for k in row if row.get(k) != old.get(k)]
            audit(admin, f"{label} changed", item_id, ", ".join(f"{k}: {old.get(k)} → {row.get(k)}" for k in changed if not isinstance(row.get(k), (list, dict)))[:300])
            return reply(ch, f"{label} saved", result=row)

    @r.delete("/{item_id}", summary=f"Delete a {label.lower()}")
    def delete(item_id: str, admin: str = Depends(current_admin)) -> dict:
        need(admin, area)
        with store.write() as ch:
            old = must(collection, item_id, label)
            store.delete(collection, item_id)
            audit(admin, f"{label} deleted", item_id, str(old.get("name", "")))
            return reply(ch, f"{label} deleted", "warn")

    return r


@api.get("/tier-changes", tags=["Tier history"], summary="Tier moves (upgrades, downgrades, manual changes)")
def tier_changes(member: str = "") -> list[dict]:
    return [t for t in store.rows("tierChanges") if not member or t["member"] == member]


@api.get("/tier-history", tags=["Tier history"], summary="Tier periods per member")
def tier_history(member: str = "") -> list[dict]:
    return [t for t in store.rows("tierHistory") if not member or t["id"] == member]


@api.get("/programme-rules", tags=["Programme rules"], summary="Published programme rules text, by section")
def get_programme_rules() -> dict:
    return store.doc("programmeRules")


@api.put("/programme-rules/{section}", tags=["Programme rules"], summary="Publish one section")
def save_programme_rules(section: str, body: dict[str, str], admin: str = Depends(current_admin)) -> dict:
    need(admin, "Awards & rules", "Edit")
    with store.write() as ch:
        doc = store.doc("programmeRules")
        if section not in doc:
            raise HTTPException(404, f"Unknown section {section}")
        store.set_doc("programmeRules", {**doc, section: body.get("text", "")})
        audit(admin, "Programme rules published", section.upper(), f"{len(body.get('text', ''))} characters")
        return reply(ch, f"{section.capitalize()} rules published")


app.include_router(public)
app.include_router(api)
for spec in CATALOGUE:
    app.include_router(catalogue_router(*spec))


def to_docs() -> RedirectResponse:
    return RedirectResponse(f"{PREFIX}/docs")


for _p in ("/", "/api", PREFIX):
    app.add_api_route(_p, to_docs, methods=["GET"], include_in_schema=False)
