import type { AircraftOpsStatus } from '@/api/types'

export const OPS_STATUS_LABELS: Record<AircraftOpsStatus, string> = {
  available: 'Available',
  maintenance: 'Maintenance',
  unavailable: 'Not available',
  outoforder: 'Out of order',
}
export const OPS_STATUSES = Object.keys(OPS_STATUS_LABELS) as AircraftOpsStatus[]

/** Passenger types a constraint can limit (the prototype's list). */
export const PAX_LABELS: Record<string, string> = {
  adult: 'Adult(s)',
  staff: 'Airline Staff(s)',
  child: 'Child(ren)',
  child5: 'Child(ren) Below 5 years',
  hajj: 'HAJJ Passenger',
  infant: 'Infant(s)',
  infant_seat: 'Infant(s) with seat',
  mv_adult: 'Maldivian National - Adult(s)',
  mv_child: 'Maldivian National - Child(ren)',
  mv_infant: 'Maldivian National - Infant(s)',
  two_seats: 'Passenger occupying two seats',
  stretcher: 'Stretcher - Passenger',
  minor: 'Unaccompanied Minor',
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const pad2 = (n: number) => String(n).padStart(2, '0')
/** "YYYY-MM-DD" -> "DD/MM/YYYY". */
export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}
/** Local-agnostic GMT stamp "YYYY-MM-DD HH:mm" of now. */
export const nowGmt = () => new Date().toISOString().replace('T', ' ').slice(0, 16)
export const todayIso = () => new Date().toISOString().slice(0, 10)
/** "YYYY-MM-DD HH:mm" (GMT) -> epoch ms. */
export const toMs = (s: string) => Date.parse(`${s.replace(' ', 'T')}:00Z`)
/** "2026-10-07T08:00" -> "07 Oct 2026, 08:00 GMT". */
export function fmtPicked(v: string): string {
  const [d, t] = v.split('T')
  const [y, m, dd] = d.split('-')
  return `${dd} ${MONTHS[+m - 1].slice(0, 3)} ${y}, ${t} GMT`
}
export { pad2 }

/** Services default for an aircraft with no SSR stock yet (as in the prototype). */
export const DEFAULT_SSR = { services: ['ABCD'], max: 4, minutes: 120 }
