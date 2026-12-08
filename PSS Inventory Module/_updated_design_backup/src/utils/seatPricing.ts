import type { PassengerTypeCode, SeatKey, SeatMap, SeatPriceRule, SeatPricingPlan } from '@/api/types'
import { deckSeatKeys, numberRows, parseSeatKey, rowRefKey } from './seatMap'

// Seat-selection pricing rules, shared by the pricing screen and the mock server.

type Pax = PassengerTypeCode | ''
type MapLike = Pick<SeatMap, 'decks' | 'hasRow13'>

/** Ordinal price bands, blue 250 → 700 (validated for light surfaces). Text colour per band keeps letters readable. */
export const BAND_COLORS = [
  { bg: '#86b6ef', fg: '#0b2545' },
  { bg: '#3987e5', fg: '#ffffff' },
  { bg: '#1c5cab', fg: '#ffffff' },
  { bg: '#0d366b', fg: '#ffffff' },
]

/** Passenger types that may not sit in an exit row. */
export const NO_EXIT_ROW: PassengerTypeCode[] = ['CHD', 'INF']

const ruleSeats = (m: MapLike, r: SeatPriceRule): SeatKey[] => (r.target.kind === 'SEATS' ? r.target.seats : m.decks[r.deck]?.zones.find((z) => z.id === (r.target as { zoneId: string }).zoneId)?.seats ?? [])

/**
 * The price each seat of a deck costs for `pax`: a seat rule for that passenger type, then a seat rule
 * for everyone, then the same for zone rules. Seats without a rule cost nothing to choose.
 */
export function effectivePrices(m: MapLike, plan: SeatPricingPlan, deck: number, pax: Pax): Map<SeatKey, { price: number; rule: SeatPriceRule }> {
  const out = new Map<SeatKey, { price: number; rule: SeatPriceRule }>()
  const rules = plan.rules.filter((r) => r.deck === deck && (r.passengerType === '' || r.passengerType === pax))
  // Lowest precedence first; later passes overwrite.
  const passes: ((r: SeatPriceRule) => boolean)[] = [
    (r) => r.target.kind === 'ZONE' && r.passengerType === '',
    (r) => r.target.kind === 'ZONE' && r.passengerType !== '',
    (r) => r.target.kind === 'SEATS' && r.passengerType === '',
    (r) => r.target.kind === 'SEATS' && r.passengerType !== '',
  ]
  for (const p of passes) for (const r of rules.filter(p)) for (const k of ruleSeats(m, r)) out.set(k, { price: r.price, rule: r })
  return out
}

/** Up to four bands over the distinct positive prices: one per price when there are ≤ 4, else equal-width ranges. */
export function priceBands(prices: number[]): { min: number; max: number; bg: string; fg: string }[] {
  const distinct = [...new Set(prices.filter((p) => p > 0))].sort((a, b) => a - b)
  if (!distinct.length) return []
  if (distinct.length <= 4) {
    // Spread few prices across the ramp so neighbouring bands stay easy to tell apart.
    const steps = [[1], [0, 3], [0, 1, 3], [0, 1, 2, 3]][distinct.length - 1]
    return distinct.map((p, i) => ({ min: p, max: p, ...BAND_COLORS[steps[i]] }))
  }
  const lo = distinct[0]
  const hi = distinct[distinct.length - 1]
  const w = (hi - lo) / 4
  return BAND_COLORS.map((c, i) => ({ min: i === 0 ? lo : lo + w * i, max: i === 3 ? hi : lo + w * (i + 1), ...c }))
}
export const bandOf = (bands: ReturnType<typeof priceBands>, price: number) => (price > 0 ? bands.find((b) => price <= b.max) ?? bands[bands.length - 1] : undefined)

/** References to seats/zones the seat map no longer has. Draft saves allow them; publishing doesn't. */
export function planIssues(m: MapLike, plan: SeatPricingPlan): string[] {
  const issues: string[] = []
  plan.rules.forEach((r) => {
    const d = m.decks[r.deck]
    if (!d) return issues.push(`A rule points at deck ${r.deck + 1}, which no longer exists`)
    if (r.target.kind === 'ZONE') {
      const zoneId = r.target.zoneId
      if (!d.zones.some((z) => z.id === zoneId)) issues.push(`A ${formatMoney(r.price, plan.currency)} rule points at a zone that was deleted`)
      return
    }
    const valid = new Set(deckSeatKeys(d))
    const gone = r.target.seats.filter((k) => !valid.has(k) || d.seatStates[k] === 'removed' || d.seatStates[k] === 'lav')
    if (gone.length) issues.push(`${gone.length} seat${gone.length === 1 ? '' : 's'} priced at ${formatMoney(r.price, plan.currency)} no longer exist${gone.length === 1 ? 's' : ''} on the seat map`)
  })
  return issues
}

export interface PricingContext {
  currencies: Set<string>
  cityPairIds: Set<number>
  /** Active products in the Seat Selection category. */
  seatProductIds: Set<number>
}

export function validatePlan(m: MapLike, plan: SeatPricingPlan, ctx: PricingContext): Record<string, string> {
  const e: Record<string, string> = {}
  if (!ctx.currencies.has(plan.currency)) e.currency = 'Select a currency'
  const badPairs = plan.cityPairIds.filter((id) => !ctx.cityPairIds.has(id))
  if (badPairs.length) e.cityPairIds = `${badPairs.length} selected route${badPairs.length === 1 ? ' is' : 's are'} no longer an active city pair`
  const ids = new Set<string>()
  const seatOwner = new Map<string, string>()
  const zoneOwner = new Set<string>()
  plan.rules.forEach((r, i) => {
    const p = `rules.${i}`
    if (!r.id || ids.has(r.id)) e[`${p}.id`] = 'Duplicate rule id'
    ids.add(r.id)
    if (!(typeof r.price === 'number' && r.price >= 0 && r.price <= 1_000_000 && Math.round(r.price * 100) === r.price * 100)) e[`${p}.price`] = 'Price must be 0 or more, with at most 2 decimals'
    if (r.passengerType && !['ADT', 'CHD', 'INF', 'HAJ', 'MLD'].includes(r.passengerType)) e[`${p}.passengerType`] = 'Unknown passenger type'
    if ((r.remarks ?? '').length > 120) e[`${p}.remarks`] = 'Remarks: at most 120 characters'
    if (r.ancillaryId !== null && !ctx.seatProductIds.has(r.ancillaryId)) e[`${p}.ancillaryId`] = 'Pick an active Seat Selection product'
    if (r.target.kind === 'SEATS') {
      if (!r.target.seats.length) e[`${p}.target`] = 'A rule needs at least one seat'
      for (const k of r.target.seats) {
        const owner = `${r.deck}:${r.passengerType}:${k}`
        if (seatOwner.has(owner)) {
          e[`${p}.target`] = 'A seat has two prices for the same passenger type'
          break
        }
        seatOwner.set(owner, r.id)
      }
    } else {
      const owner = `${r.deck}:${r.passengerType}:${r.target.zoneId}`
      if (zoneOwner.has(owner)) e[`${p}.target`] = 'A zone has two prices for the same passenger type'
      zoneOwner.add(owner)
    }
    // Children and infants can't be seated in exit rows, so they can't be sold those seats.
    if (r.passengerType && NO_EXIT_ROW.includes(r.passengerType) && m.decks[r.deck]) {
      const exits = new Set(m.decks[r.deck].exitRows.map(rowRefKey))
      const inExit = ruleSeats(m, r).filter((k) => { const { cabinId, rowIndex } = parseSeatKey(k); return exits.has(`${cabinId}:${rowIndex}`) })
      if (inExit.length) e[`${p}.target`] = `${r.passengerType === 'CHD' ? 'Children' : 'Infants'} can’t sit in exit rows (${inExit.length} seat${inExit.length === 1 ? '' : 's'})`
    }
  })
  return e
}

export const formatMoney = (price: number, currency: string) => (price === 0 ? 'Free' : `${currency} ${price.toLocaleString(undefined, { minimumFractionDigits: price % 1 ? 2 : 0, maximumFractionDigits: 2 })}`)

const newRuleId = (plan: SeatPricingPlan) => {
  const used = new Set(plan.rules.map((r) => r.id))
  for (let n = 1; ; n++) if (!used.has(`r${n}`)) return `r${n}`
}

/** Prices `keys` for `pax`: takes them out of other seat rules for that passenger type, then joins an identical rule or makes one. */
export function priceSeats(plan: SeatPricingPlan, deck: number, keys: SeatKey[], v: Pick<SeatPriceRule, 'price' | 'passengerType' | 'ancillaryId' | 'remarks'>): SeatPricingPlan {
  const set = new Set(keys)
  let rules = plan.rules
    .map((r) => (r.deck === deck && r.target.kind === 'SEATS' && r.passengerType === v.passengerType ? { ...r, target: { kind: 'SEATS' as const, seats: r.target.seats.filter((k) => !set.has(k)) } } : r))
    .filter((r) => r.target.kind !== 'SEATS' || r.target.seats.length)
  const same = rules.find((r) => r.deck === deck && r.target.kind === 'SEATS' && r.price === v.price && r.passengerType === v.passengerType && r.ancillaryId === v.ancillaryId && r.remarks === v.remarks.trim())
  if (same && same.target.kind === 'SEATS') rules = rules.map((r) => (r === same ? { ...r, target: { kind: 'SEATS' as const, seats: [...(same.target as { seats: SeatKey[] }).seats, ...keys] } } : r))
  else rules = [...rules, { id: newRuleId(plan), deck, target: { kind: 'SEATS', seats: [...keys] }, price: v.price, passengerType: v.passengerType, ancillaryId: v.ancillaryId, remarks: v.remarks.trim() }]
  return { ...plan, rules }
}

/** Removes seat-level prices from `keys` for `pax` (zone prices still apply). */
export function clearSeats(plan: SeatPricingPlan, deck: number, keys: SeatKey[], pax: Pax): SeatPricingPlan {
  const set = new Set(keys)
  return {
    ...plan,
    rules: plan.rules
      .map((r) => (r.deck === deck && r.target.kind === 'SEATS' && r.passengerType === pax ? { ...r, target: { kind: 'SEATS' as const, seats: r.target.seats.filter((k) => !set.has(k)) } } : r))
      .filter((r) => r.target.kind !== 'SEATS' || r.target.seats.length),
  }
}

/** Sets (or with `price` null removes) a zone's price for `pax`. */
export function setZonePrice(plan: SeatPricingPlan, deck: number, zoneId: string, v: Pick<SeatPriceRule, 'passengerType' | 'ancillaryId' | 'remarks'> & { price: number | null }): SeatPricingPlan {
  const match = (r: SeatPriceRule) => r.deck === deck && r.target.kind === 'ZONE' && r.target.zoneId === zoneId && r.passengerType === v.passengerType
  const rest = plan.rules.filter((r) => !match(r))
  if (v.price === null) return { ...plan, rules: rest }
  const existing = plan.rules.find(match)
  return { ...plan, rules: [...rest, { id: existing?.id ?? newRuleId(plan), deck, target: { kind: 'ZONE', zoneId }, price: v.price, passengerType: v.passengerType, ancillaryId: v.ancillaryId, remarks: v.remarks.trim() }] }
}

/** "4A, 4F, 15A–F" style list of a rule's seats, by printed number. */
export function seatListText(m: MapLike, deck: number, keys: SeatKey[], max = 8) {
  const d = m.decks[deck]
  if (!d) return ''
  const numbers = new Map(numberRows(d, m.hasRow13).map((r) => [`${r.cabinId}:${r.rowIndex}`, r.number]))
  const byRow = new Map<number, { cabinId: string; cols: string[] }>()
  for (const k of keys) {
    const { cabinId, rowIndex, col } = parseSeatKey(k)
    const n = numbers.get(`${cabinId}:${rowIndex}`)
    if (n !== undefined) byRow.set(n, { cabinId, cols: [...(byRow.get(n)?.cols ?? []), col] })
  }
  const parts = [...byRow.entries()].sort((a, b) => a[0] - b[0]).map(([n, { cabinId, cols }]) => {
    const c = d.cabins.find((x) => x.id === cabinId)
    const full = c && cols.length === c.columns.length
    const sorted = [...cols].sort()
    return full ? `${n}${sorted[0]}–${sorted[sorted.length - 1]}` : sorted.map((x) => `${n}${x}`).join(', ')
  })
  return parts.length > max ? `${parts.slice(0, max).join(', ')} +${parts.length - max} rows` : parts.join(', ')
}

export const emptyPlan = (): SeatPricingPlan => ({ currency: 'BDT', cityPairIds: [], rules: [] })
