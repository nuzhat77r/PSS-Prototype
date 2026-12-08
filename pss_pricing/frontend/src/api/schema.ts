// Generated from the Pricing API OpenAPI (GET /api/v1/openapi.json). Do not edit by hand.

export interface AddOnIn {
  /** The add-on point, e.g. CGP */
  point: string
  /** The gateway with the published fare, e.g. DAC */
  gateway: string
  /** Applies to published fares of this RBD (null = any) */
  rbdCode?: string | null
  /** …or of this fare class only */
  fareClassCode?: string | null
  currency: string
  owAmount: number
  ptc: string
  status: string
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

export interface AddOnOut {
  id: number
  point: string
  gateway: string
  rbdCode: string | null
  fareClassCode: string | null
  currency: string
  owAmount: number
  ptc: string
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export interface Amount {
  code: string
  amount: number
}

export interface AncillaryIn {
  /** Inventory ancillary code (e.g. XBAG10, SEAT-LEG) or SSR code (e.g. WCHR) */
  code: string
  kind: "ANCILLARY" | "SSR"
  name: string
  currency: string
  pricingUnit: "PER_SEGMENT" | "PER_JOURNEY" | "PER_PASSENGER" | "PER_KG" | "PER_ITEM"
  taxHandling: "INCLUSIVE" | "EXCLUSIVE" | "EXEMPT"
  taxPercent: number
  /** {"ADT": 1500, "CHD": 1500, "INF": 0}; ADT required */
  basePrices: Record<string, number>
  routePrices: RoutePrice[]
  channels: string[]
  fareClasses: string[]
  maxQtyPerBooking: number
  exchangeable: boolean
  refundable: boolean
  emdSubcode?: string | null
  emdType: "A" | "S"
  notes: string
  status: string
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

export interface AncillaryOut {
  id: number
  code: string
  kind: string
  name: string
  currency: string
  pricingUnit: string
  taxHandling: string
  taxPercent: number
  basePrices: Record<string, unknown>
  routePrices: Record<string, unknown>[]
  channels: string[]
  fareClasses: string[]
  maxQtyPerBooking: number
  exchangeable: boolean
  refundable: boolean
  emdSubcode: string | null
  emdType: string
  notes: string
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export interface CheckIn {
  fareClassCodes: string[]
  seasonCode?: string | null
  origin?: string | null
  destination?: string | null
  ptc?: string | null
  days: number
  onlyProblems: boolean
}

export interface CheckIssue {
  ruleCode: string
  severity: "WARNING" | "ERROR"
  message: string
}

export interface CheckOut {
  counts: Record<string, number>
  results: CheckResult[]
  /** Routes/RBDs priced with DUMMY_V1 in the last `days` days: file fares for them */
  fallbackPriced: FallbackRoute[]
}

export interface CheckResult {
  fareId: number
  status: "PASS" | "WARNING" | "ERROR"
  fareBasis: string
  route: string
  passengerType: string
  issues: CheckIssue[]
}

export interface ComponentOut {
  compNo: number
  from: string
  to: string
  segNos: number[]
  direction: string
  half: boolean
  market: Record<string, unknown>
  viaPoints: Record<string, unknown>[]
  fareBasis: string
  rbd: string
  cabin: string | null
  ruleCode: string | null
  fareId: number | null
  source: "PUBLISHED" | "CONSTRUCTED" | "FALLBACK"
  construction: Record<string, unknown>
  filedCurrency: string
  fallback: boolean
  perPtc: Record<string, Record<string, unknown>>
}

export interface CopyIn {
  sourceFareBases: string[]
  targetFareBases: string[]
  /** Delete the targets' existing penalties first; else merge */
  removeExisting: boolean
}

export interface CouponIn {
  segNo: number
  /** OPEN, FLOWN, CHECKED_IN, BOARDED, EXCHANGED, REFUNDED, VOID */
  status: string
}

export interface Discount {
  type: string
  code: string
  amount: number
  currency: string
  compNo?: number | null
}

export interface DuplicateIn {
  /** Fares to copy; empty = every fare matching origin/destination */
  fareIds: number[]
  origin?: string | null
  destination?: string | null
  /** OPPOSITE: same fare in the reverse direction; COPY: same route to targetSeasonCode */
  mode: "OPPOSITE" | "COPY"
  targetSeasonCode?: string | null
}

export interface DuplicateOut {
  created: number[]
  skipped: Record<string, unknown>[]
}

export interface ExchangeRateIn {
  /** ISO 4217 */
  code: string
  name: string
  /** BDT per 1 unit (USD ≈ 122) */
  rate?: number | null
  decimals: number
  /** default 10^-decimals */
  roundingUnit?: number | null
  roundingMode: string
  status: string
}

export interface ExchangeRateOut {
  id: number
  code: string
  name: string
  /** BDT per 1 unit of this currency (D2) */
  rate: number | null
  decimals: number
  roundingUnit: number
  roundingMode: string
  isBase: boolean
  status: string
  rateEffectiveAt: string | null
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
}

export interface ExemptionItem {
  fareClassCode: string
  exempt: boolean
}

export interface ExemptionOut {
  fareClassCode: string
  name: string
  rbdCode: string
  exempt: boolean
}

export interface Exemptions {
  paxTypes?: string[]
  fareBases?: string[]
  aircraftTypes?: string[]
  channels?: string[]
  /** POS country codes (or office ids) */
  pointsOfSale?: string[]
  cabins?: string[]
  originAirports?: string[]
}

export interface ExemptionsIn {
  items: ExemptionItem[]
}

export interface FallbackRoute {
  route: string
  rbd: string
  quotes: number
}

export interface FareClassIn {
  carrierCode: string
  /** Fare basis, ≤ 8 chars; by convention starts with the RBD */
  code: string
  name: string
  description: string
  /** Inventory RBD letter (validated against Inventory active RBDs) */
  rbdCode: string
  cabinCode: string
  level: number
  /** A new code creates a DRAFT rule stub */
  ruleCode: string
  timeLimitCode?: string | null
  broadcastToGds: boolean
  staffTravel: boolean
  directional: boolean
  derived: boolean
  derivedFromId?: number | null
  prbdCode?: string | null
  iataTaxExempt: boolean
  refundable: boolean
  changeable: boolean
  bookingFrom?: string | null
  bookingTo?: string | null
  travelFrom?: string | null
  travelTo?: string | null
  status: string
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

export interface FareClassOut {
  id: number
  carrierCode: string
  code: string
  name: string
  description: string
  rbdCode: string
  cabinCode: string
  level: number
  ruleCode: string
  timeLimitCode: string | null
  broadcastToGds: boolean
  staffTravel: boolean
  directional: boolean
  derived: boolean
  derivedFromId: number | null
  prbdCode: string | null
  iataTaxExempt: boolean
  refundable: boolean
  changeable: boolean
  bookingFrom: string | null
  bookingTo: string | null
  travelFrom: string | null
  travelTo: string | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export interface FareIn {
  /** An ACTIVE fare class */
  fareClassCode: string
  /** null = all year */
  seasonCode?: string | null
  origin: string
  destination: string
  /** Active currency, or NR (not rated, never saleable) */
  currency: string
  ptc: string
  owAmount?: number | null
  rtAmount?: number | null
  yq: number
  yr: number
  gdsOwAmount?: number | null
  gdsRtAmount?: number | null
  gdsYq?: number | null
  gdsYr?: number | null
  baggageUnit: "KG" | "PC"
  baggageAllowance?: number | null
  excessPerKg?: number | null
  /** BO, WEB, AGENCY, GDS; empty = all */
  channels: string[]
  ruleCode?: string | null
  routingType: "ROUTING" | "MILEAGE"
  mpm?: number | null
  derivedFromFareId?: number | null
  derivationPct?: number | null
  status: string
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

export interface FareOut {
  id: number
  fareClassId: number
  fareClassCode: string
  rbdCode: string
  seasonId: number | null
  seasonCode: string | null
  origin: string
  destination: string
  currency: string
  ptc: string
  owAmount: number | null
  rtAmount: number | null
  yq: number
  yr: number
  gdsOwAmount: number | null
  gdsRtAmount: number | null
  gdsYq: number | null
  gdsYr: number | null
  baggageUnit: string
  baggageAllowance: number | null
  excessPerKg: number | null
  channels: string[]
  ruleCode: string | null
  routingType: string
  mpm: number | null
  derivedFromFareId: number | null
  derivationPct: number | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export interface GlobalModIn {
  currency: string
  fareMode: "SET" | "ADJUST"
  /** SET: "5000"; ADJUST: "+500", "-10%"; empty = unchanged */
  owFare?: string | null
  rtFare?: string | null
  gdsOwFare?: string | null
  gdsRtFare?: string | null
  taxMode: "SET" | "ADJUST"
  yq?: string | null
  yr?: string | null
  gdsYq?: string | null
  gdsYr?: string | null
  baggageAllowance?: number | null
  excessPerKg?: number | null
  createIfNotExist: boolean
  updateDerivedFares: boolean
  fareClassCodes: string[]
  /** null in the list = the all-year rows */
  seasonCodes: (string | null)[]
  legs: Leg[]
  passengerTypes: string[]
}

export interface HistoryOut {
  id: number
  entity: string
  entityId: string
  label: string
  action: string
  details: string
  before: unknown
  after: unknown
  user: string
  at: string
  jobId: number | null
  pricingDataVersion: number
}

export interface InfoLine {
  icon?: "baggage" | "meal" | "wifi" | "seat" | "cancel" | null
  description?: string
  customText?: string
  order?: number
}

export interface JobOut {
  id: number
  type: string
  description: string
  status: string
  params: unknown
  result: unknown
  log: unknown
  total: number
  processed: number
  error: string | null
  createdAt: string
  createdBy: string
  startedAt: string | null
  finishedAt: string | null
}

export interface Leg {
  origin: string
  destination: string
}

export interface OtherServiceIn {
  name: string
  position: "STANDARD" | "CUSTOM"
  /** FO, BO, EXTRANET */
  channels: string[]
  linkedSsr?: string | null
  unitOfService: "PERCENTAGE" | "FIXED_AMOUNT" | "SERVICE_UNIT"
  exchangeable: boolean
  refundable: boolean
  baseFare?: number | null
  taxes?: number | null
  currency?: string | null
  rfic?: string | null
  emdSubcode?: string | null
  emdType?: "EMD_S" | "EMD_A" | null
  status: string
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

export interface OtherServiceOut {
  id: number
  name: string
  position: string
  channels: string[]
  linkedSsr: string | null
  unitOfService: string
  exchangeable: boolean
  refundable: boolean
  baseFare: number | null
  taxes: number | null
  fareInclTax?: number | null
  currency: string | null
  rfic: string | null
  emdSubcode: string | null
  emdType: string | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  updatedAt: string
  updatedBy: string
}

export interface PaginatedAddOnOut {
  items: AddOnOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedAncillaryOut {
  items: AncillaryOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedExchangeRateOut {
  items: ExchangeRateOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedFareClassOut {
  items: FareClassOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedFareOut {
  items: FareOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedHistoryOut {
  items: HistoryOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedJobOut {
  items: JobOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedOtherServiceOut {
  items: OtherServiceOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedPassengerTypeOut {
  items: PassengerTypeOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedPenaltyOut {
  items: PenaltyOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedPosCurrencyOut {
  items: PosCurrencyOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedPromoOut {
  items: PromoOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedRestrictionOut {
  items: RestrictionOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedRuleOut {
  items: RuleOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedSeasonOut {
  items: SeasonOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedTaxOut {
  items: TaxOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedTemplateOut {
  items: TemplateOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedTourCodeOut {
  items: TourCodeOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedWaiverOut {
  items: WaiverOut[]
  total: number
  page: number
  pageSize: number
}

export interface PaginatedWebClassOut {
  items: WebClassOut[]
  total: number
  page: number
  pageSize: number
}

export interface PassengerIn {
  /** Your passenger id; echoed back */
  id?: string | null
  /** ADT, CHD, INF or another active passenger type; derived from dob when omitted */
  type?: string | null
  /** Date of birth: the type is checked/derived from the age at the first departure */
  dob?: string | null
  infantWithSeat: boolean
}

export interface PassengerTypeIn {
  /** IATA code, exactly 3 letters (ADT, CHD, INF, STU…) */
  code: string
  designation: string
  description: string
  type: string
  language: string
  minAge?: number | null
  maxAge?: number | null
  /** % of the adult base fare (D5, last resort) */
  pricePercentage: number
  /** 0 = lap infant */
  seatsOccupied: number
  ticketCount: number
  birthDateRequired: boolean
  includeByDefault: boolean
  displayFrontOffice: boolean
  displayBackOffice: boolean
  displayExtranet: boolean
  exportToAtpco: boolean
  regroupmentCode: string
  ssrCode?: string | null
  status: string
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

export interface PassengerTypeOut {
  id: number
  code: string
  designation: string
  description: string
  type: string
  language: string
  minAge: number | null
  maxAge: number | null
  pricePercentage: number
  seatsOccupied: number
  ticketCount: number
  birthDateRequired: boolean
  includeByDefault: boolean
  displayFrontOffice: boolean
  displayBackOffice: boolean
  displayExtranet: boolean
  exportToAtpco: boolean
  regroupmentCode: string
  ssrCode: string | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
}

export interface PenaltyIn {
  /** Journey or component origin (ALL = any) */
  origin: string
  destination: string
  fareClasses: string[]
  /** ADT, CHD, INF (with seat), INS (without seat)… */
  paxTypes: string[]
  atpcoReference: string
  reissue?: PenaltySection | null
  refund?: PenaltySection | null
  void?: PenaltySection | null
  status: string
  /** Required (NFR 3.3) */
  effectiveFrom: string
  effectiveTo?: string | null
}

export interface PenaltyOut {
  id: number
  origin: string
  destination: string
  fareClasses: string[]
  paxTypes: string[]
  atpcoReference: string
  reissue: Record<string, unknown> | null
  refund: Record<string, unknown> | null
  void: Record<string, unknown> | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export interface PenaltyRow {
  /** Units before departure (> 0), 0 = at departure, negative = after departure (no-show) */
  whenValue?: number | null
  timeUnit?: "DAYS" | "HOURS" | "MINUTES" | "NO_SHOW"
  timing?: string
  legScope?: "FIRST_LEG" | "RETURN_LEG" | "BOTH_LEGS"
  unit?: "AMOUNT" | "PERCENTAGE"
  amountAdt?: number
  /** default round(ADT × 0.75) */
  amountChd?: number | null
  /** INF with seat; default round(ADT × 0.5). INS (no seat) is always 0 */
  amountInf?: number | null
}

export interface PenaltySection {
  name?: string | null
  currency: string
  firstChangeFree?: "NA" | "FIRST_LEG" | "RETURN_LEG" | "BOTH_LEGS"
  rows: PenaltyRow[]
}

export interface PerPassenger {
  paxId: string
  ptc: string
  /** Fare in pricingCurrency */
  fare: number
  fareCurrency: string
  /** Fare in paymentCurrency (= equivalentFarePaid when the currencies differ) */
  baseFare: number
  equivalentFarePaid: number | null
  surcharges: Amount[]
  taxes: TaxLine[]
  discounts: Discount[]
  total: number
  fallback: boolean
}

export interface PerSegment {
  segNo: number
  origin: string
  destination: string
  flightNumber: string | null
  datedFlightId: string | null
  departureDate: string | null
  rbd: string
  fareBasis: string
  compNo: number
  fallback: boolean
  byPtc: Record<string, PtcBreakdown>
}

export interface PosCurrencyIn {
  /** POS country (ISO 3166 alpha-2) */
  country: string
  /** Sale currencies allowed at this POS */
  currencies: string[]
  defaultCurrency: string
  status: string
}

export interface PosCurrencyOut {
  id: number
  country: string
  currencies: string[]
  defaultCurrency: string
  status: string
  updatedAt: string
  updatedBy: string
}

export interface PricingUnit {
  puNo: number
  type: "OW" | "RT" | "CT" | "OJ"
  components: ComponentOut[]
}

export interface PromoIn {
  code: string
  description: string
  discountMode: "PERCENTAGE" | "FIXED_AMOUNT"
  discountValue: number
  currency?: string | null
  channels: string[]
  status: string
  /** Validity begins (sale date) */
  effectiveFrom?: string | null
  /** Validity ends (sale date) */
  effectiveTo?: string | null
}

export interface PromoOut {
  id: number
  code: string
  description: string
  discountMode: string
  discountValue: number
  currency: string | null
  channels: string[]
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  updatedAt: string
  updatedBy: string
}

export interface PtcBreakdown {
  base: number
  surcharges: number
  taxes: number
  total: number
  taxLines?: Amount[]
}

export interface PtcTotal {
  count: number
  fare: number
  base: number
  surcharges: number
  taxes: number
  unit: number
  subtotal: number
}

export interface QuoteRequest {
  requestId?: string | null
  /** In travel order; contiguous (a SURFACE segment fills a gap) */
  segments: SegmentIn[]
  passengers: PassengerIn[]
  /** BO | WEB | AGENCY | GDS (aliases FO, MOBILE → WEB; EXTRANET → AGENCY) */
  channel?: string
  /** Point-of-sale country, ISO 3166 alpha-2 */
  pos?: string
  ticketingCountry?: string | null
  /** Payment currency; default the POS currency */
  currency?: string | null
  tourCode?: string | null
  promoCode?: string | null
  agencyId?: string | null
  /** Sale/ticketing instant (UTC); default now */
  saleAt?: string | null
  /** When the booking was made (time limit); default saleAt */
  bookingAt?: string | null
  /** Price unfiled routes with DUMMY_V1 (if enabled for the channel) */
  allowFallback?: boolean
  includeTrace?: boolean
}

export interface QuoteResponse {
  quoteId: string
  requestId: string | null
  createdAt: string
  expiresAt: string
  pricingDataVersion: number
  saleAt: string
  channel: string
  pos: string
  saleIndicator: "SITI" | "SITO" | "SOTI" | "SOTO"
  journeyType: "OW" | "RT" | "CT" | "OJ"
  jtSubtype: string | null
  multiCity: boolean
  pricingCurrency: string
  paymentCurrency: string
  ratesUsed: Record<string, unknown>[]
  pricingUnits: PricingUnit[]
  perPassenger: PerPassenger[]
  perSegment: PerSegment[]
  totals: Totals
  fareCalcLine: string
  /** Fare bases per coupon joined with / */
  fareBasis: string
  rules: Record<string, unknown>
  penalties: Record<string, unknown>[]
  webClass: Record<string, unknown> | null
  baggage: Record<string, unknown> | null
  ticketingTimeLimit: string
  fareTtl: string | null
  timeLimits: Record<string, unknown>
  ttlExpired: boolean
  /** false, or {formula: "DUMMY_V1", reason: [...], components: [compNo]} */
  fallback: unknown
  warnings: string[]
  trace: Record<string, unknown>[] | null
}

export interface RateHistoryOut {
  id: number
  currencyCode: string
  changedAt: string
  oldRate: number | null
  newRate: number | null
  changeType: string
  effectiveAt: string
  modifiedBy: string
  status: string
}

export interface RefundRequest {
  originalQuoteId: string
  ticketNumber?: string | null
  issuedAt?: string | null
  coupons?: CouponIn[]
  actionAt?: string | null
  /** Ask for a void (within the void window) */
  void?: boolean
}

export interface ReissueRequest {
  /** The quote the ticket was issued on */
  originalQuoteId: string
  ticketNumber?: string | null
  /** Default: the original quote's saleAt */
  issuedAt?: string | null
  /** Coupon statuses of the original ticket; default all OPEN */
  coupons?: CouponIn[]
  /** UNUSED ticket: the whole new itinerary. PARTIALLY_USED: the new remaining segments */
  newSegments: SegmentIn[]
  actionAt?: string | null
  /** Reissues already made on this ticket (first change free) */
  reissueCount?: number
  channel?: string | null
  pos?: string | null
}

export interface RepriceRequest {
  quoteId: string
  saleAt?: string | null
}

export interface RestrictionIn {
  source: string
  destination: string
  restricted: boolean
}

export interface RestrictionOut {
  id: number
  source: string
  destination: string
  restricted: boolean
  updatedAt: string
  updatedBy: string
}

export interface RoutePrice {
  origin: string
  destination: string
  adultPrice: number
  childPrice?: number | null
  infantPrice?: number | null
  currency: string
  priority?: number
}

export interface RuleIn {
  /** Rule code, e.g. BD02, SAVER01 */
  code: string
  carrier: string
  name?: string | null
  description: string
  fareType?: string | null
  ruleType?: string | null
  priority: string
  /** {categoryId: config}; ids: eligibility, day_time, seasonality, flight_application, min_max_stay, stopover, transfer, combinations, blackouts, time_limit_management, sales_restriction, travel_restriction, point_of_sales, tickets, ffp, additional_rules, ticket_endorsement, interline */
  categories: Record<string, unknown>
  status: string
}

export interface RuleOut {
  id: number
  code: string
  carrier: string
  name: string
  description: string
  fareType: string | null
  ruleType: string | null
  priority: string
  categories: Record<string, unknown>
  status: string
  version: number
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
}

export interface ScheduleIn {
  newRate: number
  /** GMT instant the rate applies from (must be in the future) */
  effectiveAt: string
}

export interface ScheduleOut {
  id: number
  currencyCode: string
  newRate: number
  effectiveAt: string
  status: string
  createdAt: string
  createdBy: string
}

export interface SeasonIn {
  code: string
  name: string
  startDate: string
  endDate: string
  status: string
}

export interface SeasonOut {
  id: number
  code: string
  name: string
  startDate: string
  endDate: string
  status: string
  createdAt: string
  updatedAt: string
  updatedBy: string
}

export interface SectorIn {
  /** IATA airport or ALL */
  departure: string
  arrival: string
  mode: "VALUE" | "PERCENTAGE"
  amount: number
  /** Required for VALUE; PERCENTAGE takes the fare's currency */
  currency?: string | null
  effectiveDate: string
}

export interface SectorOut {
  id: number
  departure: string
  arrival: string
  mode: string
  amount: number
  currency: string | null
  effectiveDate: string
}

export interface SegmentIn {
  /** Default: position in the list, from 1 */
  segNo?: number | null
  type: "AIR" | "SURFACE"
  origin: string
  destination: string
  /** Local departure date (required for AIR unless datedFlightId resolves it) */
  departureDate?: string | null
  /** Local time HH:MM at the airport */
  departureTime?: string | null
  arrivalDate?: string | null
  /** Local time HH:MM at the airport */
  arrivalTime?: string | null
  /** e.g. BS141; flight-application rules match on it */
  flightNumber?: string | null
  marketingCarrier?: string | null
  operatingCarrier?: string | null
  /** Inventory dated flight id, e.g. BS141-2026-11-02; fills missing date/times from Inventory (quote only) */
  datedFlightId?: string | null
  /** RBD letter (NAVS strings like "K9" are cut to "K") */
  rbd?: string | null
  cabin?: string | null
  /** IATA aircraft code, for tax exemptions */
  aircraftType?: string | null
}

export interface SegmentPair {
  origin: string
  destination: string
}

export interface ShopJourney {
  /** Your id for the journey; echoed back */
  journeyId?: string | null
  /** Segment `rbd` is ignored: each of `rbds` is priced on all segments */
  segments: SegmentIn[]
  /** RBD letters with seats (NAVS "K9" accepted) */
  rbds: string[]
}

export interface ShopJourneyOut {
  journeyId: string | null
  prices: Record<string, ShopPrice>
}

export interface ShopPax {
  base: number
  surcharges: number
  taxes: number
  total: number
}

export interface ShopPrice {
  rbd: string
  available: boolean
  fareBasis?: string | null
  fallback?: boolean
  currency?: string | null
  /** ADT base fare per passenger */
  adult?: number | null
  child?: number | null
  infant?: number | null
  /** ADT taxes + surcharges per passenger */
  taxPerPax?: number | null
  perPax?: Record<string, ShopPax>
  /** Grand total for the requested passenger mix */
  total?: number | null
  journeyType?: string | null
  error?: Record<string, unknown> | null
}

export interface ShopRequest {
  journeys: ShopJourney[]
  /** Counts per type, e.g. {"ADT": 2, "CHD": 1, "INF": 1} */
  passengers?: Record<string, number>
  channel?: string
  pos?: string
  currency?: string | null
  tourCode?: string | null
  promoCode?: string | null
  agencyId?: string | null
  saleAt?: string | null
  allowFallback?: boolean
}

export interface ShopResponse {
  pricingDataVersion: number
  currency: string
  saleAt: string
  elapsedMs: number
  journeys: ShopJourneyOut[]
}

export interface StatusChange {
  status?: string | null
}

export interface TaxGlobalIn {
  taxCode: string
  applicableOnAllLegs: boolean
  departure?: string | null
  arrival?: string | null
  valuationType: "VALUE" | "PERCENTAGE"
  oldAmount?: number | null
  newAmount?: number | null
  oldCurrency?: string | null
  newCurrency?: string | null
  oldPercentage?: number | null
  newPercentage?: number | null
  /** Date of the new sector rows (default: today); older rows stay as history */
  effectiveDate?: string | null
}

export interface TaxIn {
  /** IATA tax code, e.g. BD, UT, E5 */
  taxCode: string
  taxName: string
  includeInRevenue: boolean
  refundable: boolean
  applicable: boolean
  taxForAllLegs: boolean
  includedInBaseFare: boolean
  journeyType?: "ONE_WAY" | "ROUND_TRIP" | "MULTI_CITY" | null
  flightTypes: "ALL" | "DIRECT_ONLY" | "CONNECTING_ONLY"
  international: boolean
  domestic: boolean
  isIata: boolean
  exemptibleByFareClass: boolean
  unit: "PER_COUPON" | "PER_JOURNEY"
  authority: string
  definition: string
  exemptions: Exemptions
  sectors: SectorIn[]
  status: string
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

export interface TaxLine {
  code: string
  name: string
  amount: number
  segNos: number[]
  refundable: boolean
  includeInRevenue: boolean
  includedInBaseFare: boolean
}

export interface TaxOut {
  id: number
  taxCode: string
  taxName: string
  includeInRevenue: boolean
  refundable: boolean
  applicable: boolean
  taxForAllLegs: boolean
  includedInBaseFare: boolean
  journeyType: string | null
  flightTypes: string
  international: boolean
  domestic: boolean
  isIata: boolean
  exemptibleByFareClass: boolean
  unit: string
  authority: string
  definition: string
  exemptions: Record<string, unknown>
  sectors: SectorOut[]
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export interface TaxSimRequest {
  departure: string
  arrival: string
  issuingCountry?: string
  paxType?: string
  fareBasis?: string | null
  /** RBD letter (NAVS strings like "K9" are cut to "K") */
  rbd?: string | null
  tripDate: string
  returnDate?: string | null
  currency?: string | null
  channel?: string
  pointOfSale?: string | null
}

export interface TemplateIn {
  code: string
  name: string
  description: string
  /** {"backOffice"|"frontOffice"|"extranetAgency"|"gds": [{fromMinutes, toMinutes, afterBookingMinutes, beforeFlightMinutes, status?}]} */
  bands: Record<string, unknown>
  status: string
}

export interface TemplateOut {
  id: number
  code: string
  name: string
  description: string
  bands: Record<string, unknown>
  status: string
  createdAt: string
  updatedAt: string
  updatedBy: string
  rulesCount: number
}

export interface Totals {
  currency: string
  pricingCurrency: string
  /** Σ fares in pricingCurrency (all passengers) */
  fareTotal: number
  base: number
  surcharges: number
  taxes: number
  fees: number
  discounts: number
  grand: number
  byPtc: Record<string, PtcTotal>
}

export interface TourCodeIn {
  code: string
  status: string
  discountMode: "PERCENTAGE" | "FIXED_AMOUNT"
  discountValue: number
  discountCurrency?: string | null
  preventFfpMiles: boolean
  allCouponsEligible: boolean
  firstCouponOnly: boolean
  bookingOnly: boolean
  groupPnr: boolean
  automatic: boolean
  tripType: "ONE_WAY" | "ROUND_TRIP" | "BOTH"
  minPax: number
  maxPax: number
  flightNumbers: string[]
  firstAirports: string[]
  maxUsage?: number | null
  bookingDateFrom: string
  bookingDateTo: string
  timeFrom: string
  timeTo: string
  extranetAuthorized: boolean
  agencies: string[]
  commissionOnDiscountedFare: boolean
  /** POS country codes; empty = all */
  pointsOfSale: string[]
  passengerTypes: string[]
  fareBases: string[]
  segments: SegmentPair[]
  channels: string[]
  comment: string
}

export interface TourCodeOut {
  id: number
  code: string
  status: string
  discountMode: string
  discountValue: number
  discountCurrency: string | null
  preventFfpMiles: boolean
  allCouponsEligible: boolean
  firstCouponOnly: boolean
  bookingOnly: boolean
  groupPnr: boolean
  automatic: boolean
  tripType: string
  minPax: number
  maxPax: number
  flightNumbers: string[]
  firstAirports: string[]
  usageCount: number
  maxUsage: number | null
  bookingDateFrom: string
  bookingDateTo: string
  timeFrom: string
  timeTo: string
  extranetAuthorized: boolean
  agencies: string[]
  commissionOnDiscountedFare: boolean
  pointsOfSale: string[]
  passengerTypes: string[]
  fareBases: string[]
  segments: Record<string, unknown>[]
  channels: string[]
  comment: string
  createdAt: string
  updatedAt: string
  updatedBy: string
}

export interface TransactionIn {
  type: "ISSUE" | "REISSUE" | "EXCHANGE" | "REFUND" | "VOID"
  /** ISSUE: the fare quote. REISSUE / REFUND: the reissue or refund quote */
  quoteId?: string | null
  /** Inventory's ticket number (D10) */
  ticketNumber: string
  originalTicketNumber?: string | null
  conjunctionNumbers: string[]
  pnr: string
  /** Which passenger of the quote (default the first) */
  paxId?: string | null
  /** {type: CASH|INV|CC, ccType?, ccLast4?, invoiceAccount?} — never a full card number */
  fop?: Record<string, unknown> | null
  /** {rate} (% of the fare basis) or {amount} */
  commission?: Record<string, unknown> | null
  channel?: string | null
  pos?: string | null
  officeId: string
  agencyId: string
  transactionAt?: string | null
}

export interface TransactionOut {
  id: number
  type: string
  transactionAt: string
  ticketNumber: string
  originalTicketNumber: string | null
  conjunctionNumbers: string[]
  pnr: string
  paxId: string
  ptc: string
  quoteId: string | null
  pricingDataVersion: number | null
  fareCalcLine: string
  fareBases: string[]
  currency: string
  fare: number
  equivalentFare: number | null
  fareCurrency: string | null
  surcharges: unknown[]
  taxes: unknown[]
  charges: unknown[]
  additionalCollection: number
  refundAmount: number
  taxesRetained: number
  discounts: unknown[]
  commission: Record<string, unknown> | null
  netRevenue: number
  pos: string
  officeId: string
  channel: string
  agencyId: string
  user: string
  fop: Record<string, unknown> | null
  tourCode: string | null
  fallbackPriced: boolean
}

export interface UsageOut {
  rbd: string
  fareClasses: string[]
  activeFareClasses: string[]
  inUse: boolean
}

export interface VersionOut {
  pricingDataVersion: number
  updatedAt: string | null
}

export interface WaiverIn {
  fareBasis: string
  origin: string
  destination: string
  paxType: string
  transactionFrom?: string | null
  transactionTo?: string | null
  transactionInclusive: boolean
  travelFrom?: string | null
  travelTo?: string | null
  bookingFrom?: string | null
  bookingTo?: string | null
  /** e.g. 100-110, 200A, 1100 */
  eligibleFlightNumbers: string
  ffpLevel?: "SILVER" | "GOLD" | "PLATINUM" | "DIAMOND" | "NONE" | null
  waiveModification: boolean
  waiveRefund: boolean
  reason: string
  status: string
}

export interface WaiverOut {
  id: number
  fareBasis: string
  origin: string
  destination: string
  paxType: string
  transactionFrom: string | null
  transactionTo: string | null
  transactionInclusive: boolean
  travelFrom: string | null
  travelTo: string | null
  bookingFrom: string | null
  bookingTo: string | null
  eligibleFlightNumbers: string
  ffpLevel: string | null
  waiveModification: boolean
  waiveRefund: boolean
  reason: string
  status: string
  createdAt: string
  updatedAt: string
  updatedBy: string
}

export interface WebClassIn {
  brandCode: string
  language: "English" | "Bengali" | "Arabic" | "French"
  heading: string
  position: number
  backgroundColor: string
  fontColor: string
  passengerTypes: string[]
  displayInFrontOffice: boolean
  displayInBackOffice: boolean
  displayInExtranet: boolean
  displayBanner: boolean
  warningMessage?: string | null
  dcsText?: string | null
  includedBaggageKg?: number | null
  seatIncluded: boolean
  mealIncluded: boolean
  changeText: string
  refundText: string
  additionalInfoTitle: string
  additionalInfo: InfoLine[]
  /** At least one fare class */
  fareClassCodes: string[]
  promoCodes: string[]
  status: string
  effectiveFrom?: string | null
  effectiveTo?: string | null
}

export interface WebClassOut {
  id: number
  brandCode: string
  language: string
  heading: string
  position: number
  backgroundColor: string
  fontColor: string
  passengerTypes: string[]
  displayInFrontOffice: boolean
  displayInBackOffice: boolean
  displayInExtranet: boolean
  displayBanner: boolean
  warningMessage: string | null
  dcsText: string | null
  includedBaggageKg: number | null
  seatIncluded: boolean
  mealIncluded: boolean
  changeText: string
  refundText: string
  additionalInfoTitle: string
  additionalInfo: Record<string, unknown>[]
  fareClassCodes: string[]
  promoCodes: string[]
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}
