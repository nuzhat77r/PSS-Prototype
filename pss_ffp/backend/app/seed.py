"""Demo data: the FFP screens' original data (seed_data/reference.json) plus 12 months of generated activity.

Generated with a fixed random seed (the same mulberry32 sequence the screens used), with dates relative to today.
`python -m app.seed` rebuilds the database; the API also seeds an empty database on start and on POST /reset.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

from app.rules import ROUTES, active_partners, compute_miles, days_from_today, js_round, month_keys, tier_bonus
from app.store import store

REFERENCE = Path(__file__).resolve().parent / "seed_data" / "reference.json"

#: Booking classes and what they earn (% of route distance), aligned with Inventory's RBDs (Inventory → RBDs Setup):
#: (rbd, cabin, family, earn %, qualifying %, minimum miles). P, Q (FFP award classes) and L (staff ID tickets) earn nothing.
#: C and Y are not sold by Inventory today; they stay for older tickets and claims.
RBD_SEED = [
    ("J", "Business", "Business Flex", 150, 150, 500), ("C", "Business", "Business Flex", 125, 125, 500),
    ("D", "Business", "Business Saver", 125, 100, 500), ("Y", "Economy", "Economy Flex", 100, 100, 250),
    ("B", "Economy", "Economy Flex", 100, 100, 250), ("M", "Economy", "Economy Value", 100, 75, 250),
    ("H", "Economy", "Economy Value", 75, 75, 250), ("K", "Economy", "Economy Light", 75, 50, 250),
    ("Q", "Economy", "Economy FFP Class (award)", 0, 0, 0), ("L", "Economy", "Economy ID Class (staff)", 0, 0, 0),
    ("V", "Economy", "Economy Saver", 25, 25, 0), ("T", "Economy", "Economy Saver", 25, 0, 0),
    ("O", "Economy", "Economy Saver", 25, 0, 0),
    ("Z", "Business", "Business Saver", 125, 100, 500), ("P", "Business", "Business FFP Class (award)", 0, 0, 0),
    ("A", "Premium Economy", "Premium Economy", 110, 110, 250), ("W", "Premium Economy", "Premium Economy", 100, 100, 250),
    ("R", "Economy", "Economy Value", 75, 50, 250), ("N", "Economy", "Economy Saver", 50, 25, 0),
    ("E", "Economy", "Economy Light", 25, 0, 0), ("G", "Economy", "Economy Light", 25, 0, 0),
    ("X", "Economy", "Economy Saver", 25, 0, 0),
]
ADMINS = [
    ("ADM001", "Admin User", "Super admin"), ("ADM002", "Farhana Akter", "Programme manager"), ("ADM003", "Tanvir Hasan", "Service agent"),
    ("ADM004", "Nusrat Jahan", "Finance"), ("ADM005", "Rafiq Ahmed", "Programme manager"), ("ADM006", "Sadia Rahman", "Service agent"),
    ("ADM007", "Imran Hossain", "Fraud analyst"), ("ADM008", "Mehnaz Karim", "Read only"), ("ADM009", "Arif Chowdhury", "Service agent"),
    ("ADM010", "Shirin Sultana", "Finance"),
]
M32 = 0xFFFFFFFF


def mulberry32(seed: int):
    s = seed & M32

    def imul(a: int, b: int) -> int:
        return (a * b) & M32

    def r() -> float:
        nonlocal s
        s = (s + 0x6D2B79F5) & M32
        t = imul(s ^ (s >> 15), 1 | s)
        t = ((t + imul(t ^ (t >> 7), 61 | t)) & M32) ^ t
        return ((t ^ (t >> 14)) & M32) / 4294967296

    return r


def build() -> dict:
    ref = json.loads(REFERENCE.read_text(encoding="utf-8"))
    R = mulberry32(20261122)

    def pick(a):
        return a[math.floor(R() * len(a))]

    def between(a: int, b: int) -> int:
        return js_round(a + R() * (b - a))

    def stamp(days_ago: int) -> str:
        return f"{days_from_today(-days_ago)} {between(7, 21):02d}:{between(0, 59):02d}:{between(0, 59):02d}"

    members = [dict(m) for m in ref["members"]]
    levels = ref["levels"]
    bonus = tier_bonus(levels)
    rbds = [{"rbd": r, "cabin": c, "family": f, "earn": e, "qualify": q, "min": mn} for r, c, f, e, q, mn in RBD_SEED]
    awards = [a for a in ref["awards"] if a["status"] == "Active"]
    # Partners as the Partners page lists them; billing and partner accrual use the active ones.
    store.load("partners", ref["partners"])
    partners = active_partners()

    # Ledger: the last 12 months. Weights give a redemption ratio of about 60%, typical for an airline programme;
    # awards are picked in proportion to their redemption counts on the Award Management page.
    tx = []
    n = 50000
    award_weight = sum(a["redemptions"] for a in awards)

    def pick_award():
        r = R() * award_weight
        for a in awards:
            r -= a["redemptions"]
            if r < 0:
                return a
        return awards[0]

    for _ in range(720):
        m = pick(members)
        age = math.floor(R() ** 1.15 * 364)
        roll = R()
        if roll < 0.66:
            route, rbd = pick(ROUTES), pick([r for r in rbds[:13] if r["earn"] > 0])
            c = compute_miles(route["code"], rbd["rbd"], m["tier"], rbds, bonus)
            t = {"type": "Accrual", "source": f"BS{between(101, 399)} {route['from']}–{route['to']} · {rbd['rbd']}", "miles": c["total"], "channel": "Flight"}
        elif roll < 0.82:
            p = pick(partners)
            kind = "stay" if p["type"] == "Hotel" else "rental" if p["type"] == "Car" else "spend"
            t = {"type": "Partner", "source": f"{p['name']} · {kind}", "miles": between(2, 40) * 50, "channel": "Partner", "partner": p["id"]}
        elif roll < 0.87:
            a = pick_award()
            t = {"type": "Redemption", "source": a["name"], "miles": -a["miles"], "channel": "Web"}
        elif roll < 0.94:
            src = pick(["Eid double miles", "Welcome bonus", "Tier anniversary bonus", "Summer bonus miles"])
            t = {"type": "Bonus", "source": src, "miles": pick([500, 1000, 1500, 2000]), "channel": "Promotion"}
        elif roll < 0.975:
            t = {"type": "Expiry", "source": "Miles expired (36-month rule)", "miles": -between(4, 40) * 100, "channel": "System"}
        else:
            src = pick(["Goodwill credit", "Service recovery", "Duplicate accrual correction"])
            mi = pick([500, 1000, 2500, -800])
            t = {"type": "Adjustment", "source": src, "miles": mi, "channel": "Admin", "by": pick(["ADM002", "ADM003", "ADM005"])}
        tx.append({"id": f"TX{n}", "at": stamp(age), "member": m["id"], "status": "Posted", "by": t.get("by") or "SYSTEM", **t})
        n += 1
    tx.sort(key=lambda x: x["at"], reverse=True)

    claim_rows = [
        ("FFP10001", "DAC-CXB", "M", 9, "Pending", "Boarding pass attached"),
        ("FFP10003", "DAC-DXB", "Y", 14, "Pending", "Booked through travel agent"),
        ("FFP10008", "DAC-KUL", "H", 6, "Pending", ""),
        ("FFP10005", "DAC-BKK", "B", 21, "Pending", "Member number added after check-in"),
        ("FFP10011", "DAC-SIN", "J", 3, "Pending", "Codeshare segment"),
        ("FFP10012", "DAC-CGP", "N", 2, "Pending", ""),
        ("FFP10002", "DAC-JED", "C", 40, "Approved", ""),
        ("FFP10007", "DAC-MCT", "Y", 33, "Approved", ""),
        ("FFP10004", "DAC-CAN", "D", 52, "Approved", ""),
        ("FFP10006", "DAC-ZYL", "T", 28, "Rejected", "Flight older than 6 months at submission"),
        ("FFP10009", "DAC-DOH", "Q", 47, "Rejected", "Award ticket (FFP class Q) — not eligible for accrual"),
        ("FFP10010", "DAC-CCU", "K", 61, "Approved", ""),
    ]
    claims = []
    for i, (member, route, rbd, ago, status, note) in enumerate(claim_rows):
        m = next(x for x in members if x["id"] == member)
        flight = f"BS{between(101, 399)}"
        flown = days_from_today(-ago - between(5, 40))
        ticket = f"779-24{between(10000000, 99999999)}"
        claims.append({
            "id": f"CLM-{24031 + i}", "member": member, "route": route, "rbd": rbd, "flight": flight, "flown": flown, "ticket": ticket,
            "submitted": days_from_today(-ago), "status": status, "note": note,
            "miles": compute_miles(route, rbd, m["tier"], rbds, bonus)["total"],
            "decidedBy": None if status == "Pending" else pick(["ADM003", "ADM006"]),
            "decided": None if status == "Pending" else days_from_today(-ago + 2),
            "reason": note if status == "Rejected" else "",
        })

    adj_rows = [
        ("FFP10004", "Credit", 15000, "Service recovery", "Involuntary downgrade on BS201 DAC–DXB", "ADM003", 1, "Pending"),
        ("FFP10009", "Credit", 25000, "Goodwill", "Titanium member — 6-hour delay compensation", "ADM006", 2, "Pending"),
        ("FFP10012", "Debit", 12000, "Fraud recovery", "Reversal of miles earned on refunded ticket", "ADM007", 4, "Pending"),
        ("FFP10002", "Credit", 1500, "Goodwill", "Lounge closed at CGP", "ADM003", 6, "Approved"),
        ("FFP10001", "Credit", 800, "Correction", "Partner accrual missing (Sonali Bank)", "ADM009", 9, "Approved"),
        ("FFP10005", "Debit", 3000, "Correction", "Duplicate accrual BS144", "ADM002", 12, "Approved"),
        ("FFP10007", "Credit", 20000, "Migration", "Miles transferred from legacy account", "ADM005", 18, "Rejected"),
    ]
    adjustments = []
    for i, (member, direction, miles, reason, note, by, ago, status) in enumerate(adj_rows):
        requested = stamp(ago)
        adjustments.append({
            "id": f"ADJ-{1201 + i}", "member": member, "direction": direction, "miles": miles, "reason": reason, "note": note,
            "requestedBy": by, "requested": requested, "status": status,
            "decidedBy": None if status == "Pending" else "ADM002", "decided": None if status == "Pending" else stamp(ago - 1),
        })

    case_subjects = [
        ("Missing miles for BS141", "Missing miles", "Normal"), ("Cannot log in to member portal", "Account access", "High"),
        ("Award ticket not issued after redemption", "Redemption", "Urgent"), ("Why was I downgraded to Silver?", "Tier query", "Normal"),
        ("Change of name after marriage", "Profile change", "Low"), ("Rude staff at check-in counter", "Complaint", "Normal"),
        ("Merge two accounts", "Profile change", "Normal"), ("Miles expired without notice", "Tier query", "High"),
        ("Partner hotel miles not credited", "Missing miles", "Normal"), ("Lounge access refused at DAC", "Complaint", "High"),
        ("Update passport number", "Profile change", "Low"), ("Upgrade voucher not working", "Redemption", "Normal"),
        ("Statement shows wrong balance", "Missing miles", "Normal"), ("Family pooling request", "Profile change", "Low"),
    ]
    statuses = ["Open", "Open", "In progress", "Waiting on member", "In progress", "Resolved", "Open", "In progress", "Resolved", "Open",
                "Resolved", "Waiting on member", "Open", "Resolved"]
    case_ages = [0, 1, 0, 2, 1, 6, 0, 3, 9, 0, 12, 1, 0, 15]
    cases = []
    for i, (subject, category, priority) in enumerate(case_subjects):
        m = members[(i * 5) % len(members)]
        ago = case_ages[i]
        channel = pick(["Email", "Phone", "Web", "Counter"])
        opened, updated = stamp(ago + 1), stamp(ago)
        assignee = None if statuses[i] == "Open" and i % 3 == 0 else pick(["ADM003", "ADM006", "ADM009"])
        thread = [{"by": m["id"], "at": stamp(ago + 1), "text": f"{subject}. Please help — {m['first']} {m['last']}."}]
        if statuses[i] != "Open":
            thread.append({"by": "ADM003", "at": stamp(ago), "text": "Thank you for contacting Skystar. We are looking into this and will update you shortly."})
        cases.append({"id": f"CS-{5012 + i}", "member": m["id"], "subject": subject, "category": category, "priority": priority,
                      "status": statuses[i], "channel": channel, "opened": opened, "updated": updated, "assignee": assignee, "thread": thread})

    households = [
        {"id": "HH-201", "name": "Jones household", "head": "FFP10001", "members": ["FFP10001", "FFP10006"], "created": days_from_today(-210), "status": "Active"},
        {"id": "HH-202", "name": "King household", "head": "FFP10004", "members": ["FFP10004", "FFP10010", "FFP10008"], "created": days_from_today(-400), "status": "Active"},
        {"id": "HH-203", "name": "Quinn household", "head": "FFP10009", "members": ["FFP10009", "FFP10012"], "created": days_from_today(-95), "status": "Active"},
    ]

    billing = []
    for p in partners:
        for i, mo in enumerate(month_keys(6)):
            issued = between(40, 260) * 1000
            if i < 4:
                status = "Paid"
            elif i == 4:
                status = "Overdue" if p["id"] == "PRT003" else "Sent" if p["id"] == "PRT005" else "Paid"
            else:
                status = "Sent" if p["id"] in ("PRT001", "PRT002") else "Draft"
            redeemed = between(10, 90) * 1000 if p["type"] in ("Hotel", "Car") else 0
            billing.append({"id": f"INV-{p['id'][3:]}-{mo.replace('-', '')}", "partner": p["id"], "month": mo, "milesIssued": issued,
                            "milesRedeemed": redeemed, "amount": js_round(issued * p["pricePerMile"]), "status": status})

    fraud_rows = [
        ("FFP10012", "Redemption within 7 days of a large adjustment", 86, "Open", 1, "12,000-mile award redeemed 2 days after a 10,000-mile goodwill credit."),
        ("FFP10010", "Several accounts share one passport", 78, "Investigating", 3, "Passport BCD22334 also linked to a closed account (FFP09877)."),
        ("FFP10006", "Log-in from new country, then redemption", 64, "Open", 2, "Log-in from Vietnam, password reset, then lounge pass redeemed within an hour."),
        ("FFP10011", "Claims velocity", 58, "Open", 5, "5 missing-miles claims in 30 days (programme average 0.2)."),
        ("FFP10003", "Award issued to a non-family third party", 41, "Cleared", 14, "Beneficiary confirmed as colleague; within policy."),
        ("FFP10008", "Partner accrual spike", 52, "Investigating", 8, "Grameenphone accrual 9× the 6-month average."),
        ("FFP10005", "Miles transfer to a newly created account", 92, "Confirmed", 30, "Account takeover confirmed; miles restored, account locked."),
    ]
    fraud = [{"id": f"FR-{3301 + i}", "raised": stamp(ago), "owner": None if status == "Open" else "ADM007", "member": member, "rule": rule,
              "score": score, "status": status, "ago": ago, "detail": detail}
             for i, (member, rule, score, status, ago, detail) in enumerate(fraud_rows)]

    job_rows = [
        ("Post flown segments", "Every 15 minutes", 1842, 38), ("Tier review (qualification)", "Daily 01:00", 12, 214),
        ("Miles expiry run", "Monthly, 1st at 02:00", 37, 96), ("Expiry warning e-mails", "Daily 08:00", 6, 22),
        ("Monthly statements", "Monthly, 3rd at 04:00", 12, 640), ("Partner accrual import", "Daily 03:30", 318, 75),
        ("Partner invoice generation", "Monthly, 1st at 05:00", 5, 41), ("Fraud rules scan", "Hourly", 2210, 12),
    ]
    jobs = [{"id": f"JOB-{i + 1}", "name": name, "schedule": sched, "records": recs, "dur": dur, "lastRun": stamp(20 if i in (2, 4, 6) else 0),
             "lastStatus": "Failed" if i == 5 else "Succeeded", "error": "Grameenphone SFTP: connection timed out after 30 s" if i == 5 else "",
             "enabled": True, "running": False}
            for i, (name, sched, recs, dur) in enumerate(job_rows)]

    tpl_rows = [
        ("Welcome to Skystar", "Email", "Enrolment", 61, 72), ("Welcome SMS", "SMS", "Enrolment", 61, None),
        ("You have reached a new tier", "Email", "Tier upgrade", 9, 81), ("Tier retention reminder", "Email", "Tier review in 60 days", 24, 54),
        ("Miles expire in 30 days", "Email", "Miles expiry warning", 37, 63), ("Miles expire in 7 days", "SMS", "Miles expiry warning", 18, None),
        ("Monthly statement", "Email", "Monthly statement", 412, 47), ("Redemption confirmation", "Email", "Award issued", 96, 88),
        ("Missing miles claim received", "Email", "Claim submitted", 22, 70), ("Password reset", "Email", "Account security", 44, 91),
        ("Birthday bonus", "Push", "Member birthday", 33, 39),
    ]
    templates = [{"id": f"TPL-{101 + i}", "name": name, "channel": ch, "trigger": trig, "sent30": sent, "openRate": open_,
                  "status": "Draft" if i == 10 else "Live", "subject": name,
                  "body": f"Dear {{{{first_name}}}},\n\n{name}.\n\nYour balance: {{{{miles_balance}}}} miles. Tier: {{{{tier}}}}.\n\nSkystar — US-Bangla Airlines"}
                 for i, (name, ch, trig, sent, open_) in enumerate(tpl_rows)]

    roles = {
        "Super admin": [3, 3, 3, 3, 3, 3, 3, 3, 3],
        "Programme manager": [2, 3, 3, 2, 2, 2, 1, 1, 0],
        "Service agent": [2, 2, 2, 1, 0, 1, 0, 0, 0],
        "Finance": [1, 1, 3, 1, 3, 0, 1, 1, 0],
        "Fraud analyst": [2, 1, 1, 1, 0, 0, 3, 1, 0],
        "Read only": [1, 1, 1, 1, 1, 1, 0, 1, 0],
    }
    admins = [{"id": aid, "name": name, "role": role, "email": name.lower().replace(" ", ".") + "@skystar.example",
               "status": "Disabled" if i == 7 else "Active", "mfa": i != 8, "lastLogin": stamp(70 if i == 7 else i % 4)}
              for i, (aid, name, role) in enumerate(ADMINS)]

    # Older audit entries from the original screens, newest first.
    audit = sorted(ref["legacyAudit"], key=lambda a: a["timestamp"], reverse=True)

    return {
        "members": members, "rbds": rbds, "tx": tx, "claims": claims, "adjustments": adjustments, "cases": cases, "households": households,
        "billing": billing, "fraud": fraud, "jobs": jobs, "templates": templates, "admins": admins, "audit": audit,
        "levels": levels, "awards": ref["awards"], "redemptionRules": ref["redemptionRules"], "partners": ref["partners"],
        "campaigns": ref["campaigns"], "emds": ref["emds"],
        "tierChanges": [{"rowId": f"TC-{i + 1}", **r} for i, r in enumerate(ref["tierChanges"])],
        "tierHistory": [{"rowId": f"TH-{i + 1}", **r} for i, r in enumerate(ref["tierHistory"])],
        "_docs": {
            "roles": roles,
            "expiry": {"months": 36, "mode": "Rolling", "graceDays": 30, "warnDays": [90, 30, 7], "exemptTiers": ["Platinum", "Titanium"]},
            "settings": {"programme": "Skystar", "airline": "US-Bangla Airlines", "currency": "BDT", "mileValue": 0.85, "breakage": 18,
                         "autoApproveLimit": 5000, "claimWindowDays": 180, "maxRedemptionsPerDay": 5, "householdMax": 6, "statementDay": 3,
                         "supportEmail": "skystar@usbair.example"},
            "programmeRules": ref["programmeRules"],
        },
    }


def seed() -> None:
    """Replaces the whole database with fresh demo data."""
    with store.write():
        store.clear()
        data = build()
        docs = data.pop("_docs")
        for name, rows in data.items():
            store.load(name, rows)
        for name, value in docs.items():
            store.set_doc(name, value)
        from app.auth import DEMO_PASSWORD, hash_password
        from app.migrations import LATEST

        # Every demo admin signs in with the demo password (one hash, so seeding stays quick).
        h = hash_password(DEMO_PASSWORD)
        store.load("credentials", [{"id": a["id"], "hash": h} for a in data["admins"]])
        store.set_doc("schemaVersion", LATEST)


if __name__ == "__main__":
    seed()
    print(f"Seeded {store.path}")
