import { useQuery } from '@tanstack/react-query'
import { api, ApiError, request } from '@/api/client'
import { INVENTORY_API_URL, useReference } from '@/api/inventory'

/** Pricing API shapes used by the Taxes screens (camelCase JSON of app/resources/taxes.py). */
export type TaxMode = 'VALUE' | 'PERCENTAGE' | 'FORMULA'

export interface TaxSector {
  id?: number
  departure: string
  arrival: string
  mode: TaxMode
  amount: number
  currency: string | null
  effectiveDate: string
}

export interface TaxExemptions {
  paxTypes: string[]
  fareBases: string[]
  aircraftTypes: string[]
  channels: string[]
  pointsOfSale: string[]
  cabins: string[]
  originAirports: string[]
  /** Screen state: All/None radio per section and the design's checkbox ids (channels, cabins). */
  screen?: Record<string, unknown>
}

export interface Tax {
  id: number
  taxCode: string
  taxName: string
  includeInRevenue: boolean
  refundable: boolean
  applicable: boolean
  taxForAllLegs: boolean
  includedInBaseFare: boolean
  journeyType: 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY' | null
  flightTypes: 'ALL' | 'DIRECT_ONLY' | 'CONNECTING_ONLY'
  international: boolean
  domestic: boolean
  isIata: boolean
  exemptibleByFareClass: boolean
  unit: string
  authority: string
  definition: string
  exemptions: Partial<TaxExemptions>
  sectors: TaxSector[]
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  updatedAt: string
  updatedBy: string
}

export interface HistoryRow {
  id: number
  entity: string
  entityId: string
  label: string
  action: string
  details: string
  before: Tax | null
  after: Tax | null
  user: string
  at: string
}

interface Page<T> {
  items: T[]
  total: number
}

export const useTaxes = () => useQuery({ queryKey: ['taxes', 'all'], queryFn: () => api.get<Page<Tax>>('/taxes', { pageSize: 1000 }).then((p) => p.items) })

export const useTax = (id: number | null) =>
  useQuery({ queryKey: ['taxes', id], queryFn: () => api.get<Tax>(`/taxes/${id}`), enabled: id !== null && Number.isFinite(id) })

export const useTaxHistory = () =>
  useQuery({ queryKey: ['history', 'tax'], queryFn: () => api.get<Page<HistoryRow>>('/history', { entity: 'tax', pageSize: 1000 }).then((p) => p.items) })

export interface Currency {
  code: string
  name: string
  status: string
}
export const useCurrencies = () =>
  useQuery({
    queryKey: ['exchange-rates', 'active'],
    queryFn: () => api.get<Page<Currency>>('/exchange-rates', { pageSize: 1000 }).then((p) => p.items.filter((c) => c.status === 'ACTIVE')),
  })

export interface FareClassExemption {
  fareClassCode: string
  name: string
  rbdCode: string
  exempt: boolean
}
export const useFareClassExemptions = () => useQuery({ queryKey: ['tax-exemptions'], queryFn: () => api.get<FareClassExemption[]>('/tax-exemptions') })
/** The design's fare-basis label "B - Economy Flex | CCUCGP SITI OW" = RBD - class name | fare basis code. */
export const fareClassLabel = (f: FareClassExemption) =>
  `${f.name.startsWith(`${f.rbdCode} - `) ? f.name : `${f.rbdCode} - ${f.name}`} | ${f.fareClassCode}`

export interface AircraftType {
  code: string
  description: string
}
/** The design's list, used only when Inventory (owner of aircraft types) cannot be reached. */
const DESIGN_AIRCRAFT: AircraftType[] = [
  { code: '388', description: 'Airbus A380-800 Passenger' },
  { code: '738', description: 'Boeing 737-800' },
  { code: '73H', description: 'Boeing 737-800 (winglets) pax' },
  { code: 'ABY', description: 'Airbus A300-600 Freighter' },
  { code: 'AT7', description: 'ATR 72 - 600' },
  { code: 'CN1', description: 'Cessna 172/207' },
]
export const useAircraftTypes = () =>
  useQuery({
    queryKey: ['inventory-aircraft-types'],
    staleTime: 5 * 60_000,
    queryFn: () =>
      request<Page<AircraftType>>(INVENTORY_API_URL, 'GET', '/aircraft-types', { query: { pageSize: 1000 } })
        .then((p) => p.items.map((a) => ({ code: a.code, description: a.description })))
        .catch(() => DESIGN_AIRCRAFT),
  })

export interface AirportOption {
  code: string
  name: string
  countryCode: string
  country: string
}
/** Inventory airports as the design's "DAC - Dhaka" options. */
export function useAirports(): AirportOption[] {
  const { data } = useReference()
  return (data?.airports ?? [])
    .filter((a) => a.status === 'active')
    .map((a) => ({ code: a.iataCode, name: a.city || a.name, countryCode: a.countryCode, country: a.country }))
    .sort((a, b) => a.code.localeCompare(b.code))
}

/** "500 BDT" / "30 %" / "5 % (Formula)". */
export function sectorValue(s: Pick<TaxSector, 'mode' | 'amount' | 'currency'>): string {
  if (s.mode === 'PERCENTAGE') return `${s.amount} %`
  if (s.mode === 'FORMULA') return `${s.amount} % (Formula)`
  return `${s.amount} ${s.currency ?? ''}`.trim()
}

/** Latest row per departure/arrival effective on `asOf` (default: any date); older rows are history. */
export function currentSectors(sectors: TaxSector[], asOf?: string): TaxSector[] {
  const latest = new Map<string, TaxSector>()
  for (const s of sectors) {
    if (asOf && s.effectiveDate > asOf) continue
    const k = `${s.departure}-${s.arrival}`
    const cur = latest.get(k)
    if (!cur || s.effectiveDate > cur.effectiveDate) latest.set(k, s)
  }
  return [...latest.values()]
}

/** One alert text from an API error: message plus each field error. */
export function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    const errs = e.body?.errors ? Object.entries(e.body.errors).map(([k, v]) => `- ${k}: ${v}`) : []
    return [e.body?.message ?? e.message, ...errs].join('\n')
  }
  return (e as Error)?.message ?? String(e)
}

export const today = () => new Date().toISOString().slice(0, 10)

/** Design "2026-01-14 10:30 AM". */
export function formatStamp(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const p = (n: number) => String(n).padStart(2, '0')
  const h = d.getHours() % 12 || 12
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(h)}:${p(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`
}
