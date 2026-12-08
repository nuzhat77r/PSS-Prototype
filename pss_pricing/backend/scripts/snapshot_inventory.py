"""Write app/seed_data/inventory_snapshot.json from the Inventory module's SQLite database, opened READ ONLY.

    python scripts/snapshot_inventory.py [path/to/pss.db]

The snapshot holds the reference data Pricing reads from Inventory (airports, city pairs, RBDs, ancillary and
SSR codes), in the same camelCase shape the Inventory API returns. It is used by the seed (fare classes for the
RBD letters Inventory has, fares for its city pairs) and as the offline fallback when the Inventory API is down.
Nothing is ever written to the Inventory database.
"""

import json
import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
DEFAULT_DB = HERE.parent.parent / "PSS Inventory Module" / "backend" / "pss.db"
OUT = HERE / "app" / "seed_data" / "inventory_snapshot.json"


def main(db_path: Path) -> None:
    con = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    airports = [
        {
            "iataCode": r["iata_code"], "name": r["name"], "city": r["city"], "country": r["country"], "countryCode": r["country_code"],
            "currency": r["currency"], "status": r["status"], "latitude": r["latitude"], "longitude": r["longitude"],
            "gmtOffsetHours": r["gmt_offset_hours"], "summerTimeHours": r["summer_time_hours"], "summerStart": r["summer_start"], "summerEnd": r["summer_end"],
        }
        for r in con.execute("select * from airports order by iata_code")
    ]
    city_pairs = [
        {
            "origin": r["origin"], "connection": r["connection"], "destination": r["destination"], "market": r["market"],
            "distanceKm": r["distance_km"], "distanceMiles": r["distance_miles"], "mpm": r["mpm"], "tpm": r["tpm"], "status": r["status"],
        }
        for r in con.execute("select * from city_pairs order by id")
    ]
    rbds = [
        {"code": r["code"], "name": r["name"], "level": r["level"], "status": r["status"], "broadcastToGds": bool(r["broadcast_to_gds"]), "timeLimits": json.loads(r["time_limits"] or "{}")}
        for r in con.execute("select * from rbds order by code")
    ]
    ancillaries = [{"code": r["code"], "name": r["name"], "status": r["status"]} for r in con.execute("select code, name, status from ancillaries order by code")]
    ssr_codes = [{"code": r["code"], "description": r["description"]} for r in con.execute("select code, description from ssr_codes order by code")]
    con.close()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"airports": airports, "cityPairs": city_pairs, "rbds": rbds, "ancillaries": ancillaries, "ssrCodes": ssr_codes}, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {OUT}: {len(airports)} airports, {len(city_pairs)} city pairs, {len(rbds)} RBDs, {len(ancillaries)} ancillaries, {len(ssr_codes)} SSR codes")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DB)
