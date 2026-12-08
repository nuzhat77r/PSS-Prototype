"""Seat-map rules: row numbering, derived seat counts, pruning stale references and validation.

A port of frontend/src/utils/seatMap.ts (the editor's live checks), with the same messages. Decks are
JSON documents in the API's camelCase shape; a seat is keyed "cabinId:rowIndex:column".
"""

import re
from collections.abc import Iterator
from typing import Any

from app.crud import Conflict

MAX_ROW_NUMBER = 99
MAX_COLUMNS = 12
MAX_CABIN_ROWS = 60
FORMAT_RE = re.compile(r"^[1-9](-[1-9]){0,3}$")
FEATURES = ("VIP", "BASSINET", "WHEELCHAIR")
FACILITIES = ("LAV", "GALLEY", "CLOSET", "DOOR")
SIDES = ("LEFT", "CENTER", "RIGHT")
STATES = ("blocked", "removed", "lav")
COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")

Errors = dict[str, str]


def is_int(v: Any) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def seat_key(cabin_id: str, row: int, col: str) -> str:
    return f"{cabin_id}:{row}:{col}"


def parse_seat_key(key: str) -> tuple[str, int, str]:
    cabin_id, row, col = (key.split(":") + ["", "", ""])[:3]
    return cabin_id, int(row) if row.lstrip("-").isdigit() else -1, col


def parse_format(fmt: str) -> list[int]:
    return [int(x) for x in fmt.split("-")]


def column_count(fmt: str) -> int:
    return sum(parse_format(fmt))


def _rows(c: dict) -> int:
    return c["rows"] if is_int(c["rows"]) and c["rows"] > 0 else 0


def number_rows(deck: dict, has_row13: bool) -> list[dict]:
    """Every row of a deck in order with its printed number (row 13 skipped unless has_row13)."""
    out = []
    n = deck["firstRow"] if is_int(deck["firstRow"]) else 1
    for ci, c in enumerate(deck["cabins"]):
        for r in range(_rows(c)):
            if not has_row13 and n == 13:
                n += 1
            out.append({"cabinId": c["id"], "cabinIndex": ci, "rowIndex": r, "number": n})
            n += 1
    return out


def column_groups(c: dict) -> list[list[str]]:
    groups, i = [], 0
    for size in parse_format(c["seatFormat"]):
        groups.append(c["columns"][i : i + size])
        i += size
    return groups


def is_aisle(c: dict, col: str) -> bool:
    """Next to an aisle: at a seat-block edge that isn't the fuselage wall."""
    groups = column_groups(c)
    gi = next((i for i, g in enumerate(groups) if col in g), -1)
    if gi < 0:
        return False
    g = groups[gi]
    return (g[0] == col and gi > 0) or (g[-1] == col and gi < len(groups) - 1)


def deck_seat_keys(deck: dict) -> Iterator[str]:
    for c in deck["cabins"]:
        for r in range(_rows(c)):
            for col in c["columns"]:
                yield seat_key(c["id"], r, col)


def row_ref_key(r: dict) -> str:
    return f"{r['cabinId']}:{r['rowIndex']}"


def cabin_stats(deck: dict) -> list[dict]:
    exits = {row_ref_key(r) for r in deck["exitRows"]}
    out = []
    for c in deck["cabins"]:
        seats = blocked = exit_seats = 0
        for r in range(_rows(c)):
            for col in c["columns"]:
                s = deck["seatStates"].get(seat_key(c["id"], r, col))
                if s in ("removed", "lav"):
                    continue
                seats += 1
                blocked += s == "blocked"
                exit_seats += f"{c['id']}:{r}" in exits
        out.append({"cabinId": c["id"], "cabinCode": c["cabinCode"], "seats": seats, "blocked": blocked, "sellable": seats - blocked, "exitRowSeats": exit_seats})
    return out


def map_totals(decks: list[dict]) -> tuple[dict[str, int], int]:
    """(physical seats per cabin code, sellable seats) across decks."""
    by_cabin: dict[str, int] = {}
    sellable = 0
    for d in decks:
        for s in cabin_stats(d):
            by_cabin[s["cabinCode"]] = by_cabin.get(s["cabinCode"], 0) + s["seats"]
            sellable += s["sellable"]
    return by_cabin, sellable


# ---------- normalising ----------


def _str(v: Any) -> str:
    return v.strip() if isinstance(v, str) else ""


def _int_or_raw(v: Any) -> Any:
    if isinstance(v, float) and v.is_integer():
        return int(v)
    return v if isinstance(v, int | float | str) and not isinstance(v, bool) else None


def _row_ref(v: Any) -> dict:
    v = v if isinstance(v, dict) else {}
    return {"cabinId": _str(v.get("cabinId")), "rowIndex": _int_or_raw(v.get("rowIndex"))}


def normalize_deck(raw: Any) -> dict:
    """The stored shape of a deck; malformed parts become empty values the validator reports."""
    d = raw if isinstance(raw, dict) else {}
    lst = lambda k: [x for x in d.get(k) or [] if isinstance(x, dict)] if isinstance(d.get(k), list) else []  # noqa: E731
    states = d.get("seatStates") if isinstance(d.get("seatStates"), dict) else {}
    features = d.get("seatFeatures") if isinstance(d.get("seatFeatures"), dict) else {}
    wing = d.get("wing") if isinstance(d.get("wing"), dict) else None
    return {
        "firstRow": _int_or_raw(d.get("firstRow")),
        "cabins": [
            {"id": _str(c.get("id")), "cabinCode": _str(c.get("cabinCode")).upper(), "rows": _int_or_raw(c.get("rows")), "seatFormat": _str(c.get("seatFormat")),
             "columns": [x.strip().upper() if isinstance(x, str) else "" for x in c.get("columns") or []] if isinstance(c.get("columns"), list) else []}
            for c in lst("cabins")
        ],
        "seatStates": {str(k): v for k, v in states.items()},
        "seatFeatures": {str(k): [x for x in v if isinstance(x, str)] for k, v in features.items() if isinstance(v, list)},
        "exitRows": [_row_ref(r) for r in (d.get("exitRows") or []) if isinstance(r, dict)] if isinstance(d.get("exitRows"), list) else [],
        "facilities": [{"id": _str(f.get("id")), "afterCabin": _int_or_raw(f.get("afterCabin")), "kind": f.get("kind"), "side": f.get("side")} for f in lst("facilities")],
        "wing": {"from": _row_ref(wing.get("from")), "to": _row_ref(wing.get("to"))} if wing else None,
        "zones": [
            {"id": _str(z.get("id")), "name": _str(z.get("name")), "color": _str(z.get("color")), "seats": [s for s in z.get("seats") or [] if isinstance(s, str)] if isinstance(z.get("seats"), list) else []}
            for z in lst("zones")
        ],
    }


def prune_deck(deck: dict) -> tuple[dict, int]:
    """Drop references to seats and rows the layout no longer has (after rows were removed, a cabin
    deleted or its format changed). Returns the deck and how many references were dropped."""
    valid = set(deck_seat_keys(deck))
    cabins = {c["id"]: c for c in deck["cabins"]}
    row_ok = lambda r: r["cabinId"] in cabins and is_int(r["rowIndex"]) and 0 <= r["rowIndex"] < _rows(cabins[r["cabinId"]])  # noqa: E731
    dropped = 0
    states = {}
    for k, v in deck["seatStates"].items():
        if k in valid:
            states[k] = v
        else:
            dropped += 1
    features = {}
    for k, v in deck["seatFeatures"].items():
        if not v:
            continue
        if k not in valid or states.get(k) in ("removed", "lav"):
            dropped += 1
        else:
            features[k] = v
    exits = [r for r in deck["exitRows"] if row_ok(r)]
    dropped += len(deck["exitRows"]) - len(exits)
    facilities = [f for f in deck["facilities"] if is_int(f["afterCabin"]) and -1 <= f["afterCabin"] < len(deck["cabins"])]
    dropped += len(deck["facilities"]) - len(facilities)
    wing = deck["wing"] if deck["wing"] and row_ok(deck["wing"]["from"]) and row_ok(deck["wing"]["to"]) else None
    dropped += bool(deck["wing"] and not wing)
    zones = []
    for z in deck["zones"]:
        seats = [k for k in z["seats"] if k in valid and states.get(k) not in ("removed", "lav")]
        dropped += len(z["seats"]) - len(seats)
        if seats:
            zones.append(z | {"seats": seats})
        else:
            dropped += 1
    return deck | {"seatStates": states, "seatFeatures": features, "exitRows": exits, "facilities": facilities, "wing": wing, "zones": zones}, dropped


# ---------- validation ----------


def registration_mismatch(seats_by_cabin: dict[str, int], aircraft) -> list[str]:
    """Why a tail can't fly this layout; [] when its configured seats match."""
    if not aircraft.cabins:
        total = sum(seats_by_cabin.values())
        return [] if total == aircraft.total_seats else [f"{aircraft.total_seats} seats configured, layout has {total}"]
    configured = {c["cabinCode"]: c["seats"] for c in aircraft.cabins}
    codes = sorted(set(configured) | set(seats_by_cabin))
    return [f"{c}: {configured.get(c, 0)} configured, layout has {seats_by_cabin.get(c, 0)}" for c in codes if configured.get(c, 0) != seats_by_cabin.get(c, 0)]


def _deck_errors(d: dict, p: str, has_row13: bool, active_cabins: set[str], e: Errors, last_row: int) -> int:
    """Checks one deck; returns the last printed row number (for the next deck)."""
    if not is_int(d["firstRow"]) or not 1 <= d["firstRow"] <= MAX_ROW_NUMBER:
        e[f"{p}.firstRow"] = f"First row: 1–{MAX_ROW_NUMBER}"
    elif d["firstRow"] <= last_row:
        e[f"{p}.firstRow"] = f"Upper-deck rows must start after {last_row}, the main deck’s last row"
    ids: set[str] = set()
    for ci, c in enumerate(d["cabins"]):
        cp = f"{p}.cabins.{ci}"
        if not c["id"] or c["id"] in ids:
            e[f"{cp}.id"] = "Duplicate cabin id"
        ids.add(c["id"])
        if c["cabinCode"] not in active_cabins:
            e[f"{cp}.cabinCode"] = f"{c['cabinCode'] or 'Cabin'} isn’t an active Aircraft Cabin"
        if not is_int(c["rows"]) or not 1 <= c["rows"] <= MAX_CABIN_ROWS:
            e[f"{cp}.rows"] = "Rows: 1–60"
        if not FORMAT_RE.match(c["seatFormat"]):
            e[f"{cp}.seatFormat"] = "Seat format like 3-3 or 2-4-2 (1–4 blocks of 1–9 seats)"
        elif column_count(c["seatFormat"]) > MAX_COLUMNS:
            e[f"{cp}.seatFormat"] = f"At most {MAX_COLUMNS} seats across"
        elif len(c["columns"]) != column_count(c["seatFormat"]):
            e[f"{cp}.columns"] = f"{column_count(c['seatFormat'])} column letters needed for {c['seatFormat']}"
        elif any(not re.fullmatch(r"[A-Z]", x) for x in c["columns"]) or len(set(c["columns"])) != len(c["columns"]):
            e[f"{cp}.columns"] = "Column letters must be unique single letters A–Z"
    rows = number_rows(d, has_row13)
    if rows and rows[-1]["number"] > MAX_ROW_NUMBER:
        e[f"{p}.cabins"] = f"Rows would run past {MAX_ROW_NUMBER}"
    first = d["firstRow"] if is_int(d["firstRow"]) else 1
    new_last = rows[-1]["number"] if rows else max(last_row, first - 1)
    if any(k.startswith(f"{p}.cabins") for k in e):
        return new_last  # positions below depend on a valid layout

    cabins = {c["id"]: c for c in d["cabins"]}
    valid = set(deck_seat_keys(d))
    bad = [k for k in d["seatStates"] if k not in valid]
    if bad:
        e[f"{p}.seatStates"] = f"{len(bad)} seat settings point at seats that don’t exist"
    if any(s not in STATES for s in d["seatStates"].values()):
        e[f"{p}.seatStates"] = "Unknown seat state"
    # A lavatory takes a whole seat block in its row.
    for c in d["cabins"]:
        for r in range(c["rows"]):
            for g in column_groups(c):
                lav = sum(1 for col in g if d["seatStates"].get(seat_key(c["id"], r, col)) == "lav")
                if lav and lav != len(g):
                    e[f"{p}.seatStates"] = f"A lavatory must fill the whole seat block ({''.join(g)}) in its row"

    for k, feats in d["seatFeatures"].items():
        if k not in valid:
            e[f"{p}.seatFeatures"] = "Seat features point at seats that don’t exist"
            break
        s = d["seatStates"].get(k)
        cabin_id, row, col = parse_seat_key(k)
        c = cabins[cabin_id]
        if s in ("removed", "lav"):
            e[f"{p}.seatFeatures"] = "Removed seats and lavatories can’t have seat features"
        elif any(f not in FEATURES for f in feats):
            e[f"{p}.seatFeatures"] = "Unknown seat feature"
        elif "BASSINET" in feats and row != 0:
            e[f"{p}.seatFeatures"] = f"Bassinets go in the first row of a cabin ({c['cabinCode']})"
        elif "WHEELCHAIR" in feats and not is_aisle(c, col):
            e[f"{p}.seatFeatures"] = "Wheelchair-accessible seats must be aisle seats"

    row_ok = lambda r: r["cabinId"] in cabins and is_int(r["rowIndex"]) and 0 <= r["rowIndex"] < cabins[r["cabinId"]]["rows"]  # noqa: E731
    if any(not row_ok(r) for r in d["exitRows"]):
        e[f"{p}.exitRows"] = "An exit row points at a row that doesn’t exist"
    elif len({row_ref_key(r) for r in d["exitRows"]}) != len(d["exitRows"]):
        e[f"{p}.exitRows"] = "Each exit row once"

    if d["wing"]:
        order = {f"{r['cabinId']}:{r['rowIndex']}": i for i, r in enumerate(rows)}
        if not row_ok(d["wing"]["from"]) or not row_ok(d["wing"]["to"]):
            e[f"{p}.wing"] = "The wing points at rows that don’t exist"
        elif order[row_ref_key(d["wing"]["from"])] > order[row_ref_key(d["wing"]["to"])]:
            e[f"{p}.wing"] = "The wing’s first row must come before its last"

    slots: set[str] = set()
    for f in d["facilities"]:
        if not is_int(f["afterCabin"]) or not -1 <= f["afterCabin"] < len(d["cabins"]):
            e[f"{p}.facilities"] = "A facility is placed outside the cabins"
        elif f["kind"] not in FACILITIES or f["side"] not in SIDES:
            e[f"{p}.facilities"] = "Unknown facility type or side"
        elif f"{f['afterCabin']}:{f['side']}" in slots:
            e[f"{p}.facilities"] = "Two facilities in the same place"
        slots.add(f"{f['afterCabin']}:{f['side']}")

    names: set[str] = set()
    zoned: set[str] = set()
    for z in d["zones"]:
        zn = z["name"].lower()
        if not zn or len(zn) > 30:
            e[f"{p}.zones"] = "Zone names: 1–30 characters"
        elif zn in names:
            e[f"{p}.zones"] = f"Two zones are called “{z['name']}”"
        elif not COLOR_RE.match(z["color"]):
            e[f"{p}.zones"] = f"Zone “{z['name']}” needs a colour"
        elif not z["seats"]:
            e[f"{p}.zones"] = f"Zone “{z['name']}” has no seats"
        elif any(k not in valid or d["seatStates"].get(k) in ("removed", "lav") for k in z["seats"]):
            e[f"{p}.zones"] = f"Zone “{z['name']}” includes a seat that doesn’t exist"
        elif any(k in zoned for k in z["seats"]):
            e[f"{p}.zones"] = f"A seat can be in only one zone (“{z['name']}” overlaps another)"
        names.add(zn)
        zoned.update(z["seats"])
    return new_last


def validate_seat_map(m: dict, active_cabins: set[str], models: set[str], aircraft: dict, others: list) -> Errors:
    """Field errors keyed like `decks.0.cabins.1.seatFormat`. `m` is normalised (snake_case top level,
    camelCase decks); `aircraft` maps registration → Aircraft; `others` are the other seat maps."""
    e: Errors = {}
    name = m["name"]
    if not 3 <= len(name) <= 60:
        e["name"] = "Name must be 3–60 characters"
    elif any(o.name.lower() == name.lower() for o in others):
        e["name"] = Conflict(f"“{name}” already exists")
    if m["aircraft_code"] not in models:
        e["aircraftCode"] = "Select an aircraft model"
    decks = m["decks"]
    if not 1 <= len(decks) <= 2:
        e["decks"] = "A seat map has one or two decks"
        return e
    last = 0
    for di, d in enumerate(decks):
        last = _deck_errors(d, f"decks.{di}", m["has_row13"], active_cabins, e, last)

    # Assigned tails must be this model, free, and configured with exactly these seats.
    regs = m["registrations"]
    if len(set(regs)) != len(regs):
        e["registrations"] = "Each tail once"
    elif not e:
        by_cabin, _ = map_totals(decks)
        for reg in regs:
            a = aircraft.get(reg)
            owner = next((o for o in others if reg in o.registrations), None)
            if a is None:
                e["registrations"] = f"{reg} isn’t in Aircraft Configuration"
            elif a.aircraft_code != m["aircraft_code"]:
                e["registrations"] = f"{reg} is model {a.aircraft_code}, not {m['aircraft_code']}"
            elif owner is not None:
                e["registrations"] = f"{reg} already flies “{owner.name}”"
            elif mismatch := registration_mismatch(by_cabin, a):
                e["registrations"] = f"{reg} doesn’t match this layout: {'; '.join(mismatch)}"
            if "registrations" in e:
                break
    return e


def cabins_text(seats_by_cabin: dict[str, int]) -> str:
    return " ".join(f"{c}{n}" for c, n in seats_by_cabin.items()) or "no seats"
