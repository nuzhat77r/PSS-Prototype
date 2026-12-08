import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { datedFlightsApi } from '@/api/endpoints'
import type { DatedFlight, DatedFlightFilters, DatedFlightUpdate, InventoryStatus, TransferRequest } from '@/api/types'
import { toMinutes, utcOffsetHours, type AirportTz } from '@/utils/schedule'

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

// ---------- Flight List main view / Flight History (ported from the Updated prototype) ----------

export const useFlightHistory = (id: string | undefined) =>
  useQuery({ queryKey: [FLIGHT_ENTITY, 'history', id], queryFn: () => datedFlightsApi.history(id!), enabled: !!id })

/** Inventory Status drop-down of the Flight List (AS flight open / CN not operating / CC FC:WL closed). */
export function useSetInventoryStatus() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: ({ id, status }: { id: string; status: InventoryStatus }) => datedFlightsApi.setInventoryStatus(id, status), onSuccess: invalidate })
}

export const INV_STATUS: [InventoryStatus, string][] = [['AS', 'AS-Flight open'], ['CN', 'CN-Flight not operating'], ['CC', 'CC-FC:WL closed']]

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const pad2 = (n: number) => String(n).padStart(2, '0')

/** "Mon 09DEC25", the Flight List's date label. */
export const flightDay = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z')
  return `${DAY_NAMES[d.getUTCDay()]} ${pad2(d.getUTCDate())}${MONTHS[d.getUTCMonth()]}${String(d.getUTCFullYear()).slice(-2)}`
}

/** Block time as the list shows it: "1h 45m", "55m", "2h". */
export const durationText = (min: number) => {
  const h = Math.floor(min / 60)
  const m = min % 60
  return (h ? `${h}h` : '') + (m ? `${h ? ' ' : ''}${m}m` : '')
}

/** Flight departure -> arrival as "08:00 → 09:00 LT" or in GMT (airport time-zone offsets). */
export function timeText(f: DatedFlight, gmt: boolean, tz: (code: string) => AirportTz | undefined): string {
  const first = f.legs[0]
  const last = f.legs[f.legs.length - 1]
  if (!first || !last) return ''
  if (!gmt) return `${first.departureTime} → ${last.arrivalTime} LT`
  const o = tz(first.origin)
  const d = tz(last.destination)
  const shift = (hhmm: string, a: AirportTz | undefined) => {
    const m = toMinutes(hhmm) - Math.round((a ? utcOffsetHours(a, f.date) : 0) * 60)
    return `${pad2(Math.floor((((m % 1440) + 1440) % 1440) / 60))}:${pad2((((m % 1440) + 1440) % 1440) % 60)}`
  }
  return `${shift(first.departureTime, o)} → ${shift(last.arrivalTime, d)} GMT`
}

/** PNR cards for the Passenger Transfer screen (passenger details, optionally with cancelled bookings). */
export const useTransferPnrs = (id: string | undefined, includeCancelled: boolean) =>
  useQuery({ queryKey: [FLIGHT_ENTITY, 'transfer-pnrs', id, includeCancelled], queryFn: () => datedFlightsApi.transferPnrs(id!, includeCancelled), enabled: !!id })

/** Sales seat holds and not-yet-ticketed bookings on a flight. Refreshed while the screen is open. */
export const useBookingsInProgress = (id: string | undefined) =>
  useQuery({ queryKey: [FLIGHT_ENTITY, 'in-progress', id], queryFn: () => datedFlightsApi.bookingsInProgress(id!), enabled: !!id, refetchInterval: 15000 })
