import type { DateRange } from '@/api/types'

export type RangePreset = 'today' | 'yesterday' | 'last7' | 'last30' | 'thisMonth' | 'lastMonth'

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7', label: 'Last 7 Days' },
  { value: 'last30', label: 'Last 30 Days' },
  { value: 'thisMonth', label: 'This Month' },
  { value: 'lastMonth', label: 'Last Month' },
]

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function todayIsoLocal(): string {
  return iso(new Date())
}

/** Resolves a preset to concrete from/to dates (local calendar) for API calls. */
export function resolveRange(preset: RangePreset, now = new Date()): DateRange {
  const d = (offsetDays: number) => {
    const x = new Date(now)
    x.setDate(x.getDate() + offsetDays)
    return x
  }
  switch (preset) {
    case 'today':
      return { from: iso(now), to: iso(now) }
    case 'yesterday':
      return { from: iso(d(-1)), to: iso(d(-1)) }
    case 'last7':
      return { from: iso(d(-6)), to: iso(now) }
    case 'last30':
      return { from: iso(d(-29)), to: iso(now) }
    case 'thisMonth':
      return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now) }
    case 'lastMonth':
      return { from: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: iso(new Date(now.getFullYear(), now.getMonth(), 0)) }
  }
}
