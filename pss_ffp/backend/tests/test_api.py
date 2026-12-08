"""The FFP API's programme rules, end to end through HTTP."""

from datetime import date, timedelta

from app import jobs
from app.store import store
from tests.conftest import sign_in

API = "/api/v1"


def member(client, h, mid):
    return client.get(f"{API}/members/{mid}", headers=h).json()


# ── sign-in & permissions ────────────────────────────────────────────────────
def test_health_is_public_everything_else_needs_sign_in(client):
    assert client.get(f"{API}/health").status_code == 200
    assert client.get(f"{API}/members").status_code == 401
    assert client.get(f"{API}/awards").status_code == 401
    assert client.post(f"{API}/auth/login", json={"login": "ADM001", "password": "wrong"}).status_code == 401


def test_sign_in_by_email_and_disabled_account_refused(client):
    sign_in(client, "farhana.akter@skystar.example")
    r = client.post(f"{API}/auth/login", json={"login": "ADM008", "password": "admin123"})  # Disabled in the demo data
    assert r.status_code == 401


def test_password_hashes_never_leave_the_api(client, admin):
    body = client.post(f"{API}/auth/login", json={"login": "ADM001", "password": "admin123"}).text
    assert "pbkdf2" not in body
    assert "pbkdf2" not in client.get(f"{API}/admin-users", headers=admin).text
    r = client.post(f"{API}/admin-users", headers=admin, json={"name": "New Agent", "email": "new.agent@x.example", "role": "Service agent", "password": "secret99"})
    assert r.status_code == 201 and "pbkdf2" not in r.text and "credentials" not in r.json()["changes"]["upsert"]
    sign_in(client, r.json()["result"]["id"], "secret99")


def test_role_permissions_are_enforced(client, admin):
    r = client.post(f"{API}/admin-users", headers=admin, json={"name": "Viewer", "email": "viewer@x.example", "role": "Read only", "password": "viewer1"})
    viewer = sign_in(client, r.json()["result"]["id"], "viewer1")
    assert client.get(f"{API}/members", headers=viewer).status_code == 200
    r = client.post(f"{API}/claims", headers=viewer, json={"member": "FFP10001", "flight": "BS141", "route": "DAC-CGP", "rbd": "Y", "flown": "2026-01-01"})
    assert r.status_code == 403 and "Read only" in r.json()["message"]
    assert client.put(f"{API}/awards/AWD001", headers=viewer, json={"name": "x"}).status_code == 403


def test_actions_are_recorded_under_the_signed_in_admin(client):
    h = sign_in(client, "ADM002")
    client.put(f"{API}/members/FFP10001/status", headers=h, json={"status": "Suspended", "reason": "test"})
    top = client.get(f"{API}/audit-log?limit=1", headers=h).json()[0]
    assert (top["admin"], top["action"], top["target"]) == ("ADM002", "Suspend Member", "FFP10001")


# ── miles ────────────────────────────────────────────────────────────────────
def test_small_adjustment_posts_at_once(client, admin):
    before = member(client, admin, "FFP10001")["miles"]
    r = client.post(f"{API}/adjustments", headers=admin, json={"member": "FFP10001", "direction": "Credit", "miles": 1000, "reason": "Goodwill"})
    assert r.json()["result"]["status"] == "Approved"
    assert member(client, admin, "FFP10001")["miles"] == before + 1000
    assert client.get(f"{API}/members/FFP10001/transactions", headers=admin).json()[0]["miles"] == 1000


def test_four_eyes_rule(client, admin):
    before = member(client, admin, "FFP10001")["miles"]
    adj = client.post(f"{API}/adjustments", headers=admin, json={"member": "FFP10001", "direction": "Credit", "miles": 15000, "reason": "Goodwill"}).json()["result"]
    assert adj["status"] == "Pending" and member(client, admin, "FFP10001")["miles"] == before
    assert client.post(f"{API}/adjustments/{adj['id']}/approve", headers=admin).status_code == 403
    pm = sign_in(client, "ADM002")  # Programme manager: Approve on Adjustments
    assert client.post(f"{API}/adjustments/{adj['id']}/approve", headers=pm).status_code == 200
    assert member(client, admin, "FFP10001")["miles"] == before + 15000
    assert client.post(f"{API}/adjustments/{adj['id']}/approve", headers=pm).status_code == 409  # only once


def test_claim_approval_credits_the_computed_miles(client, admin):
    claim = next(c for c in client.get(f"{API}/claims?status=Pending", headers=admin).json())
    before = member(client, admin, claim["member"])["miles"]
    assert client.post(f"{API}/claims/{claim['id']}/approve", headers=admin).status_code == 200
    assert member(client, admin, claim["member"])["miles"] == before + claim["miles"]


def test_redeem_award_debits_and_counts(client, admin):
    award = client.get(f"{API}/awards/AWD004", headers=admin).json()  # Lounge 5,000, Silver+
    before = member(client, admin, "FFP10002")["miles"]
    r = client.post(f"{API}/members/FFP10002/redemptions", headers=admin, json={"item": "Lounge", "awardId": "AWD004"})
    assert r.status_code == 201, r.text
    assert r.json()["result"]["ref"].startswith("VCH-")
    assert member(client, admin, "FFP10002")["miles"] == before - award["miles"]
    assert client.get(f"{API}/awards/AWD004", headers=admin).json()["redemptions"] == award["redemptions"] + 1


def test_redeem_refuses_too_few_miles_wrong_tier_and_daily_limit(client, admin):
    r = client.post(f"{API}/members/FFP10012/redemptions", headers=admin, json={"item": "Ticket", "miles": 10_000_000})
    assert r.status_code == 409 and "Not enough miles" in r.json()["message"]
    blue = "FFP10012"
    client.put(f"{API}/members/{blue}/status", headers=admin, json={"status": "Active"})
    assert client.post(f"{API}/members/{blue}/redemptions", headers=admin, json={"item": "x", "awardId": "AWD007"}).status_code == 409  # Platinum+
    client.patch(f"{API}/settings", headers=admin, json={"maxRedemptionsPerDay": 1})
    assert client.post(f"{API}/members/FFP10002/redemptions", headers=admin, json={"item": "Meal", "miles": 100}).status_code == 201
    r = client.post(f"{API}/members/FFP10002/redemptions", headers=admin, json={"item": "Meal", "miles": 100})
    assert r.status_code == 409 and "Daily limit" in r.json()["message"]


def test_profile_and_preferences_are_saved(client, admin):
    r = client.patch(f"{API}/members/FFP10001", headers=admin, json={"phone": "+880-1700-000000", "preferences": {"SMS Alerts": False}})
    assert r.status_code == 200
    m = member(client, admin, "FFP10001")
    assert m["phone"] == "+880-1700-000000" and m["preferences"]["SMS Alerts"] is False
    assert client.patch(f"{API}/members/FFP10001", headers=admin, json={"email": "b.smith@corp.com"}).status_code == 409  # FFP10002's


# ── Sales link ───────────────────────────────────────────────────────────────
def pnr(ffp, last, day, cls="Y", status="TICKETED"):
    return {"pnr": "ABC123", "status": status, "passengers": [{"firstName": "A", "lastName": last, "ffp": ffp}],
            "eticket": {"ticketNumbers": ["7791234567890"]},
            "segments": [{"id": "SEG1", "date": day, "flightNumber": "BS141", "origin": "CGP", "destination": "DAC", "class": cls}]}


def test_flown_sales_segment_earns_miles_once(client, admin):
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    before = member(client, admin, "FFP10001")["miles"]
    with store.write():
        r = jobs.import_sales_flights("ADM001", [pnr("ffp10001", "JONES", yesterday)])
    assert r["posted"] == 1 and r["miles"] > 0
    assert member(client, admin, "FFP10001")["miles"] == before + r["miles"]
    tx = client.get(f"{API}/members/FFP10001/transactions", headers=admin).json()[0]
    assert tx["ref"] == "SALES/ABC123/SEG1/0" and tx["ticket"] == "7791234567890" and "CGP–DAC" in tx["source"]
    with store.write():
        assert jobs.import_sales_flights("ADM001", [pnr("FFP10001", "Jones", yesterday)])["posted"] == 0  # not twice


def test_sales_import_skips_unflown_wrong_name_and_unknown_members(client):
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    with store.write():
        r = jobs.import_sales_flights("ADM001", [pnr("FFP10001", "Jones", tomorrow), pnr("FFP10001", "Smith", yesterday),
                                                 pnr("FFP99999", "Jones", yesterday), pnr("FFP10001", "Jones", yesterday, status="CANCELLED")])
    assert r["posted"] == 0
    assert [s["reason"][:13] for s in r["skipped"]] == ["Name mismatch", "No member wit"]


def test_every_class_inventory_sells_is_in_the_accrual_chart(client, admin):
    # Inventory's RBDs (RBDs Setup). Sales books these letters (e.g. class "N9" → N); FFP must know each one.
    inventory = set("ABDEGHJKLMNOPQRTVWXZ")
    chart = {r["rbd"]: r for r in client.get(f"{API}/accrual-chart", headers=admin).json()}
    assert inventory <= set(chart)
    assert all(chart[c]["earn"] == 0 for c in "PQL") and chart["O"]["earn"] > 0  # award / staff classes earn nothing
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    with store.write():
        r = jobs.import_sales_flights("ADM001", [pnr("FFP10001", "Jones", yesterday, cls="N9")])
    assert r["posted"] == 1 and r["miles"] > 0


def test_flown_segments_job_fails_cleanly_when_sales_is_down(client, admin, monkeypatch):
    monkeypatch.setattr(jobs, "SALES_API_URL", "http://127.0.0.1:9")
    r = client.post(f"{API}/jobs/JOB-1/run", headers=admin)
    assert r.json()["tone"] == "err"
    job = next(j for j in client.get(f"{API}/jobs", headers=admin).json() if j["id"] == "JOB-1")
    assert job["lastStatus"] == "Failed" and not job["running"]


# ── batch jobs ───────────────────────────────────────────────────────────────
def test_expiry_run_fixed_rule_expires_old_unused_miles(client, admin):
    client.put(f"{API}/expiry-policy", headers=admin, json={"months": 1, "mode": "Fixed", "graceDays": 0, "warnDays": [30], "exemptTiers": []})
    total_before = sum(m["miles"] for m in client.get(f"{API}/members", headers=admin).json())
    r = client.post(f"{API}/jobs/JOB-3/run", headers=admin).json()
    assert "expired" in r["message"]
    expired = [t for t in client.get(f"{API}/transactions?type=Expiry", headers=admin).json() if t["at"].startswith(date.today().isoformat())]
    assert expired and all(t["miles"] < 0 for t in expired)
    assert sum(m["miles"] for m in client.get(f"{API}/members", headers=admin).json()) == total_before + sum(t["miles"] for t in expired)


def test_exempt_tiers_never_expire(client, admin):
    client.put(f"{API}/expiry-policy", headers=admin, json={"months": 1, "mode": "Rolling", "graceDays": 0, "warnDays": [30],
                                                         "exemptTiers": ["Blue", "Silver", "Gold", "Platinum", "Titanium"]})
    assert "No miles" in client.post(f"{API}/jobs/JOB-3/run", headers=admin).json()["message"]


def test_tier_review_moves_members_and_logs_it(client, admin):
    r = client.post(f"{API}/jobs/JOB-2/run", headers=admin).json()
    assert "upgraded" in r["message"] or "No tier changes" in r["message"]
    moves = [t for t in client.get(f"{API}/tier-changes", headers=admin).json() if t["reason"].startswith("Tier review")]
    for t in moves:
        assert member(client, admin, t["member"])["tier"] == t["to"]


def test_invoice_generation_is_idempotent(client, admin):
    client.post(f"{API}/jobs/JOB-7/run", headers=admin)
    n = len(client.get(f"{API}/partner-invoices", headers=admin).json())
    client.post(f"{API}/jobs/JOB-7/run", headers=admin)
    assert len(client.get(f"{API}/partner-invoices", headers=admin).json()) == n


# ── catalogue & upgrades ─────────────────────────────────────────────────────
def test_catalogue_crud(client, admin):
    r = client.post(f"{API}/awards", headers=admin, json={"name": "Test", "miles": 100, "category": "Flight", "status": "Active", "eligibleTiers": ["Blue"]})
    aid = r.json()["result"]["id"]
    assert client.put(f"{API}/awards/{aid}", headers=admin, json={**r.json()["result"], "miles": 200}).json()["result"]["miles"] == 200
    assert client.delete(f"{API}/awards/{aid}", headers=admin).status_code == 200
    assert client.get(f"{API}/awards/{aid}", headers=admin).status_code == 404


def test_old_database_is_upgraded_with_sign_in(client):
    from app.migrations import LATEST, migrate

    with store.write():  # make it look like a version-1 database
        for c in store.ids("credentials"):
            store.delete("credentials", c)
        store.conn.execute("DELETE FROM docs WHERE name = 'schemaVersion'")
    migrate()
    assert store.doc("schemaVersion") == LATEST
    sign_in(client)


def test_version_2_database_gets_inventory_classes(client, admin):
    from app.migrations import LATEST, migrate

    with store.write():  # a version-2 database: the old class table, with an admin's own rate on H
        for c in "AEGNPRWXZ":
            store.delete("rbds", c)
        store.put("rbds", {**store.get("rbds", "O"), "earn": 0, "family": "Award ticket"})
        store.put("rbds", {**store.get("rbds", "H"), "earn": 80})
        store.set_doc("schemaVersion", 2)
    migrate()
    chart = {r["rbd"]: r for r in client.get(f"{API}/accrual-chart", headers=admin).json()}
    assert store.doc("schemaVersion") == LATEST and set("AEGNPRWXZ") <= set(chart)
    assert chart["O"]["earn"] == 25 and chart["Q"]["earn"] == 0 and chart["H"]["earn"] == 80


def test_screens_send_the_token_in_x_ffp_session(client):
    token = client.post(f"{API}/auth/login", json={"login": "ADM001", "password": "admin123"}).json()["token"]
    # Wi-Fi mode: the browser's shared Basic sign-in occupies Authorization; the FFP token rides in X-FFP-Session.
    h = {"Authorization": "Basic cHNzOnNlY3JldA==", "X-FFP-Session": token}
    assert client.get(f"{API}/members", headers=h).status_code == 200
    assert client.post(f"{API}/auth/logout", headers=h).status_code == 200
    assert client.get(f"{API}/members", headers=h).status_code == 401
