import { http, HttpResponse } from 'msw'
import type { ApiErrorBody, SeatMap, SeatPricing, SeatPricingPlan, SeatPricingSummary } from '@/api/types'
import { CURRENCIES } from '@/utils/ancillary'
import { seatKey } from '@/utils/seatMap'
import { effectivePrices, emptyPlan, formatMoney, planIssues, validatePlan } from '@/utils/seatPricing'
import { bucket, db, logActivity, MOCK_USER, persist } from '../db'
import { seatProducts } from './ancillaries'
import { cityPairTable } from './cityPairs'
import { seatMapTable } from './seatMaps'
import { apiPath } from './util'

const ENTITY = 'seat-pricing'
type Stored = { draft: SeatPricingPlan; published: SeatPricing['published']; updatedAt: string | null; updatedBy: string | null }

const store = () => {
  const b = bucket<Stored>('seat-pricing')
  if (!db.kv['seat-pricing-seeded']) {
    db.kv['seat-pricing-seeded'] = { done: true }
    seed(b)
    persist()
  }
  return b
}

/** A published plan for the 737-800 and an unpublished draft for the MAX 8. */
function seed(b: Record<string, Stored>) {
  const maps = seatMapTable().rows
  const product = (code: string) => seatProducts().find((p) => p.code === code)?.id ?? null
  const ts = '2026-02-01T09:00:00Z'
  const b738 = maps.find((m) => m.name === 'Boeing 737-800 – J12 Y150')
  if (b738) {
    const windows = Array.from({ length: 12 }, (_, i) => [seatKey('c2', 13 + i, 'A'), seatKey('c2', 13 + i, 'F')]).flat()
    const plan: SeatPricingPlan = {
      currency: 'BDT',
      cityPairIds: [],
      rules: [
        { id: 'r1', deck: 0, target: { kind: 'ZONE', zoneId: 'z2' }, price: 1500, passengerType: '', ancillaryId: product('SEAT-LEG'), remarks: 'Extra legroom' },
        { id: 'r2', deck: 0, target: { kind: 'ZONE', zoneId: 'z3' }, price: 500, passengerType: '', ancillaryId: null, remarks: 'Front of the cabin' },
        { id: 'r3', deck: 0, target: { kind: 'ZONE', zoneId: 'z3' }, price: 250, passengerType: 'CHD', ancillaryId: null, remarks: 'Child fare' },
        { id: 'r4', deck: 0, target: { kind: 'SEATS', seats: windows }, price: 300, passengerType: '', ancillaryId: product('SEAT-WIN'), remarks: 'Window seat' },
      ],
    }
    b[b738.id] = { draft: plan, published: { ...structuredClone(plan), version: 1, publishedAt: ts, publishedBy: 'Admin' }, updatedAt: ts, updatedBy: 'Admin' }
  }
  const max8 = maps.find((m) => m.name === 'Boeing 737 MAX 8 – J8 Y192')
  if (max8) b[max8.id] = { draft: { currency: 'BDT', cityPairIds: [], rules: [{ id: 'r1', deck: 0, target: { kind: 'ZONE', zoneId: 'z2' }, price: 1200, passengerType: '', ancillaryId: product('SEAT-LEG'), remarks: 'Extra legroom' }] }, published: null, updatedAt: ts, updatedBy: 'Admin' }
}

const same = (a: SeatPricingPlan, b: SeatPricingPlan) => JSON.stringify(a) === JSON.stringify({ currency: b.currency, cityPairIds: b.cityPairIds, rules: b.rules })

function view(m: SeatMap): SeatPricing {
  const s = store()[m.id] ?? { draft: emptyPlan(), published: null, updatedAt: null, updatedBy: null }
  return {
    seatMapId: m.id,
    draft: s.draft,
    published: s.published,
    unpublishedChanges: s.published ? !same(s.draft, s.published) : s.draft.rules.length > 0,
    issues: planIssues(m, s.draft),
    updatedAt: s.updatedAt,
    updatedBy: s.updatedBy,
  }
}

const context = () => ({
  currencies: new Set(CURRENCIES.map((c) => c.value)),
  cityPairIds: new Set(cityPairTable().rows.filter((c) => c.status === 'active').map((c) => c.id)),
  seatProductIds: new Set(seatProducts().map((p) => p.id)),
})

const mapOr404 = (id: unknown) => seatMapTable().rows.find((m) => m.id === Number(id))
const notFound = () => HttpResponse.json<ApiErrorBody>({ message: 'Seat map not found' }, { status: 404 })

/** Priced seats and price range across decks, for all passenger types. */
function coverage(m: SeatMap, plan: SeatPricingPlan) {
  const prices: number[] = []
  let seats = 0
  m.decks.forEach((_, d) => {
    const all = new Map<string, number>()
    for (const pax of ['', 'ADT', 'CHD', 'INF', 'HAJ', 'MLD'] as const) for (const [k, v] of effectivePrices(m, plan, d, pax)) { all.set(k, v.price); prices.push(v.price) }
    seats += [...all.values()].filter((p) => p > 0).length
  })
  const pos = prices.filter((p) => p > 0)
  return { seats, min: pos.length ? Math.min(...pos) : null, max: pos.length ? Math.max(...pos) : null }
}

const summary = (plan: SeatPricingPlan, m: SeatMap) => {
  const c = coverage(m, plan)
  return `${plan.rules.length} rule${plan.rules.length === 1 ? '' : 's'}, ${c.seats} priced seats${c.min !== null ? `, ${formatMoney(c.min, plan.currency)}–${formatMoney(c.max!, plan.currency)}` : ''}`
}

export const seatPricingHandlers = [
  http.get(apiPath('/seat-pricing'), () => {
    const b = store()
    return HttpResponse.json<SeatPricingSummary[]>(
      seatMapTable().rows.map((m) => {
        const v = view(m)
        const c = coverage(m, v.draft)
        return { seatMapId: m.id, seatMapName: m.name, aircraftCode: m.aircraftCode, registrations: m.registrations, ruleCount: v.draft.rules.length, pricedSeats: c.seats, minPrice: c.min, maxPrice: c.max, currency: v.draft.currency, publishedVersion: b[m.id]?.published?.version ?? null, unpublishedChanges: v.unpublishedChanges, issues: v.issues.length }
      }),
    )
  }),

  http.get(apiPath('/seat-maps/:id/pricing'), ({ params }) => {
    const m = mapOr404(params.id)
    return m ? HttpResponse.json(view(m)) : notFound()
  }),

  // Saves the draft. Stale references are allowed here (they're reported as issues) but block publishing.
  http.put(apiPath('/seat-maps/:id/pricing'), async ({ params, request }) => {
    const m = mapOr404(params.id)
    if (!m) return notFound()
    const body = (await request.json()) as SeatPricingPlan
    const plan: SeatPricingPlan = {
      currency: body.currency,
      cityPairIds: [...new Set((body.cityPairIds ?? []).map(Number))],
      rules: (body.rules ?? []).map((r) => ({ ...r, remarks: (r.remarks ?? '').trim(), price: Number(r.price), target: r.target.kind === 'SEATS' ? { kind: 'SEATS', seats: [...new Set(r.target.seats)] } : r.target })),
    }
    const errors = validatePlan(m, plan, context())
    if (Object.keys(errors).length) return HttpResponse.json<ApiErrorBody>({ message: 'Validation failed', errors }, { status: 400 })
    const b = store()
    const before = b[m.id]?.draft ?? emptyPlan()
    b[m.id] = { draft: plan, published: b[m.id]?.published ?? null, updatedAt: new Date().toISOString(), updatedBy: MOCK_USER }
    if (!same(before, plan)) logActivity(ENTITY, String(m.id), m.name, 'update', `Draft: ${summary(before, m)} → ${summary(plan, m)}`)
    persist()
    return HttpResponse.json(view(m))
  }),

  http.post(apiPath('/seat-maps/:id/pricing/publish'), ({ params }) => {
    const m = mapOr404(params.id)
    if (!m) return notFound()
    const b = store()
    const s = b[m.id]
    if (!s || !s.draft.rules.length) return HttpResponse.json<ApiErrorBody>({ message: 'Add at least one price before publishing' }, { status: 400 })
    const issues = planIssues(m, s.draft)
    if (issues.length) return HttpResponse.json<ApiErrorBody>({ message: `Fix before publishing: ${issues.join('; ')}` }, { status: 400 })
    const errors = validatePlan(m, s.draft, context())
    if (Object.keys(errors).length) return HttpResponse.json<ApiErrorBody>({ message: `Fix before publishing: ${Object.values(errors).join('; ')}` }, { status: 400 })
    if (s.published && same(s.draft, s.published)) return HttpResponse.json<ApiErrorBody>({ message: `Version ${s.published.version} already has these prices` }, { status: 409 })
    const version = (s.published?.version ?? 0) + 1
    s.published = { ...structuredClone(s.draft), version, publishedAt: new Date().toISOString(), publishedBy: MOCK_USER }
    logActivity(ENTITY, String(m.id), m.name, 'status', `Published version ${version}: ${summary(s.draft, m)}`)
    persist()
    return HttpResponse.json(view(m))
  }),
]
