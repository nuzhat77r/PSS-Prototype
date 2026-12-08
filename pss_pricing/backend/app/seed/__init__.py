"""Demo master data, idempotent: every row is inserted only when its natural key is missing, so re-running adds
what is new and never duplicates or overwrites.

    python -m app.seed

RBD letters and city pairs come from app/seed_data/inventory_snapshot.json (made read-only from Inventory's pss.db
by scripts/snapshot_inventory.py). Deliberately left unfiled, so the DUMMY_V1 fallback is exercised:
RBDs L, P, Q (no fare class) and routes DAC-RJH, DAC-BZL, DAC-DOH, CGP-JSR, CGP-CXB, CGP-AUH, DAC-AUH (no fares).
"""

from datetime import UTC, date, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.history import log
from app.inventory import load_snapshot
from app.models import (
    AddOn, AncillaryPrice, CurrencyRestriction, ExchangeRate, ExchangeRateHistory, Fare, FareClass, FareSeason, OtherService, PassengerType, Penalty, PenaltyWaiver,
    PosCurrency, PromoCode, Rule, SeatMapPrice, Tax, TaxSector, TimeLimitTemplate, TourCode, WebClass,
)

USER = "seed"
RATE_FROM = datetime(2020, 1, 1, tzinfo=UTC)

CURRENCIES = [  # code, name, BDT per unit, decimals
    ("BDT", "Bangladeshi Taka", "1", 0), ("USD", "US Dollar", "122.00", 2), ("EUR", "Euro", "132.50", 2), ("GBP", "Pound Sterling", "155.00", 2),
    ("INR", "Indian Rupee", "1.45", 0), ("NPR", "Nepalese Rupee", "0.91", 0), ("QAR", "Qatari Riyal", "33.50", 2), ("AED", "UAE Dirham", "33.20", 2),
    ("SAR", "Saudi Riyal", "32.50", 2), ("OMR", "Omani Rial", "316.90", 2), ("SGD", "Singapore Dollar", "94.50", 2), ("MYR", "Malaysian Ringgit", "28.60", 2),
    ("THB", "Thai Baht", "3.55", 0), ("CNY", "Chinese Yuan", "16.90", 2), ("LKR", "Sri Lankan Rupee", "0.41", 0), ("BHD", "Bahraini Dinar", "323.50", 2),
]
POS = {"BD": ["BDT", "USD"], "IN": ["INR", "USD"], "NP": ["NPR", "USD"], "AE": ["AED", "USD"], "SA": ["SAR", "USD"], "QA": ["QAR", "USD"], "OM": ["OMR", "USD"],
       "MY": ["MYR", "USD"], "SG": ["SGD", "USD"], "TH": ["THB", "USD"], "LK": ["LKR", "USD"], "CN": ["CNY", "USD"], "GB": ["GBP", "USD"], "US": ["USD"], "BH": ["BHD", "USD"]}

PAX = [  # code, designation, type, min, max, %, seats, regroup, active
    ("ADT", "Adult", "PASSENGER", 12, 120, 100, 1, "AD", True), ("CHD", "Child", "CHILD", 2, 11, 75, 1, "CH", True), ("INF", "Infant", "INFANT", 0, 1, 10, 0, "INF", True),
    ("STU", "Student", "STUDENT", 12, 25, 85, 1, "STU", True), ("SNR", "Senior", "SENIOR", 60, 120, 90, 1, "SNR", True), ("MIL", "Military", "MILITARY", 18, 60, 80, 1, "MIL", True),
    ("UMN", "Unaccompanied minor", "CHILD", 5, 11, 100, 1, "CH", False), ("STF", "Airline staff", "PASSENGER", 18, 65, 10, 1, "AD", False),
]
PAX_TRANSLATIONS = [  # code, language, designation, type, min, max, %, seats, regroup (same values as the English rows)
    ("ADT", "Bengali", "প্রাপ্তবয়স্ক", "PASSENGER", 12, 120, 100, 1, "AD"), ("CHD", "Bengali", "শিশু", "CHILD", 2, 11, 75, 1, "CH"),
    ("INF", "Bengali", "নবজাতক", "INFANT", 0, 1, 10, 0, "INF"), ("ADT", "Arabic", "بالغ", "PASSENGER", 12, 120, 100, 1, "AD"),
]

SEASONS = [("S26", "SUMMER 2026", date(2026, 3, 29), date(2026, 10, 24)), ("W26", "WINTER 2026-27", date(2026, 10, 25), date(2027, 3, 27)),
           ("S27", "SUMMER 2027", date(2027, 3, 28), date(2027, 10, 30))]
SEASON_FACTOR = {"S26": Decimal("1.05"), "W26": Decimal("1.00"), "S27": Decimal("1.10")}


def bands(after_far: int, after_mid: int, after_near: int) -> list[dict]:
    """Contiguous bands 1000 d → 30 d → 3 d → departure that pass the Inventory band rules."""
    return [{"fromMinutes": 1440000, "toMinutes": 43200, "afterBookingMinutes": after_far, "beforeFlightMinutes": 20160, "status": "active"},
            {"fromMinutes": 43200, "toMinutes": 4320, "afterBookingMinutes": after_mid, "beforeFlightMinutes": 2880, "status": "active"},
            {"fromMinutes": 4320, "toMinutes": 0, "afterBookingMinutes": after_near, "beforeFlightMinutes": 0, "status": "active"}]


TEMPLATES = {
    "STANDARD": ("Standard ticketing", "Ticket within 3 days far out, 1 day inside 30 days, 2 h inside 3 days",
                 {"backOffice": bands(4320, 1440, 120), "frontOffice": bands(1440, 720, 60), "extranetAgency": bands(4320, 1440, 120), "gds": bands(2880, 1440, 120)}),
    "PROMO": ("Promotional fares", "Ticket within 1 hour (web), 3 hours (other channels)",
              {"backOffice": bands(180, 180, 60), "frontOffice": bands(60, 60, 30), "extranetAgency": bands(180, 180, 60), "gds": bands(180, 180, 60)}),
}

ELIG = {"passengerTypes": [{"ptc": "CHD", "basePercent": 75, "yqyrPercent": 100}, {"ptc": "INF", "basePercent": 10, "yqyrPercent": 0},
                           {"ptc": "STU", "basePercent": 85, "yqyrPercent": 100}, {"ptc": "SNR", "basePercent": 90, "yqyrPercent": 100}]}
COMB = {"combinability": "fully_combinable", "endOnEndAllowed": True, "openJawSameCountry": True, "openJawDifferentCountry": True}
RULES = {
    "FLEX01": ("Flexible", "Changes and refunds with low fees; one stopover allowed", {
        "eligibility": ELIG, "stopover": {"maxStopovers": 1, "charges": [{"amount": 50, "currency": "USD"}]}, "transfer": {"maxTransfers": 2}, "combinations": COMB,
        "ticket_endorsement": {"endorsementText": "Valid on BS only", "rerouting": "allowed"}, "tickets": {"validityDays": 365}}),
    "STD01": ("Standard economy", "Standard rules; one stopover with a charge", {
        "eligibility": ELIG, "stopover": {"maxStopovers": 1, "charges": [{"amount": 75, "currency": "USD"}]}, "combinations": COMB,
        "min_max_stay": {"minStay": [{"duration": 0, "unit": "Days"}], "maxStay": [{"duration": 365, "unit": "Days"}]}, "ticket_endorsement": {"endorsementText": "Non endorsable / Valid on BS only", "rerouting": "with_restrictions"}}),
    "SAVER01": ("Saver, 7-day advance purchase", "Book at least 7 days before departure; no stopover; max stay 180 days", {
        "eligibility": ELIG, "stopover": {"maxStopovers": 0}, "combinations": COMB,
        "sales_restriction": {"periods": [{"startDate": "2026-01-01", "endDate": "2027-12-31", "advanceBookingDays": 7}]},
        "min_max_stay": {"minStay": [{"duration": 0, "unit": "Days"}], "maxStay": [{"duration": 180, "unit": "Days"}]}, "ticket_endorsement": {"endorsementText": "Non endorsable / Non re-routable / Changes with fee", "rerouting": "not_allowed"}}),
    "PROMO01": ("Non-refundable web promo", "14-day advance purchase, web and back office only, non-refundable", {
        "eligibility": ELIG, "stopover": {"maxStopovers": 0}, "combinations": {**COMB, "openJawDifferentCountry": False},
        "sales_restriction": {"periods": [{"startDate": "2026-01-01", "endDate": "2027-12-31", "advanceBookingDays": 14}], "channels": ["WEB", "BO"]},
        "min_max_stay": {"minStay": [{"duration": 0, "unit": "Days"}], "maxStay": [{"duration": 90, "unit": "Days"}]}, "ticket_endorsement": {"endorsementText": "NON-REFUNDABLE / NON-ENDORSABLE / NON RE-ROUTABLE", "rerouting": "not_allowed"}}),
    "BIZ01": ("Business flexible", "Business cabin, two stopovers free", {
        "eligibility": ELIG, "stopover": {"maxStopovers": 2, "charges": [{"amount": 0, "currency": "USD"}]}, "transfer": {"maxTransfers": 3}, "combinations": COMB,
        "ticket_endorsement": {"endorsementText": "Valid on BS only", "rerouting": "allowed"}}),
}

# letter: (code, name, cabin, rule, multiplier, group, refundable, intl only, domestic only, time-limit template)
# Rule code → (fare type, rule type, priority) as offered on List of Rules / Create Rules
RULE_TYPES = {"FLEX01": ("Economy", "Booking", "high"), "STD01": ("Economy", "Booking", "medium"), "SAVER01": ("Economy", "Advance", "low"),
              "PROMO01": ("Promo", "Advance", "low"), "BIZ01": ("Business", "Booking", "high")}

CLASSES = {
    "J": ("JFLEX", "J - Business Flex", "J", "BIZ01", "3.00", "FLEX", True, True, False, "STANDARD"),
    "D": ("DSTD", "D - Business Standard", "J", "STD01", "2.60", "STANDARD", True, True, False, "STANDARD"),
    "Z": ("ZSAVER", "Z - Business Saver", "J", "SAVER01", "2.30", "SAVER", True, True, False, "STANDARD"),
    "A": ("AFLEX", "A - Premium Economy Flex", "W", "FLEX01", "2.00", "FLEX", True, True, False, "STANDARD"),
    "W": ("WSTD", "W - Premium Economy", "W", "STD01", "1.80", "STANDARD", True, True, False, "STANDARD"),
    "B": ("BFLEX", "B - Economy Flex", "Y", "FLEX01", "1.60", "FLEX", True, False, False, "STANDARD"),
    "H": ("HSTD", "H - Economy Value", "Y", "STD01", "1.45", "STANDARD", True, False, False, "STANDARD"),
    "M": ("MSTD", "M - Economy Value", "Y", "STD01", "1.35", "STANDARD", True, False, False, "STANDARD"),
    "R": ("RSTD", "R - Economy Value", "Y", "STD01", "1.25", "STANDARD", True, False, False, "STANDARD"),
    "K": ("KSAVER", "K - Economy Light", "Y", "SAVER01", "1.15", "SAVER", True, False, False, "STANDARD"),
    "E": ("ESAVER", "E - Economy Light", "Y", "SAVER01", "1.08", "SAVER", True, False, False, "STANDARD"),
    "G": ("GSAVER", "G - Economy Light", "Y", "SAVER01", "1.03", "SAVER", True, False, False, "STANDARD"),
    "N": ("NSAVER", "N - Economy Saver", "Y", "SAVER01", "1.00", "SAVER", True, False, False, "STANDARD"),
    "V": ("VSAVER", "V - Economy Saver", "Y", "SAVER01", "0.95", "SAVER", True, False, False, "STANDARD"),
    "T": ("TPROMO", "T - Economy Promo", "Y", "PROMO01", "0.85", "PROMO", False, False, True, "PROMO"),
    "X": ("XPROMO", "X - Economy Promo", "Y", "PROMO01", "0.80", "PROMO", False, False, True, "PROMO"),
    "O": ("OPROMO", "O - Economy Promo", "Y", "PROMO01", "0.75", "PROMO", False, False, True, "PROMO"),
}
UNFILED_RBDS = ("L", "P", "Q")
BAGGAGE = {"J": 40, "D": 35, "Z": 30, "A": 30, "W": 30, "B": 30, "H": 25, "M": 25, "R": 25, "K": 20, "E": 20, "G": 20, "N": 20, "V": 20, "T": 15, "X": 15, "O": 15}
LONG_HAUL = {"DXB", "KUL", "SIN", "JED", "MCT"}

BD_AIRPORTS = ("DAC", "CGP", "ZYL", "CXB", "JSR", "SPD", "RJH", "BZL")
FOREIGN_TAXES = [  # code, name, departure airports, amount, currency
    ("IN", "India Passenger Service Fee", ("CCU", "DEL"), "600", "INR"), ("AE", "UAE Passenger Service Charge", ("DXB", "AUH"), "75", "AED"),
    ("MY", "Malaysia Departure Levy", ("KUL",), "73", "MYR"), ("SG", "Singapore Airport Charges", ("SIN",), "65", "SGD"),
    ("NP", "Nepal Tourism Service Fee", ("KTM",), "1500", "NPR"), ("SA", "Saudi Airport Fee", ("JED", "RUH"), "87", "SAR"),
    ("OM", "Oman Airport Fee", ("MCT",), "10", "OMR"), ("TH", "Thailand Passenger Service Charge", ("BKK",), "730", "THB"),
]
SAARC = ("CCU", "DEL", "KTM", "MAA", "CMB")

# penalties per group: (whenValue hours, reissue ADT, refund ADT) in BDT for domestic; "%" = percentage of the base fare
PENALTY_GROUPS = {
    "FLEX": [(24, "500", "1000"), (0, "1000", "1500"), (-1, "1500", "2000")],
    "STANDARD": [(72, "1000", "1500"), (24, "1500", "2000"), (0, "2000", "2500"), (-1, "2500", "3000")],
    "SAVER": [(72, "1500", "2500"), (24, "2000", "3000"), (0, "2500", "3500"), (-1, "3000", "100%")],
    "PROMO": [(72, "2000", "100%"), (0, "3000", "100%"), (-1, "100%", "100%")],
}

ANCILLARIES = [  # code, kind, name, BDT price ADT/CHD/INF, unit, intl USD override
    ("XBAG05", "ANCILLARY", "5 kg additional baggage", (1200, 1200, 0), "PER_SEGMENT", 15), ("XBAG10", "ANCILLARY", "10 kg additional baggage", (2200, 2200, 0), "PER_SEGMENT", 28),
    ("XBAG15", "ANCILLARY", "15 kg additional baggage", (3200, 3200, 0), "PER_SEGMENT", 40), ("XBAG20", "ANCILLARY", "20 kg additional baggage", (4000, 4000, 0), "PER_SEGMENT", 50),
    ("XBAG25", "ANCILLARY", "25 kg additional baggage", (4800, 4800, 0), "PER_SEGMENT", 60), ("SEAT-LEG", "ANCILLARY", "Extra legroom seat", (1500, 1500, 0), "PER_SEGMENT", 20),
    ("SEAT-QZN", "ANCILLARY", "Quiet zone seat", (800, 800, 0), "PER_SEGMENT", 10), ("SEAT-WIN", "ANCILLARY", "Window seat", (500, 500, 0), "PER_SEGMENT", 7),
    ("PRI-CHK", "ANCILLARY", "Priority check-in", (1000, 1000, 0), "PER_JOURNEY", None), ("PRI-BRD", "ANCILLARY", "Priority boarding", (700, 700, 0), "PER_JOURNEY", None),
    ("PRI-IMM", "ANCILLARY", "Fast-track immigration", (2000, 2000, 0), "PER_JOURNEY", None), ("WIFI-1H", "ANCILLARY", "1-hour Wi-Fi", (500, 500, 0), "PER_SEGMENT", None),
    ("WIFI-FF", "ANCILLARY", "Full-flight Wi-Fi", (1200, 1200, 0), "PER_SEGMENT", None), ("STD-CHK", "ANCILLARY", "Classic chicken meal", (450, 450, 0), "PER_SEGMENT", None),
    ("NVML-BRY", "ANCILLARY", "Chicken biryani", (550, 550, 0), "PER_SEGMENT", None), ("VGML-KHI", "ANCILLARY", "Vegetable khichuri", (400, 400, 0), "PER_SEGMENT", None),
    ("INS-BSC", "ANCILLARY", "Basic travel cover", (900, 900, 300), "PER_PASSENGER", None), ("INS-COM", "ANCILLARY", "Comprehensive cover", (1800, 1800, 600), "PER_PASSENGER", None),
    ("WCHR", "SSR", "Wheelchair (ramp)", (0, 0, 0), "PER_SEGMENT", None), ("UMNIR", "SSR", "Unaccompanied minor service", (3000, 3000, 0), "PER_SEGMENT", None),
    ("PETC", "SSR", "Pet in cabin", (5000, 5000, 0), "PER_SEGMENT", 60),
]
STANDARD_SERVICES = ["Ticket payment", "Penalty", "Refund", "Exchanged", "Commission", "Discount", "Cancel operation"]


def _q(v: Decimal, unit: str) -> Decimal:
    return (v / Decimal(unit)).quantize(Decimal(1), ROUND_HALF_UP) * Decimal(unit)


def _audit(now: datetime) -> dict:
    return {"created_at": now, "created_by": USER, "updated_at": now, "updated_by": USER}


def markets(snap: dict) -> list[tuple[str, str, float, bool]]:
    """Unordered O&Ds of the Inventory city pairs (a connection pair gives its through market), with distance and market."""
    seen, out = set(), []
    for c in snap["cityPairs"]:
        if c.get("status") != "active":
            continue
        o, d = c["origin"], c["destination"]
        if "DAC" in (o, d) and o != "DAC":
            o, d = d, o
        key = frozenset((o, d))
        if key in seen:
            continue
        seen.add(key)
        out.append((o, d, float(c["distanceKm"] or 0), c["market"] == "International"))
    return out


def seed(db: Session | None = None, now: datetime | None = None) -> dict[str, int]:
    own = db is None
    db = db or SessionLocal()
    now = now or datetime.now(UTC)
    a = _audit(now)
    counts: dict[str, int] = {}
    snap = load_snapshot()

    def add(entity: str, row) -> None:
        db.add(row)
        counts[entity] = counts.get(entity, 0) + 1

    have = lambda model, **kw: db.scalar(select(model).filter_by(**kw)) is not None  # noqa: E731

    for code, name, rate, dec in CURRENCIES:
        if not have(ExchangeRate, code=code):
            add("exchange-rate", ExchangeRate(code=code, name=name, rate=Decimal(rate), decimals=dec, rounding_unit=Decimal(1).scaleb(-dec), rounding_mode="HALF_UP",
                                             is_base=code == "BDT", status="ACTIVE", rate_effective_at=RATE_FROM, **a))
            db.add(ExchangeRateHistory(currency_code=code, changed_at=now, old_rate=None, new_rate=Decimal(rate), change_type="CREATE", effective_at=RATE_FROM, modified_by=USER, status="APPLIED"))
    for country, ccys in POS.items():
        if not have(PosCurrency, country=country):
            add("pos-currency", PosCurrency(country=country, currencies=ccys, default_currency=ccys[0], status="ACTIVE", **a))
    for s, d, r in (("THB", "NPR", True), ("NPR", "THB", False), ("LKR", "INR", True)):
        if not have(CurrencyRestriction, source=s, destination=d):
            add("currency-restriction", CurrencyRestriction(source=s, destination=d, restricted=r, **a))
    for code, des, kind, lo, hi, pct, seats, reg, active in PAX:
        if not have(PassengerType, code=code, language="English"):
            add("passenger-type", PassengerType(code=code, designation=des, description=des, type=kind, min_age=lo, max_age=hi, price_percentage=Decimal(pct), seats_occupied=seats,
                                                birth_date_required=kind in ("CHILD", "INFANT"), regroupment_code=reg, status="ACTIVE" if active else "INACTIVE",
                                                display_front_office=code in ("ADT", "CHD", "INF"), display_back_office=True, display_extranet=code in ("ADT", "CHD", "INF"),
                                                title="Mr." if kind == "PASSENGER" else "", gds_eligible=code in ("ADT", "CHD", "INF"), web_checkin=code == "ADT", **a))
    # the same IATA codes in other languages (PassengerTypes.html); the engine reads the English rows
    for code, lang, des, kind, lo, hi, pct, seats, reg in PAX_TRANSLATIONS:
        if not have(PassengerType, code=code, language=lang):
            add("passenger-type", PassengerType(code=code, language=lang, designation=des, description=des, type=kind, min_age=lo, max_age=hi, price_percentage=Decimal(pct),
                                                seats_occupied=seats, birth_date_required=kind in ("CHILD", "INFANT"), regroupment_code=reg, status="ACTIVE",
                                                display_front_office=True, display_back_office=True, display_extranet=True, title="Mr." if kind == "PASSENGER" else "", **a))
    for code, name, start, end in SEASONS:
        if not have(FareSeason, code=code):
            add("fare-season", FareSeason(code=code, name=name, start_date=start, end_date=end, status="ACTIVE", **a))
    for code, (name, desc, b) in TEMPLATES.items():
        if not have(TimeLimitTemplate, code=code):
            add("time-limit-template", TimeLimitTemplate(code=code, name=name, description=desc, bands=b, status="ACTIVE", **a))
    from app.resources.rule_categories import validate_categories

    for code, (name, desc, cats) in RULES.items():
        if not have(Rule, code=code):
            norm, errors = validate_categories(cats)
            assert not errors, (code, errors)
            add("rule", Rule(code=code, carrier="BS", name=name, description=desc, fare_type=RULE_TYPES[code][0], rule_type=RULE_TYPES[code][1],
                             priority=RULE_TYPES[code][2], categories=norm, status="ACTIVE", version=1, **a))
    db.flush()
    active_rbds = {r["code"] for r in snap.get("rbds", []) if r["status"] == "active"}
    classes: dict[str, FareClass] = {}
    for letter, (code, name, cabin, rule, mult, group, refundable, intl_only, dom_only, tl) in CLASSES.items():
        if letter not in active_rbds:
            continue
        fc = db.scalar(select(FareClass).where(FareClass.code == code))
        if fc is None:
            fc = FareClass(carrier_code="BS", code=code, name=name, description=f"{group.title()} fare on RBD {letter}", rbd_code=letter, cabin_code=cabin,
                           level=list(CLASSES).index(letter) + 1, rule_code=rule, time_limit_code=tl, refundable=refundable, changeable=True, status="ACTIVE", **a)
            add("fare-class", fc)
        classes[letter] = fc
    db.flush()
    seasons = {s.code: s for s in db.scalars(select(FareSeason)).all()}
    existing = {(f.fare_class_id, f.origin, f.destination, f.currency, f.ptc, f.season_id) for f in db.scalars(select(Fare)).all()}
    for o, d, km, intl in markets(snap):
        if intl:
            base = Decimal(60) + Decimal("0.065") * Decimal(str(km))
            ccy, unit = "USD", "1"
            yq, yr = (Decimal(45) if km > 2000 else Decimal(25)), Decimal(5)
            filings = [(seasons[c], SEASON_FACTOR[c]) for c in SEASON_FACTOR]
        else:
            base = Decimal(2600) + Decimal("7.5") * Decimal(str(km))
            ccy, unit = "BDT", "10"
            yq, yr = Decimal(200), Decimal(0)
            filings = [(None, Decimal(1))]
        for letter, fc in classes.items():
            _, _, cabin, _, mult, _, _, intl_only, dom_only, _ = CLASSES[letter]
            if intl and dom_only or not intl and intl_only or cabin == "W" and d not in LONG_HAUL and o not in LONG_HAUL:
                continue
            for season, factor in filings:
                key = (fc.id, o, d, ccy, "ADT", season.id if season else None)
                if key in existing:
                    continue
                ow = _q(base * Decimal(mult) * factor, unit)
                rt = _q(ow * Decimal("1.85"), unit)
                add("fare", Fare(fare_class_id=fc.id, season_id=season.id if season else None, origin=o, destination=d, currency=ccy, ptc="ADT", ow_amount=ow, rt_amount=rt,
                                 yq=yq, yr=yr, baggage_unit="KG", baggage_allowance=Decimal(BAGGAGE[letter] + (5 if intl else 0)),
                                 excess_per_kg=Decimal(15) if intl else Decimal(150), channels=[], routing_type="ROUTING", status="ACTIVE", **a))
                existing.add(key)
    for point, amount in (("CGP", 20), ("ZYL", 20), ("CXB", 25), ("JSR", 20), ("SPD", 20)):
        if not have(AddOn, point=point, gateway="DAC"):
            add("add-on", AddOn(point=point, gateway="DAC", rbd_code=None, currency="USD", ow_amount=Decimal(amount), ptc="ADT", status="ACTIVE", **a))
    eff = date(2026, 1, 1)

    def tax(code, name, sectors, intl, dom, exempt_pax=(), refundable=True, iata=False, revenue=False, all_legs=False):
        if have(Tax, tax_code=code):
            return
        t = Tax(tax_code=code, tax_name=name, tax_for_all_legs=all_legs, include_in_revenue=revenue, refundable=refundable, applicable=True, international=intl, domestic=dom, is_iata=iata,
                exemptions={"paxTypes": list(exempt_pax), "fareBases": [], "aircraftTypes": [], "channels": [], "pointsOfSale": [], "cabins": [], "originAirports": []},
                status="ACTIVE", **a)
        t.sectors = [TaxSector(departure=dep, arrival=arr, mode=mode, amount=Decimal(str(amt)), currency=ccy if mode == "VALUE" else None, effective_date=eff) for dep, arr, mode, amt, ccy in sectors]
        add("tax", t)

    tax("BD", "Bangladesh Embarkation Fee", [(ap, "ALL", "VALUE", 1000, "BDT") for ap in BD_AIRPORTS], True, False, iata=True)
    tax("UT", "Bangladesh Travel Tax", [(ap, "ALL", "VALUE", 3000, "BDT") for ap in BD_AIRPORTS] + [(ap, s, "VALUE", 2000, "BDT") for ap in BD_AIRPORTS for s in SAARC],
        True, False, exempt_pax=("INF",), iata=True)
    tax("E5", "Excise Duty (domestic)", [(ap, "ALL", "VALUE", 500, "BDT") for ap in BD_AIRPORTS], False, True, exempt_pax=("INF",))
    tax("P7", "Airport Development Fee", [(ap, "ALL", "VALUE", 500, "BDT") for ap in BD_AIRPORTS], True, True)
    tax("P8", "Aviation Security Fee", [(ap, "ALL", "VALUE", 100, "BDT") for ap in BD_AIRPORTS], True, True)
    tax("VT", "VAT on domestic fares (5 %)", [("ALL", "ALL", "PERCENTAGE", 5, None)], False, True, refundable=False, all_legs=True)
    for code, name, deps, amount, ccy in FOREIGN_TAXES:
        tax(code, name, [(ap, "ALL", "VALUE", amount, ccy) for ap in deps], True, False, iata=True)
    db.flush()
    groups: dict[str, list[str]] = {}
    for letter, fc in classes.items():
        groups.setdefault(CLASSES[letter][5], []).append(fc.code)
    for o, d, km, intl in markets(snap):
        for group, rows in PENALTY_GROUPS.items():
            fcs = groups.get(group, [])
            if not fcs or db.scalar(select(Penalty).where(Penalty.origin == o, Penalty.destination == d, Penalty.atpco_reference == group)):
                continue
            scale = Decimal(20) if intl else Decimal(1)
            ccy = "USD" if intl else "BDT"

            def section(idx: int, name: str | None):
                out = []
                for when, reissue, refund in rows:
                    v = (reissue, refund)[idx]
                    pct = v.endswith("%")
                    amt = Decimal(v[:-1]) if pct else _q(Decimal(v) / scale, "1")
                    out.append({"whenValue": when, "timeUnit": "HOURS", "timing": "AFTER_FLIGHT" if when < 0 else "BEFORE_FLIGHT", "legScope": "BOTH_LEGS",
                                "unit": "PERCENTAGE" if pct else "AMOUNT", "amountAdt": float(amt), "amountChd": float(amt if pct else _q(amt * Decimal("0.75"), "1")),
                                "amountInf": float(amt if pct else _q(amt * Decimal("0.5"), "1"))})
                return {"name": name, "currency": ccy, "firstChangeFree": "NA", "rows": out}

            add("penalty", Penalty(origin=o, destination=d, fare_classes=fcs, pax_types=["ADT", "CHD", "INF", "INS", "STU", "SNR"], atpco_reference=group,
                                   reissue=section(0, f"{ccy}_{'INT' if intl else 'DOM'}_{group}"), refund=section(1, None),
                                   void={"name": None, "currency": ccy, "firstChangeFree": "NA", "rows": [{"whenValue": 0, "timeUnit": "HOURS", "timing": "BEFORE_FLIGHT",
                                                                                                         "legScope": "BOTH_LEGS", "unit": "AMOUNT", "amountAdt": 0, "amountChd": 0, "amountInf": 0}]},
                                   status="ACTIVE", effective_from=eff, **a))
    if "K" in classes and not have(PenaltyWaiver, fare_basis="KSAVER", origin="DAC", destination="CXB"):
        add("penalty-waiver", PenaltyWaiver(fare_basis="KSAVER", origin="DAC", destination="CXB", pax_type="ADT", transaction_from=date(2026, 11, 1), transaction_to=date(2026, 11, 15),
                                            waive_modification=True, waive_refund=False, reason="Cyclone: free date change", status="ACTIVE", **a))
    if not have(PromoCode, code="WEB10"):
        add("promo-code", PromoCode(code="WEB10", description="10 % off promo fares on the website", discount_mode="PERCENTAGE", discount_value=Decimal(10), channels=["WEB"],
                                    status="ACTIVE", effective_from=date(2026, 1, 1), effective_to=date(2027, 12, 31), **a))
    db.flush()
    brands = [("ECOFLEX", "Economy Flex", 1, "B", 30, True, True, "Free date change", "Refundable with fee"),
              ("ECOSTD", "Economy Standard", 2, "HMR", 25, False, False, "Changes with fee", "Refundable with fee"),
              ("ECOSAVER", "Economy Saver", 3, "KEGNV", 20, False, False, "Changes with fee", "Refundable with high fee"),
              ("ECOPROMO", "Economy Promo", 4, "TXO", 15, False, False, "Changes with fee", "Non-refundable"),
              ("PREMIUM", "Premium Economy", 5, "AW", 30, True, True, "Free date change", "Refundable with fee"),
              ("BUSINESS", "Business", 6, "JDZ", 40, True, True, "Free date change", "Refundable")]
    for brand, heading, pos, letters, bag, seat, meal, change, refund_text in brands:
        codes = [classes[x].code for x in letters if x in classes]
        if codes and not have(WebClass, brand_code=brand):
            add("web-class", WebClass(brand_code=brand, language="English", heading=heading, position=pos, passenger_types=["ADT", "CHD", "INF"], fare_class_codes=codes,
                                      promo_codes=["WEB10"] if brand == "ECOPROMO" else [], included_baggage_kg=bag, seat_included=seat, meal_included=meal, change_text=change,
                                      refund_text=refund_text, additional_info=[{"icon": "baggage", "description": f"{bag} kg checked baggage", "customText": "", "order": 1}],
                                      status="ACTIVE", **a))
    for code, mode, value, ccy, kw in (("USB10", "PERCENTAGE", 10, None, {}), ("WELCOME5", "PERCENTAGE", 5, None, {"first_coupon_only": True, "max_usage": 100}),
                                       ("CORP500", "FIXED_AMOUNT", 500, "BDT", {"channels": ["AGENCY", "BO"], "commission_on_discounted_fare": True})):
        if not have(TourCode, code=code):
            add("tour-code", TourCode(code=code, status="ACTIVE", discount_mode=mode, discount_value=Decimal(value), discount_currency=ccy, booking_date_from=date(2026, 1, 1),
                                      booking_date_to=date(2027, 12, 31), usage_count=0, **kw, **a))
    # TourCode.html demo rows: a web code sold at Bangladeshi airports, a GDS code, an inactive one and an expired one
    for code, status, value, until, kw in (("SUMMER20", "ACTIVE", 20, date(2027, 8, 31), {"channels": ["WEB"], "points_of_sale": ["DAC", "CGP", "ZYL"]}),
                                           ("GROUP12", "ACTIVE", 12, date(2027, 11, 30), {"channels": ["GDS"], "group_pnr": True, "min_pax": 10}),
                                           ("STUDENT8", "INACTIVE", 8, date(2027, 9, 30), {"channels": ["WEB"], "passenger_types": ["STU"]}),
                                           ("FLASH25", "ACTIVE", 25, date(2025, 3, 15), {"channels": ["WEB"]})):
        if not have(TourCode, code=code):
            add("tour-code", TourCode(code=code, status=status, discount_mode="PERCENTAGE", discount_value=Decimal(value), booking_date_from=date(2025, 1, 1),
                                      booking_date_to=until, usage_count=0, **kw, **a))
    for code, kind, name, (adt, chd, inf), unit, usd in ANCILLARIES:
        if not have(AncillaryPrice, code=code):
            routes = [{"origin": "DAC", "destination": d, "adultPrice": usd, "childPrice": usd, "infantPrice": 0, "currency": "USD", "priority": 1}
                      for d in ("DXB", "KUL", "SIN", "JED", "MCT", "BKK", "DEL", "CCU", "KTM")] if usd else []
            add("ancillary-price", AncillaryPrice(code=code, kind=kind, name=name, currency="BDT", pricing_unit=unit, tax_handling="EXEMPT" if kind == "SSR" else "INCLUSIVE",
                                                  tax_percent=Decimal(0 if kind == "SSR" else 15), base_prices={"ADT": adt, "CHD": chd, "INF": inf}, route_prices=routes,
                                                  channels=[], fare_classes=[], status="ACTIVE", refundable=kind == "SSR", **a))
    if not have(SeatMapPrice, seat_map_id=1):  # Inventory seat map 1: Boeing 737-800 – J12 Y150 (rows 1-3 J, 4-28 Y, exit rows 15-16)
        seats = [{"seat": f"{r}{c}", "price": 2500, "currency": "BDT", "paxType": ""} for r in (1, 2, 3) for c in "ABCD"]
        seats += [{"seat": f"{r}{c}", "price": 1200, "currency": "BDT", "paxType": ""} for r in (4, 5, 6) for c in "ABCDEF"]
        seats += [{"seat": f"{r}{c}", "price": 1800, "currency": "BDT", "paxType": ""} for r in (15, 16) for c in "ABCDEF"]
        add("seat-map-price", SeatMapPrice(seat_map_id=1, seat_map_name="Boeing 737-800 – J12 Y150", aircraft_code="738", seats=seats, city_pairs=[], status="ACTIVE", **a))
    for name in STANDARD_SERVICES:
        if not have(OtherService, name=name):
            add("other-service", OtherService(name=name, position="STANDARD", channels=["FO", "BO", "EXTRANET"], unit_of_service="SERVICE_UNIT", status="ACTIVE", **a))
    for name, amount, ssr in (("Membership card", "25.00", None), ("Baggage fee", "50.00", "XBAG"), ("Seat selection", "15.00", None)):
        if not have(OtherService, name=name):
            add("other-service", OtherService(name=name, position="CUSTOM", channels=["FO", "BO", "EXTRANET"], linked_ssr=ssr, unit_of_service="FIXED_AMOUNT",
                                              base_fare=Decimal(amount), taxes=Decimal(0), currency="USD", status="ACTIVE", **a))
    db.flush()
    if counts:
        log(db, "seed", "seed", "Demo seed", "create", ", ".join(f"{v} {k}" for k, v in sorted(counts.items())), USER, now)
    db.commit()
    if own:
        db.close()
    return counts
