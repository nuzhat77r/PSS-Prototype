import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { crudApi, crudHooks, type Paginated } from '@/api/crud'

/** A Pricing ancillary price (GET/POST/PUT /ancillaries), keyed by an Inventory ancillary code or an SSR code. */
export interface AncillaryPrice {
  id: number
  code: string
  kind: 'ANCILLARY' | 'SSR'
  name: string
  currency: string
  pricingUnit: string
  taxHandling: 'INCLUSIVE' | 'EXCLUSIVE' | 'EXEMPT'
  taxPercent: number
  basePrices: Record<string, number>
  routePrices: Record<string, unknown>[]
  channels: string[]
  fareClasses: string[]
  maxQtyPerBooking: number
  exchangeable: boolean
  refundable: boolean
  emdSubcode: string | null
  emdType: string
  notes: string
  featured: boolean
  passengerType: string
  cityPairs: string[]
  tierDiscount: { tier: string; pct: number } | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export type AncillaryPriceIn = Omit<AncillaryPrice, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy' | 'warnings'>

export const ancillaryPrices = crudHooks(crudApi<AncillaryPrice, AncillaryPriceIn>('/ancillaries'))

/** One priced seat (Seat Selection): the design keeps one price per seat. */
export interface SeatPrice {
  seat: string
  price: number
  currency: string
  /** "" = all passenger types, else a Pricing passenger-type code. */
  paxType: string
}

export interface SeatMapPrice {
  id: number
  seatMapId: number
  seatMapName: string
  aircraftCode: string
  seats: SeatPrice[]
  cityPairs: string[]
  status: 'ACTIVE' | 'INACTIVE'
  createdAt: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export type SeatMapPriceIn = Pick<SeatMapPrice, 'seatMapId' | 'seatMapName' | 'aircraftCode' | 'seats' | 'cityPairs' | 'status'>

export const seatMapPrices = crudHooks(crudApi<SeatMapPrice, SeatMapPriceIn>('/seat-map-prices'))

export interface PaxTypeRef {
  code: string
  designation: string
  status: string
}
export interface CurrencyRef {
  code: string
  name: string
  status: string
}
export interface FareClassRef {
  code: string
  status: string
}

const all = <T,>(path: string) => api.get<Paginated<T>>(path, { pageSize: 1000 }).then((p) => p.items)

/** Pricing reference lists used by the page (passenger types, currencies with an active rate, fare classes). */
export function usePaxTypes() {
  return useQuery({ queryKey: ['/passenger-types', 'ref'], queryFn: () => all<PaxTypeRef>('/passenger-types'), staleTime: 60_000 })
}
export function useCurrencies() {
  return useQuery({ queryKey: ['/exchange-rates', 'ref'], queryFn: () => all<CurrencyRef>('/exchange-rates'), staleTime: 60_000 })
}
export function useFareClassCodes() {
  return useQuery({ queryKey: ['/fare-classes', 'ref'], queryFn: () => all<FareClassRef>('/fare-classes'), staleTime: 60_000 })
}

export interface HistoryRow {
  id: number
  entity: string
  entityId: string
  label: string
  action: string
  details: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  user: string
  at: string
}

export function useAncillaryHistory(id: number | null) {
  return useQuery({
    queryKey: ['history', 'ancillary-price', id],
    queryFn: () => api.get<Paginated<HistoryRow>>('/history', { entity: 'ancillary-price', id: id ?? undefined, pageSize: 100 }),
    enabled: id !== null,
  })
}
