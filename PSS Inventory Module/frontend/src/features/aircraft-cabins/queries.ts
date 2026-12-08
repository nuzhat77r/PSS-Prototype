import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cabinsApi } from '@/api/endpoints'
import type { ActiveStatus, AircraftCabinFilters, AircraftCabinInput } from '@/api/types'

export const cabinKeys = {
  all: ['aircraft-cabins'] as const,
  list: (filters: AircraftCabinFilters) => [...cabinKeys.all, 'list', filters] as const,
}

export function useCabins(filters: AircraftCabinFilters) {
  return useQuery({
    queryKey: cabinKeys.list(filters),
    queryFn: () => cabinsApi.list(filters),
    placeholderData: keepPreviousData,
  })
}

/** Every mutation refreshes the cabin list and its activity log. */
function useInvalidateCabins() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: cabinKeys.all })
    qc.invalidateQueries({ queryKey: ['activity-logs', 'aircraft-cabin'] })
  }
}

export function useSaveCabin() {
  const invalidate = useInvalidateCabins()
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: AircraftCabinInput }) => (id ? cabinsApi.update(id, input) : cabinsApi.create(input)),
    onSuccess: invalidate,
  })
}

export function useSetCabinStatus() {
  const invalidate = useInvalidateCabins()
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: ActiveStatus }) => cabinsApi.setStatus(id, status),
    onSuccess: invalidate,
  })
}

export function useDeleteCabin() {
  const invalidate = useInvalidateCabins()
  return useMutation({
    mutationFn: (id: number) => cabinsApi.remove(id),
    onSuccess: invalidate,
  })
}
