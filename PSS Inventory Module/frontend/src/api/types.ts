/**
 * Shared API contract types.
 *
 * These are the shapes the backend must return. The MSW mocks in `src/mocks`
 * implement the same contract, so switching VITE_USE_MOCKS off should require
 * no frontend changes. See API_CONTRACT.md for the endpoint list.
 */

// ---------- Common ----------

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface ApiErrorBody {
  message: string
  /** Field-level validation errors, keyed by field name. */
  errors?: Record<string, string>
}

/** Inclusive date range, ISO `YYYY-MM-DD`. */
export interface DateRange {
  from: string
  to: string
}

export type YesNo = 'yes' | 'no'
export type ActiveStatus = 'active' | 'inactive'

// ---------- Activity log (generic audit trail, written by the backend on every mutation) ----------

export type ActivityAction = 'create' | 'update' | 'delete' | 'status' | 'export' | 'view'

export interface ActivityLogEntry {
  id: number
  entityType: string
  entityId: string
  entityLabel: string
  action: ActivityAction
  details: string
  user: string
  timestamp: string // ISO 8601
}

// ---------- Aircraft Cabins ----------

export interface AircraftCabin {
  id: number
  name: string
  /** Single letter A–Z, unique across cabins. */
  code: string
  showBO: YesNo
  showFO: YesNo
  showAgency: YesNo
  status: ActiveStatus
  /** Display order when adding the cabin to an offer template (lower first). */
  position?: number | null
  createdAt: string
  updatedAt: string
  updatedBy: string
}

export type AircraftCabinInput = Pick<AircraftCabin, 'name' | 'code' | 'showBO' | 'showFO' | 'showAgency' | 'status'> & { position?: number | null }

export interface AircraftCabinFilters {
  status?: ActiveStatus | ''
  /** Matches the name or the cabin code. */
  search?: string
  sort?: string
  dir?: 'asc' | 'desc'
  name?: string
  code?: string
  showBO?: YesNo | ''
  showFO?: YesNo | ''
  showAgency?: YesNo | ''
  page?: number
  pageSize?: number
}

// ---------- Reference data (read-only catalogues) ----------

export interface AircraftModel {
  /** IATA aircraft type code, e.g. "738". */
  code: string
  description: string
}

/** Audit fields the backend maintains on every editable record. */
export interface Audited {
  createdAt: string
  updatedAt: string
  updatedBy: string
}

// ---------- Aircraft Types ----------

/** Standard passenger weights (kg) per aircraft model, for weight & balance. */
export interface AircraftType extends Audited {
  id: number
  code: string
  description: string
  manWeight: number
  womanWeight: number
  childWeight: number
  infantWeight: number
}

export type AircraftTypeInput = Pick<AircraftType, 'code' | 'manWeight' | 'womanWeight' | 'childWeight' | 'infantWeight'>

export interface AircraftTypeFilters {
  search?: string
  page?: number
  pageSize?: number
}

// ---------- Aircraft Configuration (tail / registration) ----------

export interface CabinSeats {
  /** Cabin code from Aircraft Cabins (F/J/W/Y…). */
  cabinCode: string
  seats: number
  /** When (YYYY-MM-DD) and by whom the cabin was added to the aircraft. */
  created?: string | null
  by?: string | null
}

export type AircraftOpsStatus = 'available' | 'maintenance' | 'unavailable' | 'outoforder'

/** Passenger type constraint: at most `max` passengers of a type in a cabin. */
export interface AircraftRestriction {
  id: number
  cabinCode: string
  pax: string
  max: number
  created?: string | null
  by?: string | null
}

export interface AircraftSsrHistory {
  at: string
  by: string
  text: string
}

/** SSR stock for the aircraft: services sold from a cabin ("all" = every cabin), up to a max, until N minutes before departure. */
export interface AircraftSsrStock {
  id: number
  services: string[]
  cabinCode: string
  max: number
  minutes: number
  history: AircraftSsrHistory[]
}

/** A scheduled status change (GMT, "YYYY-MM-DD HH:mm"). */
export interface AircraftStatusSchedule {
  id: number
  status: AircraftOpsStatus
  start: string
}

export interface AircraftStatusProcessed {
  status: AircraftOpsStatus
  start: string
  processed: string
}

export interface AircraftConfig extends Audited {
  id: number
  /** IATA aircraft model code (see /reference/aircraft-models). */
  aircraftCode: string
  aircraftType: string
  /** Unique tail number, e.g. S2-AJA. */
  registration: string
  /** 2-character IATA airline designator. */
  airline: string
  status: ActiveStatus
  totalSeats: number
  jumpSeats: number
  /** Seats per cabin; when present they must add up to totalSeats. */
  cabins: CabinSeats[]
  modifiableByExternal: boolean
  totalAllowedWeightKg: number | null
  maxWeightKg: number | null
  alertThresholdPct: number | null
  /** Aircraft status: `status` is "active" only when this is "available". */
  operationalStatus: AircraftOpsStatus
  restrictions: AircraftRestriction[]
  ssrStock: AircraftSsrStock[]
  ssrReplace: boolean
  statusSchedule: AircraftStatusSchedule[]
  statusProcessed: AircraftStatusProcessed[]
}

export type AircraftConfigInput = Omit<AircraftConfig, 'id' | 'aircraftType' | keyof Audited>

export interface AircraftConfigFilters {
  search?: string
  status?: ActiveStatus | ''
  operationalStatus?: AircraftOpsStatus | ''
  aircraftCode?: string
  page?: number
  pageSize?: number
}

// ---------- RBDs (Reservation Booking Designators) ----------

export type SalesChannelKey = 'backOffice' | 'frontOffice' | 'extranetAgency' | 'gds'
export type FfpClass = 'NO_FFP' | 'FFP_ONLY'
export type Combinability = 'NOT_APPLICABLE' | 'NOT_COMBINABLE' | 'FULLY_COMBINABLE' | 'PARTIALLY_COMBINABLE' | 'COMBINATION_ONLY'

/**
 * One time-limit band: while departure is between `fromMinutes` and `toMinutes` away,
 * a booking must be ticketed within `afterBookingMinutes` of booking and no later than
 * `beforeFlightMinutes` before departure. All values are minutes.
 */
export interface TimeLimitRule {
  fromMinutes: number
  toMinutes: number
  afterBookingMinutes: number
  beforeFlightMinutes: number
}

export interface TimeLimits {
  enabled: boolean
  channels: Record<SalesChannelKey, TimeLimitRule[]>
}

export interface Rbd extends Audited {
  id: number
  /** Single letter A–Z, unique. */
  code: string
  name: string
  /** 0–200. 0–50 public, 51–85 private (vendors), 86–99 private (company), 100+ specific users. */
  level: number
  broadcastToGds: boolean
  status: ActiveStatus
  ffpClass: FfpClass
  /** Cap on seats shown in the booking engine; null = no cap. */
  maxAvailability: number | null
  combinability: Combinability
  timeLimits: TimeLimits
  /** Time-limit template last applied in RBDs Setup (a label). */
  templateName?: string | null
  createdBy?: string
}

export type RbdInput = Omit<Rbd, 'id' | 'createdBy' | keyof Audited>

/** A named time-limit template (RBDs Setup > Templates). */
export interface RbdTemplate extends Audited {
  id: number
  name: string
  channels: Record<string, unknown>
}
export type RbdTemplateInput = Pick<RbdTemplate, 'name' | 'channels'>
export interface RbdTemplateFilters {
  search?: string
  page?: number
  pageSize?: number
}

/** One entry of the time-limit history (RBDs Setup > History). */
export interface RbdTimeLimitHistoryEntry {
  id: number
  rbdCode: string | null
  channel: SalesChannelKey
  fromMinutes: number
  toMinutes: number
  beforeFlightMinutes: number
  afterBookingMinutes: number
  creator: string
  created: string
  modifier: string
  modified: string
}

export interface RbdFilters {
  search?: string
  /** Comma list of name, code, level: which fields `search` matches (default all). */
  fields?: string
  levelMin?: number | ''
  levelMax?: number | ''
  status?: ActiveStatus | ''
  sort?: 'code' | 'name' | 'level'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}

// ---------- City Pairs (routes) ----------

export type Market = 'Domestic' | 'International'
export type IdDocument = 'All' | 'Passport' | 'Driver License' | 'National ID' | 'Visa'

export interface CityPair extends Audited {
  id: number
  /** IATA codes referencing Operating Airports. */
  origin: string
  connection: string | null
  destination: string
  departureTerminal: string
  connectionTerminal: string
  arrivalTerminal: string
  checkInArea: string
  /** Derived by the server: Domestic when every airport is in the same country. */
  market: Market
  /** Sales visibility: 1–50 public web, 51–85 back office + extranet, 86–99 back office only, 100–149 not for sale, 150+ hidden. */
  level: number
  distanceKm: number
  /** Statute miles, derived from distanceKm. */
  distanceMiles: number
  /** Maximum / Ticketed Point Mileage (statute miles). MPM must be ≥ TPM. */
  mpm: number | null
  tpm: number | null
  ffpMiles: number
  apis: string
  idCardMandatory: boolean
  displayedIdCard: IdDocument
  dobMandatory: boolean
  nationalityMandatory: boolean
  legUsedForInterline: boolean
  commentDisplay: { searchCriteria: boolean; searchResults: boolean; eTicket: boolean }
  language: string
  message: string
  status: ActiveStatus
}

export type CityPairInput = Omit<CityPair, 'id' | 'market' | 'distanceMiles' | keyof Audited>

export interface CityPairFilters {
  origin?: string
  destination?: string
  connection?: string
  market?: Market | ''
  apis?: string
  levelMin?: number | ''
  levelMax?: number | ''
  page?: number
  pageSize?: number
}

// ---------- DCS Airports (departure control configuration per airport) ----------

export type ExternalDcs = 'NONE' | 'ALTEA' | 'QUICK_DCS'
export type BagTagMode = 'automated' | 'manual' | 'mixed'
export type ConnectionKind = 'domDom' | 'intlDom' | 'domIntl' | 'intlIntl'

export interface MinMax {
  min: number
  max: number
}

export interface DcsAirport extends Audited {
  id: number
  /** IATA code in Operating Airports; one DCS configuration per airport. */
  airportCode: string
  /** Real active flag — the prototype stored this inside `sendSsrDoc` by mistake. */
  status: ActiveStatus
  externalDcs: ExternalDcs
  showInAgency: boolean

  // Type B / messaging (SITA addresses are 7 characters, e.g. DACKKBS)
  typeBAddress1: string
  typeBAddress2: string
  typeBAddressMan: string
  email: string
  pnlTimeLimitMin: number
  adlTimeLimitMin: number
  multipleAdl: boolean
  autoReloadPnl: boolean
  pnlCapitalLetters: boolean
  orderByClassOfService: boolean
  allowSpaceInNames: boolean
  sendSsrDoc: boolean
  priorityToMvt: boolean

  // PAL / CAL
  palTimeLimitMin: number
  calTimeLimitMin: number
  palTypeBAddress1: string
  palTypeBAddress2: string
  palTypeBAddressMan: string
  palEmail: string

  // Check-in & boarding (minutes before departure)
  startCheckinMin: number
  endCheckinMin: number
  startBoardingMin: number
  endBoardingMin: number
  airportControlTimeMin: number
  departureTerminal: string
  arrivalTerminal: string
  classicBoarding: boolean
  barcodeReader: boolean
  realWeight: boolean
  allowGoShow: boolean
  goShowLimitDays: number

  /** Minimum/maximum connection time in minutes, per connection type. */
  connectionTimes: Record<ConnectionKind, MinMax>

  // Baggage
  bagTag: BagTagMode
  groupCheckin: boolean
  samePnrOnly: boolean
  authorizeThroughCheckin: boolean
  specialBaggageCounter: boolean
  groupBaggagePooling: boolean
  excessBaggagePayment: boolean

  // APIS contact
  apisContactName: string
  apisPhone: string
  apisEmail: string

  /** Sales closing time per sales channel, in minutes before departure. */
  salesClosingBoMin: number
  salesClosingExtranetMin: number
  salesClosingWebMin: number
  salesClosingGdsMin: number
}

export type DcsAirportInput = Omit<DcsAirport, 'id' | keyof Audited>

export interface DcsAirportFilters {
  search?: string
  status?: ActiveStatus | ''
  externalDcs?: ExternalDcs | ''
  page?: number
  pageSize?: number
}

// ---------- Metropolitan cities (IATA multi-airport city codes) ----------

export type Continent = 'Africa' | 'Americas' | 'Asia' | 'Europe' | 'Oceania'

export interface MetroCity extends Audited {
  id: number
  /** 3-letter IATA metropolitan area code, e.g. LON. Unique. */
  code: string
  name: string
  country: string
  continent: Continent
  /** Two or more airport IATA codes; an airport belongs to at most one metro group. */
  airports: string[]
}

export type MetroCityInput = Omit<MetroCity, 'id' | keyof Audited>

export interface MetroCityFilters {
  search?: string
  continent?: Continent | ''
  page?: number
  pageSize?: number
}

// ---------- SSR groups ----------

export interface SsrCode {
  /** 4-letter IATA/AIRIMP special service request code, e.g. WCHR. */
  code: string
  description: string
}

export interface SsrGroup extends Audited {
  id: number
  /** Unique (case-insensitive). */
  name: string
  description: string
  /** One or more codes from /reference/ssr-codes. */
  codes: string[]
  /** How often the group is applied; lists show the most used first. */
  usage?: number
}

export type SsrGroupInput = Pick<SsrGroup, 'name' | 'description' | 'codes'>

export interface SsrGroupFilters {
  search?: string
  /** Comma-separated; matches groups containing any of these codes. */
  codes?: string
  page?: number
  pageSize?: number
}

// ---------- Flight Schedules ----------

/** ISO weekday: 1 = Monday … 7 = Sunday. Used everywhere days of operation appear. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface FlightLeg {
  origin: string
  destination: string
  /** Local times, HH:mm. */
  departureTime: string
  arrivalTime: string
  /** Days after the departure day that this leg arrives (0 = same day). */
  arrivalDayOffset: number
  /**
   * First leg only: 1 = departs the day after the flight date (SSIM-style), e.g. Monday's flight at 01:00 on Tuesday.
   * The flight keeps its date and id. Omitted (or 0) = departs on the flight date. Later legs follow the previous arrival.
   */
  departureDayOffset?: number
  departureTerminal: string
  arrivalTerminal: string
  /** Check-in / boarding windows as typed ("60 - 45") and the check-in comment. */
  checkinMin?: string
  boardingMin?: string
  checkinComment?: string
}

export interface SsrLimit {
  ssrCode: string
  /** Cabin code, or '' for all cabins. */
  cabinCode: string
  maxQuantity: number
  /** Stop selling this SSR this many minutes before departure. */
  availableUntilMin: number
  /** Fare information typed in the schedule form (currency BDT | USD and amount). */
  fareCurrency?: string
  fareAmount?: number
}

export type TrafficRestriction = 'NONE' | 'GOVERNMENT_APPROVAL'

export interface ScheduleComment {
  language: string
  general: string
  gdsPublication: string
  gdsBooking: string
  displayOn: { backOffice: boolean; frontOffice: boolean; extranet: boolean; ticket: boolean; dcs: boolean }
  updateComments?: boolean
  updateSalesChannel?: boolean
}

export type CodeshareType = '' | 'marketing_block' | 'marketing_free' | 'operating_block' | 'operating_free' | 'wet_lease'
export type SsimStatus = 'missing' | 'accepted' | 'pending' | 'rejected'
export type CommentChip = 'back' | 'front' | 'extranet' | 'passenger' | 'pnr'
export interface PassengerConfigRow { passengerType: 'Adult' | 'Child' | 'Infant'; cabinCode: string; seats: number }
export interface AncillaryConfigRow { category: string; product: string; cabin: string; price: number; active: boolean }

export interface AircraftChangeRules {
  replacePassengerConstraints: boolean
  replaceSsrSet: boolean
  allowOverbooking: boolean
  replaceSeatMapRules: boolean
  notifyPassengersOnTimeChange: boolean
}

export interface FlightSchedule extends Audited {
  id: number
  /** Airline designator + number, no space, e.g. BS101. */
  flightNumber: string
  /** Tail number from Aircraft Configuration. */
  aircraftRegistration: string
  /** Denormalised for display. */
  aircraftType: string
  startDate: string
  endDate: string
  operatingDays: Weekday[]
  /** One or more legs forming a chain (leg n arrival = leg n+1 departure). */
  legs: FlightLeg[]
  status: ActiveStatus
  salesOpen: boolean
  webCheckin: boolean
  published: boolean
  excessBaggage: { weightPerAircraftKg: number | null; maxPiecesPerCoupon: number | null; weightPerCouponKg: number | null }
  /** Per-schedule minimum connection time overrides (minutes); null = use DCS airport default. */
  connectionTimeOverrides: Record<ConnectionKind, number | null>
  trafficRestriction: TrafficRestriction
  ssrLimits: SsrLimit[]
  aircraftChangeRules: AircraftChangeRules
  comment: ScheduleComment
  /** Offer template applied to this schedule's flights (null = none). */
  offerTemplateId: number | null
  offerOptions: {
    /** Re-apply even on dated flights that were edited individually. */
    overwriteManualChanges: boolean
    /** Cap the template's cabin capacities to the aircraft's seats instead of failing. */
    limitToAircraftCapacity: boolean
  }
  codeshareType?: CodeshareType
  ssimStatus?: SsimStatus
  /** Partner flight of a codeshare, e.g. "UL 200". */
  partnerFlight?: string
  displayCommentOn?: CommentChip[]
  passengerConfig?: PassengerConfigRow[]
  ancillaryConfig?: AncillaryConfigRow[]
  /** Maximum connection time per kind (the minimum is connectionTimeOverrides). */
  connectionTimeMax?: Partial<Record<ConnectionKind, number | null>>
  /** Offer template chosen for each leg (same order as legs). */
  legOfferTemplates?: (number | null)[]
  /** Server-computed: dated flights generated by this schedule. */
  flightCount: number
  /**
   * On the response of a save (create, update, extend, split, reactivation) only: the aircraft is also flying other
   * flights at overlapping times (or with under 30 min between them). Not a refusal; empty or absent elsewhere.
   */
  warnings?: string[]
}

export type FlightScheduleInput = Omit<FlightSchedule, 'id' | 'aircraftType' | 'flightCount' | 'warnings' | keyof Audited>

export interface FlightScheduleFilters {
  flightNumber?: string
  aircraftRegistration?: string
  origin?: string
  destination?: string
  /** Comma-separated weekdays; matches schedules operating on any of them. */
  days?: string
  /** Schedules whose validity overlaps [from, to]. */
  from?: string
  to?: string
  salesOpen?: boolean | ''
  published?: boolean | ''
  status?: ActiveStatus | ''
  /** Comma-separated aircraft codes (e.g. 738,AT7). */
  aircraftTypes?: string
  /** An airport the route passes through (any leg's departure or arrival). */
  connecting?: string
  /** Origin / destination may be any leg's, not only the first departure / last arrival. */
  multilegs?: boolean | ''
  codeshareType?: CodeshareType
  ssimStatus?: SsimStatus | ''
  partnerCode?: string
  partnerNumber?: string
  /** Drafts that can be published (active and unpublished). */
  publishable?: boolean | ''
  /** Drafts (unpublished schedules). */
  draft?: boolean | ''
  page?: number
  pageSize?: number
}

export type ScheduleFlag = 'status' | 'salesOpen' | 'webCheckin' | 'published'

export interface ScheduleFlagChange {
  flag: ScheduleFlag
  value: boolean
  remarks: string
}

/** New times for one leg of the schedule a split creates. */
export interface SplitLegTime {
  departureTime: string
  arrivalTime: string
  arrivalDayOffset: number
  /** First leg only: 1 = the new schedule's flights depart the day after their date. */
  departureDayOffset?: number
}

/** Split at a date or move weekdays to a new schedule; `legs` gives the new schedule its own times (all else is copied). */
export type ScheduleSplit = ({ mode: 'date'; splitDate: string } | { mode: 'days'; days: Weekday[] }) & {
  legs?: SplitLegTime[]
  /** Dates of the moved part with their own times keep them (default: they take the new times). */
  keepDateRetimes?: boolean
}

/** POST /flight-schedules/{id}/split/preview: what a split would do, without doing it. */
export interface SplitPreview {
  ok: boolean
  message: string
  errors: Record<string, string>
  /** What doesn't refuse the split (the aircraft also flying another flight at the new times); `ok` stays true. */
  warnings?: string[]
  kept?: { startDate: string; endDate: string; days: Weekday[]; flights: number; legs: FlightLeg[] }
  moved?: {
    startDate: string; endDate: string; days: Weekday[]; flights: number; legs: FlightLeg[]
    bookedFlights: number; passengers: number; departedKeptTimes: number; dateRetimesCleared: number; dateRetimesKept: number
    firstUpcoming?: { code: string; date: string; /** Local departure date (the day after `date` for a next-day departure). */ departureDate?: string; stdUtc: string; staUtc: string; checkInOpensMin: number; checkInClosesMin: number; boardingStartsMin: number } | null
  }
  connections?: { id: number; first: string; second: string; hub: string; published: boolean; issuesBefore: string[]; issuesAfter: string[] }[]
}

export interface ScheduleExtend {
  endDate: string
  operatingDays: Weekday[]
}

// ---------- Dated flights (Flight List) ----------

/**
 * Seat counts for one cabin of one dated flight.
 * booked = ticketed + unticketed; available = capacity − booked (negative = overbooked).
 * voided is informational: voided tickets whose seats were already released.
 */
export interface CabinInventory {
  cabinCode: string
  capacity: number
  booked: number
  ticketed: number
  unticketed: number
  voided: number
  available: number
}

export type DatedFlightStatus = 'scheduled' | 'cancelled'

export interface DatedFlight {
  /** `${flightNumber}-${date}`, unique because schedules can't double-book a flight number on a date. */
  id: string
  scheduleId: number
  flightNumber: string
  date: string
  weekday: Weekday
  legs: FlightLeg[]
  aircraftRegistration: string
  aircraftType: string
  cabins: CabinInventory[]
  /** Totals across cabins. */
  capacity: number
  booked: number
  ticketed: number
  unticketed: number
  voided: number
  available: number
  loadFactorPct: number
  salesOpen: boolean
  /** Emergency lock: no edits, sales or transfers until unlocked. */
  locked: boolean
  status: DatedFlightStatus
  /** True when this date differs from its schedule (aircraft, times, sales…). */
  modified: boolean
  /** Effective for this date (own value, else the schedule's). */
  webCheckin?: boolean
  displayCommentOn?: string[]
  gdsPublicationComment?: string
  gdsBookingComment?: string
  /** IATA aircraft model code, e.g. 738. */
  aircraftCode?: string
  /** Inventory Status drop-down: AS flight open, CN flight not operating, CC FC:WL closed. */
  inventoryStatus?: InventoryStatus
  /** Sum of the fares of the passengers booked on the flight. */
  revenue?: number
  revenueCurrency?: string
}

export type InventoryStatus = 'AS' | 'CN' | 'CC'

/** One event of Flight History (schedule / flight changes, sales opened or closed, booking and ticketing events). */
export interface FlightHistoryEvent {
  type: string
  kind: string
  description: string
  by: string
  at: string
  pnr?: string | null
  passenger?: string | null
}

export interface DatedFlightFilters {
  flightNumber?: string
  aircraftRegistration?: string
  origin?: string
  destination?: string
  /** Required window, max 92 days. Defaults to today → +13 days. */
  from?: string
  to?: string
  days?: string
  loadFactorMin?: number | ''
  loadFactorMax?: number | ''
  onlyAvailable?: boolean | ''
  onlyOverbooked?: boolean | ''
  /** Flights with unticketed bookings. */
  pendingTicketing?: boolean | ''
  includeLocked?: boolean | ''
  includeCancelled?: boolean | ''
  /** Comma-separated IATA aircraft model codes. */
  aircraftTypes?: string
  /** Airport the flight passes through (any stop of its route). */
  connecting?: string
  /** Also list the return leg of every matching flight. */
  oppositeLegs?: boolean | ''
  page?: number
  pageSize?: number
}

/** Per-date change to a dated flight. Omitted fields keep the schedule's value. */
export interface DatedFlightUpdate {
  aircraftRegistration?: string
  legTimes?: { departureTime: string; arrivalTime: string; arrivalDayOffset: number; departureDayOffset?: number }[]
  salesOpen?: boolean
  webCheckin?: boolean
  displayCommentOn?: string[]
  gdsPublicationComment?: string
  gdsBookingComment?: string
  remarks: string
}

export interface Passenger {
  name: string
  type: 'ADT' | 'CHD' | 'INF'
  ticketNumber: string | null
}

export interface Pnr {
  locator: string
  flightId: string
  cabinCode: string
  rbd: string
  passengers: Passenger[]
  bookedBy: string
  createdAt: string
}

export const TRANSFER_REASONS = [
  'Flight cancelled',
  'Involuntary downgrade',
  'Involuntary downgrade (passenger compensated)',
  'Involuntary downgrade (passenger not compensated)',
  'Involuntary reroute',
  'Schedule change',
  'Strike',
  'Weather',
] as const
export type TransferReason = (typeof TRANSFER_REASONS)[number]

export interface TransferRequest {
  toFlightId: string
  locators: string[]
  reason: TransferReason
  remarks: string
  /** Adapt the offer to accept every passenger (skips the seat check). */
  allowOverbooking?: boolean
  /** Inform the passengers of the transfer by email (recorded in the activity log). */
  informPassengers?: boolean
}

export interface TransferPax {
  title: string
  kind: 'Adult' | 'Child' | 'Infant'
  name: string
  dob: string
  passport: string
  agency: string
  flight: string
  ticket: string
  coupon: number
  state: string
  typeLine: string
  cabinCode: string
  rbd: string
}

/** A booking as the Passenger Transfer cards show it. */
export interface TransferPnr {
  locator: string
  gdsLocator: string
  cabinCode: string
  status: string
  cancelled: boolean
  bookedBy: string
  passengers: TransferPax[]
}

export interface ProgressItem {
  kind: 'hold' | 'booking'
  reference: string
  channel: string
  channelLabel: string
  createdAt: string
  createdBy: string | null
  expiresAt: string | null
  seats: number
  cabinCode: string
  rbd: string
  status: string
  origin: string
  destination: string
  passengers: string[]
}

export interface BookingsInProgress {
  flightId: string
  heldSeats: number
  awaitingTicketingSeats: number
  cabins: { cabinCode: string; held: number; awaitingTicketing: number }[]
  items: ProgressItem[]
}

export interface TransferResult {
  moved: number
  from: DatedFlight
  to: DatedFlight
}

// ---------- Offer templates ----------

export type NestingType = 'NONE' | 'CLASSICAL' | 'MIXED' | 'TOP_DOWN' | 'BOTTOM_UP'
export type OfferMode = 'PERCENT' | 'SEATS'

export interface AllocationCabin {
  cabinCode: string
  capacity: number
  /** Ignore this cabin when computing leg availability. */
  ignoreForLeg: boolean
  /** Extra seats that may be sold beyond capacity. */
  overbookSeats: number
  waitlistSeats: number
  /** Booked seats for simulation (Settings screen). */
  bookedSeats?: number
}

export interface AllocationGroup {
  /** Stable key within the template, e.g. "Y-1". */
  key: string
  cabinCode: string
  name: string
  mode: OfferMode
  /** % of cabin capacity or a seat count, depending on mode. Ignored for a cabin's first group. */
  value: number
  nestingType: NestingType
  transferSeats: number
  transferMinutes: number
  transferAvailable: boolean
  /** The Settings screen's "Offer input %" (e.g. "12.50%") and the mode its row is edited in. */
  offerPercent?: string
  uiMode?: '%' | '#'
}

export interface AllocationRbd {
  rbdCode: string
  groupKey: string
  /** 1 = highest; unique within a nested group. */
  nestingLevel: number
  mode: OfferMode
  /** % of group offer or a seat count. */
  value: number
  limitToLegAvailability: boolean
  forceClosing: boolean
  overbookOffer: number
  waitlistOffer: number
  /** The Settings screen's other RBD columns (GDS, overbooking %, constraints, simulation) keyed like the prototype. */
  extra?: Record<string, string | number | boolean | null>
}

/** An "All Economy" declaration: other cabins are merged into Y until `end`; `snapshot` is restored afterwards. */
export interface AllEconomy {
  start: string
  end: string
  declaredAt: string
  snapshot: { cabins: AllocationCabin[]; groups: AllocationGroup[]; rbds: AllocationRbd[] }
}

export interface Allocation {
  cabins: AllocationCabin[]
  groups: AllocationGroup[]
  rbds: AllocationRbd[]
  allEconomy?: AllEconomy
}

export type RestrictionStatus = 'authorized' | 'unauthorized'

/**
 * Where a template may be applied. For aircraft/city pairs/partners/codeshare: listed
 * "unauthorized" entries are blocked; if any entry is "authorized", only authorized ones are allowed;
 * an empty list allows everything. Flight numbers are a pure allow-list (empty = all).
 */
export interface Restrictions {
  aircraftTypes: { aircraftCode: string; status: RestrictionStatus }[]
  cityPairs: { origin: string; connection: string | null; destination: string; status: RestrictionStatus }[]
  flightNumbers: string[]
  /** Routing of each allowed flight number (shown on the Restrictions screen). */
  flightDetails?: { flightNumber: string; departure: string; connecting: string; arrival: string }[]
  partners: { airlineCode: string; name: string; status: RestrictionStatus; description?: string }[]
  codeshareTypes: { type: string; status: RestrictionStatus; description?: string }[]
}

export interface RestrictionLogEntry {
  action: 'CREATED' | 'MODIFIED' | 'ACTIVATED' | 'RESTRICTION' | 'DEACTIVATED'
  description: string
  /** "YYYY-MM-DD HH:MM" */
  date: string
  user: string
  pos: string
}

export interface OfferTemplate extends Audited {
  /** Stable id — never renumbered (the prototype renumbered, orphaning settings). */
  id: number
  name: string
  category: string
  status: ActiveStatus
  /** "01NOV26 00:00 – 31OCT27 23:59"; empty when not set. */
  period: string
  /** Operating days, e.g. "1234567". */
  days: string
  loadFactorFrom: number | null
  loadFactorTo: number | null
  /** Applied somewhere / restrictions customised ("not used" filter). */
  used: boolean
  allocation: Allocation
  restrictions: Restrictions
}

export type OfferTemplateInput = Pick<OfferTemplate, 'name' | 'category' | 'status'> & Partial<Pick<OfferTemplate, 'period' | 'days' | 'loadFactorFrom' | 'loadFactorTo'>> & {
  /** Give a new template this id (default: the next free one). */
  id?: number
}

export interface OfferTemplateFilters {
  search?: string
  status?: ActiveStatus | ''
  aircraftCode?: string
  page?: number
  pageSize?: number
}

export interface Applicability {
  applies: boolean
  reasons: string[]
}

// ---------- Background jobs ----------

export type JobStatus = 'queued' | 'processing' | 'succeeded' | 'partial' | 'failed'

export interface JobFlightResult {
  flightId: string
  outcome: 'applied' | 'skipped' | 'failed'
  /**
   * What happened to this flight: "Applied", a warning on an applied flight
   * (e.g. "Capped Y 150→144", "D: 5 booked, 3 authorized") or why it failed / was skipped
   * (e.g. "Not authorized by the template's restrictions").
   */
  message: string
  /** Extra warnings for an applied flight, if the backend lists them separately. */
  warnings?: string[]
}

export interface BackgroundJob {
  id: number
  type: 'APPLY_OFFER_TEMPLATE'
  scheduleId: number
  flightNumber: string
  templateId: number
  templateName: string
  createdAt: string
  createdBy: string
  /** When a worker picked the job up; null while queued. */
  startedAt?: string | null
  /** When the job finished (succeeded, partial or failed); null until then. */
  finishedAt?: string | null
  status: JobStatus
  /** 0–100 */
  progressPct: number
  total: number
  applied: number
  skipped: number
  failed: number
  /** Present once finished (may be partial for a failed job). */
  results: JobFlightResult[]
  /** Why the job as a whole failed or was cancelled, e.g. "Cancelled: the schedule was deactivated…". */
  error?: string | null
  /** The schedule's validity now (absent once the schedule is deleted). */
  scheduleStart?: string | null
  scheduleEnd?: string | null
}

export interface BackgroundJobFilters {
  status?: JobStatus | ''
  flightNumber?: string
  scheduleId?: number | ''
  page?: number
  pageSize?: number
}

// ---------- Per-flight RBD availability ----------

export interface RbdAvailability {
  rbdCode: string
  cabinCode: string
  groupName: string
  nestingLevel: number
  /** Seats authorised by the template for this RBD (after capacity limits). */
  authorized: number
  booked: number
  /** Seats on active seat holds (backend only). */
  held?: number
  /** Seats still sellable in this RBD, considering the group's and cabin's remaining seats. */
  available: number
  closed: boolean
  /** Availability Tracking only: nesting group key ("Y-2") and type, and booked split into confirmed / ticketed. */
  groupKey?: string
  nestingType?: string
  confirmed?: number
  ticketed?: number
}

export interface FlightOffer {
  flightId: string
  template: { id: number; name: string } | null
  /** Why no template applies, or capacity notes. */
  notes: string[]
  cabins: { cabinCode: string; capacity: number; booked: number; held?: number; available: number }[]
  rbds: RbdAvailability[]
}

// ---------- Availability tracking ----------

export type AvailabilityStatus = 'OPEN' | 'SALES_CLOSED' | 'SOLD_OUT' | 'CANCELLED'

export interface FlightAvailability {
  flight: Pick<DatedFlight, 'id' | 'flightNumber' | 'date' | 'legs' | 'aircraftRegistration' | 'aircraftType' | 'capacity' | 'booked' | 'ticketed' | 'available' | 'loadFactorPct' | 'salesOpen' | 'locked'>
  status: AvailabilityStatus
  template: { id: number; name: string } | null
  /** RBD availability, each flagged with whether RBDs Setup broadcasts it to GDS. */
  rbds: (RbdAvailability & { broadcastToGds: boolean })[]
  /** Availability status line, e.g. "J9 D4 B9 H0" (seats capped at 9, as shown in GDS). */
  navs: string
}

export interface AvailabilityFilters {
  from?: string
  to?: string
  flightNumber?: string
  aircraftRegistration?: string
  origin?: string
  destination?: string
  days?: string
  rbd?: string
  cabin?: string
  group?: string
  offerTemplateId?: number | ''
  onlyOpenForSale?: boolean | ''
  onlyGds?: boolean | ''
  /** Search anything: every word must match the flight line or an RBD row. */
  search?: string
  page?: number
  pageSize?: number
}

// ---------- Connecting flights ----------

export interface ConnectingFlight extends Audited {
  id: number
  /** Arriving flight at the hub, then departing flight (both from Flight Schedules). */
  firstFlightNumber: string
  secondFlightNumber: string
  validFrom: string
  validTo: string
  /** Weekdays the *first* flight departs on for this connection. */
  operatingDays: Weekday[]
  /** Share of the through fare for segment 1; segment 2 gets the rest. */
  firstSegmentFarePct: number
  published: boolean
  // ---- server-derived ----
  origin: string
  hub: string
  destination: string
  /** Minutes on the ground at the hub. */
  transitMinutes: number
  /** Second flight departs the day after the first arrives. */
  overnight: boolean
  connectionKind: ConnectionKind
  minConnectionMinutes: number
  maxConnectionMinutes: number
  /** Dated connections in the validity window. */
  connectionCount: number
  /** Problems found re-checking the connection against current schedules; empty (or absent from older servers) when valid. */
  issues?: string[]
  /** "manual" (typed in the form) or "auto" (generated). */
  mode?: 'manual' | 'auto'
  /** Both flights as scheduled now. */
  segments?: { flightNumber: string; origin: string; destination: string; departureTime: string; arrivalTime: string; arrivalDayOffset: number }[]
}

export type ConnectingFlightInput = Pick<ConnectingFlight, 'firstFlightNumber' | 'secondFlightNumber' | 'validFrom' | 'validTo' | 'operatingDays' | 'firstSegmentFarePct' | 'published'> & { mode?: 'manual' | 'auto' }

export interface ConnectingFlightFilters {
  search?: string
  origin?: string
  hub?: string
  destination?: string
  published?: boolean | ''
  mode?: 'manual' | 'auto' | ''
  /** Stops a passenger can travel between (origin, hub, destination); departure must come before arrival. */
  departure?: string
  arrival?: string
  transit?: string
  airline?: string
  flightNo?: string
  /** Comma-separated weekdays; every one must operate. */
  days?: string
  minTransit?: number | ''
  maxTransit?: number | ''
  genMin?: number | ''
  genMax?: number | ''
  /** Connections whose validity overlaps [from, to]. */
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

/** Dry-run of the connection rules, for the form's live preview. */
export interface ConnectionPreview {
  errors: Record<string, string>
  derived: Pick<ConnectingFlight, 'origin' | 'hub' | 'destination' | 'transitMinutes' | 'overnight' | 'connectionKind' | 'minConnectionMinutes' | 'maxConnectionMinutes' | 'connectionCount'> | null
}

// ---------- Operating Airports ----------

export type AirportCategory = 'International Hub' | 'International' | 'Regional' | 'Domestic'

/** Master airport record. Fields the source data doesn't have are null. */
export interface OperatingAirport {
  id: number
  name: string
  iataCode: string
  icaoCode: string | null
  status: ActiveStatus
  city: string
  country: string
  /** ISO 3166-1 alpha-2. */
  countryCode: string
  /** ISO 4217. */
  currency: string
  category: AirportCategory | string
  /** Degrees/minutes/seconds, e.g. `N 23° 50' 34"`. */
  latitude: string | null
  longitude: string | null
  altitudeM: number | null
  flyOverAltitudeFt: number | null
  runwayLengthM: number | null
  terminalAreaSqm: number | null
  /** Standard-time offset from GMT, may be fractional (e.g. 5.75). */
  gmtOffsetHours: number
  /** 0 when the airport doesn't observe daylight saving. */
  summerTimeHours: number
  summerStart: string | null
  summerEnd: string | null
  destinationCode: string | null
  terminals: number | null
  runways: number | null
  hubFor: string[]
  avgDailyFlights: number | null
  passengerCapacity: string | null
  lastRenovation: number | null
  contactPhone: string | null
  website: string | null
  updatedAt: string | null
  updatedBy: string | null
}

export interface OperatingAirportFilters {
  /** Matches name, IATA code or city (case-insensitive). */
  search?: string
  status?: ActiveStatus | ''
  page?: number
  pageSize?: number
}

// ---------- Sales ----------

export type SalesChannel = 'BO' | 'FO' | 'AGENCY' | 'GDS' | 'WEB' | 'MOBILE'

export interface SalesSummary {
  range: DateRange
  bookings: number
  seatsSold: number
  ticketsIssued: number
  cancellations: number
  /** Percent change of seatsSold vs. the previous period of equal length. */
  seatsSoldChangePct: number
}

export interface SalesByChannel {
  channel: SalesChannel
  seatsSold: number
  revenue: number
}

// ---------- Revenue ----------

export interface RevenueSummary {
  range: DateRange
  currency: string
  totalRevenue: number
  passengerRevenue: number
  ancillaryRevenue: number
  /** Revenue per available seat kilometre, in `currency`. */
  rask: number
  totalRevenueChangePct: number
}

export interface RevenueTrendPoint {
  date: string
  revenue: number
  bookings: number
}

export interface RouteRevenue {
  route: string // e.g. "DAC-CGP"
  origin: string
  destination: string
  flights: number
  capacity: number
  seatsSold: number
  loadFactorPct: number
  revenue: number
}

// ---------- DCS (Departure Control) ----------

export interface DcsSummary {
  date: string
  flightsScheduled: number
  flightsOpenForCheckIn: number
  paxBooked: number
  paxCheckedIn: number
  paxBoarded: number
  checkInRatePct: number
  onTimePerformancePct: number
}

export type DcsFlightStatus = 'SCHEDULED' | 'CHECK_IN_OPEN' | 'CHECK_IN_CLOSED' | 'BOARDING' | 'DEPARTED' | 'DELAYED' | 'CANCELLED'

export interface DcsFlight {
  flightNumber: string
  origin: string
  destination: string
  std: string // ISO datetime, scheduled time of departure
  aircraftReg: string
  gate: string | null
  status: DcsFlightStatus
  paxBooked: number
  paxCheckedIn: number
  paxBoarded: number
  capacity: number
}

// ---------- Inventory dashboard ----------

export interface InventoryKpis {
  totalInventorySeats: number
  activeFlights: number
  capacityUsagePct: number
  aircraftAvailable: number
  lowInventoryAlerts: number
}

// ---------- Flight Timetable ----------

/** One flight on a timetable route. Multi-stop flights appear under each leg and under their through O&D. */
export interface TimetableEntry {
  scheduleId: number
  flightNumber: string
  /** Operating airline designator. */
  operatedBy: string
  /** Intermediate stops between this route's origin and destination (empty = non-stop). */
  via: string[]
  departureTime: string
  /** Days from the operating date (whose weekday is in operatingDays) to this departure: a next-day departure or a later leg's. */
  departureDayOffset?: number
  arrivalTime: string
  arrivalDayOffset: number
  departureTerminal: string
  arrivalTerminal: string
  aircraftType: string
  /** Validity clipped to the requested window. */
  startDate: string
  endDate: string
  operatingDays: Weekday[]
}

export interface TimetableRoute {
  origin: string
  destination: string
  originCity: string
  destinationCity: string
  domestic: boolean
  entries: TimetableEntry[]
}

export interface TimetableFilters {
  from?: string
  to?: string
  type?: '' | 'domestic' | 'international'
  origin?: string
  destination?: string
}

export interface TimetablePublication {
  /** Version number, 1..n. */
  id: number
  from: string
  to: string
  note: string
  routeCount: number
  entryCount: number
  /** Hash of the published content, to detect later schedule changes. */
  fingerprint: string
  publishedAt: string
  publishedBy: string
}

export interface Timetable {
  routes: TimetableRoute[]
  /** Active schedules in the window left out because they aren't published. */
  unpublishedSchedules: number
  latestPublication: TimetablePublication | null
  /** The schedules have changed since the latest publication (compared over its window). */
  changedSincePublication: boolean
}

export interface PublishTimetableInput {
  from: string
  to: string
  note: string
}

// ---------- Ancillary catalogue ----------

/** Decides which attributes a category's products carry (see utils/ancillary.ts). */
export type AncillaryKind = 'seat' | 'baggage' | 'meal' | 'retail' | 'priority' | 'wifi' | 'lounge' | 'insurance' | 'generic'

export interface AncillarySubcategory {
  /** Uppercase code, unique within the category, e.g. VGML. */
  code: string
  label: string
}

export interface AncillaryCategory extends Audited {
  id: number
  /** Lowercase slug, unique, e.g. "baggage". */
  code: string
  name: string
  /** Font Awesome class, e.g. "fa-suitcase-rolling". */
  icon: string
  groupLabel: string
  description: string
  kind: AncillaryKind
  subcategories: AncillarySubcategory[]
  status: ActiveStatus
  /** Built-in categories can be edited and deactivated but not deleted. */
  system: boolean
  sortOrder: number
}

export type AncillaryCategoryInput = Omit<AncillaryCategory, 'id' | 'system' | keyof Audited>

export interface AncillaryCategoryFilters {
  status?: ActiveStatus | ''
  page?: number
  pageSize?: number
}

/** Kind-specific product attributes. The server keeps only the keys that belong to the category's kind. */
export interface AncillaryAttributes {
  // baggage
  weightKg?: number | null
  maxPieces?: number | null
  routeType?: 'ALL' | 'DOMESTIC' | 'INTERNATIONAL'
  // meal
  mealType?: 'HOT' | 'COLD' | 'SNACK' | 'BEVERAGE'
  allergens?: string
  calories?: number | null
  // retail
  deliveryType?: 'ONBOARD' | 'PRE_ORDER' | 'COUNTER'
  // priority
  serviceType?: 'CHECK_IN' | 'BOARDING' | 'FAST_TRACK_IMMIGRATION' | 'FAST_TRACK_SECURITY' | 'BUNDLE'
  /** Operating Airport codes; empty = every airport. */
  airports?: string[]
  // wifi
  wifiDuration?: 'ONE_HOUR' | 'THREE_HOURS' | 'FULL_FLIGHT'
  dataLimit?: string
  speedTier?: 'BASIC' | 'STANDARD' | 'PREMIUM'
  // lounge
  loungeClass?: 'ECONOMY' | 'BUSINESS' | 'FIRST' | 'VIP'
  accessDuration?: 'THREE_HOURS' | 'UNTIL_DEPARTURE' | 'FULL_DAY'
  // insurance
  coverageType?: 'BASIC' | 'STANDARD' | 'COMPREHENSIVE' | 'PREMIUM'
  coverageScope?: 'DOMESTIC' | 'REGIONAL' | 'WORLDWIDE'
  // seat
  seatType?: 'EXTRA_LEGROOM' | 'QUIET_ZONE' | 'WINDOW' | 'AISLE' | 'FRONT' | 'PREFERRED'
}

export type PassengerTypeCode = 'ADT' | 'CHD' | 'INF' | 'HAJ' | 'MLD'
export type LoyaltyTier = 'Silver' | 'Gold' | 'Platinum' | 'Titanium'

export interface Ancillary extends Audited {
  id: number
  categoryId: number
  /** SKU: uppercase letters, digits and hyphens, unique. Generated when left blank. */
  code: string
  name: string
  description: string
  /** One of the category's subcategory codes (required when the category has any). */
  subcategory: string | null
  /** Free keywords; the UI suggests a taxonomy. */
  tags: string[]
  imageUrl: string | null
  price: number | null
  currency: string
  /** `inactive` is shown as Draft. Drafts may be incomplete; activating runs the full checks. */
  status: ActiveStatus
  featured: boolean
  allowPartialBooking: boolean
  /** Bookable until this many hours before departure. */
  bookingCutoffHours: number | null
  attributes: AncillaryAttributes
  applicability: {
    /** City Pair ids; empty = every route. */
    cityPairIds: number[]
    /** '' = every passenger type. */
    passengerType: PassengerTypeCode | ''
  }
  tierDiscount: { tier: LoyaltyTier | ''; pct: number | null }
}

export type AncillaryInput = Omit<Ancillary, 'id' | keyof Audited>

export interface AncillaryFilters {
  categoryId?: number | ''
  subcategory?: string
  status?: ActiveStatus | ''
  featured?: boolean | ''
  search?: string
  sort?: 'name' | 'price' | 'updated'
  page?: number
  pageSize?: number
}

export interface AncillaryCount {
  categoryId: number
  total: number
  active: number
  draft: number
  featured: number
}

export interface UploadResult {
  url: string
  bytes: number
  contentType: string
}

/** Seat Selection tab of Ancillary Management: seat prices set on a layout (b738, dh8q, atr726, a330s2ala). */
export interface AncillarySeatPrice {
  price: number
  currency: string
  /** '' = all passengers; otherwise Adult, Child, Infant, Hajj Passenger or Maldivian Citizen. */
  passengerType: string
  remarks: string
}

export interface AncillarySeatPricePlan {
  aircraftKey: string
  aircraftLabel: string
  seatPrices: Record<string, AncillarySeatPrice>
  /** City Pair ids the prices apply to. */
  cityPairIds: number[]
  status: 'draft' | 'published'
  version: number
  savedAt: string | null
  savedBy: string | null
  publishedAt: string | null
}

export interface AncillarySeatPricePlanInput {
  seatPrices: Record<string, AncillarySeatPrice>
  cityPairIds: number[]
  action: 'draft' | 'publish'
}

export interface AncillaryResetResult {
  restored: number
  removed: number
  kept: number
}

// ---------- Seat maps ----------

/**
 * A seat position that survives renumbering: `${cabinId}:${rowIndex}:${column}`, rowIndex 0-based within the cabin.
 * Printed seat numbers (e.g. "14C") are derived from it (see utils/seatMap.ts).
 */
export type SeatKey = string

export interface SeatCabin {
  /** Stable id within the seat map, e.g. "c1". */
  id: string
  /** Active Aircraft Cabin code (F/J/W/Y…). */
  cabinCode: string
  rows: number
  /** Seats per block between aisles, e.g. "3-3" or "2-4-2". */
  seatFormat: string
  /** Column letters, one per seat across; default skips I (A B C D E F G H J K…). */
  columns: string[]
}

export type SeatState = 'blocked' | 'removed' | 'lav'
export type SeatFeature = 'VIP' | 'BASSINET' | 'WHEELCHAIR'
export type FacilityKind = 'LAV' | 'GALLEY' | 'CLOSET' | 'DOOR'

/** Something between cabins: `afterCabin` -1 = in front of the first cabin. */
export interface SeatFacility {
  id: string
  afterCabin: number
  kind: FacilityKind
  side: 'LEFT' | 'CENTER' | 'RIGHT'
}

export interface SeatRowRef {
  cabinId: string
  rowIndex: number
}

export interface SeatZone {
  id: string
  name: string
  color: string
  seats: SeatKey[]
}

export interface SeatDeck {
  /** Printed number of this deck's first row. */
  firstRow: number
  cabins: SeatCabin[]
  /** Only non-default seats are listed. */
  seatStates: Record<SeatKey, SeatState>
  seatFeatures: Record<SeatKey, SeatFeature[]>
  /** Rows with an emergency exit beside them (the seats stay; they're exit-row seats). */
  exitRows: SeatRowRef[]
  facilities: SeatFacility[]
  /** Rows the wing spans (both sides), inclusive. */
  wing: { from: SeatRowRef; to: SeatRowRef } | null
  zones: SeatZone[]
}

export interface SeatMap extends Audited {
  id: number
  name: string
  /** IATA aircraft model code, e.g. "738". */
  aircraftCode: string
  /** False = row 13 is skipped in the numbering. */
  hasRow13: boolean
  /** One (main) or two (upper) decks. */
  decks: SeatDeck[]
  /** Aircraft Configuration tails flying this layout; each tail has at most one seat map. */
  registrations: string[]
  /** Derived: physical seats per cabin code across decks (excludes removed, lavatory). */
  seatsByCabin: Record<string, number>
  /** Derived: seats that can be sold (physical minus blocked). */
  sellableSeats: number
}

export type SeatMapInput = Omit<SeatMap, 'id' | 'seatsByCabin' | 'sellableSeats' | keyof Audited>

// ---------- Seat pricing (seat-selection ancillary, per seat map) ----------

export type SeatPriceTarget = { kind: 'SEATS'; seats: SeatKey[] } | { kind: 'ZONE'; zoneId: string }

export interface SeatPriceRule {
  id: string
  /** Deck the seats / zone belong to (0 = main). */
  deck: number
  target: SeatPriceTarget
  price: number
  /** '' = every passenger type. */
  passengerType: PassengerTypeCode | ''
  /** Seat product from the Ancillary catalogue (Seat Selection), e.g. Extra Legroom; null = plain seat choice. */
  ancillaryId: number | null
  /** Shown to the passenger as the reason for the charge. */
  remarks: string
}

export interface SeatPricingPlan {
  currency: string
  /** City Pair ids the prices apply on; empty = every route. */
  cityPairIds: number[]
  rules: SeatPriceRule[]
}

export interface SeatPricing {
  seatMapId: number
  /** What's being edited. */
  draft: SeatPricingPlan
  /** What booking channels sell; null until first published. */
  published: (SeatPricingPlan & { version: number; publishedAt: string; publishedBy: string }) | null
  /** Draft differs from the published plan. */
  unpublishedChanges: boolean
  /** Rules pointing at seats or zones the seat map no longer has (publishing is refused until fixed). */
  issues: string[]
  updatedAt: string | null
  updatedBy: string | null
}

export interface SeatPricingSummary {
  seatMapId: number
  seatMapName: string
  aircraftCode: string
  registrations: string[]
  ruleCount: number
  pricedSeats: number
  minPrice: number | null
  maxPrice: number | null
  currency: string
  publishedVersion: number | null
  unpublishedChanges: boolean
  issues: number
}

export interface SeatMapFilters {
  search?: string
  aircraftCode?: string
  registration?: string
  assigned?: boolean | ''
  page?: number
  pageSize?: number
}
