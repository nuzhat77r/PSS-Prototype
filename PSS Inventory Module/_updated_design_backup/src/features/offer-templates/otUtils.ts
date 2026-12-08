import type { OfferTemplate } from '@/api/types'

export const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** "2026-11-01T00:00" → "01NOV26 00:00" */
export function fmtPeriodDate(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(v)
  return m ? `${m[3]}${MONTHS[+m[2] - 1]}${m[1].slice(2)} ${m[4]}` : ''
}

/** "01NOV26 00:00" → "2026-11-01T00:00" */
export function parsePeriodDate(s: string | undefined): string {
  const m = /(\d{2})([A-Z]{3})(\d{2}) (\d{2}:\d{2})/.exec(s || '')
  return m ? `20${m[3]}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1]}T${m[4]}` : ''
}

export const splitPeriod = (period: string) => (period || '').split(/\s[–-]\s/)

export const lc = (v: unknown) => String(v == null ? '' : v).toLowerCase()
export const splitTokens = (v: string) => String(v || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)

/** Name shown for an aircraft restriction: the IATA model's description, falling back to the code. */
export const aircraftName = (models: Map<string, string>, code: string) => models.get(code) ?? code

export const cityPairName = (c: { origin: string; connection: string | null; destination: string }) => [c.origin, c.connection, c.destination].filter(Boolean).join(' → ')

export const partnerName = (p: { airlineCode: string; name: string }) => (p.name ? `${p.airlineCode} - ${p.name}` : p.airlineCode)

export function restrictionStats(t: OfferTemplate) {
  const r = t.restrictions
  const auth = (a: { status: string }[]) => a.filter((x) => x.status === 'authorized').length
  const custom = r.aircraftTypes.length + r.cityPairs.length + r.flightNumbers.length + r.partners.length + r.codeshareTypes.length > 0
  return {
    custom,
    aircraft: [auth(r.aircraftTypes), r.aircraftTypes.length],
    city: [auth(r.cityPairs), r.cityPairs.length],
    flights: r.flightNumbers.length,
    partners: [auth(r.partners), r.partners.length],
    codeshare: [auth(r.codeshareTypes), r.codeshareTypes.length],
  }
}

export function restrictionTitle(t: OfferTemplate) {
  const s = restrictionStats(t)
  if (!s.custom) return 'Restrictions: default (not customised yet) - click to configure'
  return `Restrictions - Aircraft ${s.aircraft[0]}/${s.aircraft[1]} authorized, City pairs ${s.city[0]}/${s.city[1]}, Flight numbers ${s.flights}, Partners ${s.partners[0]}/${s.partners[1]}, CodeShare ${s.codeshare[0]}/${s.codeshare[1]}`
}

export const templateStatusLabel = (s: 'active' | 'inactive') => (s === 'active' ? 'Active' : 'Deactivated')

export const pad2 = (n: number) => String(n).padStart(2, '0')
