import { useQuery } from '@tanstack/react-query'
import snapshot from '@/reference/inventorySnapshot.json'
import { request } from './client'

/**
 * Inventory reference data (read only): RBDs, airports, city pairs, ancillary products and SSR codes.
 *
 * The Pricing API has no pass-through for these, so the UI reads Inventory directly (through the Vite
 * proxy /inventory-api, since Inventory's CORS only allows its own UI). When Inventory is down, the
 * bundled snapshot (copied from pss_pricing/backend/app/seed_data/inventory_snapshot.json) is used and
 * the UI says so.
 */

export const INVENTORY_API_URL = (import.meta.env.VITE_INVENTORY_API_URL || '/inventory-api').replace(/\/$/, '')

export interface RefAirport {
  iataCode: string
  name: string
  city: string
  country: string
  countryCode: string
  currency: string
  status: string
}
export interface RefCityPair {
  origin: string
  connection: string | null
  destination: string
  market: string
  distanceKm: number
  status: string
}
export interface RefRbd {
  code: string
  name: string
  level: number
  status: string
}
export interface RefAncillary {
  code: string
  name: string
  status: string
}
export interface RefSsr {
  code: string
  description: string
}

export interface Reference {
  source: 'inventory' | 'snapshot'
  error?: string
  airports: RefAirport[]
  cityPairs: RefCityPair[]
  rbds: RefRbd[]
  ancillaries: RefAncillary[]
  ssrCodes: RefSsr[]
}

interface Page<T> {
  items: T[]
}

const get = <T>(path: string, signal?: AbortSignal) => request<T>(INVENTORY_API_URL, 'GET', path, { query: path.includes('reference') ? undefined : { pageSize: 1000 }, signal })

const pick = <T extends object>(rows: unknown[], keys: (keyof T)[]): T[] =>
  rows.map((r) => Object.fromEntries(keys.map((k) => [k, (r as Record<string, unknown>)[k as string] ?? null])) as T)

async function loadReference(): Promise<Reference> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 5000)
  try {
    const [airports, cityPairs, rbds] = await Promise.all([
      get<Page<RefAirport>>('/operating-airports', ctrl.signal),
      get<Page<RefCityPair>>('/city-pairs', ctrl.signal),
      get<Page<RefRbd>>('/rbds', ctrl.signal),
    ])
    // Catalogue endpoints are optional (older Inventory builds): an error there keeps the snapshot lists.
    const [ancillaries, ssrCodes] = await Promise.all([
      get<Page<RefAncillary>>('/ancillaries', ctrl.signal).then((p) => pick<RefAncillary>(p.items, ['code', 'name', 'status'])).catch(() => snapshot.ancillaries as RefAncillary[]),
      get<RefSsr[]>('/reference/ssr-codes', ctrl.signal).catch(() => snapshot.ssrCodes as RefSsr[]),
    ])
    return {
      source: 'inventory',
      airports: pick<RefAirport>(airports.items, ['iataCode', 'name', 'city', 'country', 'countryCode', 'currency', 'status']),
      cityPairs: pick<RefCityPair>(cityPairs.items, ['origin', 'connection', 'destination', 'market', 'distanceKm', 'status']),
      rbds: pick<RefRbd>(rbds.items, ['code', 'name', 'level', 'status']),
      ancillaries,
      ssrCodes,
    }
  } catch (e) {
    return {
      source: 'snapshot',
      error: (e as Error).name === 'AbortError' ? 'Inventory did not answer within 5 s' : (e as Error).message,
      ...(snapshot as Omit<Reference, 'source' | 'error'>),
    }
  } finally {
    clearTimeout(timer)
  }
}

/** Reference data, cached for 5 minutes (as the Pricing API does). */
export function useReference() {
  return useQuery({ queryKey: ['inventory-reference'], queryFn: loadReference, staleTime: 5 * 60_000 })
}

/** Convenience lists for pickers. */
export function useAirportOptions() {
  const { data } = useReference()
  return (data?.airports ?? [])
    .filter((a) => a.status === 'active')
    .sort((a, b) => a.iataCode.localeCompare(b.iataCode))
    .map((a) => ({ value: a.iataCode, label: a.iataCode, hint: `${a.city || a.name}, ${a.countryCode}` }))
}

export function useRbdOptions() {
  const { data } = useReference()
  return (data?.rbds ?? [])
    .slice()
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((r) => ({ value: r.code, label: r.code, hint: `${r.name}${r.status !== 'active' ? ' (inactive in Inventory)' : ''}`, disabled: r.status !== 'active' }))
}

// ---------------------------------------------------------------------------------------------------------------
// Ancillary catalogue and seat maps (owned by Inventory, read only here; Pricing stores only their prices).

export interface InvAncillaryCategory {
  id: number
  code: string
  name: string
  icon: string
  groupLabel: string
  description: string
  kind: string
  subcategories: { code: string; label: string }[]
  status: string
  sortOrder: number
}

export interface InvAncillary {
  id: number
  categoryId: number
  code: string
  name: string
  description: string
  subcategory: string | null
  tags: string[]
  imageUrl: string | null
  price: number | null
  currency: string | null
  status: string
  featured: boolean
  allowPartialBooking: boolean
  bookingCutoffHours: number | null
  attributes: Record<string, unknown>
}

export interface InvSeatMapCabin {
  id: string
  cabinCode: string
  rows: number
  seatFormat: string
  columns: string[]
}

export interface InvSeatMapDeck {
  firstRow: number
  cabins: InvSeatMapCabin[]
  /** "cabinId:rowIndex:column" → state (e.g. "lav", "blocked"). */
  seatStates?: Record<string, string>
  seatFeatures?: Record<string, string[]>
  exitRows?: { cabinId: string; rowIndex: number }[]
  facilities?: { id: string; afterCabin: number; kind: string; side: string }[]
  wing?: { from: { cabinId: string; rowIndex: number }; to: { cabinId: string; rowIndex: number } } | null
  zones?: { id: string; name: string; color: string; seats: string[] }[]
}

export interface InvSeatMap {
  id: number
  name: string
  aircraftCode: string
  hasRow13: boolean
  registrations?: string[]
  seatsByCabin?: Record<string, number>
  sellableSeats?: number
  decks: InvSeatMapDeck[]
}

export interface InvCityPair {
  id: number
  origin: string
  connection: string | null
  destination: string
  market: string
  status: string
}

export interface InvAircraftType {
  id: number
  code: string
  description: string
}

/** Inventory's ancillary catalogue: categories + items (GET /ancillary-categories, /ancillaries). */
export function useAncillaryCatalogue() {
  return useQuery({
    queryKey: ['inventory', 'ancillary-catalogue'],
    queryFn: async () => {
      const [categories, items] = await Promise.all([get<Page<InvAncillaryCategory>>('/ancillary-categories'), get<Page<InvAncillary>>('/ancillaries')])
      return { categories: categories.items, items: items.items }
    },
    staleTime: 60_000,
  })
}

/** Inventory seat maps (GET /seat-maps), the aircraft types (GET /aircraft-types) and city pairs (GET /city-pairs). */
export function useSeatMaps() {
  return useQuery({ queryKey: ['inventory', 'seat-maps'], queryFn: () => get<Page<InvSeatMap>>('/seat-maps').then((p) => p.items), staleTime: 60_000 })
}

export function useAircraftTypes() {
  return useQuery({ queryKey: ['inventory', 'aircraft-types'], queryFn: () => get<Page<InvAircraftType>>('/aircraft-types').then((p) => p.items), staleTime: 5 * 60_000 })
}

export function useInventoryCityPairs() {
  return useQuery({ queryKey: ['inventory', 'city-pairs'], queryFn: () => get<Page<InvCityPair>>('/city-pairs').then((p) => p.items), staleTime: 5 * 60_000 })
}
