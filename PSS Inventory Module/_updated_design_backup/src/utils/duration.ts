/** Durations are stored as minutes; the UI edits them as value + unit. */
export type DurationUnit = 'Min' | 'Hours' | 'Days'

export const UNIT_MINUTES: Record<DurationUnit, number> = { Min: 1, Hours: 60, Days: 1440 }

export const toMinutes = (value: number, unit: DurationUnit) => Math.round(value * UNIT_MINUTES[unit])

/** Largest unit that represents `minutes` as a whole number. */
export function fromMinutes(minutes: number): { value: number; unit: DurationUnit } {
  if (minutes !== 0 && minutes % 1440 === 0) return { value: minutes / 1440, unit: 'Days' }
  if (minutes !== 0 && minutes % 60 === 0) return { value: minutes / 60, unit: 'Hours' }
  return { value: minutes, unit: minutes === 0 ? 'Days' : 'Min' }
}

export function formatDuration(minutes: number): string {
  const { value, unit } = fromMinutes(minutes)
  const label = unit === 'Min' ? 'min' : unit === 'Hours' ? (value === 1 ? 'hour' : 'hours') : value === 1 ? 'day' : 'days'
  return `${value} ${label}`
}
