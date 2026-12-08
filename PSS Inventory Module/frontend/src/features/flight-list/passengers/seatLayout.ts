/** Seat-map vocabulary and cabin layout of the flight Seat map screen (ported from the Updated prototype). */

export type SeatKind = 'std' | 'pref' | 'xit'
export interface Seat { id: string; row: number; col: string; kind: SeatKind; pos: 'Window' | 'Aisle' | 'Middle' }
export interface Layout { groups: string[]; exits: number[]; pref: number; blank?: number[] | null; skip?: string[] }
export interface BuiltLayout { lay: Layout; letters: string; perRow: number; rows: number; seats: Record<string, Seat>; ids: string[] }

/** A12 -> 12A (the seat as people write it). */
export const seatLabel = (id: string | null | undefined) => {
  const m = /^([A-Z])(\d{1,2})$/.exec(id || '')
  return m ? m[2] + m[1] : id || ''
}

/** 12A / A12 -> A12 */
export const normSeat = (v: string) => {
  const s = String(v || '').trim().toUpperCase()
  const m = /^(\d{1,2})([A-Z])$/.exec(s)
  return m ? m[2] + m[1] : s
}

const LAYOUTS: { re: RegExp; layout: Layout }[] = [
  { re: /ATR/i, layout: { groups: ['AC', 'DF'], exits: [9], pref: 3 } },
  {
    re: /A330/i,
    layout: {
      groups: ['AB', 'CDEF', 'GH'], exits: [14, 15], pref: 6,
      blank: [6, 18, 27, 37], // empty rows (no seats) left after these rows: class divider galley/lavs, mid-cabin lavs between the doors, and the aft galley area
      skip: ['E10', 'D24', 'E38', 'D18', 'E30', 'D40', 'E20', 'D34'], // centre seats left out of different rows so the last row is full
    },
  },
  {
    re: /.*/,
    layout: {
      groups: ['ABC', 'DEF'], exits: [12, 13], pref: 5,
      blank: [5, 25], // empty rows (no seats): front galley/lav divider after the preferred rows, and the aft galley area
      skip: ['B1', 'E6', 'B26', 'E20', 'B10'], // seats left out of different rows so the last row is full (only as many as needed)
    },
  },
]

export function buildLayout(aircraftModel: string, capacity: number): BuiltLayout {
  const lay0 = LAYOUTS.find((l) => l.re.test(aircraftModel || ''))!.layout
  const cap = capacity || 150
  const small = cap < 100 && lay0.groups.join('').length > 4 // under 100 seats: never more than 4 seat columns, so add rows instead
  const lay: Layout = small ? { ...lay0, groups: ['AC', 'DF'], blank: null } : { ...lay0, exits: lay0.exits.slice() }
  const letters = lay.groups.join('')
  const perRow = letters.length
  const total = Math.max(perRow, cap)
  const skipN = lay.skip && !small ? (perRow - (total % perRow)) % perRow : 0
  const skip = new Set((lay.skip || []).slice(0, skipN))
  const rows = Math.ceil((total + skip.size) / perRow)
  if (small) lay.exits = [Math.max(4, Math.round(rows * 0.4))]
  const edge = new Set([letters[0], letters[letters.length - 1]])
  const aisleNext = new Set<string>()
  lay.groups.forEach((g, i) => { if (i > 0) aisleNext.add(g[0]); if (i < lay.groups.length - 1) aisleNext.add(g[g.length - 1]) })
  const seats: Record<string, Seat> = {}
  let n = 0
  for (let r = 1; r <= rows; r++) {
    for (const c of letters) {
      if (skip.has(c + r)) continue
      if (n >= total) break
      n++
      seats[c + r] = { id: c + r, row: r, col: c, kind: lay.exits.includes(r) ? 'xit' : r <= lay.pref ? 'pref' : 'std', pos: edge.has(c) ? 'Window' : aisleNext.has(c) ? 'Aisle' : 'Middle' }
    }
  }
  return { lay, letters, perRow, rows, seats, ids: Object.keys(seats) }
}

export const kindName = (k: SeatKind) => ({ std: 'Standard', pref: 'Preferred', xit: 'Exit row' })[k]

export const REASONS: [string, string][] = [
  ['C', 'Crew seat'], ['D', 'Seat blocked for deadload'], ['E', 'Extra seat'], ['G', 'Seat for group pre-allocation'], ['H', 'Courtesy reserved seat'], ['L', 'Seat for loyalty program member'],
  ['M', 'Medical seat'], ['N', 'Seat not in use'], ['P', 'Protected seat'], ['R', 'Seat blocked for operational requirements'], ['S', 'Seat protected for code sharing'], ['U', 'Undesirable seat'], ['X', 'Exit seat'], ['Z', 'Seat blocked for other reasons'],
]
export const reasonText = (c: string | undefined) => {
  const r = REASONS.find((x) => x[0] === c)
  return r ? r[0] + ' - ' + r[1] : 'Blocked'
}
export const BTYPES: [string, string][] = [['seat', 'Seat'], ['row', 'Row'], ['zone', 'Zone'], ['letter', 'Seat Letter']]
export const BHINT: Record<string, string> = { seat: 'e.g. 12A, 12B', row: 'e.g. 12 or 12-14', zone: 'PREFERRED, EXIT, STANDARD or ALL', letter: 'e.g. A or A, F' }

export const CHARS: [string, string, string][] = [
  ['A', 'Aisle seat', '#4b5543'], ['K', 'Bulkhead seat', '#f39c1f'], ['9', 'Center seat (not window, not aisle)', '#dd4f27'], ['E', 'Exit and emergency exit', '#6d7160'],
  ['N', 'No smoking seat', '#b8b9b0'], ['WA', 'Window and aisle together', '#e6b800'], ['W', 'Window seat', '#474a52'],
]
export const RESTR: [string, string][] = [['minor', 'Exit rows: adults only'], ['assist', 'Exit rows: no assistance (WCHR) passengers']]
export const CPRIO = ['WA', 'K', 'E', '9', 'A', 'W', 'N']
export const LIGHT = new Set(['N', 'WA', 'K'])

export const MODES: [string, string, string][] = [
  ['alloc', 'fa-chair', 'Seat allocation'], ['swap', 'fa-arrows-left-right', 'Swapping seats'], ['block', 'fa-rotate', 'Blocking/Releasing seats/rows'],
  ['auto', 'fa-lock-open', 'Automatic Releasing Seats'], ['rules', 'fa-gear', 'Rules and restrictions'],
]

export const ZONEK: Record<string, SeatKind> = { PREF: 'pref', PREFERRED: 'pref', EXIT: 'xit', XIT: 'xit', STD: 'std', STANDARD: 'std' }

export function seatChars(lay: Layout, s: Seat, lastExit: number): string[] {
  const g = lay.groups.find((q) => q.includes(s.col))!
  const o: string[] = []
  if (s.pos === 'Aisle') o.push('A')
  if (s.pos === 'Window') o.push('W')
  if (s.pos === 'Middle') o.push('9')
  if (g.length === 2) o.push('WA')
  if (s.kind === 'xit') o.push('E')
  if (s.row === 1 || s.row === lastExit + 1) o.push('K')
  o.push('N')
  return o
}

export function parseList(str: string, kind: 'zone' | 'row' | 'letter'): { set: Set<string | number> | null; err: string } {
  const toks = String(str || '').split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean)
  if (!toks.length) return { set: null, err: '' }
  const out = new Set<string | number>()
  let err = false
  toks.forEach((t) => {
    if (kind === 'zone') { if (ZONEK[t]) out.add(ZONEK[t]); else err = true }
    else if (kind === 'row') {
      const m = /^(\d{1,2})(?:-(\d{1,2}))?$/.exec(t)
      if (!m) { err = true; return }
      const a = +m[1], b = +(m[2] || m[1])
      for (let r = Math.min(a, b); r <= Math.max(a, b); r++) out.add(r)
    } else {
      const m = /^([A-Z])(?:-([A-Z]))?$/.exec(t)
      if (!m) { err = true; return }
      const a = m[1].charCodeAt(0), b = (m[2] || m[1]).charCodeAt(0)
      for (let c = Math.min(a, b); c <= Math.max(a, b); c++) out.add(String.fromCharCode(c))
    }
  })
  return { set: out, err: err ? 'Invalid' : '' }
}

/** Deterministic generator for the starting allocation (same flight, same result). */
export function seededRandom(key: string): () => number {
  let h = 2166136261
  for (const ch of key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
