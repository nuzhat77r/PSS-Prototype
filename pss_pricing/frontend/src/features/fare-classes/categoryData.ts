/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Category data of CreateNewFareClass.html's "Applied Rules Preview": card titles and colours, the CONFIGURED SETTINGS lines,
 * and the payload of the "Configure <Category>" modals. Values are the rule's stored category configuration
 * (shape of app/resources/rule_categories.py, which follows the same design forms), read from GET /rules and
 * saved with PUT /rules/{code}/categories/{category}.
 */
import { useMemo } from 'react'

export type Cfg = Record<string, any>

export interface PosOptions {
  country: string[]
  city: string[]
  airport: string[]
  zone: string[]
}

export interface CategoryMeta {
  id: string
  category: string
  description: string
  color: string
  icon: string
}

/** fareRuleCategories of the prototype (id, title, description, card colour, icon), in its order. */
export const CATEGORIES: CategoryMeta[] = [
  { id: 'eligibility', category: 'Passenger Type & Eligibility', description: 'Passenger type eligibility and pricing', color: '#E3F2FD', icon: 'mdi-account-group' },
  { id: 'day_time', category: 'Day & Time', description: 'Day and time restrictions', color: '#F3E5F5', icon: 'mdi-clock-outline' },
  { id: 'seasonality', category: 'Advance Seasonality Setup', description: 'Seasonal and promotional pricing', color: '#E8F5E9', icon: 'mdi-weather-sunny' },
  { id: 'flight_application', category: 'Flight Application', description: 'Flight number restrictions', color: '#FFF3E0', icon: 'mdi-airplane' },
  { id: 'min_max_stay', category: 'Min & Max Stay', description: 'Minimum and maximum stay requirements', color: '#E0F2F1', icon: 'mdi-calendar-clock' },
  { id: 'stopover', category: 'Stopover', description: 'Stopover restrictions and charges', color: '#FCE4EC', icon: 'mdi-map-marker-path' },
  { id: 'transfer', category: 'Transfer', description: 'Transfer rules between flights', color: '#FFF8E1', icon: 'mdi-transfer' },
  { id: 'combinations', category: 'Combinations', description: 'Fare combinability rules', color: '#E8EAF6', icon: 'mdi-link-variant' },
  { id: 'blackouts', category: 'Blackouts', description: 'Blackout dates and restrictions', color: '#FFEBEE', icon: 'mdi-calendar-remove' },
  { id: 'time_limit_management', category: 'Time Limit Management', description: 'Booking periods and validity intervals', color: '#FFF3E0', icon: 'mdi-timer-outline' },
  { id: 'sales_restriction', category: 'Sales Restriction', description: 'Booking periods and validity intervals', color: '#E8F5E9', icon: 'mdi-cart-outline' },
  { id: 'travel_restriction', category: 'Travel Restriction', description: 'Operation periods and flight schedules', color: '#F3E5F5', icon: 'mdi-calendar-check' },
  { id: 'point_of_sales', category: 'Point of Sales', description: 'Sales channel restrictions and filters', color: '#E3F2FD', icon: 'mdi-storefront-outline' },
  { id: 'tickets', category: 'Tickets', description: 'Ticket quantity, pricing, and display rules', color: '#FFF8E1', icon: 'mdi-ticket-outline' },
  { id: 'ticket_endorsement', category: 'Ticket Endorsement', description: 'Ticket endorsements and restrictions', color: '#FCE4EC', icon: 'mdi-sticker-text-outline' },
  { id: 'additional_rules', category: 'Additional Rules', description: 'Additional fare rules and options', color: '#E8EAF6', icon: 'mdi-plus-circle-outline' },
  { id: 'ffp', category: 'FFP', description: 'Frequent Flyer Program settings', color: '#FFE0B2', icon: 'mdi-airplane-ticket' },
  { id: 'interline', category: 'Interline', description: 'Interline agreements and partnerships', color: '#E0F2F1', icon: 'mdi-airplane-multiple' },
]

export const DAYS: [string, string, string][] = [
  ['MON', 'Monday', 'Mo'],
  ['TUE', 'Tuesday', 'Tu'],
  ['WED', 'Wednesday', 'We'],
  ['THU', 'Thursday', 'Th'],
  ['FRI', 'Friday', 'Fr'],
  ['SAT', 'Saturday', 'Sa'],
  ['SUN', 'Sunday', 'Su'],
]
export const PTC_LABEL: Record<string, string> = { ADT: 'Adult(s)', CHD: 'Child(ren)', INF: 'Infant(s)', INS: 'Infant(s) with seat', TWO: 'Passenger occupying two seats' }
const SEASON_LABEL: Record<string, string> = { seasonal: 'Seasonal', year_round: 'Year Round', promotional: 'Promotional', holiday: 'Holiday' }
const yes = (b: unknown) => (b ? 'Yes' : 'No')
export const list = (v: unknown): any[] => (Array.isArray(v) ? v : [])
export const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`

/** Older stored shapes (before the v3 forms) read as the current form shape. */
export function normalize(id: string, cfg: Cfg | undefined): Cfg {
  const c: Cfg = structuredClone(cfg ?? {})
  if (id === 'stopover' && !c.charges && ('firstStopoverCharge' in c || 'additionalStopoverCharge' in c)) {
    const ccy = c.stopoverCurrency ?? 'USD'
    c.charges = [{ amount: c.firstStopoverCharge ?? 0, currency: ccy, type: 'Per Stopover' }]
    if (c.additionalStopoverCharge != null) c.charges.push({ amount: c.additionalStopoverCharge, currency: ccy, type: 'Per Stopover' })
    delete c.firstStopoverCharge
    delete c.additionalStopoverCharge
    delete c.stopoverCurrency
  }
  if (id === 'min_max_stay' && c.rows && !c.minStay && !c.maxStay) {
    const r0 = c.rows[0] ?? {}
    c.minStay = [{ duration: r0.minStayDays ?? 0, unit: 'Days', note: '' }]
    c.maxStay = [{ duration: r0.maxStayDays ?? 365, unit: 'Days', note: '' }]
    delete c.rows
  }
  return c
}

/** The "CONFIGURED SETTINGS" lines of a category card. */
export function summarize(id: string, raw: Cfg | undefined): string[] {
  const c = normalize(id, raw)
  switch (id) {
    case 'eligibility': {
      const pax = list(c.passengerTypes)
      return [`Passenger: ${pax.length} type${pax.length === 1 ? '' : 's'} configured`, ...pax.map((p) => `${p.name || PTC_LABEL[p.ptc] || p.ptc}: ${p.basePercent ?? 100}% fare`)]
    }
    case 'day_time': {
      const days = list(c.days)
      const tw = list(c.timeWindows)
      return [
        `Applicable: ${days.length === 7 ? 'All days' : days.map((d) => DAYS.find((x) => x[0] === d)?.[1] ?? d).join(', ')}`,
        ...(tw.length ? tw.map((w) => `Time: ${w.earliest} - ${w.latest}`) : ['No time restrictions']),
      ]
    }
    case 'seasonality':
      return list(c.periods).map((p) => `${SEASON_LABEL[p.seasonType] ?? 'Season'}: ${p.startDate} – ${p.endDate}${p.comment ? ` (${p.comment})` : ''}`)
    case 'flight_application':
      return [
        `Applicable: ${c.filterType === 'all' ? 'All flights' : c.filterType === 'eligible' ? 'Eligible flights' : 'Excluded flights'}`,
        ...(c.filterType === 'all' ? [] : [`Flights: ${list(c.flightNumbers).join(', ')}`]),
      ]
    case 'min_max_stay':
      return [
        ...list(c.minStay).map((r) => `Minimum Stay: ${r.duration} ${r.unit}`),
        ...list(c.maxStay).map((r) => `Maximum Stay: ${r.duration} ${r.unit}`),
      ]
    case 'stopover':
      return [
        `Stopovers: ${c.permitted === false ? 'Not permitted' : 'Permitted'}`,
        `Minimum: ${c.minStopovers ?? 0} stopover${c.minStopovers === 1 ? '' : 's'}`,
        `Maximum: ${c.maxStopovers ?? 0} stopover${c.maxStopovers === 1 ? '' : 's'}`,
        ...list(c.charges).map((ch, i) => `${ordinal(i + 1)} stopover: ${Number(ch.amount) ? `${ch.currency} ${ch.amount}` : 'Free'}`),
      ]
    case 'transfer':
      return [
        `Transfers: ${[c.allowDirect && 'Direct', c.allowMultiLeg && 'Multi-leg', c.allowConnecting && 'Connecting'].filter(Boolean).join(', ') || 'None'}`,
        `Max Transfers: ${c.maxTransfers ?? 0}`,
        `Arrival flights: ${list(c.arrivalFlights).join(', ') || 'Any'}`,
      ]
    case 'combinations': {
      const rows = list(c.rows)
      return rows.length
        ? rows.map((r) => `${[r.loc, r.zone, r.city, r.airport].filter(Boolean).join(' / ') || 'Any'}: ${r.permitted === false ? 'Not permitted' : 'Permitted'}`)
        : [`Combination: ${String(c.combinability ?? 'fully_combinable').replace(/_/g, ' ')}`]
    }
    case 'blackouts': {
      const p = list(c.periods)
      return p.length ? p.map((b) => `Blackout: ${b.startDate} ${b.startTime ?? ''} – ${b.endDate} ${b.endTime ?? ''}`.replace(/ +/g, ' ').trim()) : ['Blackout dates: None']
    }
    case 'time_limit_management':
      return list(c.rules).map((r) => `${r.from} ${r.fromUnit} → ${r.to} ${r.toUnit}: ${r.afterBooking}${r.status === 'inactive' ? ' (inactive)' : ''}`)
    case 'sales_restriction':
      return list(c.periods).flatMap((p) => [`Booking period: ${p.startDate} – ${p.endDate}`, `Advance booking: ${p.advanceBookingDays ?? 0} days`])
    case 'travel_restriction':
      return list(c.periods).flatMap((p) => [
        `Travel period: ${p.effectiveFrom} – ${p.effectiveTo}`,
        `Flight days: ${list(p.days).length === 7 ? 'All days' : list(p.days).map((d) => DAYS.find((x) => x[0] === d)?.[2] ?? d).join(' ')}`,
      ])
    case 'point_of_sales':
      return [
        `POS filter: ${c.filterType === 'all' ? 'All' : c.filterType === 'excluded' ? 'Excluded' : 'Eligible'}`,
        ...(list(c.countries).length ? [`Countries: ${c.countries.join(', ')}`] : []),
        ...(list(c.cities).length ? [`Cities: ${c.cities.join(', ')}`] : []),
        ...(list(c.airports).length ? [`Airports: ${c.airports.join(', ')}`] : []),
        ...(list(c.zones).length ? [`Zones: ${c.zones.join(', ')}`] : []),
        `Cash down customers only: ${yes(c.onlyCashCustomers)}`,
      ]
    case 'tickets':
      return [`Max tickets per PNR: ${c.maxTicketsPerPnr ?? 9}`]
    case 'ticket_endorsement':
      return [`Endorsement: ${c.endorsementText ?? ''}`, `Non-Refundable: ${yes(c.nonRefundable)}`]
    case 'additional_rules':
      return [
        `One-way allowed: ${yes(c.oneWayAllowed)}`,
        `Open jaw allowed: ${yes(c.openJawAllowed)}`,
        `Multicity allowed: ${yes(c.allowMulticity)}`,
        `Open jaw type: ${c.openJawType === 'double' ? 'Double' : 'Single'}`,
        `Sunday rule: ${yes(c.sundayRule)}`,
        `Cancel return if no show: ${yes(c.cancelReturnIfNoShow)}`,
      ]
    case 'ffp':
      return [
        `Mileage accrual: ${c.mileageAccrualRatePct ?? 100}%`,
        `Economy class: ${c.economyClassMultiplier ?? 1}x multiplier`,
        `Business class: ${c.businessClassMultiplier ?? 1.5}x multiplier`,
        `First class: ${c.firstClassMultiplier ?? 2}x multiplier`,
      ]
    case 'interline':
      return [
        `Interline: ${String(c.interlineStatus ?? 'permitted').replace(/_/g, ' ')}`,
        `Partners: ${list(c.partners).map((p) => p.code).join(', ') || 'None'}`,
        `Ticket issuance: ${String(c.ticketIssuance ?? 'own_carrier').replace(/_/g, ' ')}`,
      ]
    default:
      return []
  }
}

/** What PUT /rules/{code}/categories/{id} receives: the form state without UI-only keys. */
export function toPayload(id: string, cfg: Cfg): Cfg {
  const c = structuredClone(cfg)
  if (id === 'eligibility') c.passengerTypes = list(c.passengerTypes).map(({ _new, ...p }) => p)
  if (id === 'sales_restriction' && list(c.periods).length) delete c.bookingHours
  return c
}

/** Country / city / airport options of the Point of Sales tags (countries and airports from Inventory). */
export function usePosOptions(airports: { iataCode: string; name: string; city: string; country: string; countryCode: string; status: string }[]): PosOptions {
  return useMemo(() => {
    const active = airports.filter((a) => a.status === 'active')
    const countries = new Map<string, string>()
    const cities = new Map<string, string>()
    active.forEach((a) => {
      if (a.countryCode) countries.set(a.countryCode, `${a.countryCode} - ${a.country}`)
      if (a.city) cities.set(a.city, `${a.iataCode} - ${a.city}`)
    })
    return {
      country: [...countries.values()].sort(),
      city: [...new Set(cities.values())].sort(),
      airport: active.map((a) => `${a.iataCode} - ${a.name}`).sort(),
      zone: ['Zone 1 - South Asia', 'Zone 2 - Southeast Asia', 'Zone 3 - Middle East', 'Zone 4 - Europe', 'Zone 5 - Americas', 'Zone 6 - Far East', 'Zone 7 - Africa', 'Zone 8 - Oceania'],
    }
  }, [airports])
}
