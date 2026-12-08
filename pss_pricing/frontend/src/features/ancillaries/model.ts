import type { InvAncillary, InvAncillaryCategory, RefAirport, RefCityPair } from '@/api/inventory'
import type { AncillaryPrice } from './api'
import { KIND_TO_CAT } from './meta'

/** One card of the page: an Inventory catalogue item (display) merged with its Pricing price (if any). */
export interface Item {
  key: string
  code: string
  name: string
  desc: string
  cat: string
  catLabel: string
  tags: string[]
  image: string | null
  foodSub?: string
  giftSub?: string
  calories?: string
  /** design status: Pricing ACTIVE → active, anything else (or no price yet) → draft */
  status: 'active' | 'draft'
  featured: boolean
  price: number | null
  currency: string | null
  inv: InvAncillary | null
  category: InvAncillaryCategory | null
  priceRow: AncillaryPrice | null
}

export function buildItems(categories: InvAncillaryCategory[], catalogue: InvAncillary[], prices: AncillaryPrice[]): Item[] {
  const catById = new Map(categories.map((c) => [c.id, c]))
  const priceByCode = new Map<string, AncillaryPrice>()
  // One price row per code is shown: an ACTIVE one first, else the newest.
  for (const p of [...prices].sort((a, b) => (a.status === 'ACTIVE' ? 0 : 1) - (b.status === 'ACTIVE' ? 0 : 1) || b.id - a.id)) {
    const k = `${p.kind}:${p.code}`
    if (!priceByCode.has(k)) priceByCode.set(k, p)
  }
  const order = (a: InvAncillary) => (catById.get(a.categoryId)?.sortOrder ?? 99) * 100000 + a.id
  const items: Item[] = [...catalogue].sort((x, y) => order(x) - order(y)).map((a) => {
    const c = catById.get(a.categoryId) ?? null
    const cat = c ? (KIND_TO_CAT[c.kind] ?? KIND_TO_CAT[c.code] ?? c.code) : 'other'
    const p = priceByCode.get(`ANCILLARY:${a.code}`) ?? null
    priceByCode.delete(`ANCILLARY:${a.code}`)
    const cal = (a.attributes as { calories?: number | null }).calories
    return {
      key: `ANCILLARY:${a.code}`, code: a.code, name: a.name, desc: a.description || '', cat, catLabel: c?.name ?? cat, tags: a.tags ?? [], image: a.imageUrl || null,
      foodSub: cat === 'food' ? (a.subcategory ?? undefined) : undefined, giftSub: cat === 'gift' ? (a.subcategory ?? undefined) : undefined,
      calories: cal ? String(cal) : undefined, ...priceFields(p), inv: a, category: c, priceRow: p,
    }
  })
  // Prices whose code is not in the catalogue (SSR codes, or a code Inventory no longer lists) still show under All Services.
  for (const p of priceByCode.values()) {
    items.push({
      key: `${p.kind}:${p.code}`, code: p.code, name: p.name || p.code, desc: p.notes || '', cat: p.kind === 'SSR' ? 'ssr' : 'other', catLabel: p.kind === 'SSR' ? 'SSR' : 'Other',
      tags: [], image: null, ...priceFields(p), inv: null, category: null, priceRow: p,
    })
  }
  return items
}

function priceFields(p: AncillaryPrice | null) {
  return {
    status: (p?.status === 'ACTIVE' ? 'active' : 'draft') as Item['status'],
    featured: !!p?.featured,
    price: p && typeof p.basePrices.ADT === 'number' ? p.basePrices.ADT : null,
    currency: p?.currency ?? null,
  }
}

export interface CityPairOpt {
  id: string
  route: string
  name: string
}

/** Inventory city pairs (direct, active) as the design's {id: 'DAC-DXB', route: 'DAC → DXB', name: 'Dhaka – Dubai'}. */
export function cityPairOptions(pairs: RefCityPair[], airports: RefAirport[]): CityPairOpt[] {
  const city = new Map(airports.map((a) => [a.iataCode, a.city || a.name || a.iataCode]))
  const seen = new Set<string>()
  const out: CityPairOpt[] = []
  for (const p of pairs) {
    if (p.connection || p.status !== 'active') continue
    const id = `${p.origin}-${p.destination}`
    if (seen.has(id)) continue
    seen.add(id)
    out.push({ id, route: `${p.origin} → ${p.destination}`, name: `${city.get(p.origin) ?? p.origin} – ${city.get(p.destination) ?? p.destination}` })
  }
  return out.sort((a, b) => a.id.localeCompare(b.id))
}
