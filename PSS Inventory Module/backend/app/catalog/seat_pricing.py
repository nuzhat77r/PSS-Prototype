"""Seat-selection pricing rules: which price each seat has, stale references, validation.

A port of frontend/src/utils/seatPricing.ts, with the same messages. Plans are JSON in the API's
shape: {currency, cityPairIds, rules: [{id, deck, target: {kind: SEATS, seats} | {kind: ZONE, zoneId},
price, passengerType, ancillaryId, remarks}]}.
"""

from typing import Any

from app.catalog.seatmap import deck_seat_keys, parse_seat_key, row_ref_key

PASSENGER_TYPES = ("ADT", "CHD", "INF", "HAJ", "MLD")
#: Passenger types that may not sit in an exit row.
NO_EXIT_ROW = ("CHD", "INF")
MAX_PRICE = 1_000_000

Errors = dict[str, str]


def empty_plan() -> dict:
    return {"currency": "BDT", "cityPairIds": [], "rules": []}


def format_money(price: float, currency: str) -> str:
    if price == 0:
        return "Free"
    return f"{currency} {price:,.2f}" if price % 1 else f"{currency} {price:,.0f}"


def _num(v: Any) -> Any:
    if isinstance(v, str):
        try:
            return float(v) if "." in v else int(v)
        except ValueError:
            return v
    return int(v) if isinstance(v, float) and v.is_integer() else v


def normalize_plan(raw: Any) -> dict:
    """As stored: unique city pairs and seats, trimmed remarks, numeric prices (bad values kept for the validator)."""
    raw = raw if isinstance(raw, dict) else {}
    pairs: list = []
    for x in raw.get("cityPairIds") or []:
        v = _num(x)
        if v not in pairs:
            pairs.append(v)
    rules = []
    for r in raw.get("rules") or []:
        if not isinstance(r, dict):
            continue
        t = r.get("target") if isinstance(r.get("target"), dict) else {}
        if t.get("kind") == "SEATS":
            seats: list[str] = []
            for k in t.get("seats") or []:
                if isinstance(k, str) and k not in seats:
                    seats.append(k)
            target = {"kind": "SEATS", "seats": seats}
        else:
            target = {"kind": "ZONE", "zoneId": str(t.get("zoneId") or "")}
        rules.append({
            "id": str(r.get("id") or ""), "deck": r.get("deck") if isinstance(r.get("deck"), int) and not isinstance(r.get("deck"), bool) else 0,
            "target": target, "price": _num(r.get("price")), "passengerType": r.get("passengerType") or "",
            "ancillaryId": _num(r.get("ancillaryId")) if r.get("ancillaryId") not in (None, "") else None,
            "remarks": str(r.get("remarks") or "").strip(),
        })
    return {"currency": raw.get("currency") if isinstance(raw.get("currency"), str) else "", "cityPairIds": pairs, "rules": rules}


def rule_seats(decks: list[dict], r: dict) -> list[str]:
    if r["target"]["kind"] == "SEATS":
        return r["target"]["seats"]
    if not 0 <= r["deck"] < len(decks):
        return []
    zone = next((z for z in decks[r["deck"]]["zones"] if z["id"] == r["target"]["zoneId"]), None)
    return zone["seats"] if zone else []


def effective_prices(decks: list[dict], plan: dict, deck: int, pax: str) -> dict[str, tuple[float, dict]]:
    """Seat → (price, rule) for `pax` on a deck. Precedence, lowest first: zone rules for everyone, zone
    rules for the type, seat rules for everyone, seat rules for the type. Unpriced seats are free."""
    out: dict[str, tuple[float, dict]] = {}
    rules = [r for r in plan["rules"] if r["deck"] == deck and r["passengerType"] in ("", pax)]
    passes = (
        lambda r: r["target"]["kind"] == "ZONE" and r["passengerType"] == "",
        lambda r: r["target"]["kind"] == "ZONE" and r["passengerType"] != "",
        lambda r: r["target"]["kind"] == "SEATS" and r["passengerType"] == "",
        lambda r: r["target"]["kind"] == "SEATS" and r["passengerType"] != "",
    )
    for p in passes:
        for r in filter(p, rules):
            for k in rule_seats(decks, r):
                out[k] = (r["price"], r)
    return out


def plan_issues(decks: list[dict], plan: dict) -> list[str]:
    """References to seats or zones the seat map no longer has. Draft saves allow them; publishing doesn't."""
    issues = []
    for r in plan["rules"]:
        if not 0 <= r["deck"] < len(decks):
            issues.append(f"A rule points at deck {r['deck'] + 1}, which no longer exists")
            continue
        d = decks[r["deck"]]
        money = format_money(r["price"], plan["currency"]) if isinstance(r["price"], int | float) else str(r["price"])
        if r["target"]["kind"] == "ZONE":
            if not any(z["id"] == r["target"]["zoneId"] for z in d["zones"]):
                issues.append(f"A {money} rule points at a zone that was deleted")
            continue
        valid = set(deck_seat_keys(d))
        gone = [k for k in r["target"]["seats"] if k not in valid or d["seatStates"].get(k) in ("removed", "lav")]
        if gone:
            n = len(gone)
            issues.append(f"{n} seat{'' if n == 1 else 's'} priced at {money} no longer exist{'s' if n == 1 else ''} on the seat map")
    return issues


def _price_ok(v: Any) -> bool:
    return isinstance(v, int | float) and not isinstance(v, bool) and 0 <= v <= MAX_PRICE and round(v * 100) == v * 100


def validate_plan(decks: list[dict], plan: dict, currencies: set[str], city_pair_ids: set[int], seat_product_ids: set[int]) -> Errors:
    e: Errors = {}
    if plan["currency"] not in currencies:
        e["currency"] = "Select a currency"
    bad_pairs = [x for x in plan["cityPairIds"] if x not in city_pair_ids]
    if bad_pairs:
        n = len(bad_pairs)
        e["cityPairIds"] = f"{n} selected route{' is' if n == 1 else 's are'} no longer an active city pair"
    ids: set[str] = set()
    seat_owner: set[str] = set()
    zone_owner: set[str] = set()
    for i, r in enumerate(plan["rules"]):
        p = f"rules.{i}"
        if not r["id"] or r["id"] in ids:
            e[f"{p}.id"] = "Duplicate rule id"
        ids.add(r["id"])
        if not _price_ok(r["price"]):
            e[f"{p}.price"] = "Price must be 0 or more, with at most 2 decimals"
        if r["passengerType"] and r["passengerType"] not in PASSENGER_TYPES:
            e[f"{p}.passengerType"] = "Unknown passenger type"
        if len(r["remarks"]) > 120:
            e[f"{p}.remarks"] = "Remarks: at most 120 characters"
        if r["ancillaryId"] is not None and r["ancillaryId"] not in seat_product_ids:
            e[f"{p}.ancillaryId"] = "Pick an active Seat Selection product"
        if r["target"]["kind"] == "SEATS":
            if not r["target"]["seats"]:
                e[f"{p}.target"] = "A rule needs at least one seat"
            for k in r["target"]["seats"]:
                owner = f"{r['deck']}:{r['passengerType']}:{k}"
                if owner in seat_owner:
                    e[f"{p}.target"] = "A seat has two prices for the same passenger type"
                    break
                seat_owner.add(owner)
        else:
            owner = f"{r['deck']}:{r['passengerType']}:{r['target']['zoneId']}"
            if owner in zone_owner:
                e[f"{p}.target"] = "A zone has two prices for the same passenger type"
            zone_owner.add(owner)
        # Children and infants can't be seated in exit rows, so they can't be sold those seats.
        if r["passengerType"] in NO_EXIT_ROW and 0 <= r["deck"] < len(decks):
            exits = {row_ref_key(x) for x in decks[r["deck"]]["exitRows"]}
            in_exit = [k for k in rule_seats(decks, r) if "{}:{}".format(*parse_seat_key(k)[:2]) in exits]
            if in_exit:
                who = "Children" if r["passengerType"] == "CHD" else "Infants"
                e[f"{p}.target"] = f"{who} can’t sit in exit rows ({len(in_exit)} seat{'' if len(in_exit) == 1 else 's'})"
    return e


def coverage(decks: list[dict], plan: dict) -> tuple[int, float | None, float | None]:
    """Seats with a price for some passenger type, and the price range, across decks."""
    prices: list[float] = []
    seats = 0
    for d in range(len(decks)):
        seen: dict[str, float] = {}
        for pax in ("", *PASSENGER_TYPES):
            for k, (price, _) in effective_prices(decks, plan, d, pax).items():
                seen[k] = price
                prices.append(price)
        seats += sum(1 for v in seen.values() if v > 0)
    pos = [x for x in prices if isinstance(x, int | float) and x > 0]
    return seats, (min(pos) if pos else None), (max(pos) if pos else None)


def summary(decks: list[dict], plan: dict) -> str:
    seats, lo, hi = coverage(decks, plan)
    n = len(plan["rules"])
    text = f"{n} rule{'' if n == 1 else 's'}, {seats} priced seats"
    return text + (f", {format_money(lo, plan['currency'])}–{format_money(hi, plan['currency'])}" if lo is not None else "")


def same_plan(a: dict, b: dict | None) -> bool:
    return b is not None and a == {"currency": b["currency"], "cityPairIds": b["cityPairIds"], "rules": b["rules"]}
