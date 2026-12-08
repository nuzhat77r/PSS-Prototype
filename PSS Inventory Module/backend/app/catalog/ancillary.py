"""Ancillary catalogue rules: kind-specific attributes, product and category validation.

A port of frontend/src/utils/ancillary.ts and the category checks in the frontend mock, with the same
messages. Format checks always run; completeness checks (price, required attributes, cut-off) only
for active products, so drafts may be incomplete.
"""

import re
from typing import Any

from app.crud import Conflict

CURRENCIES = ("BDT", "USD", "AED", "SAR", "KWD", "QAR", "THB", "MYR", "INR", "PKR", "GBP", "TRY")
PASSENGER_TYPES = ("ADT", "CHD", "INF", "HAJ", "MLD")
LOYALTY_TIERS = ("Silver", "Gold", "Platinum", "Titanium")
MAX_TAGS = 12
CODE_RE = re.compile(r"^[A-Z0-9][A-Z0-9-]{1,19}$")
URL_RE = re.compile(r"^(https?://\S+|data:image/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+)$")
CATEGORY_CODE_RE = re.compile(r"^[a-z][a-z0-9-]{1,23}$")
ICON_RE = re.compile(r"^fa-[a-z0-9-]+$")
SUBCATEGORY_RE = re.compile(r"^[A-Z0-9]{2,12}$")

Errors = dict[str, str]


def _f(key: str, label: str, type_: str, *, required: bool = False, options: tuple = (), lo: int | None = None, hi: int | None = None) -> dict:
    return {"key": key, "label": label, "type": type_, "required": required, "options": options, "min": lo, "max": hi}


#: Attributes per kind (option values only; labels live in the frontend).
KIND_FIELDS: dict[str, list[dict]] = {
    "baggage": [
        _f("weightKg", "Weight", "int", required=True, lo=1, hi=50),
        _f("maxPieces", "Max pieces per passenger", "int", lo=1, hi=5),
        _f("routeType", "Route type", "select", options=("ALL", "DOMESTIC", "INTERNATIONAL")),
    ],
    "meal": [
        _f("mealType", "Meal type", "select", required=True, options=("HOT", "COLD", "SNACK", "BEVERAGE")),
        _f("allergens", "Allergens", "text"),
        _f("calories", "Calories", "int", lo=0, hi=3000),
    ],
    "retail": [_f("deliveryType", "Delivery", "select", required=True, options=("ONBOARD", "PRE_ORDER", "COUNTER"))],
    "priority": [
        _f("serviceType", "Service type", "select", required=True, options=("CHECK_IN", "BOARDING", "FAST_TRACK_IMMIGRATION", "FAST_TRACK_SECURITY", "BUNDLE")),
        _f("airports", "Airports (empty = all)", "airports"),
    ],
    "wifi": [
        _f("wifiDuration", "Duration", "select", required=True, options=("ONE_HOUR", "THREE_HOURS", "FULL_FLIGHT")),
        _f("dataLimit", "Data limit", "text"),
        _f("speedTier", "Speed tier", "select", options=("BASIC", "STANDARD", "PREMIUM")),
    ],
    "lounge": [
        _f("loungeClass", "Lounge class", "select", required=True, options=("ECONOMY", "BUSINESS", "FIRST", "VIP")),
        _f("accessDuration", "Access", "select", options=("THREE_HOURS", "UNTIL_DEPARTURE", "FULL_DAY")),
    ],
    "insurance": [
        _f("coverageType", "Coverage", "select", required=True, options=("BASIC", "STANDARD", "COMPREHENSIVE", "PREMIUM")),
        _f("coverageScope", "Scope", "select", options=("DOMESTIC", "REGIONAL", "WORLDWIDE")),
    ],
    "seat": [_f("seatType", "Seat type", "select", options=("EXTRA_LEGROOM", "QUIET_ZONE", "WINDOW", "AISLE", "FRONT", "PREFERRED"))],
    "generic": [],
}

#: Label and whether active products need a booking cut-off.
KIND_META = {
    "seat": ("Seat selection", False), "baggage": ("Baggage", True), "meal": ("Meals", True), "retail": ("Retail / gifts", True),
    "priority": ("Priority services", True), "wifi": ("Wi-Fi", False), "lounge": ("Lounge", False), "insurance": ("Insurance", False), "generic": ("Other", False),
}


def is_int(v: Any) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def is_money(v: Any, hi: float) -> bool:
    return isinstance(v, int | float) and not isinstance(v, bool) and 0 <= v <= hi and round(v * 100) == v * 100


def pick_attributes(kind: str, attrs: Any) -> dict:
    """Only the attribute keys that belong to `kind`, blanks as None / ''."""
    attrs = attrs if isinstance(attrs, dict) else {}
    out: dict[str, Any] = {}
    for f in KIND_FIELDS.get(kind, []):
        v = attrs.get(f["key"])
        if f["type"] == "int":
            out[f["key"]] = None if v in ("", None) else (int(v) if isinstance(v, float) and v.is_integer() else v)
        elif f["type"] == "airports":
            codes: list[str] = []
            for c in v if isinstance(v, list) else []:
                c = str(c).strip().upper()
                if c and c not in codes:
                    codes.append(c)
            out[f["key"]] = codes
        elif f["type"] == "text":
            out[f["key"]] = v.strip() if isinstance(v, str) else ""
        else:
            out[f["key"]] = "" if v is None else v
    return out


def validate_ancillary(i: dict, category, others: list, airports: set[str], city_pair_ids: set[int]) -> Errors:
    """`i` is a normalised product (snake_case); `others` are the other products."""
    e: Errors = {}
    complete = i["status"] == "active"
    if category is None:
        e["categoryId"] = "Select a category"
    elif complete and category.status != "active":
        e["categoryId"] = f"{category.name} is inactive, so products in it can only be drafts"

    name = i["name"]
    if not 2 <= len(name) <= 80:
        e["name"] = "Name must be 2–80 characters"
    elif any(o.category_id == i["category_id"] and o.name.strip().lower() == name.lower() for o in others):
        e["name"] = f"“{name}” already exists in this category"

    if not CODE_RE.match(i["code"]):
        e["code"] = "Code: 2–20 capital letters, digits or hyphens, starting with a letter or digit"
    elif any(o.code == i["code"] for o in others):
        e["code"] = Conflict(f"{i['code']} is already used by another product")

    if len(i["description"]) > 500:
        e["description"] = "Keep the description under 500 characters"
    if len(i["tags"]) > MAX_TAGS:
        e["tags"] = f"At most {MAX_TAGS} tags"
    elif any(not t or len(t) > 24 for t in i["tags"]):
        e["tags"] = "Tags must be 1–24 characters"
    if i["image_url"] and not URL_RE.match(i["image_url"]):
        e["imageUrl"] = "Image must be an http(s) URL or an uploaded PNG/JPEG/WebP"

    if i["price"] is not None and not is_money(i["price"], 10_000_000):
        e["price"] = "Price must be 0 or more, with at most 2 decimals"
    elif complete and i["price"] is None:
        e["price"] = "Set a price before activating"
    if i["currency"] not in CURRENCIES:
        e["currency"] = "Select a currency"

    if category is not None:
        subs = [s["code"] for s in category.subcategories]
        if i["subcategory"] and i["subcategory"] not in subs:
            e["subcategory"] = f"Not a subcategory of {category.name}"
        elif complete and subs and not i["subcategory"]:
            e["subcategory"] = "Select a subcategory"
        if not subs and i["subcategory"]:
            e["subcategory"] = f"{category.name} has no subcategories"
        for f in KIND_FIELDS.get(category.kind, []):
            v = i["attributes"].get(f["key"])
            key = f"attributes.{f['key']}"
            if v is None or v == "" or (isinstance(v, list) and not v):
                if complete and f["required"]:
                    e[key] = f"{f['label']} is required"
                continue
            lo, hi = f["min"] if f["min"] is not None else 0, f["max"]
            if f["type"] == "int" and (not is_int(v) or v < lo or (hi is not None and v > hi)):
                e[key] = f"{f['label']}: whole number {lo}–{hi}"
            elif f["type"] == "select" and v not in f["options"]:
                e[key] = f"Select a {f['label'].lower()}"
            elif f["type"] == "text" and len(v) > 80:
                e[key] = f"{f['label']}: at most 80 characters"
            elif f["type"] == "airports" and (unknown := [c for c in v if c not in airports]):
                e[key] = f"Not active Operating Airports: {', '.join(unknown)}"
        cutoff = i["booking_cutoff_hours"]
        if cutoff is not None and (not is_int(cutoff) or not 1 <= cutoff <= 720):
            e["bookingCutoffHours"] = "Whole hours, 1–720"
        elif complete and KIND_META[category.kind][1] and cutoff is None:
            e["bookingCutoffHours"] = "Set how many hours before departure it can still be booked"

    unknown_pairs = [x for x in i["applicability"]["cityPairIds"] if x not in city_pair_ids]
    if unknown_pairs:
        n = len(unknown_pairs)
        e["applicability.cityPairIds"] = f"{n} selected route{'s are' if n > 1 else ' is'} no longer an active city pair"
    if i["applicability"]["passengerType"] and i["applicability"]["passengerType"] not in PASSENGER_TYPES:
        e["applicability.passengerType"] = "Select a passenger type"

    tier, pct = i["tier_discount"]["tier"], i["tier_discount"]["pct"]
    if tier and tier not in LOYALTY_TIERS:
        e["tierDiscount.tier"] = "Select a tier"
    elif tier and pct is None:
        e["tierDiscount.pct"] = "Enter the discount for this tier"
    elif not tier and pct is not None:
        e["tierDiscount.tier"] = "Pick the tier the discount is for"
    elif pct is not None and (not is_int(pct) or not 1 <= pct <= 100):
        e["tierDiscount.pct"] = "Whole percentage, 1–100"
    return e


def validate_category(i: dict, others: list) -> Errors:
    e: Errors = {}
    if not CATEGORY_CODE_RE.match(i["code"]):
        e["code"] = "Code: 2–24 lowercase letters, digits or hyphens"
    elif any(o.code == i["code"] for o in others):
        e["code"] = Conflict(f"A category with code “{i['code']}” already exists")
    if not 2 <= len(i["name"]) <= 40:
        e["name"] = "Name must be 2–40 characters"
    elif any(o.name.lower() == i["name"].lower() for o in others):
        e["name"] = Conflict(f"“{i['name']}” already exists")
    if not ICON_RE.match(i["icon"]):
        e["icon"] = "Use a Font Awesome icon name, e.g. fa-couch"
    if i["kind"] not in KIND_META:
        e["kind"] = "Select what kind of products this category holds"
    if len(i["group_label"]) > 40:
        e["groupLabel"] = "At most 40 characters"
    if len(i["description"]) > 200:
        e["description"] = "At most 200 characters"
    subs = i["subcategories"]
    codes = [s["code"] for s in subs]
    if any(not SUBCATEGORY_RE.match(s["code"]) for s in subs):
        e["subcategories"] = "Subcategory codes: 2–12 capital letters or digits"
    elif any(not s["label"] or len(s["label"]) > 40 for s in subs):
        e["subcategories"] = "Every subcategory needs a label (at most 40 characters)"
    elif len(set(codes)) != len(codes):
        e["subcategories"] = "Subcategory codes must be unique"
    if not is_int(i["sort_order"]) or not 0 <= i["sort_order"] <= 999:
        e["sortOrder"] = "Order: whole number 0–999"
    if i["status"] not in ("active", "inactive"):
        e["status"] = "Status is required"
    return e


def format_price(price: Any, currency: str) -> str:
    if price is None:
        return "No price"
    if price == 0:
        return "Free"
    return f"{currency} {price:,.2f}" if price % 1 else f"{currency} {price:,.0f}"
