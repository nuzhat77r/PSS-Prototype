"""Database upgrades, run in order on start (like Alembic for the other modules' databases).

The data version is kept in the `schemaVersion` document. A database without it is version 1 (the first release).
To change stored data: add a function, append it to STEPS; LATEST follows.
"""

from __future__ import annotations

import logging

from app.store import store

log = logging.getLogger("ffp")


def v2_sign_in() -> None:
    """Sign-in: every existing admin gets the demo password."""
    from app.auth import DEMO_PASSWORD, hash_password

    h = hash_password(DEMO_PASSWORD)
    for a in store.rows("admins"):
        if store.get("credentials", a["id"]) is None:
            store.put("credentials", {"id": a["id"], "hash": h})


def v3_inventory_rbds() -> None:
    """Booking classes aligned with Inventory's RBDs: adds A E G N P R W X Z, and O earns as a saver fare while P, Q (FFP award) and L (staff ID) earn nothing."""
    from app.seed import RBD_SEED

    have = {r["rbd"]: r for r in store.rows("rbds")}
    for rbd, cabin, family, earn, qualify, minimum in RBD_SEED:
        old = have.get(rbd)
        if old is None:
            store.put("rbds", {"rbd": rbd, "cabin": cabin, "family": family, "earn": earn, "qualify": qualify, "min": minimum}, front=False)
        elif rbd in ("O", "P", "Q", "L") or old.get("family") != family:
            # Letters whose meaning differs in Inventory follow Inventory; other rates an admin set are kept.
            patch = {"cabin": cabin, "family": family}
            if rbd in ("O", "P", "Q", "L"):
                patch |= {"earn": earn, "qualify": qualify, "min": minimum}
            store.put("rbds", {**old, **patch})


#: STEPS[i] upgrades version i + 1 to i + 2.
STEPS = [v2_sign_in, v3_inventory_rbds]
LATEST = len(STEPS) + 1


def migrate() -> None:
    with store.write():
        version = store.doc("schemaVersion") or 1
        for i in range(version - 1, len(STEPS)):
            log.warning("FFP database: upgrading to version %d (%s)", i + 2, STEPS[i].__doc__.strip().splitlines()[0])
            STEPS[i]()
        if version != LATEST:
            store.set_doc("schemaVersion", LATEST)
