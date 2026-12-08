import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { aircraftConfigsApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { AircraftConfig, AircraftConfigFilters, AircraftConfigInput, AircraftOpsStatus } from '@/api/types'

export const CONFIG_ENTITY = 'aircraft-config'
export const configHooks = crudHooks<AircraftConfig, AircraftConfigInput, AircraftConfigFilters>(CONFIG_ENTITY, aircraftConfigsApi)

function useRefresh() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: [CONFIG_ENTITY] })
    qc.invalidateQueries({ queryKey: ['activity-logs', CONFIG_ENTITY] })
  }
}

/** Inline status change from the table (Available / Maintenance / Not available / Out of order). */
export function useSetOpsStatus() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: AircraftOpsStatus }) => api.patch<AircraftConfig>(`/aircraft-configurations/${id}/operational-status`, { status }),
    onSuccess: refresh,
  })
}

/** Copies an aircraft under a new registration. */
export function useDuplicateAircraft() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: number) => api.post<AircraftConfig>(`/aircraft-configurations/${id}/duplicate`),
    onSuccess: refresh,
  })
}
