import type { SeatCabin, SeatDeck, SeatFeature, SeatKey, SeatZone } from '@/api/types'
import { columnGroups, numberRows, parseSeatKey, rowRefKey, seatKey, seatPosition } from '@/utils/seatMap'

// Pure edits on a deck. Each returns a new deck; callers prune and save it.

export type StateOp = 'block' | 'unblock' | 'remove' | 'restore' | 'lav'

export const nextId = (prefix: string, used: string[]) => {
  for (let n = 1; ; n++) if (!used.includes(`${prefix}${n}`)) return `${prefix}${n}`
}

const cabinOf = (d: SeatDeck, id: string) => d.cabins.find((c) => c.id === id)

/** The seats of a key's block (between aisles) in the same row. */
function blockOf(d: SeatDeck, key: SeatKey): SeatKey[] {
  const { cabinId, rowIndex, col } = parseSeatKey(key)
  const c = cabinOf(d, cabinId)
  const g = c && columnGroups(c).find((x) => x.includes(col))
  return g ? g.map((x) => seatKey(cabinId, rowIndex, x)) : [key]
}

export function applyState(d: SeatDeck, keys: SeatKey[], op: StateOp): { deck: SeatDeck; changed: number } {
  const states = { ...d.seatStates }
  let changed = 0
  const set = (k: SeatKey, v: SeatDeck['seatStates'][string] | undefined) => {
    if (states[k] === v) return
    if (v) states[k] = v
    else delete states[k]
    changed++
  }
  for (const k of keys) {
    const s = states[k]
    if (op === 'block' && !s) set(k, 'blocked')
    else if (op === 'unblock' && s === 'blocked') set(k, undefined)
    else if (op === 'remove' && s !== 'lav') set(k, 'removed')
    // A lavatory is a whole block: restoring or making one touches every seat in it.
    else if (op === 'restore') (s === 'lav' ? blockOf(d, k) : [k]).forEach((x) => set(x, undefined))
    else if (op === 'lav') blockOf(d, k).forEach((x) => set(x, 'lav'))
  }
  return { deck: { ...d, seatStates: states }, changed }
}

/** Whether a seat may carry a feature (the same rules the server checks). */
export function featureAllowed(d: SeatDeck, key: SeatKey, f: SeatFeature) {
  const s = d.seatStates[key]
  if (s === 'removed' || s === 'lav') return false
  const { cabinId, rowIndex, col } = parseSeatKey(key)
  const c = cabinOf(d, cabinId)
  if (!c) return false
  if (f === 'BASSINET') return rowIndex === 0
  if (f === 'WHEELCHAIR') return seatPosition(c, col).aisle
  return true
}

/** Adds the feature to every eligible selected seat, or removes it if they all have it already. */
export function toggleFeature(d: SeatDeck, keys: SeatKey[], f: SeatFeature): { deck: SeatDeck; added: boolean; changed: number; skipped: number } {
  const eligible = keys.filter((k) => featureAllowed(d, k, f))
  const all = eligible.length > 0 && eligible.every((k) => d.seatFeatures[k]?.includes(f))
  const feats = { ...d.seatFeatures }
  for (const k of eligible) {
    const cur = feats[k] ?? []
    const next = all ? cur.filter((x) => x !== f) : cur.includes(f) ? cur : [...cur, f]
    if (next.length) feats[k] = next
    else delete feats[k]
  }
  return { deck: { ...d, seatFeatures: feats }, added: !all, changed: eligible.length, skipped: keys.length - eligible.length }
}

const rowsOfKeys = (keys: SeatKey[]) => [...new Map(keys.map((k) => { const { cabinId, rowIndex } = parseSeatKey(k); return [`${cabinId}:${rowIndex}`, { cabinId, rowIndex }] })).values()]

export function toggleExitRows(d: SeatDeck, keys: SeatKey[]): { deck: SeatDeck; added: boolean; rows: number } {
  const rows = rowsOfKeys(keys)
  const have = new Set(d.exitRows.map(rowRefKey))
  const all = rows.every((r) => have.has(rowRefKey(r)))
  const exitRows = all ? d.exitRows.filter((r) => !rows.some((x) => rowRefKey(x) === rowRefKey(r))) : [...d.exitRows, ...rows.filter((r) => !have.has(rowRefKey(r)))]
  return { deck: { ...d, exitRows }, added: !all, rows: rows.length }
}

/** Sets the wing to span the selected rows. */
export function wingFromKeys(d: SeatDeck, keys: SeatKey[], hasRow13: boolean): SeatDeck {
  const order = numberRows(d, hasRow13).map((r) => `${r.cabinId}:${r.rowIndex}`)
  const idx = rowsOfKeys(keys).map((r) => order.indexOf(rowRefKey(r))).filter((i) => i >= 0).sort((a, b) => a - b)
  if (!idx.length) return d
  const at = (i: number) => { const [cabinId, rowIndex] = order[i].split(':'); return { cabinId, rowIndex: Number(rowIndex) } }
  return { ...d, wing: { from: at(idx[0]), to: at(idx[idx.length - 1]) } }
}

const seatable = (d: SeatDeck, k: SeatKey) => d.seatStates[k] !== 'removed' && d.seatStates[k] !== 'lav'

/** Puts the seats in `zoneId` (taking them out of any other zone: a seat is in one zone at most). */
export function addToZone(d: SeatDeck, keys: SeatKey[], zoneId: string): SeatDeck {
  const add = new Set(keys.filter((k) => seatable(d, k)))
  const zones = d.zones.map((z) => (z.id === zoneId ? { ...z, seats: [...new Set([...z.seats, ...add])] } : { ...z, seats: z.seats.filter((k) => !add.has(k)) })).filter((z) => z.id === zoneId || z.seats.length)
  return { ...d, zones }
}

export function removeFromZones(d: SeatDeck, keys: SeatKey[]): SeatDeck {
  const rm = new Set(keys)
  return { ...d, zones: d.zones.map((z) => ({ ...z, seats: z.seats.filter((k) => !rm.has(k)) })).filter((z) => z.seats.length) }
}

export function createZone(d: SeatDeck, keys: SeatKey[], name: string, color: string): SeatDeck {
  const zone: SeatZone = { id: nextId('z', d.zones.map((z) => z.id)), name: name.trim(), color, seats: [] }
  return addToZone({ ...d, zones: [...d.zones, zone] }, keys, zone.id)
}

export function moveCabin(d: SeatDeck, index: number, dir: -1 | 1): SeatDeck {
  const j = index + dir
  if (j < 0 || j >= d.cabins.length) return d
  const cabins = [...d.cabins]
  ;[cabins[index], cabins[j]] = [cabins[j], cabins[index]]
  return { ...d, cabins }
}

/** Removes a cabin; facilities behind it move to the gap it leaves. */
export function deleteCabin(d: SeatDeck, index: number): SeatDeck {
  const cabins = d.cabins.filter((_, i) => i !== index)
  const facilities = d.facilities.map((f) => (f.afterCabin >= index ? { ...f, afterCabin: f.afterCabin - 1 } : f))
  // Two facilities may now share a slot; keep the first.
  const seen = new Set<string>()
  return { ...d, cabins, facilities: facilities.filter((f) => { const k = `${f.afterCabin}:${f.side}`; if (seen.has(k)) return false; seen.add(k); return true }) }
}

export function upsertCabin(d: SeatDeck, cabin: SeatCabin): SeatDeck {
  const i = d.cabins.findIndex((c) => c.id === cabin.id)
  return { ...d, cabins: i === -1 ? [...d.cabins, cabin] : d.cabins.map((c, j) => (j === i ? cabin : c)) }
}

export const rowSeats = (d: SeatDeck, cabinId: string, rowIndex: number): SeatKey[] => cabinOf(d, cabinId)?.columns.map((col) => seatKey(cabinId, rowIndex, col)) ?? []
export function cabinSeats(d: SeatDeck, cabinId: string): SeatKey[] {
  const c = cabinOf(d, cabinId)
  if (!c) return []
  return Array.from({ length: c.rows }, (_, r) => rowSeats(d, cabinId, r)).flat()
}

/** Seats in the rectangle between two seats of the same cabin; otherwise just `b`. */
export function rectangle(d: SeatDeck, a: SeatKey, b: SeatKey): SeatKey[] {
  const pa = parseSeatKey(a)
  const pb = parseSeatKey(b)
  const c = cabinOf(d, pa.cabinId)
  if (!c || pa.cabinId !== pb.cabinId) return [b]
  const [r0, r1] = [Math.min(pa.rowIndex, pb.rowIndex), Math.max(pa.rowIndex, pb.rowIndex)]
  const ia = c.columns.indexOf(pa.col)
  const ib = c.columns.indexOf(pb.col)
  const cols = c.columns.slice(Math.min(ia, ib), Math.max(ia, ib) + 1)
  const out: SeatKey[] = []
  for (let r = r0; r <= r1; r++) for (const col of cols) out.push(seatKey(c.id, r, col))
  return out
}
