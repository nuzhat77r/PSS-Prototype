import type { Allocation, AllocationCabin, AllocationGroup, AllocationRbd, NestingType } from '@/api/types'

/** The Settings screen edits cabins / groups / RBDs in the prototype's flat, string-valued shape; this converts to and from the API's Allocation. */

export type UiCabin = { cabin: string; capacity: string; ignoreLeg: boolean; overbook: string; waitingList: string; bookedSeats: string }
export type UiGroup = { key: string; group: string; name: string; offerPercent: string; offerNumber: string; mode: '%' | '#'; offer: string; nestingType: string; transferSeats: string; transferMinutes: string; transferAvailable: boolean; cabinRef: string }
export type UiRbd = Record<string, string | boolean> & { cabin: string; group: string; rbd: string }

export const NESTING = ['No Nesting', 'Classical Nesting', 'Mixed Nesting', 'Top-Down', 'Bottom - Up']
const NESTING_CODE: Record<string, NestingType> = { 'No Nesting': 'NONE', 'Classical Nesting': 'CLASSICAL', 'Mixed Nesting': 'MIXED', 'Top-Down': 'TOP_DOWN', 'Bottom - Up': 'BOTTOM_UP' }
const NESTING_LABEL: Record<NestingType, string> = { NONE: 'No Nesting', CLASSICAL: 'Classical Nesting', MIXED: 'Mixed Nesting', TOP_DOWN: 'Top-Down', BOTTOM_UP: 'Bottom - Up' }

export const int = (v: unknown) => parseInt(String(v), 10) || 0
export const pctOf = (n: number, d: number) => (d > 0 ? ((n / d) * 100).toFixed(2) + '%' : '0.00%')

export type ColSec = 'core' | 'pct' | 'num' | 'gds' | 'ob' | 'wl' | 'con' | 'sim'
export type Col = { k: string; l: string; t: string; sec: ColSec; def: string | boolean; w?: number; cls?: string; fmt?: string }
const col = (k: string, l: string, t: string, sec: ColSec, def: string | boolean, extra: Partial<Col> = {}): Col => ({ k, l, t, sec, def, ...extra })
export const RBD_COLS: Col[] = [
  col('action', 'Action', 'action', 'core', ''),
  col('cabin', 'Cabin', 'cabin', 'core', ''),
  col('group', 'Group', 'group', 'core', ''),
  col('nestingLevel', 'Nesting Level', 'text', 'core', '', { w: 64 }),
  col('rbd', 'RBD', 'rbd', 'core', 'A'),
  col('limitLeg', 'Limit to Leg Availability', 'bool', 'core', false),
  col('forceClosing', 'Force Closing', 'bool', 'core', false),
  col('mode', 'Mode', 'mode', 'core', '#'),
  col('offerPercent', 'Offer Input in %', 'offerPct', 'pct', '0.00%'),
  col('offerInput', 'Offer Input in #', 'offerNum', 'num', '0'),
  col('backOfficeOffer', 'Back Office Offer', 'int', 'core', '0', { w: 70 }),
  col('ibeAgencyOffer', 'IBE & Agency Offer', 'int', 'core', '0', { w: 70 }),
  col('authSeatsCol', 'Authorized Seats', 'int', 'core', '0', { w: 70, cls: 'b' }),
  col('bookedSeatsCol', 'Booked Seats', 'int', 'core', '0', { w: 70 }),
  col('availNoNestingCol', 'Availability - No Nesting', 'int', 'core', '0', { w: 80, cls: 'sim' }),
  col('availStatusCode', 'Availability Status Code', 'text', 'gds', 'LA', { w: 64, cls: 'b' }),
  col('publishToGds', 'Publish To GDS', 'text', 'gds', '', { w: 76 }),
  col('statusCodeForPartners', 'Status Code For Partners', 'text', 'gds', '1G:LA 1S:LA 1U:LA 1E:LA', { w: 130, fmt: 'partners' }),
  col('partnersLastPublication', 'Partners Last Publication', 'text', 'gds', '24/07/2025 12:11:00', { w: 130, fmt: 'stamp' }),
  col('operatingPartner', 'Operating Partner', 'text', 'gds', '', { w: 96 }),
  col('opPartnerAvailThreshold', 'Operating Partner Availability Threshold', 'int', 'gds', '0', { w: 76 }),
  col('opPartnerSellingClass', 'Operating Partner Selling Class', 'text', 'gds', '', { w: 96 }),
  col('operatingLegStatus', 'Operating Leg Status', 'text', 'gds', '', { w: 96 }),
  col('operatingSegmentStatus', 'Operating Segment status', 'text', 'gds', '', { w: 96 }),
  col('operatingFlightDesignator', 'Operating Flight Designator', 'text', 'gds', '', { w: 96 }),
  col('marketingFlightDesignator', 'Marketing Flight Designator', 'text', 'gds', '', { w: 96 }),
  col('overbookPercent', 'Overbook %', 'pct', 'ob', '0.00%', { w: 76 }),
  col('overbookOffer', 'Overbook Offer', 'obOffer', 'ob', '0'),
  col('authorizedSeats', 'WL Authorized Seats', 'int', 'wl', '0', { w: 76, cls: 'b' }),
  col('wlPercent', 'WL Input in %', 'pct', 'wl', '0.00%', { w: 76 }),
  col('wlNumber', 'WL Input in #', 'int', 'wl', '0', { w: 70 }),
  col('wlMode', 'Mode', 'mode', 'wl', '%'),
  col('wlOffer', 'WL Offer', 'int', 'wl', '0', { w: 70, cls: 'sim' }),
  col('openMin', 'Open X Min. Before Departure', 'int', 'con', '0', { w: 90 }),
  col('closeMin', 'Close X Min. Before Departure', 'int', 'con', '0', { w: 90 }),
  col('minPercent', 'Min. Input in %', 'pct', 'con', '0.00%', { w: 76 }),
  col('minNumber', 'Min. Input in #', 'int', 'con', '0', { w: 70 }),
  col('minMode', 'Mode', 'mode', 'con', '%'),
  col('minSeats', 'Min. Seats', 'int', 'con', '0', { w: 70 }),
  col('minValidFrom', 'Min. Valid From X Min. Before Flight', 'int', 'con', '0', { w: 100 }),
  col('minValidUntil', 'Min. Valid Until X Min. Before Flight', 'int', 'con', '0', { w: 100 }),
  col('maxPercent', 'Max. Input in %', 'pct', 'con', '0.00%', { w: 76 }),
  col('maxNumber', 'Max. Input in #', 'int', 'con', '0', { w: 70 }),
  col('maxMode', 'Mode', 'mode', 'con', '%'),
  col('maxSeats', 'Max. Seats', 'int', 'con', '0', { w: 70 }),
  col('maxValidFrom', 'Max. Valid From X Min. Before Flight', 'int', 'con', '0', { w: 100 }),
  col('maxValidUntil', 'Max. Valid Until X Min. Before Flight', 'int', 'con', '0', { w: 100 }),
  col('bookedSeats', 'Booked Seats for Simulation', 'int', 'sim', '0', { w: 80 }),
  col('availabilityClassical', 'Availability - Classical Nesting', 'int', 'sim', '0', { w: 80, cls: 'sim' }),
  col('availabilityTopDown', 'Availability - Top-Down', 'int', 'sim', '0', { w: 80, cls: 'sim' }),
  col('availabilityBottomUp', 'Availability - Bottom-Up Nesting', 'int', 'sim', '0', { w: 80, cls: 'sim' }),
  col('availabilityMixed', 'Availability - Mixed Nesting', 'int', 'sim', '0', { w: 80, cls: 'sim' }),
]
export const OPTION_CHIPS: { k: ColSec; l: string }[] = [
  { k: 'num', l: 'Offer in #' }, { k: 'pct', l: 'Offer in %' }, { k: 'ob', l: 'Overbooking Parameters' }, { k: 'wl', l: 'WL Parameters' },
  { k: 'con', l: 'Offer Constraints' }, { k: 'sim', l: 'Availability Simulation' }, { k: 'gds', l: 'GDS / Code Share / AVS Data' },
]
const HEADER_MAP: Record<string, string> = {
  'Open X Min. Before Departure': 'Open X Min.<br>Before<br>Departure', 'Close X Min. Before Departure': 'Close X Min.<br>Before<br>Departure',
  'Min. Valid From X Min. Before Flight': 'Min. Valid From<br>X Min. Before<br>Flight', 'Min. Valid Until X Min. Before Flight': 'Min. Valid Until<br>X Min. Before<br>Flight',
  'Max. Valid From X Min. Before Flight': 'Max. Valid From<br>X Min. Before<br>Flight', 'Max. Valid Until X Min. Before Flight': 'Max. Valid Until<br>X Min. Before<br>Flight',
  'Availability - Classical Nesting': 'Availability -<br>Classical<br>Nesting', 'Availability - Bottom-Up Nesting': 'Availability -<br>Bottom-Up<br>Nesting',
  'Availability - Mixed Nesting': 'Availability -<br>Mixed<br>Nesting', 'Availability - Top-Down': 'Availability -<br>Top-Down', 'Availability - No Nesting': 'Availability -<br>No Nesting',
  'Min. Input in %': 'Min. Input<br>in %', 'Min. Input in #': 'Min. Input<br>in #', 'Max. Input in %': 'Max. Input<br>in %', 'Max. Input in #': 'Max. Input<br>in #',
  'Min. Seats': 'Min.<br>Seats', 'Max. Seats': 'Max.<br>Seats', 'Offer Input in #': 'Offer Input<br>in #', 'Offer Input in %': 'Offer Input<br>in %',
  'WL Input in %': 'WL Input<br>in %', 'WL Input in #': 'WL Input<br>in #', 'WL Offer': 'WL<br>Offer', 'WL Authorized Seats': 'WL Authorized<br>Seats',
  'Limit to Leg Availability': 'Limit to Leg<br>Availability', 'Force Closing': 'Force<br>Closing', 'Authorized Seats': 'Authorized<br>Seats', 'Nesting Level': 'Nesting<br>Level',
  'Overbook %': 'Overbook<br>%', 'Overbook Offer': 'Overbook<br>Offer', 'Back Office Offer': 'Back Office<br>Offer', 'IBE & Agency Offer': 'IBE &<br>Agency Offer',
  'Booked Seats for Simulation': 'Booked Seats<br>for Simulation', 'Booked Seats': 'Booked<br>Seats', 'Availability Status Code': 'Availability<br>Status Code', 'Publish To GDS': 'Publish To<br>GDS',
  'Status Code For Partners': 'Status Code<br>For Partners', 'Partners Last Publication': 'Partners<br>Last<br>Publication', 'Operating Partner': 'Operating<br>Partner',
  'Operating Partner Availability Threshold': 'Operating<br>Partner Availability<br>Threshold', 'Operating Partner Selling Class': 'Operating<br>Partner<br>Selling Class',
  'Operating Leg Status': 'Operating<br>Leg Status', 'Operating Segment status': 'Operating<br>Segment<br>status', 'Operating Flight Designator': 'Operating<br>Flight<br>Designator',
  'Marketing Flight Designator': 'Marketing<br>Flight<br>Designator',
}
export function formatHeader(text: string): string {
  if (HEADER_MAP[text]) return HEADER_MAP[text]
  if (text.length <= 12 && !text.includes(' ')) return text
  const w = text.split(' ')
  if (w.length === 2 && text.length <= 18) return w[0] + '<br>' + w[1]
  if (w.length === 3) return w.join('<br>')
  if (w.length >= 4) { const s1 = Math.ceil(w.length / 3), s2 = Math.ceil((w.length - s1) / 2); return w.slice(0, s1).join(' ') + '<br>' + w.slice(s1, s1 + s2).join(' ') + '<br>' + w.slice(s1 + s2).join(' ') }
  return text
}
export const ACTION_COL_W = '145px'
export const headerWidth = (fmt: string) => Math.min(200, Math.max(72, Math.max(...fmt.split('<br>').map((l) => l.replace(/<[^>]*>/g, '').length)) * 7 + 24)) + 'px'

export function normRbd(r: Record<string, string | boolean>): UiRbd {
  const o: Record<string, string | boolean> = { ...r }
  RBD_COLS.forEach((c) => { if (c.t !== 'action' && o[c.k] === undefined) o[c.k] = c.def })
  return o as UiRbd
}

const CORE_KEYS = new Set(['cabin', 'group', 'nestingLevel', 'rbd', 'limitLeg', 'forceClosing', 'mode', 'offerInput', 'overbookOffer', 'wlOffer'])

/** API allocation → the screen's rows. `capacityOf` etc. derive the numbers the prototype stores per group. */
export function fromAllocation(a: Allocation): { cabins: UiCabin[]; groups: UiGroup[]; rbds: UiRbd[] } {
  const cabins: UiCabin[] = a.cabins.map((c) => ({ cabin: c.cabinCode, capacity: String(c.capacity), ignoreLeg: c.ignoreForLeg, overbook: String(c.overbookSeats), waitingList: String(c.waitlistSeats), bookedSeats: String(c.bookedSeats ?? 0) }))
  const cap = (code: string) => a.cabins.find((c) => c.cabinCode === code)?.capacity ?? 0
  const perCabin = new Map<string, AllocationGroup[]>()
  a.groups.forEach((g) => perCabin.set(g.cabinCode, [...(perCabin.get(g.cabinCode) ?? []), g]))
  const explicit = (g: AllocationGroup) => (g.mode === 'PERCENT' ? Math.round((cap(g.cabinCode) * (g.value || 0)) / 100) : g.value || 0)
  const groups: UiGroup[] = a.groups.map((g) => {
    const sibs = perCabin.get(g.cabinCode)!
    const n = sibs[0].key === g.key ? cap(g.cabinCode) - sibs.slice(1).reduce((s, x) => s + explicit(x), 0) : explicit(g)
    return { key: g.key, group: String(sibs.indexOf(g) + 1), name: g.name, offerPercent: pctOf(n, cap(g.cabinCode)), offerNumber: String(n), mode: g.uiMode ?? '%', offer: String(n), nestingType: NESTING_LABEL[g.nestingType] ?? 'No Nesting', transferSeats: String(g.transferSeats), transferMinutes: String(g.transferMinutes), transferAvailable: g.transferAvailable, cabinRef: g.cabinCode }
  })
  const byKey = new Map(groups.map((g) => [g.key, g]))
  const rbds = a.rbds.map((r) => {
    const g = byKey.get(r.groupKey)
    const go = g ? int(g.offerNumber) : 0
    const offer = r.mode === 'PERCENT' ? Math.round((go * (r.value || 0)) / 100) : r.value || 0
    return normRbd({
      ...(r.extra ?? {}) as Record<string, string | boolean>,
      cabin: g?.cabinRef ?? '', group: g?.group ?? '', nestingLevel: String(r.nestingLevel), rbd: r.rbdCode, limitLeg: r.limitToLegAvailability, forceClosing: r.forceClosing,
      mode: String((r.extra ?? {}).mode ?? '#'), offerInput: String(offer), offerPercent: pctOf(offer, go), overbookOffer: String(r.overbookOffer), wlOffer: String(r.waitlistOffer),
    })
  })
  return { cabins, groups, rbds }
}

/** The screen's rows → API allocation. Returns an error text when an RBD has no group. */
export function toAllocation(cabins: UiCabin[], groups: UiGroup[], rbds: UiRbd[], allEconomy?: Allocation['allEconomy']): { allocation: Allocation } | { error: string } {
  const apiCabins: AllocationCabin[] = cabins.map((c) => ({ cabinCode: c.cabin, capacity: int(c.capacity), ignoreForLeg: c.ignoreLeg, overbookSeats: int(c.overbook), waitlistSeats: int(c.waitingList), bookedSeats: int(c.bookedSeats) }))
  const apiGroups: AllocationGroup[] = groups.map((g) => ({ key: g.key, cabinCode: g.cabinRef, name: g.name, mode: 'SEATS', value: int(g.offerNumber), nestingType: NESTING_CODE[g.nestingType] ?? 'NONE', transferSeats: int(g.transferSeats), transferMinutes: int(g.transferMinutes), transferAvailable: g.transferAvailable, offerPercent: g.offerPercent, uiMode: g.mode }))
  const bad = rbds.find((r) => !groups.some((g) => g.cabinRef === r.cabin && g.group === r.group))
  if (bad) return { error: `RBD ${bad.rbd} needs a group: select one for it` }
  const apiRbds: AllocationRbd[] = rbds.map((r) => {
    const g = groups.find((x) => x.cabinRef === r.cabin && x.group === r.group)!
    const extra: Record<string, string | number | boolean | null> = {}
    RBD_COLS.forEach((c) => { if (c.t !== 'action' && !CORE_KEYS.has(c.k) || c.k === 'mode') extra[c.k] = r[c.k] as string | boolean })
    return { rbdCode: String(r.rbd), groupKey: g.key, nestingLevel: int(r.nestingLevel) || 1, mode: 'SEATS', value: int(r.offerInput), limitToLegAvailability: !!r.limitLeg, forceClosing: !!r.forceClosing, overbookOffer: int(r.overbookOffer), waitlistOffer: int(r.wlOffer), extra }
  })
  return { allocation: { cabins: apiCabins, groups: apiGroups, rbds: apiRbds, ...(allEconomy ? { allEconomy } : {}) } }
}
