import type { AircraftConfig, SeatCabin, SeatDeck, SeatFeature, SeatKey, SeatMap, SeatMapInput, SeatRowRef, SeatZone } from '@/api/types'

// Seat-map rules, shared by the editor and the mock server.

export const MAX_ROW_NUMBER = 99
export const MAX_COLUMNS = 12
export const FORMAT_RE = /^[1-9](-[1-9]){0,3}$/

/** Zone colours, in the order they're offered. */
export const ZONE_COLORS = ['#2a78d6', '#1baf7a', '#eda100', '#eb6834', '#8b5cf6', '#db2777', '#0891b2', '#64748b']

export const FEATURE_META: Record<SeatFeature, { label: string; icon: string; rule: string }> = {
  VIP: { label: 'VIP', icon: 'fa-crown', rule: 'Any seat' },
  BASSINET: { label: 'Bassinet', icon: 'fa-baby', rule: 'Only in the first row of a cabin (bulkhead)' },
  WHEELCHAIR: { label: 'Wheelchair accessible', icon: 'fa-wheelchair', rule: 'Only on an aisle seat' },
}

export const FACILITY_META = {
  LAV: { label: 'Lavatory', icon: 'fa-restroom' },
  GALLEY: { label: 'Galley', icon: 'fa-mug-hot' },
  CLOSET: { label: 'Closet', icon: 'fa-shirt' },
  DOOR: { label: 'Door', icon: 'fa-door-open' },
} as const

export const parseFormat = (format: string) => format.split('-').map(Number)
export const columnCount = (format: string) => parseFormat(format).reduce((a, b) => a + b, 0)

/** A B C … skipping I (easily read as 1), as most airlines do. */
export function defaultColumns(format: string): string[] {
  const letters = 'ABCDEFGHJKLMNOPQRSTUVWXYZ'
  return letters.slice(0, columnCount(format)).split('')
}

export const seatKey = (cabinId: string, rowIndex: number, col: string): SeatKey => `${cabinId}:${rowIndex}:${col}`
export function parseSeatKey(key: SeatKey) {
  const [cabinId, row, col] = key.split(':')
  return { cabinId, rowIndex: Number(row), col }
}
export const rowRefKey = (r: SeatRowRef) => `${r.cabinId}:${r.rowIndex}`

export interface NumberedRow {
  cabinId: string
  cabinIndex: number
  rowIndex: number
  number: number
}

/** Every row of a deck in order with its printed number (row 13 skipped unless `hasRow13`). */
export function numberRows(deck: SeatDeck, hasRow13: boolean): NumberedRow[] {
  const out: NumberedRow[] = []
  let n = deck.firstRow
  deck.cabins.forEach((c, cabinIndex) => {
    for (let r = 0; r < c.rows; r++) {
      if (!hasRow13 && n === 13) n++
      out.push({ cabinId: c.id, cabinIndex, rowIndex: r, number: n })
      n++
    }
  })
  return out
}

/** Printed row numbers keyed by `${cabinId}:${rowIndex}`. */
export const rowNumbers = (deck: SeatDeck, hasRow13: boolean) => new Map(numberRows(deck, hasRow13).map((r) => [`${r.cabinId}:${r.rowIndex}`, r.number]))

/** "14C" for a seat key. */
export function seatLabel(numbers: Map<string, number>, key: SeatKey) {
  const { cabinId, rowIndex, col } = parseSeatKey(key)
  return `${numbers.get(`${cabinId}:${rowIndex}`) ?? '?'}${col}`
}

/** Column groups of a cabin (between aisles), as column-letter arrays. */
export function columnGroups(c: SeatCabin): string[][] {
  const groups: string[][] = []
  let i = 0
  for (const size of parseFormat(c.seatFormat)) {
    groups.push(c.columns.slice(i, i + size))
    i += size
  }
  return groups
}

export function seatPosition(c: SeatCabin, col: string) {
  const groups = columnGroups(c)
  const gi = groups.findIndex((g) => g.includes(col))
  const g = groups[gi] ?? []
  const window = col === c.columns[0] || col === c.columns[c.columns.length - 1]
  // Next to an aisle: at a group edge that isn't the fuselage wall.
  const aisle = gi >= 0 && ((g[0] === col && gi > 0) || (g[g.length - 1] === col && gi < groups.length - 1))
  return { groupIndex: gi, window, aisle, middle: !window && !aisle }
}

export function* deckSeatKeys(deck: SeatDeck): Generator<SeatKey> {
  for (const c of deck.cabins) for (let r = 0; r < c.rows; r++) for (const col of c.columns) yield seatKey(c.id, r, col)
}

export interface CabinStats {
  cabinId: string
  cabinCode: string
  /** Seats that physically exist (not removed, not a lavatory). */
  seats: number
  blocked: number
  sellable: number
  exitRowSeats: number
}

export function cabinStats(deck: SeatDeck): CabinStats[] {
  const exits = new Set(deck.exitRows.map(rowRefKey))
  return deck.cabins.map((c) => {
    let seats = 0
    let blocked = 0
    let exitRowSeats = 0
    for (let r = 0; r < c.rows; r++) {
      for (const col of c.columns) {
        const s = deck.seatStates[seatKey(c.id, r, col)]
        if (s === 'removed' || s === 'lav') continue
        seats++
        if (s === 'blocked') blocked++
        if (exits.has(`${c.id}:${r}`)) exitRowSeats++
      }
    }
    return { cabinId: c.id, cabinCode: c.cabinCode, seats, blocked, sellable: seats - blocked, exitRowSeats }
  })
}

/** Derived totals stored with a seat map. */
export function mapTotals(decks: SeatDeck[]) {
  const seatsByCabin: Record<string, number> = {}
  let sellable = 0
  let blocked = 0
  for (const d of decks) {
    for (const s of cabinStats(d)) {
      seatsByCabin[s.cabinCode] = (seatsByCabin[s.cabinCode] ?? 0) + s.seats
      sellable += s.sellable
      blocked += s.blocked
    }
  }
  const seats = Object.values(seatsByCabin).reduce((a, b) => a + b, 0)
  return { seatsByCabin, sellableSeats: sellable, blocked, seats }
}

/**
 * Drops everything that no longer points at a seat or row of the layout (after rows were removed,
 * a cabin deleted or its format changed). Returns how many references were dropped.
 */
export function pruneDeck(deck: SeatDeck): { deck: SeatDeck; dropped: number } {
  const valid = new Set(deckSeatKeys(deck))
  const cabin = new Map(deck.cabins.map((c) => [c.id, c]))
  const rowOk = (r: SeatRowRef) => !!cabin.get(r.cabinId) && r.rowIndex >= 0 && r.rowIndex < cabin.get(r.cabinId)!.rows
  let dropped = 0
  const seatStates: SeatDeck['seatStates'] = {}
  for (const [k, v] of Object.entries(deck.seatStates)) {
    if (valid.has(k)) seatStates[k] = v
    else dropped++
  }
  const seatFeatures: SeatDeck['seatFeatures'] = {}
  for (const [k, v] of Object.entries(deck.seatFeatures)) {
    if (!v.length) continue
    const s = seatStates[k]
    if (!valid.has(k) || s === 'removed' || s === 'lav') dropped++
    else seatFeatures[k] = v
  }
  const exitRows = deck.exitRows.filter(rowOk)
  dropped += deck.exitRows.length - exitRows.length
  const facilities = deck.facilities.filter((f) => f.afterCabin >= -1 && f.afterCabin < deck.cabins.length)
  dropped += deck.facilities.length - facilities.length
  const wing = deck.wing && rowOk(deck.wing.from) && rowOk(deck.wing.to) ? deck.wing : null
  if (deck.wing && !wing) dropped++
  const zones: SeatZone[] = []
  for (const z of deck.zones) {
    const seats = z.seats.filter((k) => valid.has(k) && seatStates[k] !== 'removed' && seatStates[k] !== 'lav')
    dropped += z.seats.length - seats.length
    if (seats.length) zones.push({ ...z, seats })
    else dropped++
  }
  return { deck: { ...deck, seatStates, seatFeatures, exitRows, facilities, wing, zones }, dropped }
}

export const emptyDeck = (firstRow = 1): SeatDeck => ({ firstRow, cabins: [], seatStates: {}, seatFeatures: {}, exitRows: [], facilities: [], wing: null, zones: [] })

export interface SeatMapContext {
  activeCabins: Set<string>
  aircraftModels: Set<string>
  aircraft: Pick<AircraftConfig, 'registration' | 'aircraftCode' | 'totalSeats' | 'cabins'>[]
  /** Other seat maps (not the one being saved). */
  others: Pick<SeatMap, 'id' | 'name' | 'registrations'>[]
}

/** Why a tail can't fly this layout; [] when its configured seats match. */
export function registrationMismatch(seatsByCabin: Record<string, number>, a: SeatMapContext['aircraft'][number]): string[] {
  const configured: Record<string, number> = a.cabins.length ? Object.fromEntries(a.cabins.map((c) => [c.cabinCode, c.seats])) : {}
  if (!a.cabins.length) {
    const total = Object.values(seatsByCabin).reduce((x, y) => x + y, 0)
    return total === a.totalSeats ? [] : [`${a.totalSeats} seats configured, layout has ${total}`]
  }
  const codes = [...new Set([...Object.keys(configured), ...Object.keys(seatsByCabin)])].sort()
  return codes.filter((c) => (configured[c] ?? 0) !== (seatsByCabin[c] ?? 0)).map((c) => `${c}: ${configured[c] ?? 0} configured, layout has ${seatsByCabin[c] ?? 0}`)
}

/** Field errors keyed by path (e.g. `decks.0.cabins.1.seatFormat`); {} when valid. */
export function validateSeatMap(i: SeatMapInput, ctx: SeatMapContext): Record<string, string> {
  const e: Record<string, string> = {}
  const name = (i.name ?? '').trim()
  if (name.length < 3 || name.length > 60) e.name = 'Name must be 3–60 characters'
  else if (ctx.others.some((o) => o.name.toLowerCase() === name.toLowerCase())) e.name = `“${name}” already exists`
  if (!ctx.aircraftModels.has(i.aircraftCode)) e.aircraftCode = 'Select an aircraft model'
  if (!Array.isArray(i.decks) || i.decks.length < 1 || i.decks.length > 2) {
    e.decks = 'A seat map has one or two decks'
    return e
  }

  let lastRow = 0
  i.decks.forEach((d, di) => {
    const p = `decks.${di}`
    if (!Number.isInteger(d.firstRow) || d.firstRow < 1 || d.firstRow > MAX_ROW_NUMBER) e[`${p}.firstRow`] = `First row: 1–${MAX_ROW_NUMBER}`
    else if (d.firstRow <= lastRow) e[`${p}.firstRow`] = `Upper-deck rows must start after ${lastRow}, the main deck’s last row`
    const ids = new Set<string>()
    d.cabins.forEach((c, ci) => {
      const cp = `${p}.cabins.${ci}`
      if (!c.id || ids.has(c.id)) e[`${cp}.id`] = 'Duplicate cabin id'
      ids.add(c.id)
      if (!ctx.activeCabins.has(c.cabinCode)) e[`${cp}.cabinCode`] = `${c.cabinCode || 'Cabin'} isn’t an active Aircraft Cabin`
      if (!Number.isInteger(c.rows) || c.rows < 1 || c.rows > 60) e[`${cp}.rows`] = 'Rows: 1–60'
      if (!FORMAT_RE.test(c.seatFormat ?? '')) e[`${cp}.seatFormat`] = 'Seat format like 3-3 or 2-4-2 (1–4 blocks of 1–9 seats)'
      else if (columnCount(c.seatFormat) > MAX_COLUMNS) e[`${cp}.seatFormat`] = `At most ${MAX_COLUMNS} seats across`
      else if (c.columns.length !== columnCount(c.seatFormat)) e[`${cp}.columns`] = `${columnCount(c.seatFormat)} column letters needed for ${c.seatFormat}`
      else if (c.columns.some((l) => !/^[A-Z]$/.test(l)) || new Set(c.columns).size !== c.columns.length) e[`${cp}.columns`] = 'Column letters must be unique single letters A–Z'
    })
    const rows = numberRows(d, i.hasRow13)
    if (rows.length && rows[rows.length - 1].number > MAX_ROW_NUMBER) e[`${p}.cabins`] = `Rows would run past ${MAX_ROW_NUMBER}`
    lastRow = rows.length ? rows[rows.length - 1].number : Math.max(lastRow, d.firstRow - 1)
    if (Object.keys(e).some((k) => k.startsWith(`${p}.cabins`))) return // Positions below depend on a valid layout.

    const cabin = new Map(d.cabins.map((c) => [c.id, c]))
    const valid = new Set(deckSeatKeys(d))
    const bad = Object.keys(d.seatStates).filter((k) => !valid.has(k))
    if (bad.length) e[`${p}.seatStates`] = `${bad.length} seat settings point at seats that don’t exist`
    if (Object.values(d.seatStates).some((s) => !['blocked', 'removed', 'lav'].includes(s))) e[`${p}.seatStates`] = 'Unknown seat state'

    // A lavatory takes a whole seat block in its row.
    for (const c of d.cabins)
      for (let r = 0; r < c.rows; r++)
        for (const g of columnGroups(c)) {
          const lav = g.filter((col) => d.seatStates[seatKey(c.id, r, col)] === 'lav').length
          if (lav && lav !== g.length) e[`${p}.seatStates`] = `A lavatory must fill the whole seat block (${g.join('')}) in its row`
        }

    for (const [k, feats] of Object.entries(d.seatFeatures)) {
      if (!valid.has(k)) {
        e[`${p}.seatFeatures`] = 'Seat features point at seats that don’t exist'
        break
      }
      const s = d.seatStates[k]
      const { cabinId, rowIndex, col } = parseSeatKey(k)
      const c = cabin.get(cabinId)!
      if (s === 'removed' || s === 'lav') e[`${p}.seatFeatures`] = 'Removed seats and lavatories can’t have seat features'
      else if (feats.some((f) => !(f in FEATURE_META))) e[`${p}.seatFeatures`] = 'Unknown seat feature'
      else if (feats.includes('BASSINET') && rowIndex !== 0) e[`${p}.seatFeatures`] = `Bassinets go in the first row of a cabin (${c.cabinCode})`
      else if (feats.includes('WHEELCHAIR') && !seatPosition(c, col).aisle) e[`${p}.seatFeatures`] = 'Wheelchair-accessible seats must be aisle seats'
    }

    const rowOk = (r: SeatRowRef) => !!cabin.get(r.cabinId) && Number.isInteger(r.rowIndex) && r.rowIndex >= 0 && r.rowIndex < cabin.get(r.cabinId)!.rows
    if (d.exitRows.some((r) => !rowOk(r))) e[`${p}.exitRows`] = 'An exit row points at a row that doesn’t exist'
    else if (new Set(d.exitRows.map(rowRefKey)).size !== d.exitRows.length) e[`${p}.exitRows`] = 'Each exit row once'

    if (d.wing) {
      const order = new Map(rows.map((r, idx) => [`${r.cabinId}:${r.rowIndex}`, idx]))
      if (!rowOk(d.wing.from) || !rowOk(d.wing.to)) e[`${p}.wing`] = 'The wing points at rows that don’t exist'
      else if (order.get(rowRefKey(d.wing.from))! > order.get(rowRefKey(d.wing.to))!) e[`${p}.wing`] = 'The wing’s first row must come before its last'
    }

    const slots = new Set<string>()
    for (const f of d.facilities) {
      if (!Number.isInteger(f.afterCabin) || f.afterCabin < -1 || f.afterCabin >= d.cabins.length) e[`${p}.facilities`] = 'A facility is placed outside the cabins'
      else if (!(f.kind in FACILITY_META) || !['LEFT', 'CENTER', 'RIGHT'].includes(f.side)) e[`${p}.facilities`] = 'Unknown facility type or side'
      else if (slots.has(`${f.afterCabin}:${f.side}`)) e[`${p}.facilities`] = 'Two facilities in the same place'
      slots.add(`${f.afterCabin}:${f.side}`)
    }

    const zoneNames = new Set<string>()
    const zoned = new Set<string>()
    for (const z of d.zones) {
      const zn = (z.name ?? '').trim().toLowerCase()
      if (!zn || zn.length > 30) e[`${p}.zones`] = 'Zone names: 1–30 characters'
      else if (zoneNames.has(zn)) e[`${p}.zones`] = `Two zones are called “${z.name}”`
      else if (!/^#[0-9a-f]{6}$/i.test(z.color)) e[`${p}.zones`] = `Zone “${z.name}” needs a colour`
      else if (!z.seats.length) e[`${p}.zones`] = `Zone “${z.name}” has no seats`
      else if (z.seats.some((k) => !valid.has(k) || d.seatStates[k] === 'removed' || d.seatStates[k] === 'lav')) e[`${p}.zones`] = `Zone “${z.name}” includes a seat that doesn’t exist`
      else if (z.seats.some((k) => zoned.has(k))) e[`${p}.zones`] = `A seat can be in only one zone (“${z.name}” overlaps another)`
      zoneNames.add(zn)
      z.seats.forEach((k) => zoned.add(k))
    }
  })

  // Assigned tails must be this model, free, and configured with exactly these seats.
  const regs = i.registrations ?? []
  if (new Set(regs).size !== regs.length) e.registrations = 'Each tail once'
  else if (!Object.keys(e).length) {
    const { seatsByCabin } = mapTotals(i.decks)
    for (const reg of regs) {
      const a = ctx.aircraft.find((x) => x.registration === reg)
      const owner = ctx.others.find((o) => o.registrations.includes(reg))
      if (!a) e.registrations = `${reg} isn’t in Aircraft Configuration`
      else if (a.aircraftCode !== i.aircraftCode) e.registrations = `${reg} is model ${a.aircraftCode}, not ${i.aircraftCode}`
      else if (owner) e.registrations = `${reg} already flies “${owner.name}”`
      else {
        const m = registrationMismatch(seatsByCabin, a)
        if (m.length) e.registrations = `${reg} doesn’t match this layout: ${m.join('; ')}`
      }
      if (e.registrations) break
    }
  }
  return e
}

/** A zone's seats, or a feature's rule, in words: "12 seats, rows 3–5". */
export function describeSeats(keys: SeatKey[], numbers: Map<string, number>) {
  const rows = [...new Set(keys.map((k) => { const { cabinId, rowIndex } = parseSeatKey(k); return numbers.get(`${cabinId}:${rowIndex}`) ?? 0 }))].sort((a, b) => a - b)
  if (!rows.length) return 'no seats'
  return `${keys.length} seat${keys.length === 1 ? '' : 's'}, row${rows.length > 1 ? 's' : ''} ${rows.length > 1 ? `${rows[0]}–${rows[rows.length - 1]}` : rows[0]}`
}
