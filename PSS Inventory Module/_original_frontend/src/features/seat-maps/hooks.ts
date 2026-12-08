import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { cabinsApi, seatMapsApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { SeatMap, SeatMapFilters, SeatMapInput } from '@/api/types'

export const SEAT_MAP_ENTITY = 'seat-map'
export const seatMapHooks = crudHooks<SeatMap, SeatMapInput, SeatMapFilters>(SEAT_MAP_ENTITY, seatMapsApi)

/** Aircraft Cabins: all of them (for names) and the active codes (for validation). */
export function useCabins() {
  const q = useQuery({ queryKey: ['aircraft-cabins', 'list', { pageSize: 100 }], queryFn: () => cabinsApi.list({ pageSize: 100 }), staleTime: 60_000 })
  return useMemo(() => {
    const items = q.data?.items ?? []
    return { items, names: new Map(items.map((c) => [c.code, c.name])), active: new Set(items.filter((c) => c.status === 'active').map((c) => c.code)), loaded: !!q.data }
  }, [q.data])
}

export const useCabinNames = () => useCabins().names
