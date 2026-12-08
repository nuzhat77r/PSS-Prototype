import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { airportsApi } from '@/api/endpoints'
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
