"""Master data as the engine reads it: every ACTIVE row loaded once into plain objects with lookup indexes,
cached per pricingDataVersion (any master-data write bumps the version, so the next request reloads)."""

import threading
from bisect import bisect_right
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.history import current_version
from app.models import (
    AddOn, AncillaryPrice, CurrencyRestriction, ExchangeRate, ExchangeRateHistory, Fare, FareClass, PassengerType, Penalty, PenaltyWaiver, PosCurrency,
    PromoCode, Rule, ScheduledRate, Tax, TimeLimitAssignment, TimeLimitTemplate, TourCode, WebClass,
)
from app.money import D
from app.resources.rule_categories import engine_view


def effective(d: date, start: date | None, end: date | None) -> bool:
    return (start is None or start <= d) and (end is None or d <= end)


@dataclass(slots=True)
class FC:
    id: int
    code: str
    name: str
    rbd: str
    cabin: str
    level: int
    rule_code: str
    tl_code: str | None
    directional: bool
    iata_tax_exempt: bool
    refundable: bool
    changeable: bool
    staff: bool
    booking_from: date | None
    booking_to: date | None
    travel_from: date | None
    travel_to: date | None
    eff_from: date | None
    eff_to: date | None


@dataclass(slots=True)
class FareRow:
    id: int
    fc: FC
    season: tuple[date, date] | None
    season_code: str | None
    origin: str
    dest: str
    ccy: str
    ptc: str
    ow: Decimal | None
    rt: Decimal | None
    yq: Decimal
    yr: Decimal
    gds_ow: Decimal | None
    gds_rt: Decimal | None
    gds_yq: Decimal | None
    gds_yr: Decimal | None
    bag_unit: str
    bag: Decimal | None
    excess: Decimal | None
    channels: frozenset
    rule_code: str
    routing: str
    mpm: int | None
    eff_from: date | None
    eff_to: date | None


@dataclass(slots=True)
class Currency:
    code: str
    decimals: int
    unit: Decimal
    mode: str
    current: Decimal | None
    times: list[datetime]
    rates: list[Decimal]

    def rate(self, at: datetime) -> Decimal | None:
        i = bisect_right(self.times, at)
        if i:
            return self.rates[i - 1]
        return self.current


@dataclass
class Snapshot:
    version: int
    carrier: str
    pax_types: dict[str, PassengerType] = field(default_factory=dict)
    currencies: dict[str, Currency] = field(default_factory=dict)
    restricted: set[tuple[str, str]] = field(default_factory=set)
    pos_currencies: dict[str, tuple[list[str], str]] = field(default_factory=dict)
    tl_templates: dict[str, dict] = field(default_factory=dict)
    #: Time Limit Management rules: (fare basis | "*", PRBD | "*", channel | "ALL") -> band rows (minutes + screen values)
    tl_rules: dict[tuple[str, str, str], list] = field(default_factory=dict)
    rules: dict[str, dict] = field(default_factory=dict)
    classes: dict[str, FC] = field(default_factory=dict)
    fares: dict[tuple[str, str], list[FareRow]] = field(default_factory=lambda: defaultdict(list))
    addons: dict[str, list[AddOn]] = field(default_factory=lambda: defaultdict(list))
    taxes: list[Tax] = field(default_factory=list)
    penalties: list[Penalty] = field(default_factory=list)
    waivers: list[PenaltyWaiver] = field(default_factory=list)
    tour_codes: dict[str, TourCode] = field(default_factory=dict)
    promo_codes: dict[str, PromoCode] = field(default_factory=dict)
    web_classes: list[WebClass] = field(default_factory=list)
    web_by_class: dict[str, WebClass] = field(default_factory=dict)
    ancillaries: dict[str, list[AncillaryPrice]] = field(default_factory=lambda: defaultdict(list))

    def market(self, o: str, d: str) -> list[FareRow]:
        return self.fares.get((o, d), [])


def _detach(db: Session, rows):
    rows = list(rows)
    for r in rows:
        db.expunge(r)
    return rows


def load(db: Session, version: int, carrier: str) -> Snapshot:
    s = Snapshot(version=version, carrier=carrier)
    for p in db.scalars(select(PassengerType).where(PassengerType.status == "ACTIVE")).all():
        # one row per code: the IATA code is unique per language, the English row is the engine's (else the first one)
        if p.code not in s.pax_types or p.language == "English":
            s.pax_types[p.code] = p
    hist = defaultdict(list)
    for h in db.scalars(select(ExchangeRateHistory).where(ExchangeRateHistory.status == "APPLIED", ExchangeRateHistory.new_rate.is_not(None))).all():
        hist[h.currency_code].append((h.effective_at, h.new_rate))
    for sr in db.scalars(select(ScheduledRate).where(ScheduledRate.status == "PENDING")).all():
        hist[sr.currency_code].append((sr.effective_at, sr.new_rate))
    for c in db.scalars(select(ExchangeRate).where(ExchangeRate.status == "ACTIVE")).all():
        timeline = sorted(hist.get(c.code, []), key=lambda t: t[0])
        if c.code == "BDT":
            timeline = []
        s.currencies[c.code] = Currency(c.code, c.decimals, D(c.rounding_unit), c.rounding_mode, Decimal(1) if c.code == "BDT" else c.rate,
                                        [t for t, _ in timeline], [r for _, r in timeline])
    s.restricted = {(r.source, r.destination) for r in db.scalars(select(CurrencyRestriction).where(CurrencyRestriction.restricted.is_(True))).all()}
    for p in db.scalars(select(PosCurrency).where(PosCurrency.status == "ACTIVE")).all():
        s.pos_currencies[p.country] = (list(p.currencies), p.default_currency)
    for t in db.scalars(select(TimeLimitTemplate).where(TimeLimitTemplate.status == "ACTIVE")).all():
        s.tl_templates[t.code] = t.bands or {}
    for a in db.scalars(select(TimeLimitAssignment)).all():
        if a.rules:
            s.tl_rules[(a.fare_basis, a.prbd, a.channel)] = a.rules
    for r in db.scalars(select(Rule).where(Rule.status == "ACTIVE")).all():
        s.rules[r.code] = engine_view(r.categories)  # older stored shapes upgraded (app/resources/rule_categories.py)
    for f in db.scalars(select(FareClass).where(FareClass.status == "ACTIVE")).all():
        s.classes[f.code] = FC(f.id, f.code, f.name, f.rbd_code, f.cabin_code, f.level, f.rule_code, f.time_limit_code, f.directional, f.iata_tax_exempt,
                               f.refundable, f.changeable, f.staff_travel, f.booking_from, f.booking_to, f.travel_from, f.travel_to, f.effective_from, f.effective_to)
    by_id = {fc.id: fc for fc in s.classes.values()}
    for r in db.scalars(select(Fare).where(Fare.status == "ACTIVE")).unique().all():
        fc = by_id.get(r.fare_class_id)
        if fc is None or (r.season is not None and r.season.status != "ACTIVE"):
            continue
        s.fares[(r.origin, r.destination)].append(FareRow(
            r.id, fc, (r.season.start_date, r.season.end_date) if r.season else None, r.season.code if r.season else None, r.origin, r.destination, r.currency, r.ptc,
            r.ow_amount, r.rt_amount, D(r.yq), D(r.yr), r.gds_ow_amount, r.gds_rt_amount, r.gds_yq, r.gds_yr, r.baggage_unit, r.baggage_allowance, r.excess_per_kg,
            frozenset(r.channels or ()), r.rule_code or fc.rule_code, r.routing_type, r.mpm, r.effective_from, r.effective_to))
    for a in _detach(db, db.scalars(select(AddOn).where(AddOn.status == "ACTIVE")).all()):
        s.addons[a.point].append(a)
    taxes = db.scalars(select(Tax).where(Tax.status == "ACTIVE", Tax.applicable.is_(True))).all()
    for t in taxes:
        t.sectors  # noqa: B018 (load before detaching)
    s.taxes = _detach(db, taxes)
    s.penalties = _detach(db, db.scalars(select(Penalty).where(Penalty.status == "ACTIVE").order_by(Penalty.id)).all())
    s.waivers = _detach(db, db.scalars(select(PenaltyWaiver).where(PenaltyWaiver.status == "ACTIVE")).all())
    s.tour_codes = {t.code: t for t in _detach(db, db.scalars(select(TourCode)).all())}
    s.promo_codes = {p.code: p for p in _detach(db, db.scalars(select(PromoCode).where(PromoCode.status == "ACTIVE")).all())}
    s.web_classes = _detach(db, db.scalars(select(WebClass).where(WebClass.status == "ACTIVE").order_by(WebClass.position)).all())
    for w in s.web_classes:
        for code in w.fare_class_codes or []:
            s.web_by_class.setdefault(code, w)
    for a in _detach(db, db.scalars(select(AncillaryPrice).where(AncillaryPrice.status == "ACTIVE")).all()):
        s.ancillaries[a.code].append(a)
    for p in s.pax_types.values():
        db.expunge(p)
    return s


_lock = threading.Lock()
_cache: dict[int, Snapshot] = {}


def snapshot(db: Session, carrier: str) -> Snapshot:
    """The master data for the current pricingDataVersion (one small query when cached)."""
    v = current_version(db)
    snap = _cache.get(v)
    if snap is not None:
        return snap
    with _lock:
        snap = _cache.get(v)
        if snap is None:
            snap = load(db, v, carrier)
            _cache.clear()
            _cache[v] = snap
    return snap


def clear() -> None:
    _cache.clear()


def utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)
