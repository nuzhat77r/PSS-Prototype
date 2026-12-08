/** Tour codes API (TourCode.html, TourCodeCreate.html). */
export interface TourCodeRow {
  id: number
  code: string
  status: string
  discountMode: 'PERCENTAGE' | 'FIXED_AMOUNT'
  discountValue: number
  discountCurrency: string | null
  preventFfpMiles: boolean
  allCouponsEligible: boolean
  firstCouponOnly: boolean
  bookingOnly: boolean
  groupPnr: boolean
  automatic: boolean
  tripType: 'ONE_WAY' | 'ROUND_TRIP' | 'BOTH'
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
  segments: { origin: string; destination: string }[]
  channels: string[]
  comment: string
  createdAt: string
  updatedAt: string
  updatedBy: string
}
export type TourCodeInput = Omit<TourCodeRow, 'id' | 'usageCount' | 'createdAt' | 'updatedAt' | 'updatedBy'>

export interface TourUsage {
  transactionAt: string
  type: string
  pnr: string
  ticketNumber: string
  paxId: string
  channel: string
}

/** Engine channel → the list's "Distribution channel" text; no channel = "All". */
const CHANNEL_TEXT: Record<string, string> = { GDS: 'GDS', WEB: 'Web', AGENCY: 'Agency', BO: 'Back Office' }
export const channelText = (t: TourCodeRow) => (t.channels.length ? t.channels.map((c) => CHANNEL_TEXT[c] ?? c).join(', ') : 'All')

/** Expiry (GMT) = last booking date + end of the time range. */
export const expiry = (t: TourCodeRow) => new Date(`${t.bookingDateTo}T${t.timeTo}:00Z`)
export const designStatus = (t: TourCodeRow): 'active' | 'inactive' | 'expired' =>
  t.status !== 'ACTIVE' ? 'inactive' : expiry(t).getTime() < Date.now() ? 'expired' : 'active'
