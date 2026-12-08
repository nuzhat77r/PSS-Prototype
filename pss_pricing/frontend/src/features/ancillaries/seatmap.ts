import type { InvSeatMap, InvSeatMapCabin } from '@/api/inventory'

export interface SeatPriceData {
  price: number
  currency: string
  passengerType: string
}

/** Column groups of a cabin from its seat format ("3-3", "2-4-2"…), e.g. [["A","B","C"],["D","E","F"]]. */
export function columnGroups(c: InvSeatMapCabin): string[][] {
  const sizes = c.seatFormat.split('-').map((n) => parseInt(n, 10)).filter((n) => n > 0)
  const out: string[][] = []
  let i = 0
  for (const n of sizes) {
    out.push(c.columns.slice(i, i + n))
    i += n
  }
  if (i < c.columns.length) out.push(c.columns.slice(i))
  return out.length ? out : [c.columns]
}

/** Seat numbers of every cabin row of a seat map (consecutive per deck from firstRow, skipping 13 when the map has no row 13). */
export function rowNumbers(map: InvSeatMap): Map<string, number> {
  const out = new Map<string, number>()
  for (const deck of map.decks) {
    let n = deck.firstRow || 1
    for (const c of deck.cabins) {
      for (let r = 0; r < c.rows; r++) {
        if (n === 13 && !map.hasRow13) n++
        out.set(`${c.id}:${r}`, n++)
      }
    }
  }
  return out
}

/** Every sellable seat id ("12A") of a seat map. */
export function allSeatIds(map: InvSeatMap): string[] {
  const rows = rowNumbers(map)
  const ids: string[] = []
  for (const deck of map.decks)
    for (const c of deck.cabins)
      for (let r = 0; r < c.rows; r++) for (const col of c.columns) if (!deck.seatStates?.[`${c.id}:${r}:${col}`]) ids.push(`${rows.get(`${c.id}:${r}`)}${col}`)
  return ids
}

export const maxAbreast = (map: InvSeatMap) => Math.max(0, ...map.decks.flatMap((d) => d.cabins.map((c) => c.columns.length)))
export const totalRows = (map: InvSeatMap) => map.decks.reduce((s, d) => s + d.cabins.reduce((t, c) => t + c.rows, 0), 0)

