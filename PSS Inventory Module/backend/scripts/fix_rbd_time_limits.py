"""Data fix: ticketing time-limit cut-offs that fell outside their own band (RBD audit C6 / C1).

The original seed (app/seed_data/rbd_time_limits.json) gave six bands a "before flight" cut-off at or beyond
the band's end, so a booking made in that band was due for ticketing at once (and swept as lapsed a minute
later). The seed now sets each of those cut-offs one day inside its band (12 hours for the band ending a day
out); this script makes the same change in an existing database.

Only RBDs whose bands are exactly the old seed's are changed; customised ones are listed and left alone (those
that break the new band rules must be corrected in RBDs Setup). It also clears the "CGP → ALL" city pair the
old seed gave template 120 (misread from its name "AUH DAC/CGP-ALL ECO", which means all-economy, not a route), if that's still all its city pairs are. Running it twice
changes nothing the second time.

    .venv\\Scripts\\python.exe scripts/fix_rbd_time_limits.py --dry-run            # show what would change
    .venv\\Scripts\\python.exe scripts/fix_rbd_time_limits.py                      # apply (PSS_DATABASE_URL or ./pss.db)
    .venv\\Scripts\\python.exe scripts/fix_rbd_time_limits.py --database-url sqlite:///C:/copy/pss.db --dry-run
"""

import argparse
import copy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import log
from app.config import get_settings
from app.dates import utc_now
from app.db import make_engine
from app.models import OfferTemplate, Rbd
from app.resources.rbds import CHANNELS, RbdIn, format_duration, validate

DAY = 1440


def _band(f: int, t: int, a: int, b: int) -> dict:
    return {"fromMinutes": f, "toMinutes": t, "afterBookingMinutes": a, "beforeFlightMinutes": b}


#: The bands every seeded RBD had before the fix (furthest from departure first, as stored).
OLD = {
    "backOffice": [_band(1000 * DAY, 300 * DAY, 30 * DAY, 30 * DAY), _band(300 * DAY, 30 * DAY, 30 * DAY, 30 * DAY), _band(30 * DAY, 3 * DAY, 30 * DAY, 30 * DAY), _band(3 * DAY, 0, 15, 0)],
    "frontOffice": [_band(500 * DAY, 100 * DAY, 15 * DAY, 15 * DAY), _band(100 * DAY, 10 * DAY, 10 * DAY, 10 * DAY), _band(10 * DAY, DAY, 120, 120)],
    "extranetAgency": [
        _band(800 * DAY, 200 * DAY, 45 * DAY, 45 * DAY), _band(200 * DAY, 50 * DAY, 30 * DAY, 30 * DAY), _band(50 * DAY, 10 * DAY, 20 * DAY, 20 * DAY),
        _band(10 * DAY, 2 * DAY, 5 * DAY, 5 * DAY), _band(2 * DAY, 0, 30, 0),
    ],
    "gds": [_band(600 * DAY, 150 * DAY, 20 * DAY, 20 * DAY), _band(150 * DAY, 30 * DAY, 15 * DAY, 15 * DAY), _band(30 * DAY, DAY, DAY, DAY)],
}
#: (channel, band index) → the new cut-off: one day inside the band's end (12 hours for the band ending 1 day out).
CUT_OFFS = {
    ("backOffice", 1): 29 * DAY,  # 300 – 30 days: was 30 days
    ("backOffice", 2): 2 * DAY,  # 30 – 3 days: was 30 days
    ("frontOffice", 1): 9 * DAY,  # 100 – 10 days: was 10 days
    ("extranetAgency", 2): 9 * DAY,  # 50 – 10 days: was 20 days
    ("extranetAgency", 3): DAY,  # 10 – 2 days: was 5 days
    ("gds", 2): 12 * 60,  # 30 – 1 day: was 1 day
}
NEW = copy.deepcopy(OLD)
for (_ch, _i), _v in CUT_OFFS.items():
    NEW[_ch][_i]["beforeFlightMinutes"] = _v

OLD_T120_CITY_PAIRS = [{"origin": "CGP", "connection": None, "destination": "ALL", "status": "authorized"}]
USER = "System (data fix)"


def channels(time_limits: dict | None) -> dict:
    """The stored bands per channel, in stored order (missing channels as [])."""
    ch = (time_limits or {}).get("channels") or {}
    return {c: list(ch.get(c) or []) for c in CHANNELS}


def change_text() -> str:
    return "; ".join(
        f"{ch} {format_duration(OLD[ch][i]['fromMinutes'])} – {format_duration(OLD[ch][i]['toMinutes'])} cut-off "
        f"{format_duration(OLD[ch][i]['beforeFlightMinutes'])} → {format_duration(v)}"
        for (ch, i), v in CUT_OFFS.items()
    )


def band_problems(db: Session, r: Rbd) -> dict:
    """Errors the RBDs Setup rules report for this RBD's current bands (only the time-limit ones)."""
    body = RbdIn(code=r.code, name=r.name, level=r.level, broadcast_to_gds=r.broadcast_to_gds, status=r.status, ffp_class=r.ffp_class,
                 max_availability=r.max_availability, combinability=r.combinability, time_limits=r.time_limits or {})
    return {k: v for k, v in validate(db, body, r).items() if k.startswith("timeLimits.")}


def run(db: Session, dry_run: bool) -> int:
    now = utc_now()
    fixed, already, custom = [], [], []
    for r in db.scalars(select(Rbd).order_by(Rbd.code)).all():
        current = channels(r.time_limits)
        if current == OLD:
            fixed.append(r)
            if not dry_run:
                r.time_limits = {"enabled": bool((r.time_limits or {}).get("enabled")), "channels": copy.deepcopy(NEW)}
                r.updated_at, r.updated_by = now, USER
                log(db, "rbd", r.id, f"{r.code} - {r.name}", "update", f"Time limits (data fix): {change_text()}", USER, now)
        elif current == NEW:
            already.append(r)
        else:
            custom.append(r)

    verb = "Would fix" if dry_run else "Fixed"
    print(f"{verb} {len(fixed)} RBD(s) with the old seed's bands: {' '.join(r.code for r in fixed) or '-'}")
    if fixed:
        print(f"  Change: {change_text()}")
    print(f"Already fixed: {len(already)} RBD(s): {' '.join(r.code for r in already) or '-'}")
    print(f"Customised, left alone: {len(custom)} RBD(s){':' if custom else ''}")
    for r in custom:
        problems = band_problems(db, r)
        print(f"  {r.code} - {r.name}: " + ("bands pass the new rules" if not problems else "needs fixing in RBDs Setup:"))
        for k, v in problems.items():
            print(f"      {k}: {v}")

    t = db.get(OfferTemplate, 120)
    if t is not None and (t.restrictions or {}).get("cityPairs") == OLD_T120_CITY_PAIRS:
        print(f"{'Would clear' if dry_run else 'Cleared'} template 120's city pair CGP → ALL (misread from its name: 'ALL ECO' means all-economy, not every route from CGP)")
        if not dry_run:
            t.restrictions = {**t.restrictions, "cityPairs": []}
            t.updated_at, t.updated_by = now, USER
            log(db, "offer-template", t.id, f"{t.id} {t.name}", "update", "Restrictions (data fix): removed city pair CGP → ALL (not an airport)", USER, now)
    else:
        print("Template 120: nothing to change")

    if dry_run:
        db.rollback()
        print("Dry run: nothing was written.")
    else:
        db.commit()
    return 0


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    p.add_argument("--database-url", default=None, help="SQLAlchemy URL (default: PSS_DATABASE_URL, else sqlite:///./pss.db)")
    p.add_argument("--dry-run", action="store_true", help="print what would change without writing")
    a = p.parse_args()
    # Windows consoles may not be UTF-8: arrows and dashes print as "?" rather than failing.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
    url = a.database_url or get_settings().database_url
    print(f"Database: {url}")
    with Session(bind=make_engine(url), autoflush=False) as db:
        return run(db, a.dry_run)


if __name__ == "__main__":
    raise SystemExit(main())
