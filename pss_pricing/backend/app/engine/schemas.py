"""Engine request and response models (camelCase JSON). These are the integration contract for Sales and the UI."""

from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import BeforeValidator, Field

from app.resources.common import Ccy, Channel, Country, Iata, Upper
from app.schemas import ApiModel


def _rbd(v: Any) -> Any:
    """Sales/Inventory NAVS strings like "K9" mean letter K: keep the first letter only."""
    if isinstance(v, str):
        v = v.strip().upper()
        return v[:1] if v else None
    return v


Rbd = Annotated[str | None, BeforeValidator(_rbd), Field(description="RBD letter (NAVS strings like \"K9\" are cut to \"K\")")]
HHMM = Annotated[str | None, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$", description="Local time HH:MM at the airport")]


class SegmentIn(ApiModel):
    seg_no: Annotated[int | None, Field(description="Default: position in the list, from 1")] = None
    type: Literal["AIR", "SURFACE"] = "AIR"
    origin: Iata
    destination: Iata
    departure_date: Annotated[date | None, Field(description="Local departure date (required for AIR unless datedFlightId resolves it)")] = None
    departure_time: HHMM = None
    arrival_date: date | None = None
    arrival_time: HHMM = None
    flight_number: Annotated[str | None, Field(description="e.g. BS141; flight-application rules match on it")] = None
    marketing_carrier: Upper | None = None
    operating_carrier: Upper | None = None
    dated_flight_id: Annotated[str | None, Field(description="Inventory dated flight id, e.g. BS141-2026-11-02; fills missing date/times from Inventory (quote only)")] = None
    rbd: Rbd = None
    cabin: Upper | None = None
    aircraft_type: Annotated[str | None, Field(description="IATA aircraft code, for tax exemptions")] = None


class PassengerIn(ApiModel):
    id: Annotated[str | None, Field(description="Your passenger id; echoed back")] = None
    type: Annotated[Upper | None, Field(description="ADT, CHD, INF or another active passenger type; derived from dob when omitted")] = None
    dob: Annotated[date | None, Field(description="Date of birth: the type is checked/derived from the age at the first departure")] = None
    infant_with_seat: bool = False


class QuoteRequest(ApiModel):
    request_id: str | None = None
    segments: Annotated[list[SegmentIn], Field(min_length=1, description="In travel order; contiguous (a SURFACE segment fills a gap)")]
    passengers: Annotated[list[PassengerIn], Field(min_length=1)]
    channel: Annotated[Channel, Field(description="BO | WEB | AGENCY | GDS (aliases FO, MOBILE → WEB; EXTRANET → AGENCY)")] = "WEB"
    pos: Annotated[Country, Field(description="Point-of-sale country, ISO 3166 alpha-2")] = "BD"
    ticketing_country: Country | None = None
    currency: Annotated[Ccy | None, Field(description="Payment currency; default the POS currency")] = None
    tour_code: Upper | None = None
    promo_code: Upper | None = None
    agency_id: str | None = None
    sale_at: Annotated[datetime | None, Field(description="Sale/ticketing instant (UTC); default now")] = None
    booking_at: Annotated[datetime | None, Field(description="When the booking was made (time limit); default saleAt")] = None
    allow_fallback: Annotated[bool, Field(description="Price unfiled routes with DUMMY_V1 (if enabled for the channel)")] = True
    include_trace: bool = True


class ShopJourney(ApiModel):
    journey_id: Annotated[str | None, Field(description="Your id for the journey; echoed back")] = None
    segments: Annotated[list[SegmentIn], Field(min_length=1, description="Segment `rbd` is ignored: each of `rbds` is priced on all segments")]
    rbds: Annotated[list[Annotated[str, BeforeValidator(_rbd)]], Field(min_length=1, description="RBD letters with seats (NAVS \"K9\" accepted)")]


class ShopRequest(ApiModel):
    journeys: Annotated[list[ShopJourney], Field(min_length=1, max_length=200)]
    passengers: Annotated[dict[str, int], Field(description='Counts per type, e.g. {"ADT": 2, "CHD": 1, "INF": 1}')] = {"ADT": 1}
    channel: Channel = "WEB"
    pos: Country = "BD"
    currency: Ccy | None = None
    tour_code: Upper | None = None
    promo_code: Upper | None = None
    agency_id: str | None = None
    sale_at: datetime | None = None
    allow_fallback: bool = True


# ---------------- responses (documented shapes; amounts are JSON numbers in the stated currency) ----------------


class TaxLine(ApiModel):
    code: str
    name: str
    amount: float
    seg_nos: list[int]
    refundable: bool
    include_in_revenue: bool
    included_in_base_fare: bool


class Amount(ApiModel):
    code: str
    amount: float


class Discount(ApiModel):
    type: str
    code: str
    amount: float
    currency: str
    comp_no: int | None = None


class PerPassenger(ApiModel):
    pax_id: str
    ptc: str
    fare: float = Field(description="Fare in pricingCurrency")
    fare_currency: str
    base_fare: float = Field(description="Fare in paymentCurrency (= equivalentFarePaid when the currencies differ)")
    equivalent_fare_paid: float | None
    surcharges: list[Amount]
    taxes: list[TaxLine]
    discounts: list[Discount]
    total: float
    fallback: bool


class PtcBreakdown(ApiModel):
    base: float
    surcharges: float
    taxes: float
    total: float
    tax_lines: list[Amount] = []


class PerSegment(ApiModel):
    seg_no: int
    origin: str
    destination: str
    flight_number: str | None
    dated_flight_id: str | None
    departure_date: date | None
    rbd: str
    fare_basis: str
    comp_no: int
    fallback: bool
    by_ptc: dict[str, PtcBreakdown]


class ComponentOut(ApiModel):
    comp_no: int
    origin: str = Field(alias="from")
    destination: str = Field(alias="to")
    seg_nos: list[int]
    direction: str
    half: bool
    market: dict
    via_points: list[dict]
    fare_basis: str
    rbd: str
    cabin: str | None
    rule_code: str | None
    fare_id: int | None
    source: Literal["PUBLISHED", "CONSTRUCTED", "FALLBACK"]
    construction: dict
    filed_currency: str
    fallback: bool
    per_ptc: dict[str, dict]


class PricingUnit(ApiModel):
    pu_no: int
    type: Literal["OW", "RT", "CT", "OJ"]
    components: list[ComponentOut]


class PtcTotal(ApiModel):
    count: int
    fare: float
    base: float
    surcharges: float
    taxes: float
    unit: float
    subtotal: float


class Totals(ApiModel):
    currency: str
    pricing_currency: str
    fare_total: float = Field(description="Σ fares in pricingCurrency (all passengers)")
    base: float
    surcharges: float
    taxes: float
    fees: float
    discounts: float
    grand: float
    by_ptc: dict[str, PtcTotal]


class QuoteResponse(ApiModel):
    quote_id: str
    request_id: str | None
    created_at: datetime
    expires_at: datetime
    pricing_data_version: int
    sale_at: datetime
    channel: str
    pos: str
    sale_indicator: Literal["SITI", "SITO", "SOTI", "SOTO"]
    journey_type: Literal["OW", "RT", "CT", "OJ"]
    jt_subtype: str | None
    multi_city: bool
    pricing_currency: str
    payment_currency: str
    rates_used: list[dict]
    pricing_units: list[PricingUnit]
    per_passenger: list[PerPassenger]
    per_segment: list[PerSegment]
    totals: Totals
    fare_calc_line: str
    fare_basis: str = Field(description="Fare bases per coupon joined with /")
    rules: dict
    penalties: list[dict]
    web_class: dict | None
    baggage: dict | None
    ticketing_time_limit: datetime
    fare_ttl: datetime | None
    time_limits: dict
    ttl_expired: bool
    fallback: Any = Field(description='false, or {formula: "DUMMY_V1", reason: [...], components: [compNo]}')
    warnings: list[str]
    trace: list[dict] | None


class ShopPax(ApiModel):
    base: float
    surcharges: float
    taxes: float
    total: float


class ShopPrice(ApiModel):
    rbd: str
    available: bool
    fare_basis: str | None = None
    fallback: bool = False
    currency: str | None = None
    adult: float | None = Field(None, description="ADT base fare per passenger")
    child: float | None = None
    infant: float | None = None
    tax_per_pax: float | None = Field(None, description="ADT taxes + surcharges per passenger")
    per_pax: dict[str, ShopPax] = {}
    total: float | None = Field(None, description="Grand total for the requested passenger mix")
    journey_type: str | None = None
    baggage: dict | None = Field(None, description="Free baggage of the filed fare: {unit, allowance, excessPerKg}; null when none is filed")
    refundable: bool | None = None
    changeable: bool | None = None
    error: dict | None = None


class ShopJourneyOut(ApiModel):
    journey_id: str | None
    prices: dict[str, ShopPrice]


class ShopResponse(ApiModel):
    pricing_data_version: int
    currency: str
    sale_at: datetime
    elapsed_ms: float
    journeys: list[ShopJourneyOut]


class RepriceRequest(ApiModel):
    quote_id: str
    sale_at: datetime | None = None


class CouponIn(ApiModel):
    seg_no: int
    status: Annotated[Upper, Field(description="OPEN, FLOWN, CHECKED_IN, BOARDED, EXCHANGED, REFUNDED, VOID")] = "OPEN"


class ReissueRequest(ApiModel):
    original_quote_id: Annotated[str, Field(description="The quote the ticket was issued on")]
    ticket_number: str | None = None
    issued_at: Annotated[datetime | None, Field(description="Default: the original quote's saleAt")] = None
    coupons: Annotated[list[CouponIn], Field(description="Coupon statuses of the original ticket; default all OPEN")] = []
    new_segments: Annotated[list[SegmentIn], Field(min_length=1, description="UNUSED ticket: the whole new itinerary. PARTIALLY_USED: the new remaining segments")]
    action_at: datetime | None = None
    reissue_count: Annotated[int, Field(ge=0, description="Reissues already made on this ticket (first change free)")] = 0
    channel: Channel | None = None
    pos: Country | None = None


class RefundRequest(ApiModel):
    original_quote_id: str
    ticket_number: str | None = None
    issued_at: datetime | None = None
    coupons: list[CouponIn] = []
    action_at: datetime | None = None
    void: Annotated[bool, Field(description="Ask for a void (within the void window)")] = False


class TransactionIn(ApiModel):
    type: Literal["ISSUE", "REISSUE", "EXCHANGE", "REFUND", "VOID"]
    quote_id: Annotated[str | None, Field(description="ISSUE: the fare quote. REISSUE / REFUND: the reissue or refund quote")] = None
    ticket_number: Annotated[str, Field(min_length=3, max_length=20, description="Inventory's ticket number (D10)")]
    original_ticket_number: str | None = None
    conjunction_numbers: list[str] = []
    pnr: str = ""
    pax_id: Annotated[str | None, Field(description="Which passenger of the quote (default the first)")] = None
    fop: Annotated[dict | None, Field(description="{type: CASH|INV|CC, ccType?, ccLast4?, invoiceAccount?} — never a full card number")] = None
    commission: Annotated[dict | None, Field(description="{rate} (% of the fare basis) or {amount}")] = None
    channel: Channel | None = None
    pos: Country | None = None
    office_id: str = ""
    agency_id: str = ""
    transaction_at: datetime | None = None


class TaxSimRequest(ApiModel):
    departure: Iata
    arrival: Iata
    issuing_country: Country = "BD"
    pax_type: Upper = "ADT"
    fare_basis: Upper | None = None
    rbd: Rbd = None
    trip_date: date
    return_date: Annotated[date | None, Field(description="Return of the RT simulation (default trip date + 7 days)")] = None
    currency: Ccy | None = None
    channel: Channel = "WEB"
    point_of_sale: Country | None = None
    international_legs: Annotated[bool, Field(description="Applicability: include taxes flagged for international legs")] = True
    domestic_legs: Annotated[bool, Field(description="Applicability: include taxes flagged for domestic legs")] = True
