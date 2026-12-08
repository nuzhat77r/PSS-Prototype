import type { FlightLeg, OperatingAirport, Weekday } from '@/api/types'

export const WEEKDAYS: { day: Weekday; short: string; label: string }[] = [
  { day: 1, short: 'Mo', label: 'Monday' },
  { day: 2, short: 'Tu', label: 'Tuesday' },
  { day: 3, short: 'We', label: 'Wednesday' },
  { day: 4, short: 'Th', label: 'Thursday' },
  { day: 5, short: 'Fr', label: 'Friday' },
  { day: 6, short: 'Sa', label: 'Saturday' },
  { day: 7, short: 'Su', label: 'Sunday' },
]

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`)
export const isoDate = (d: Date) => d.toISOString().slice(0, 10)

/** ISO weekday (1 = Mon … 7 = Sun) of a YYYY-MM-DD date. */
export function weekdayOf(iso: string): Weekday {
  const d = utc(iso).getUTCDay()
  return (d === 0 ? 7 : d) as Weekday
}

export function addDays(iso: string, n: number): string {
  const d = utc(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return isoDate(d)
}

/** Number of dated flights a schedule generates in [start, end] on the given weekdays. */
export function countFlights(start: string, end: string, days: Weekday[]): number {
  if (!start || !end || end < start || !days.length) return 0
  const total = Math.round((utc(end).getTime() - utc(start).getTime()) / 86_400_000) + 1
  const set = new Set(days)
  const weeks = Math.floor(total / 7)
  let count = weeks * set.size
  const first = weekdayOf(start)
  for (let i = 0; i < total % 7; i++) if (set.has((((first - 1 + weeks * 7 + i) % 7) + 1) as Weekday)) count++
  return count
}

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
export const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** Local-clock difference of a leg in minutes (arrival may be on a later day). Not the block time across time zones: see utcBlockMinutes. */
/** Days after the flight date the (first) leg departs: 0, or 1 for a next-day departure (e.g. Monday's flight at 01:00 Tuesday). */
export const departureDayOffset = (l: { departureDayOffset?: number }) => l.departureDayOffset || 0

/** A leg's departure time as shown everywhere: "01:00 (+1)" when it departs the day after the flight date. */
export const departureText = (l: { departureTime: string; departureDayOffset?: number }) => l.departureTime + (departureDayOffset(l) ? ` (+${departureDayOffset(l)})` : '')

export const blockMinutes = (l: Pick<FlightLeg, 'departureTime' | 'arrivalTime' | 'arrivalDayOffset'>) =>
  toMinutes(l.arrivalTime) + (l.arrivalDayOffset || 0) * 1440 - toMinutes(l.departureTime)

/** Longest block time the server accepts for one leg. */
export const MAX_BLOCK_MINUTES = 20 * 60

export type AirportTz = Pick<OperatingAirport, 'gmtOffsetHours' | 'summerTimeHours' | 'summerStart' | 'summerEnd'>

/** Offset from UTC in hours on a local date: standard offset plus summer time when observed that day (as the backend's timing.utc_offset_hours). */
export function utcOffsetHours(a: AirportTz, isoDay: string): number {
  const summer = a.summerTimeHours && a.summerStart && a.summerEnd && a.summerStart <= isoDay && isoDay <= a.summerEnd
  return a.gmtOffsetHours + (summer ? a.summerTimeHours : 0)
}

/**
 * UTC block time of each leg in minutes, for flights departing on `flightDate`
 * (the schedule's first date; it only decides whether summer time applies).
 * Legs are chained like the backend: a leg departing "earlier" than the previous arrival is the next day.
 * null where a time is invalid or an airport's time zone isn't known.
 */
export function utcBlockMinutes(legs: (Pick<FlightLeg, 'origin' | 'destination' | 'departureTime' | 'arrivalTime' | 'arrivalDayOffset'> & { departureDayOffset?: number })[], flightDate: string, tz: (code: string) => AirportTz | undefined): (number | null)[] {
  const day0 = flightDate || isoDate(new Date())
  let prevArrival: number | null = null
  return legs.map((l) => {
    if (!TIME_RE.test(l.departureTime) || !TIME_RE.test(l.arrivalTime)) return null
    // The first leg can depart the day after the flight date (departureDayOffset); later legs follow the previous arrival.
    let dep = toMinutes(l.departureTime) + (prevArrival === null ? departureDayOffset(l) * 1440 : Math.floor(prevArrival / 1440) * 1440)
    if (prevArrival !== null && dep < prevArrival) dep += 1440
    const arr = Math.floor(dep / 1440) * 1440 + toMinutes(l.arrivalTime) + (l.arrivalDayOffset || 0) * 1440
    prevArrival = arr
    const o = tz(l.origin)
    const d = tz(l.destination)
    if (!o || !d) return null
    const depOffset = utcOffsetHours(o, addDays(day0, Math.floor(dep / 1440)))
    const arrOffset = utcOffsetHours(d, addDays(day0, Math.floor(arr / 1440)))
    return Math.round(arr - arrOffset * 60 - (dep - depOffset * 60))
  })
}

/** Client-side mirror of the server's leg check (0 < UTC block ≤ 20h); null when fine or unknown. */
export function blockError(block: number | null): string | null {
  if (block === null) return null
  if (block <= 0) return 'Arrival must be after departure in UTC (set +1 day for overnight legs)'
  if (block > MAX_BLOCK_MINUTES) return 'Block time over 20 hours; check the times'
  return null
}

export const formatBlock = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`

export const routeOf = (legs: Pick<FlightLeg, 'origin' | 'destination'>[]) => (legs.length ? [legs[0].origin, ...legs.map((l) => l.destination)] : [])

export const daysText = (days: Weekday[]) => (days.length === 7 ? 'Daily' : WEEKDAYS.filter((w) => days.includes(w.day)).map((w) => w.short).join(' '))
