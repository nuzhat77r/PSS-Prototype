import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { activityLogsApi, airportsApi } from '@/api/endpoints'
import type { ActiveStatus, OperatingAirportFilters } from '@/api/types'

export const airportKeys = {
  all: ['operating-airports'] as const,
  list: (filters: OperatingAirportFilters) => [...airportKeys.all, 'list', filters] as const,
  detail: (id: number) => [...airportKeys.all, 'detail', id] as const,
}

export function useAirports(filters: OperatingAirportFilters) {
  return useQuery({ queryKey: airportKeys.list(filters), queryFn: () => airportsApi.list(filters), placeholderData: keepPreviousData })
}

export function useAirport(id: number | null) {
  return useQuery({ queryKey: airportKeys.detail(id ?? 0), queryFn: () => airportsApi.get(id!), enabled: id !== null })
}

export function useSetAirportStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: ActiveStatus }) => airportsApi.setStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: airportKeys.all })
      qc.invalidateQueries({ queryKey: ['activity-logs', 'operating-airport'] })
    },
  })
}

/** Records a non-mutating event (export / viewed) in the activity log of `entityType`, then refreshes that log. */
export function useRecordActivity(entityType: string) {
  const qc = useQueryClient()
  return (action: 'export' | 'view', entityLabel: string, details: string, entityId?: string) =>
    activityLogsApi
      .record({ entityType, entityLabel, action, details, entityId })
      .then(() => qc.invalidateQueries({ queryKey: ['activity-logs', entityType] }))
      .catch(() => undefined)
}
