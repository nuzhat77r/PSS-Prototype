import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { datedFlightsApi } from '@/api/endpoints'
import type { DatedFlight, DatedFlightFilters, DatedFlightUpdate, TransferRequest } from '@/api/types'

export const FLIGHT_ENTITY = 'dated-flight'

export const useDatedFlights = (filters: DatedFlightFilters, enabled = true) =>
  useQuery({ queryKey: [FLIGHT_ENTITY, 'list', filters], queryFn: () => datedFlightsApi.list(filters), placeholderData: keepPreviousData, enabled })

export const useDatedFlight = (id: string | undefined) =>
  useQuery({ queryKey: [FLIGHT_ENTITY, 'detail', id], queryFn: () => datedFlightsApi.get(id!), enabled: !!id })

export const usePnrs = (id: string | undefined) => useQuery({ queryKey: [FLIGHT_ENTITY, 'pnrs', id], queryFn: () => datedFlightsApi.pnrs(id!), enabled: !!id })

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: [FLIGHT_ENTITY] })
    qc.invalidateQueries({ queryKey: ['activity-logs', FLIGHT_ENTITY] })
  }
}

type Action =
  | { kind: 'sales'; flight: DatedFlight; value: boolean }
  | { kind: 'lock'; flight: DatedFlight; value: boolean }
  | { kind: 'cancel'; flight: DatedFlight }
  | { kind: 'reinstate'; flight: DatedFlight }

/** One mutation for the remark-gated flight actions. */
export function useFlightAction() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ action, remarks }: { action: Action; remarks: string }) => {
      const id = action.flight.id
      switch (action.kind) {
        case 'sales':
          return datedFlightsApi.setSales(id, action.value, remarks)
        case 'lock':
          return datedFlightsApi.setLock(id, action.value, remarks)
        case 'cancel':
          return datedFlightsApi.cancel(id, remarks)
        case 'reinstate':
          return datedFlightsApi.reinstate(id, remarks)
      }
    },
    onSuccess: invalidate,
  })
}
export type FlightAction = Action

export function useUpdateFlight() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: ({ id, change }: { id: string; change: DatedFlightUpdate }) => datedFlightsApi.update(id, change), onSuccess: invalidate })
}

export function useTransfer() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: ({ id, req }: { id: string; req: TransferRequest }) => datedFlightsApi.transfer(id, req), onSuccess: invalidate })
}

export const routeText = (f: Pick<DatedFlight, 'legs'>) => [f.legs[0]?.origin, ...f.legs.map((l) => l.destination)].join(' → ')
/** Compact date label, e.g. Thu 24 Sep. */
export const dayLabel = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z')
  return d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }) + ' ' + d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }).replace('Sept', 'Sep')
}
