const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '')

/** Full MSW path pattern for an API route, e.g. apiPath('/sales/summary'). */
export const apiPath = (path: string) => `${BASE_URL}${path}`

/** Deterministic pseudo-random number in [0, 1) for a given key, so mock numbers are stable across reloads. */
export function seeded(key: string): number {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 13
  h = Math.imul(h, 0x5bd1e995)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

export const between = (key: string, min: number, max: number) => Math.round(min + seeded(key) * (max - min))

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

/** Every ISO date in [from, to], capped at 366 days. */
export function eachDay(from: string, to: string): string[] {
  const days: string[] = []
  const cursor = new Date(`${from}T00:00:00Z`)
  const end = new Date(`${to}T00:00:00Z`)
  while (cursor <= end && days.length < 366) {
    days.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return days
}

/** The period of equal length immediately before [from, to]. */
export function previousPeriod(from: string, to: string): { from: string; to: string } {
  const len = eachDay(from, to).length
  const prevTo = new Date(`${from}T00:00:00Z`)
  prevTo.setUTCDate(prevTo.getUTCDate() - 1)
  const prevFrom = new Date(prevTo)
  prevFrom.setUTCDate(prevFrom.getUTCDate() - (len - 1))
  return { from: prevFrom.toISOString().slice(0, 10), to: prevTo.toISOString().slice(0, 10) }
}

export function rangeFrom(request: Request): { from: string; to: string } {
  const q = new URL(request.url).searchParams
  const today = todayIso()
  return { from: q.get('from') || today, to: q.get('to') || today }
}
