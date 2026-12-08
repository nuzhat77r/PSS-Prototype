import type { Allocation, AllocationGroup, AllocationRbd, Applicability, NestingType, Restrictions } from '@/api/types'

/**
 * Offer-template allocation rules, shared by the Settings screen (live feedback) and the
 * mock backend (authoritative check on save) so both always agree.
 */

export const NESTING_LABEL: Record<NestingType, string> = {
  NONE: 'No Nesting',
  CLASSICAL: 'Classical Nesting',
  MIXED: 'Mixed Nesting',
  TOP_DOWN: 'Top-Down',
  BOTTOM_UP: 'Bottom-Up',
}

export const CODESHARE_TYPES = [
  'Code share marketing block seat',
  'Code share marketing free flow',
  'Code share operating block seat',
  'Code share operating free flow',
  'Wet lease',
] as const

const cabinOf = (a: Allocation, code: string) => a.cabins.find((c) => c.cabinCode === code)
export const groupsOf = (a: Allocation, cabinCode: string) => a.groups.filter((g) => g.cabinCode === cabinCode)
export const rbdsOf = (a: Allocation, groupKey: string) => a.rbds.filter((r) => r.groupKey === groupKey)

/** Seats offered to a group. A cabin's first group absorbs whatever the other groups leave. */
export function groupOffer(a: Allocation, g: AllocationGroup): number {
  const cabin = cabinOf(a, g.cabinCode)
  if (!cabin) return 0
  const siblings = groupsOf(a, g.cabinCode)
  const explicit = (x: AllocationGroup) => (x.mode === 'PERCENT' ? Math.round((cabin.capacity * (x.value || 0)) / 100) : x.value || 0)
  if (siblings[0]?.key === g.key) return cabin.capacity - siblings.slice(1).reduce((s, x) => s + explicit(x), 0)
  return explicit(g)
}

export function rbdOffer(a: Allocation, r: AllocationRbd): number {
  const g = a.groups.find((x) => x.key === r.groupKey)
  if (!g) return 0
  return r.mode === 'PERCENT' ? Math.round((groupOffer(a, g) * (r.value || 0)) / 100) : r.value || 0
}

const int = (v: unknown, min = 0) => Number.isInteger(v) && (v as number) >= min

/**
 * Returns field errors keyed like `cabins.0.capacity`, `groups.2.value`, `rbds.1.value`.
 * `activeCabins` / `activeRbds` are the codes currently active in Aircraft Cabins / RBDs Setup.
 */
export function validateAllocation(a: Allocation, activeCabins: Set<string>, activeRbds: Set<string>): Record<string, string> {
  const e: Record<string, string> = {}
  const seenCabin = new Set<string>()
  a.cabins.forEach((c, i) => {
    if (!activeCabins.has(c.cabinCode)) e[`cabins.${i}.cabinCode`] = `${c.cabinCode || 'Cabin'} isn’t an active cabin in Aircraft Cabins`
    else if (seenCabin.has(c.cabinCode)) e[`cabins.${i}.cabinCode`] = `Cabin ${c.cabinCode} is listed twice`
    seenCabin.add(c.cabinCode)
    if (!int(c.capacity, 1) || c.capacity > 900) e[`cabins.${i}.capacity`] = 'Capacity must be 1–900'
    if (!int(c.overbookSeats)) e[`cabins.${i}.overbookSeats`] = 'Whole number ≥ 0'
    if (!int(c.waitlistSeats)) e[`cabins.${i}.waitlistSeats`] = 'Whole number ≥ 0'
  })

  const seenKey = new Set<string>()
  a.groups.forEach((g, i) => {
    if (seenKey.has(g.key)) e[`groups.${i}.key`] = 'Duplicate group'
    seenKey.add(g.key)
    if (!cabinOf(a, g.cabinCode)) e[`groups.${i}.cabinCode`] = `Group refers to cabin ${g.cabinCode}, which isn’t configured`
    if (!g.name.trim()) e[`groups.${i}.name`] = 'Name is required'
    const first = groupsOf(a, g.cabinCode)[0]?.key === g.key
    if (!first) {
      if (g.mode === 'PERCENT' ? !(g.value >= 0 && g.value <= 100) : !int(g.value)) e[`groups.${i}.value`] = g.mode === 'PERCENT' ? '0–100 %' : 'Whole seats ≥ 0'
    }
    if (!int(g.transferSeats) || !int(g.transferMinutes)) e[`groups.${i}.transfer`] = 'Transfer seats and minutes must be whole numbers ≥ 0'
  })
  // Groups can't over-allocate a cabin: the first group's remainder must stay ≥ 0.
  for (const c of a.cabins) {
    const gs = groupsOf(a, c.cabinCode)
    if (gs.length && groupOffer(a, gs[0]) < 0) {
      const idx = a.groups.findIndex((g) => g.key === gs[gs.length - 1].key)
      e[`groups.${idx}.value`] = `Groups in ${c.cabinCode} offer more than its ${c.capacity} seats`
    }
  }

  const seenRbd = new Set<string>()
  a.rbds.forEach((r, i) => {
    const g = a.groups.find((x) => x.key === r.groupKey)
    if (!activeRbds.has(r.rbdCode)) e[`rbds.${i}.rbdCode`] = `${r.rbdCode || 'RBD'} isn’t active in RBDs Setup`
    else if (seenRbd.has(r.rbdCode)) e[`rbds.${i}.rbdCode`] = `RBD ${r.rbdCode} is already used in this template`
    seenRbd.add(r.rbdCode)
    if (!g) e[`rbds.${i}.groupKey`] = 'RBD refers to a group that doesn’t exist'
    if (r.mode === 'PERCENT' ? !(r.value >= 0 && r.value <= 100) : !int(r.value)) e[`rbds.${i}.value`] = r.mode === 'PERCENT' ? '0–100 %' : 'Whole seats ≥ 0'
    if (!int(r.nestingLevel, 1)) e[`rbds.${i}.nestingLevel`] = 'Nesting level must be 1 or more'
    if (!int(r.overbookOffer)) e[`rbds.${i}.overbookOffer`] = 'Whole number ≥ 0'
    if (!int(r.waitlistOffer)) e[`rbds.${i}.waitlistOffer`] = 'Whole number ≥ 0'
  })

  // Per group: offers within the group's seats (+ the cabin's overbook pool).
  for (const g of a.groups) {
    const cabin = cabinOf(a, g.cabinCode)
    if (!cabin) continue
    const members = a.rbds.map((r, i) => ({ r, i })).filter((x) => x.r.groupKey === g.key)
    const cap = groupOffer(a, g) + cabin.overbookSeats
    if (g.nestingType === 'NONE') {
      let used = 0
      for (const { r, i } of members) {
        used += rbdOffer(a, r)
        if (used > cap && !e[`rbds.${i}.value`]) e[`rbds.${i}.value`] = `Group “${g.name}” RBDs offer ${used} seats; max is ${cap} (group ${groupOffer(a, g)} + overbook ${cabin.overbookSeats})`
      }
    } else {
      const levels = new Set<number>()
      for (const { r, i } of members) {
        if (rbdOffer(a, r) > cap && !e[`rbds.${i}.value`]) e[`rbds.${i}.value`] = `Max ${cap} seats (group ${groupOffer(a, g)} + overbook ${cabin.overbookSeats})`
        if (levels.has(r.nestingLevel) && !e[`rbds.${i}.nestingLevel`]) e[`rbds.${i}.nestingLevel`] = `Nesting level ${r.nestingLevel} is already used in this group`
        levels.add(r.nestingLevel)
      }
    }
  }
  // Per cabin: RBD overbook / waitlist offers within the cabin's pools.
  for (const c of a.cabins) {
    const members = a.rbds.map((r, i) => ({ r, i })).filter((x) => a.groups.find((g) => g.key === x.r.groupKey)?.cabinCode === c.cabinCode)
    let ob = 0
    let wl = 0
    for (const { r, i } of members) {
      ob += r.overbookOffer || 0
      wl += r.waitlistOffer || 0
      if (ob > c.overbookSeats && !e[`rbds.${i}.overbookOffer`]) e[`rbds.${i}.overbookOffer`] = `Cabin ${c.cabinCode} overbook pool is ${c.overbookSeats}; RBDs use ${ob}`
      if (wl > c.waitlistSeats && !e[`rbds.${i}.waitlistOffer`]) e[`rbds.${i}.waitlistOffer`] = `Cabin ${c.cabinCode} waitlist is ${c.waitlistSeats}; RBDs use ${wl}`
    }
  }
  return e
}

// ---------- Restrictions / applicability ----------

function allowedBy<T extends { status: 'authorized' | 'unauthorized' }>(list: T[], match: (x: T) => boolean): boolean | null {
  const hit = list.find(match)
  if (hit) return hit.status === 'authorized'
  return list.some((x) => x.status === 'authorized') ? false : null
}

/**
 * Flight number as the backend stores it (schedules.normalize_flight_number): spaces removed,
 * upper-cased, and the numeric part without leading zeros, e.g. "bs 0901" → "BS901".
 */
export function normalizeFlightNumber(v: string): string {
  const s = v.replace(/\s+/g, '').toUpperCase()
  const m = /^([A-Z0-9]{2})(\d{1,4})([A-Z]?)$/.exec(s)
  return m && /[A-Z]/.test(m[1]) ? `${m[1]}${Number(m[2])}${m[3]}` : s
}

/** "ALL" in a city-pair restriction matches any airport. */
export const CITY_PAIR_WILDCARD = 'ALL'
const airportMatches = (pattern: string | null | undefined, airport: string | null) =>
  (pattern ?? '').toUpperCase() === CITY_PAIR_WILDCARD || (pattern || null) === airport

/** Can a template with these restrictions be applied to this aircraft / route / flight? */
export function checkApplicability(r: Restrictions, target: { aircraftCode: string; route: string[]; flightNumber: string }): Applicability {
  const reasons: string[] = []
  const ac = allowedBy(r.aircraftTypes, (x) => x.aircraftCode === target.aircraftCode)
  if (ac === false) reasons.push(`Aircraft type ${target.aircraftCode} is not authorized`)
  const origin = target.route[0]
  const destination = target.route[target.route.length - 1]
  const connection = target.route.length > 2 ? target.route[1] : null
  const cp = allowedBy(r.cityPairs, (x) => airportMatches(x.origin, origin) && airportMatches(x.destination, destination) && airportMatches(x.connection, connection))
  if (cp === false) reasons.push(`City pair ${target.route.join('-')} is not authorized`)
  const flight = normalizeFlightNumber(target.flightNumber)
  if (r.flightNumbers.length && !r.flightNumbers.some((f) => normalizeFlightNumber(f) === flight)) reasons.push(`Flight ${flight} is not in the allowed flight numbers`)
  return { applies: reasons.length === 0, reasons }
}

export const emptyAllocation = (): Allocation => ({ cabins: [], groups: [], rbds: [] })
export const emptyRestrictions = (): Restrictions => ({ aircraftTypes: [], cityPairs: [], flightNumbers: [], partners: [], codeshareTypes: [] })
