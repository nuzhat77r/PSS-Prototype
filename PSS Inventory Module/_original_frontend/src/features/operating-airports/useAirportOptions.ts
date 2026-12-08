import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { airportsApi } from '@/api/endpoints'
import type { OperatingAirport } from '@/api/types'
import type { SelectOption } from '@/components/SearchableSelect'

/**
 * Operating Airports as picker options, for every screen that references an airport.
 * Deactivated airports are listed but disabled so existing records still display.
 */
export function useAirportOptions() {
  const q = useQuery({
    queryKey: ['operating-airports', 'list', { pageSize: 1000 }],
    queryFn: () => airportsApi.list({ pageSize: 1000 }),
    staleTime: 5 * 60_000,
  })
  const byCode = useMemo(() => new Map((q.data?.items ?? []).map((a) => [a.iataCode, a])), [q.data])
  const options: SelectOption[] = useMemo(
    () =>
      (q.data?.items ?? [])
        .map((a: OperatingAirport) => ({ value: a.iataCode, label: a.iataCode, hint: `${a.city}, ${a.country}${a.status === 'active' ? '' : ' (deactivated)'}`, disabled: a.status !== 'active' }))
        .sort((a, b) => a.value.localeCompare(b.value)),
    [q.data],
  )
  return { options, byCode, isLoading: q.isLoading }
}

/**
 * Keeps a record's current value selectable even if its option is disabled (deactivated since),
 * so an existing record stays editable without changing it. Other disabled options stay disabled.
 * Adds a placeholder option when the value isn't in the list at all.
 */
export function keepCurrent(options: SelectOption[], current: string | null | undefined): SelectOption[] {
  if (!current) return options
  if (!options.some((o) => o.value === current)) return options.length === 0 ? options : [{ value: current, label: current, hint: '(not in master data)' }, ...options]
  return options.map((o) => (o.value === current && o.disabled ? { ...o, disabled: false, hint: o.hint?.includes('(deactivated)') ? o.hint : `${o.hint ? `${o.hint} ` : ''}(deactivated)` } : o))
}
