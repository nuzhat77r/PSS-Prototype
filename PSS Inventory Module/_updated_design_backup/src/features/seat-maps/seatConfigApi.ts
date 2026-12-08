import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { crudApi } from '@/api/crud'
import type { Audited } from '@/api/types'

export const SEAT_CONFIG_ENTITY = 'seat-configuration'

/** One aircraft on Seat Mapping's list (with or without a saved seat configuration). */
export interface SeatConfiguration extends Audited {
  id: number
  aircraftType: string
  seatMap: string
  /** Aircraft registration, e.g. S2-BGH. */
  registration: string
  row13Available: boolean
  /** "" (not set), "Active" or "Inactive". */
  status: string
  jumpSeats: number | null
  configured: boolean
  totalSeats: number | null
  availableSeats: number | null
}

export interface SeatConfigurationInput {
  aircraftType: string
  seatMap: string
  registration: string
  row13Available: boolean
}

export interface SeatConfigurationFilters {
  search?: string
  configured?: '' | 'true' | 'false'
  page?: number
  pageSize?: number
}

export const seatConfigApi = {
  ...crudApi<SeatConfiguration, SeatConfigurationInput, SeatConfigurationFilters>('/seat-configurations'),
  config: (id: number) => api.get<Record<string, unknown> | null>(`/seat-configurations/${id}/config`),
  saveConfig: (id: number, body: { config: Record<string, unknown>; registration: string; status: string; jumpSeats: number | null }) =>
    api.put<SeatConfiguration>(`/seat-configurations/${id}/config`, body),
  clearConfig: (id: number) => api.delete(`/seat-configurations/${id}/config`) as Promise<unknown>,
  logExport: (id: number) => api.post<void>(`/seat-configurations/${id}/export-log`),
}

export function useSeatConfigurations() {
  return useQuery({ queryKey: [SEAT_CONFIG_ENTITY, 'list'], queryFn: () => seatConfigApi.list({ pageSize: 1000 }) })
}

/** Refreshes the list and its activity log after any change. */
export function useRefreshSeatConfigs() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: [SEAT_CONFIG_ENTITY] })
    qc.invalidateQueries({ queryKey: ['activity-logs', SEAT_CONFIG_ENTITY] })
  }
}

export function useSeatConfigMutations() {
  const refresh = useRefreshSeatConfigs()
  return {
    create: useMutation({ mutationFn: (input: SeatConfigurationInput) => seatConfigApi.create(input), onSuccess: refresh }),
    update: useMutation({ mutationFn: ({ id, input }: { id: number; input: SeatConfigurationInput }) => seatConfigApi.update(id, input), onSuccess: refresh }),
    clear: useMutation({ mutationFn: (id: number) => seatConfigApi.clearConfig(id), onSuccess: refresh }),
  }
}
