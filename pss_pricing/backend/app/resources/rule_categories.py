"""The 18 rule categories as validated JSON, shaped like the forms of CreateRules.html (pricing_design_v3).

Unknown categories and unknown fields are rejected. An absent category means "no restriction" to the engine.
Fields marked "ext" are extensions the engine needs that the design forms do not show; the UI keeps them as they are.

Older stored shapes (before the v3 forms) are still accepted: `upgrade()` turns them into the current shape, both when
a rule is validated and when the engine reads a stored rule (`engine_view()`), so existing rules price exactly as before.
"""

import re
from datetime import date
from typing import Annotated, Any, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, ValidationError, field_validator, model_validator
from pydantic.alias_generators import to_camel

from app.resources.common import CHANNELS, UpperList

WEEKDAYS = ("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN")
HHMM = r"^([01]\d|2[0-3]):[0-5]\d$"


class Cat(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


Int0 = Annotated[int, Field(ge=0)]
Money = Annotated[float, Field(ge=0)]
Pct1000 = Annotated[float, Field(ge=0, le=1000)]
Hhmm = Annotated[str, Field(pattern=HHMM)]
Text = Annotated[str, BeforeValidator(lambda v: v.strip() if isinstance(v, str) else v)]


def _first(d: dict, *keys: str) -> Any:
    for k in keys:
        if k in d:
            return d[k]
    return None


def _pop(d: dict, *keys: str) -> Any:
    v = None
    for k in keys:
        if k in d:
            v = d.pop(k) if v is None else (d.pop(k) or v)
    return v


# ---------------------------------------------------------------- 1. Eligibility


class PtcRule(Cat):
    ptc: Annotated[str, BeforeValidator(lambda v: v.strip().upper() if isinstance(v, str) else v), Field(pattern=r"^[A-Z0-9]{2,5}$")]
    name: Text = ""
    selected: bool = True
    effective_date: date | None = None
    discontinue_date: date | None = None
    base_percent: Pct1000 = 100
    yqyr_percent: Pct1000 = 100
    round_trip_coef: Annotated[Pct1000, Field(description="RT = 2 × OW × coef / 100")] = 100
    accompanied_by: dict | None = Field(None, description="ext: {ptcs: [ADT], minRatio: 1}")

    @model_validator(mode="after")
    def order(self):
        if self.effective_date and self.discontinue_date and self.discontinue_date < self.effective_date:
            raise ValueError(f"{self.ptc}: discontinue date must be on or after the effective date")
        return self


class Eligibility(Cat):
    passenger_types: list[PtcRule] = []

    @field_validator("passenger_types")
    @classmethod
    def unique(cls, v):
        codes = [p.ptc for p in v]
        if len(codes) != len(set(codes)):
            raise ValueError("Passenger code already exists")
        return v


# ---------------------------------------------------------------- 2. Day & Time, 3. Seasonality, 4. Flight Application


class TimeWindow(Cat):
    earliest: Hhmm
    latest: Hhmm


class DayTime(Cat):
    days: Annotated[list[Literal["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]], Field(min_length=1)] = list(WEEKDAYS)
    time_windows: list[TimeWindow] = []


class Period(Cat):
    start_date: date
    start_time: Hhmm = "00:00"
    end_date: date
    end_time: Hhmm = "23:59"
    season_type: Literal["seasonal", "promotional", "holiday"] = "seasonal"
    comment: Annotated[Text, Field(max_length=200)] = ""
    basis: Literal["TRAVEL", "SALE"] = "TRAVEL"  # ext: which date the period is compared with

    @model_validator(mode="after")
    def order(self):
        if (self.end_date, self.end_time) < (self.start_date, self.start_time):
            raise ValueError("End must be on or after start")
        return self


class Seasonality(Cat):
    periods: Annotated[list[Period], Field(min_length=1)]


class FlightApplication(Cat):
    filter_type: Literal["eligible", "exclude", "all"] = "eligible"
    flight_numbers: UpperList = []

    @model_validator(mode="after")
    def need_list(self):
        if self.filter_type != "all" and not self.flight_numbers:
            raise ValueError("Flight numbers are required unless the filter type is All Flights")
        for t in self.flight_numbers:
            if not re.match(r"^((?:[A-Z0-9]{2})?\d{1,4}[A-Z]?|\d{1,4}-\d{1,4})$", t):
                raise ValueError(f"Invalid flight number {t} (e.g. BS141, 141, 100-110)")
        return self


# ---------------------------------------------------------------- 5. Min & Max Stay

STAY_UNIT_DAYS = {"Hours": 1 / 24, "Days": 1, "Months": 365 / 12, "Years": 365}


class StayLimit(Cat):
    effective_from: date | None = None
    effective_to: date | None = None
    duration: Int0 = 0
    unit: Literal["Days", "Months", "Years", "Hours"] = "Days"
    note: Annotated[Text, Field(max_length=200)] = ""

    @model_validator(mode="after")
    def order(self):
        if self.effective_from and self.effective_to and self.effective_to < self.effective_from:
            raise ValueError("Eff. Date To must be on or after Eff. Date From")
        return self

    @property
    def days(self) -> float:
        return self.duration * STAY_UNIT_DAYS[self.unit]


class MinMaxStay(Cat):
    min_stay: list[StayLimit] = []
    max_stay: list[StayLimit] = []

    @model_validator(mode="before")
    @classmethod
    def legacy(cls, v):
        return upgrade("min_max_stay", v)

    @model_validator(mode="after")
    def check(self):
        if not self.min_stay and not self.max_stay:
            raise ValueError("Add at least one minimum or maximum stay row")
        lo = next((r for r in self.min_stay if not r.effective_from and not r.effective_to), None)
        hi = next((r for r in self.max_stay if not r.effective_from and not r.effective_to), None)
        if lo and hi and hi.days < lo.days:
            raise ValueError("The maximum stay must not be shorter than the minimum stay")
        return self


# ---------------------------------------------------------------- 6. Stopover, 7. Transfer, 8. Combinations, 9. Blackouts


class StopoverCharge(Cat):
    amount: Money = 0
    currency: Annotated[str, BeforeValidator(lambda v: v.strip().upper() if isinstance(v, str) else v), Field(pattern=r"^[A-Z]{3}$")] = "BDT"
    type: Literal["Per Stopover", "Flat", "Per Pax"] = "Per Stopover"


class Stopover(Cat):
    min_stopovers: Int0 = 0
    max_stopovers: Int0 = 2
    permitted: bool = True
    #: Row n is the charge for the n-th stopover; the last row applies to every further stopover.
    charges: list[StopoverCharge] = []

    @model_validator(mode="before")
    @classmethod
    def legacy(cls, v):
        return upgrade("stopover", v)

    @model_validator(mode="after")
    def order(self):
        if self.min_stopovers > self.max_stopovers:
            raise ValueError("Minimum stopovers must not exceed maximum stopovers")
        return self


class Transfer(Cat):
    allow_direct: bool = True
    allow_multi_leg: bool = False
    allow_connecting: bool = False
    max_transfers: Int0 = 2
    arrival_flights: UpperList = []


class CombinationRow(Cat):
    loc: Annotated[Text, Field(max_length=20)] = ""
    zone: Annotated[Text, Field(max_length=40)] = ""
    city: Annotated[Text, Field(max_length=60)] = ""
    airport: Annotated[str, BeforeValidator(lambda v: v.strip().upper() if isinstance(v, str) else v), Field(pattern=r"^([A-Z]{3})?$")] = ""
    permitted: bool = True


class Combinations(Cat):
    rows: list[CombinationRow] = []
    combinability: Literal["fully_combinable", "partially_combinable", "non_combinable"] = "fully_combinable"  # ext
    combinable_classes: list[str] = []  # ext
    non_combinable_classes: list[str] = []  # ext
    end_on_end_allowed: bool = True  # ext
    open_jaw_same_country: bool = True  # ext (7.7.2.3)
    open_jaw_different_country: bool = False  # ext (7.7.2.4 needs an explicit permit)

    @model_validator(mode="before")
    @classmethod
    def legacy(cls, v):
        return upgrade("combinations", v)

    @model_validator(mode="after")
    def lists(self):
        if self.combinability == "partially_combinable" and not self.combinable_classes:
            raise ValueError("combinableClasses is required when partially_combinable")
        if set(self.combinable_classes) & set(self.non_combinable_classes):
            raise ValueError("combinableClasses and nonCombinableClasses must not overlap")
        return self


class Blackout(Cat):
    start_date: date
    start_time: Hhmm = "00:00"
    end_date: date
    end_time: Hhmm = "23:59"
    comment: Annotated[Text, Field(max_length=200)] = ""
    type: Literal["RI", "BO", "HO", "PS"] = "RI"  # ext

    @model_validator(mode="after")
    def order(self):
        if (self.end_date, self.end_time) < (self.start_date, self.start_time):
            raise ValueError("End must be on or after start")
        return self


class Blackouts(Cat):
    periods: list[Blackout] = []


# ---------------------------------------------------------------- 10. Time Limit Management

TLM_UNIT_MINUTES = {"Hours": 60, "Days": 1440, "Months": 43200}
DURATION = re.compile(r"^\s*(\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|h|days?|d|months?)?\s*$", re.I)


def duration_minutes(text: str) -> int | None:
    """"24 Hours" → 1440, "1 Hour" → 60, "30 Minutes" → 30, "2 Days" → 2880, "6" → 360 (hours); None if unreadable."""
    m = DURATION.match(text or "")
    if not m:
        return None
    n, unit = float(m[1]), (m[2] or "hours").lower()
    mult = 1 if unit.startswith("min") else 1440 if unit.startswith("d") else 43200 if unit.startswith("mo") else 60
    return round(n * mult)


class BookingWindow(Cat):
    start_minutes_before_departure: Int0 = 1440000
    end_minutes_before_departure: Int0 = 0

    @model_validator(mode="after")
    def order(self):
        if self.start_minutes_before_departure <= self.end_minutes_before_departure:
            raise ValueError("startMinutesBeforeDeparture must be greater than endMinutesBeforeDeparture")
        return self


class TlmRule(Cat):
    from_: Annotated[int, Field(alias="from", ge=0)]
    from_unit: Literal["Days", "Hours", "Months"] = "Days"
    to: Int0
    to_unit: Literal["Days", "Hours", "Months"] = "Days"
    after_booking: Text
    before_flight: Text = ""
    status: Literal["active", "inactive"] = "active"

    @model_validator(mode="after")
    def check(self):
        if self.from_ * TLM_UNIT_MINUTES[self.from_unit] <= self.to * TLM_UNIT_MINUTES[self.to_unit]:
            raise ValueError(f'"From" ({self.from_} {self.from_unit}) must be further from departure than "To" ({self.to} {self.to_unit})')
        if duration_minutes(self.after_booking) is None:
            raise ValueError(f'After Booking "{self.after_booking}": use a duration such as 24 Hours')
        if self.before_flight and duration_minutes(self.before_flight) is None:
            raise ValueError(f'Before Flight "{self.before_flight}": use a duration such as 48 Hours')
        return self

    def band(self) -> dict:
        return {"fromMinutes": self.from_ * TLM_UNIT_MINUTES[self.from_unit], "toMinutes": self.to * TLM_UNIT_MINUTES[self.to_unit],
                "afterBookingMinutes": duration_minutes(self.after_booking), "beforeFlightMinutes": duration_minutes(self.before_flight) or 0,
                "status": self.status}


class TimeLimitManagement(Cat):
    rules: list[TlmRule] = []
    booking_window: BookingWindow | None = None  # ext
    bands: dict = {}  # ext (older shape): {channel: [band…]}, validated with the time-limit band rules


# ---------------------------------------------------------------- 11. Sales, 12. Travel restriction, 13. Point of sale


class SalesPeriod(Cat):
    start_date: date
    end_date: date
    advance_booking_days: Int0 = 0
    booking_start_time: Hhmm = "00:00"
    booking_end_time: Hhmm = "23:59"

    @model_validator(mode="after")
    def order(self):
        if self.end_date < self.start_date:
            raise ValueError("End date must be on or after the start date")
        return self


class BookingHours(Cat):
    start: Hhmm = "00:00"
    end: Hhmm = "23:59"


class SalesRestriction(Cat):
    periods: list[SalesPeriod] = []
    booking_hours: BookingHours | None = None  # ext (older shape, only kept when there are no periods)
    apply_local_time: bool = False  # ext
    channels: list[str] = []  # ext: channels allowed (empty = all)

    @model_validator(mode="before")
    @classmethod
    def legacy(cls, v):
        return upgrade("sales_restriction", v)

    @field_validator("channels")
    @classmethod
    def known(cls, v):
        v = [c.upper() for c in v]
        bad = [c for c in v if c not in CHANNELS]
        if bad:
            raise ValueError(f"Unknown channel {', '.join(bad)}")
        return v


class TravelPeriod(Cat):
    effective_from: date
    effective_to: date
    days: list[Literal["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]] = list(WEEKDAYS)
    earliest_departure: Hhmm = "00:00"
    latest_departure: Hhmm = "23:59"

    @model_validator(mode="after")
    def order(self):
        if self.effective_to < self.effective_from:
            raise ValueError("Eff. Date To must be on or after Eff. Date From")
        if not self.days:
            raise ValueError("At least one operating day is required")
        return self


class TravelRestriction(Cat):
    periods: Annotated[list[TravelPeriod], Field(min_length=1)]


class PointOfSales(Cat):
    filter_type: Literal["eligible", "excluded", "all"] = "eligible"
    countries: UpperList = []
    cities: UpperList = []
    airports: UpperList = []
    zones: list[str] = []
    areas: list[str] = []  # ext
    only_cash_customers: bool = False
    payment_with_e_coupons: bool = False
    exception_value: Int0 | None = None  # ext

    # No location selected = no point-of-sale restriction (the design saves the form without any; see engine_view).


# ---------------------------------------------------------------- 14. Tickets … 18. Interline


class Tickets(Cat):
    max_tickets_per_pnr: Annotated[int, Field(ge=1, le=99)] = 9
    ticket_type: Literal["eticket", "paper", "both"] = "eticket"  # ext
    price_display: Literal["inclusive", "exclusive", "separate"] = "inclusive"  # ext
    receipt_required: Literal["no", "yes", "optional"] = "no"  # ext
    validity_days: Annotated[int | None, Field(ge=1, le=365)] = None  # ext (sent to Sales as ticketValidityDays)


class Ffp(Cat):
    mileage_accrual_rate_pct: Annotated[int, Field(ge=0, le=1000)] = 100
    economy_class_multiplier: Annotated[float, Field(ge=0)] = 1.0
    business_class_multiplier: Annotated[float, Field(ge=0)] = 1.5
    first_class_multiplier: Annotated[float, Field(ge=0)] = 2.0
    silver_tier_multiplier: Annotated[float, Field(ge=0)] = 1.25
    gold_tier_multiplier: Annotated[float, Field(ge=0)] = 1.5
    platinum_tier_multiplier: Annotated[float, Field(ge=0)] = 2.0
    titanium_tier_multiplier: Annotated[float, Field(ge=0)] = 3.0


class AdditionalRules(Cat):
    one_way_allowed: bool = True
    open_jaw_allowed: bool = False
    allow_multicity: bool = False
    open_jaw_type: Literal["single", "double"] = "single"
    sunday_rule: bool = True
    cancel_return_if_no_show: bool = True
    ow_as_half_rt: bool = False  # ext: an OW fare may be used as the ½RT (7.2 "doublable OW")
    tour_code_mandatory: bool = False  # ext (step 23)
    hip_all_points: bool = False  # ext (step 21, G28)


class TicketEndorsement(Cat):
    endorsement_text: Annotated[str, Field(max_length=147)] = "Non Endorsable / Non Re-Routable / Valid on BS"
    non_refundable: bool = False
    rerouting: Literal["allowed", "not_allowed", "with_restrictions"] = "not_allowed"  # ext


class InterlinePartner(Cat):
    code: Annotated[str, BeforeValidator(lambda v: v.strip().upper() if isinstance(v, str) else v), Field(pattern=r"^[A-Z0-9]{2,3}$")]
    name: Annotated[Text, Field(max_length=80)] = ""
    agreement_type: Literal["bilateral", "multilateral", "codeshare", "special_prorate"] = "bilateral"
    routes: Annotated[Text, Field(max_length=200)] = ""
    status: Literal["permitted", "not_permitted", "restricted"] = "permitted"
    fare_basis: Annotated[Text, Field(max_length=200)] = ""


class Interline(Cat):
    interline_status: Literal["permitted", "not_permitted", "restricted"] = "permitted"
    ticket_issuance: Literal["own_carrier", "any_partner", "specified"] = "own_carrier"
    journey_type: Literal["all", "ow_only", "rt_only"] = "all"
    allow_bsp: bool = True
    allow_arc: bool = True
    allow_sita: bool = False
    require_iata: bool = True
    partners: list[InterlinePartner] = []
    prorate_method: Literal["mileage", "arbitrary", "equal_split", "ual"] = "arbitrary"
    carrier_share: Annotated[float, Field(ge=0, le=100)] = 50
    prorate_currency: Annotated[str, Field(pattern=r"^[A-Z]{3}$")] = "USD"
    include_taxes_prorate: bool = False
    apply_yqyr: bool = True
    use_published_fares: bool = True
    endorsement_text: Annotated[Text, Field(max_length=147)] = ""
    reissue_permitted_by: Literal["any", "issuing_carrier", "none"] = "issuing_carrier"
    allow_refund_by_partner: bool = False
    require_mco: bool = False
    allow_eticket_interline: bool = True
    issuing_airlines: list[str] = []  # ext

    @model_validator(mode="before")
    @classmethod
    def legacy(cls, v):
        return upgrade("interline", v)


CATEGORIES: dict[str, type[Cat]] = {
    "eligibility": Eligibility, "day_time": DayTime, "seasonality": Seasonality, "flight_application": FlightApplication,
    "min_max_stay": MinMaxStay, "stopover": Stopover, "transfer": Transfer, "combinations": Combinations, "blackouts": Blackouts,
    "time_limit_management": TimeLimitManagement, "sales_restriction": SalesRestriction, "travel_restriction": TravelRestriction,
    "point_of_sales": PointOfSales, "tickets": Tickets, "ffp": Ffp, "additional_rules": AdditionalRules,
    "ticket_endorsement": TicketEndorsement, "interline": Interline,
}

#: Categories the design marks Required (CreateRules.html `required: true`); enforced by the Create Rules screen.
REQUIRED_CATEGORIES = ("eligibility", "day_time", "seasonality", "min_max_stay")


# ---------------------------------------------------------------- older stored shapes


def upgrade(cat: str, cfg: Any) -> Any:
    """Turn a pre-v3 category config into the current shape (idempotent; anything not a dict is returned as is)."""
    if not isinstance(cfg, dict):
        return cfg
    d = dict(cfg)
    if cat == "min_max_stay" and "rows" in d and not ({"minStay", "maxStay", "min_stay", "max_stay"} & d.keys()):
        rows = d.pop("rows") or []
        r0 = rows[0] if rows and isinstance(rows[0], dict) else {}
        d["minStay"] = [{"duration": _first(r0, "minStayDays", "min_stay_days") or 0, "unit": "Days"}]
        mx = _first(r0, "maxStayDays", "max_stay_days")
        d["maxStay"] = [{"duration": 365 if mx is None else mx, "unit": "Days"}]
    elif cat == "stopover" and {"firstStopoverCharge", "additionalStopoverCharge", "stopoverCurrency", "first_stopover_charge",
                                "additional_stopover_charge", "stopover_currency"} & d.keys():
        first = _pop(d, "firstStopoverCharge", "first_stopover_charge")
        add = _pop(d, "additionalStopoverCharge", "additional_stopover_charge")
        ccy = _pop(d, "stopoverCurrency", "stopover_currency") or "USD"
        if "charges" not in d:
            d["charges"] = [{"amount": first or 0, "currency": ccy}] + ([{"amount": add, "currency": ccy}] if add is not None else [])
    elif cat == "combinations":
        _pop(d, "geoScope", "geo_scope")
    elif cat == "sales_restriction":
        bh = _first(d, "bookingHours", "booking_hours")
        periods = _first(d, "periods")
        if isinstance(bh, dict) and periods:
            d.pop("bookingHours", None), d.pop("booking_hours", None)
            d["periods"] = [{"bookingStartTime": bh.get("start", "00:00"), "bookingEndTime": bh.get("end", "23:59"), **p} if isinstance(p, dict) else p
                            for p in periods]
    elif cat == "interline" and {"interlineAllowed", "interline_allowed", "partnerAirlines", "partner_airlines", "allowInterlineBsp",
                                 "allowInterlineArc", "allow_interline_bsp", "allow_interline_arc"} & d.keys():
        allowed = _pop(d, "interlineAllowed", "interline_allowed")
        if allowed is not None:
            d.setdefault("interlineStatus", {"yes": "permitted", "no": "not_permitted"}.get(allowed, allowed))
        partners = _pop(d, "partnerAirlines", "partner_airlines")
        if partners:
            d.setdefault("partners", [{"code": p} for p in partners])
        for old, new in (("allowInterlineBsp", "allowBsp"), ("allow_interline_bsp", "allowBsp"), ("allowInterlineArc", "allowArc"), ("allow_interline_arc", "allowArc")):
            if old in d:
                d.setdefault(new, d.pop(old))
        if _first(d, "ticketIssuance", "ticket_issuance") == "specified_partners":
            d["ticketIssuance"] = "specified"
            d.pop("ticket_issuance", None)
    return d


def validate_categories(categories: dict) -> tuple[dict, dict[str, str]]:
    """(normalised categories in camelCase with defaults filled, field errors keyed `categories.<cat>.<field>`)."""
    from app.resources.settings import validate_bands

    out, errors = {}, {}
    if not isinstance(categories, dict):
        return {}, {"categories": "Categories must be an object {categoryId: config}"}
    for cat, cfg in categories.items():
        model = CATEGORIES.get(cat)
        if model is None:
            errors[f"categories.{cat}"] = f"Unknown rule category (use {', '.join(CATEGORIES)})"
            continue
        try:
            m = model.model_validate(cfg or {})
        except ValidationError as ve:
            for err in ve.errors():
                loc = ".".join(str(p) for p in err["loc"])
                msg = err["msg"].removeprefix("Value error, ")
                errors.setdefault(f"categories.{cat}" + (f".{loc}" if loc else ""), msg)
            continue
        data = m.model_dump(mode="json", by_alias=True)
        if cat == "time_limit_management" and data.get("bands"):
            errors.update(validate_bands(data["bands"], f"categories.{cat}.bands"))
        out[cat] = data
    return out, errors


# ---------------------------------------------------------------- what the engine reads

TL_CHANNEL_KEYS = ("backOffice", "frontOffice", "extranetAgency", "gds")


def _days(row: dict) -> float:
    return (row.get("duration") or 0) * STAY_UNIT_DAYS.get(row.get("unit") or "Days", 1)


def engine_view(categories: dict | None) -> dict:
    """A stored rule's categories as the engine reads them: older shapes upgraded, plus derived keys:

    - min_max_stay.minRows / maxRows: [{from, to, days}] (durations in days; Months = 365/12 days)
    - stopover.maxStopovers is 0 when stopovers are not permitted
    - time_limit_management.bands: the design's rule rows, applied to every channel
    - interline.interlineAllowed: yes / no / restricted
    """
    out: dict = {}
    for cat, cfg in (categories or {}).items():
        if not isinstance(cfg, dict):
            continue
        c = upgrade(cat, cfg)
        if cat == "min_max_stay":
            c["minRows"] = [{"from": r.get("effectiveFrom"), "to": r.get("effectiveTo"), "days": _days(r)} for r in c.get("minStay") or []]
            c["maxRows"] = [{"from": r.get("effectiveFrom"), "to": r.get("effectiveTo"), "days": _days(r)} for r in c.get("maxStay") or []]
        elif cat == "stopover":
            c.setdefault("maxStopovers", 2)
            if c.get("permitted") is False:
                c["maxStopovers"] = 0
            c.setdefault("charges", [])
        elif cat == "time_limit_management" and c.get("rules"):
            bands = []
            for r in c["rules"]:
                try:
                    bands.append(TlmRule.model_validate(r).band())
                except ValidationError:
                    continue
            c["bands"] = {ch: bands for ch in TL_CHANNEL_KEYS}
        elif cat == "point_of_sales" and not any(c.get(f) for f in ("countries", "cities", "airports", "zones", "areas")):
            c["filterType"] = "all"
        elif cat == "interline":
            st = c.get("interlineStatus", "permitted")
            c["interlineAllowed"] = {"permitted": "yes", "not_permitted": "no"}.get(st, st)
        out[cat] = c
    return out
