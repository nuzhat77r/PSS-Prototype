import type { SalesChannelKey, TimeLimitRule } from '@/api/types'

export type Unit = 'Days' | 'Hours' | 'Mins'
export const UNITS: Unit[] = ['Days', 'Hours', 'Mins']
const UNIT_MIN: Record<Unit, number> = { Days: 1440, Hours: 60, Mins: 1 }

/** One time-limit row as edited in RBDs Setup: each duration is a value (text) plus a unit. */
export interface TlRow {
  fromValue: string
  fromUnit: Unit
  toValue: string
  toUnit: Unit
  afterValue: string
  afterUnit: Unit
  beforeValue: string
  beforeUnit: Unit
}

export const CHANNEL_KEYS: SalesChannelKey[] = ['backOffice', 'frontOffice', 'extranetAgency', 'gds']
export const CHANNEL_NAME: Record<SalesChannelKey, string> = { backOffice: 'Back Office', frontOffice: 'Front Office', extranetAgency: 'Extranet Agency', gds: 'GDS' }
export const CHANNEL_ICON: Record<SalesChannelKey, string> = { backOffice: 'fa-building', frontOffice: 'fa-desktop', extranetAgency: 'fa-network-wired', gds: 'fa-globe' }

const dur = (minutes: number): { v: string; u: Unit } => {
  if (minutes !== 0 && minutes % 1440 === 0) return { v: String(minutes / 1440), u: 'Days' }
  if (minutes !== 0 && minutes % 60 === 0) return { v: String(minutes / 60), u: 'Hours' }
  return minutes === 0 ? { v: '0', u: 'Days' } : { v: String(minutes), u: 'Mins' }
}

export function ruleToRow(r: TimeLimitRule): TlRow {
  const f = dur(r.fromMinutes), t = dur(r.toMinutes), a = dur(r.afterBookingMinutes), b = dur(r.beforeFlightMinutes)
  return { fromValue: f.v, fromUnit: f.u, toValue: t.v, toUnit: t.u, afterValue: a.v, afterUnit: a.u, beforeValue: b.v, beforeUnit: b.u }
}

const mins = (v: string, u: Unit) => {
  const n = Number(v)
  return v.trim() === '' || Number.isNaN(n) ? 0 : Math.round(n * UNIT_MIN[u])
}

export function rowToRule(r: TlRow): TimeLimitRule {
  return {
    fromMinutes: mins(r.fromValue, r.fromUnit),
    toMinutes: mins(r.toValue, r.toUnit),
    afterBookingMinutes: mins(r.afterValue, r.afterUnit),
    beforeFlightMinutes: mins(r.beforeValue, r.beforeUnit),
  }
}

/** "From" of each row follows the "To" of the row before it. */
export function syncFrom(rows: TlRow[]): TlRow[] {
  return rows.map((r, i) => (i === 0 ? r : { ...r, fromValue: rows[i - 1].toValue, fromUnit: rows[i - 1].toUnit }))
}

/** Same checks as the prototype's save dialog; returns the messages to show. */
export function validateRows(rows: TlRow[]): string[] {
  if (!rows.length) return ['Add at least one time-limit row before saving.']
  const errors: string[] = []
  rows.forEach((r, i) => {
    const n = i + 1
    const bad = ([['To', r.toValue], ['After Booking', r.afterValue], ['Before Flight', r.beforeValue]] as const)
      .filter(([, v]) => v.trim() === '' || Number.isNaN(Number(v)) || Number(v) < 0)
      .map(([l]) => l)
    if (bad.length) errors.push(`Row ${n}: enter a valid value (0 or more) for ${bad.join(', ')}.`)
    else if (Number(r.fromValue) * UNIT_MIN[r.fromUnit] <= Number(r.toValue) * UNIT_MIN[r.toUnit]) errors.push(`Row ${n}: "To" must be earlier than "From".`)
  })
  return errors
}

/** Minutes shown like the history table: "2 Days" with the exact minutes underneath. */
export function fmtMinutes(v: number): { main: string; sub: string } {
  if (Number.isNaN(v)) return { main: String(v), sub: '' }
  if (v === 0) return { main: '0', sub: '0 min' }
  let main: string
  if (v % 1440 === 0) {
    const d = v / 1440
    main = d + (d === 1 ? ' Day' : ' Days')
  } else if (v % 60 === 0) {
    const h = v / 60
    main = h + (h === 1 ? ' Hour' : ' Hours')
  } else main = v + ' Mins'
  return { main, sub: v.toLocaleString() + ' min' }
}
