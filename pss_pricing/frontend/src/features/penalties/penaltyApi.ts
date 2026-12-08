import { useQuery } from '@tanstack/react-query'
import { onePerCode } from '@/features/fares/api'
import { api, ApiError } from '@/api/client'
import type { Paginated } from '@/api/crud'

/** A penalty band row as the API stores it (`when` / `condition` = the design's values; the rest is what the engine reads). */
export interface PenaltyRowApi {
  when?: string | null
  whenValue?: number | null
  timeUnit: 'DAYS' | 'HOURS' | 'MINUTES' | 'NO_SHOW'
  timing?: string
  condition?: string | null
  legScope?: 'FIRST_LEG' | 'RETURN_LEG' | 'BOTH_LEGS'
  unit: 'AMOUNT' | 'PERCENTAGE'
  amountAdt: number
  amountChd?: number | null
  amountInf?: number | null
}
export interface PenaltySectionApi {
  name?: string | null
  currency: string
  firstChangeFree?: 'NA' | 'FIRST_LEG' | 'RETURN_LEG' | 'BOTH_LEGS'
  rows: PenaltyRowApi[]
}
export interface PenaltyApi {
  id: number
  origin: string
  destination: string
  fareClasses: string[]
  paxTypes: string[]
  atpcoReference: string
  reissue: PenaltySectionApi | null
  refund: PenaltySectionApi | null
  void: PenaltySectionApi | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  warnings?: string[]
}
export type PenaltyInput = Omit<PenaltyApi, 'id' | 'warnings'>

export interface WaiverApi {
  id: number
  fareBasis: string
  origin: string
  destination: string
  paxType: string
  transactionFrom: string | null
  transactionTo: string | null
  transactionInclusive: boolean
  travelFrom: string | null
  travelTo: string | null
  travelInclusive: boolean | null
  bookingFrom: string | null
  bookingTo: string | null
  bookingInclusive: boolean | null
  flightFrom: string | null
  flightTo: string | null
  bookingPeriodFrom: string | null
  bookingPeriodTo: string | null
  eligibleFlightNumbers: string
  ffpLevel: string | null
  waiveModification: boolean
  waiveRefund: boolean
  reason: string
  status: string
}

export interface JobApi {
  id: number
  type: string
  description: string
  status: string
  params: Record<string, unknown>
  result: Record<string, unknown> | null
  log: { at: string; message: string }[]
  error: string | null
  createdAt: string
  createdBy: string
  startedAt: string | null
  finishedAt: string | null
}

export interface FareClassLite {
  id: number
  code: string
  name: string
  rbdCode: string
  status: string
}
export interface PaxTypeLite {
  language?: string
  code: string
  designation: string
  status: string
}
export interface CurrencyLite {
  id: number
  code: string
  name: string
  status: string
}

const all = <T>(path: string) => api.get<Paginated<T>>(path, { pageSize: 1000 }).then((p) => p.items)

export const useFareClasses = () => useQuery({ queryKey: ['/fare-classes', 'all', {}], queryFn: () => all<FareClassLite>('/fare-classes'), staleTime: 60_000 })
// Own cache key: ['/passenger-types', 'all', {}] holds the paginated list of passengerTypes.useAll().
// One row per code: translations of a passenger type (e.g. ADT in Bengali) share its code.
export const usePaxTypes = () => useQuery({ queryKey: ['/passenger-types', 'penalty-screens'], queryFn: () => all<PaxTypeLite>('/passenger-types').then(onePerCode), staleTime: 60_000 })
export const useCurrencies = () => useQuery({ queryKey: ['/exchange-rates', 'all', {}], queryFn: () => all<CurrencyLite>('/exchange-rates'), staleTime: 60_000 })

/** An API error as one alert text (field messages listed). */
export function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    const errs = Object.values(e.body?.errors ?? {})
    return errs.length ? `${e.message}:\n${errs.join('\n')}` : e.message
  }
  return (e as Error)?.message ?? String(e)
}

/** dd/mm/yyyy HH:MM (the prototypes' en-GB date + time). */
export function fmtDateTime(iso: string | null | undefined, seconds = false): string {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}${seconds ? `:${p(d.getSeconds())}` : ''}`
}
