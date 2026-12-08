import { http, HttpResponse } from 'msw'
import type { Allocation, ApiErrorBody, OfferTemplate, OfferTemplateInput, Restrictions } from '@/api/types'
import { CODESHARE_TYPES, checkApplicability, emptyAllocation, emptyRestrictions, groupOffer, groupsOf, validateAllocation } from '@/utils/allocation'
import { db, logActivity, MOCK_USER, persist, table } from '../db'
import { AIRCRAFT_MODELS } from '../seed/aircraftModels'
import { createCrudHandlers, matchesParam, matchesSearch, type FieldErrors } from './crud'
import { scheduleTable } from './flightSchedules'
import { createApplyJob } from './jobs'
import { rbdTable } from './rbds'
import { apiPath } from './util'

const ENTITY = 'offer-template'
const ts = '2026-02-10T09:00:00Z'
const MODELS = new Set(AIRCRAFT_MODELS.map((m) => m.code))

// Prototype hub list (Offer Templates/Offer_templates.html), ids kept as the stable ids 101–120.
const SEED: [string, string, 'active' | 'inactive'][] = [
  ['BS321 INT DAC-CGP-MCT', 'Boeing 737-800', 'active'],
  ['CGP-Domestic BOEING', 'Boeing 737-800', 'active'],
  ['BS217 / 218 S2 AJD', 'Boeing 737-800', 'inactive'],
  ['BS307 DAC-SIN', 'Aircraft', 'active'],
  ['BS308 SIN-DAC', 'Boeing 737-800', 'inactive'],
  ['BS201 INTL DAC CCU', 'Boeing 737-800', 'active'],
  ['CGP 2024', 'ATR72-600', 'active'],
  ['JSR 2024', 'ATR72-600', 'inactive'],
  ['BS334 DOH-CGP/DAC', 'DOH-CGP/DAC', 'active'],
  ['MLE BS337', 'Boeing 737-800', 'active'],
  ['MLE-DAC BS338', 'Boeing 737-800', 'inactive'],
  ['BS-333 Domestic CGP', 'Boeing 737-800', 'active'],
  ['S2AJE AJF BS321 INTL DAC-CGP-MCT', 'Boeing 737-800', 'active'],
  ['S2-AJE/AJF BS346', 'SHJ-DAC', 'inactive'],
  ['S2-AJE/AJF BS201 Dhaka-Kolkata', 'DAC-CCU', 'active'],
  ['DAC-CAN ALL ECO', 'Boeing 737-800', 'active'],
  ['307 E & F DAC-SIN 2023', 'B 738 ALL ECONOMY', 'inactive'],
  ['DAC-DXB/SHJ/AUH A330', 'UAE', 'active'],
  ['MLE BS337 S2-AJE/AJF-ADDITIONAL', 'Boeing 737-800', 'inactive'],
  ['AUH DAC/CGP-ALL ECO', 'Boeing 737-800', 'active'],
]

const group = (cabinCode: string, n: number, name: string, value: number, nestingType: Allocation['groups'][number]['nestingType']) => ({
  key: `${cabinCode}-${n}`, cabinCode, name, mode: 'PERCENT' as const, value, nestingType, transferSeats: 0, transferMinutes: 0, transferAvailable: false,
})
const rbd = (rbdCode: string, groupKey: string, nestingLevel: number, value: number, overbookOffer = 0) => ({
  rbdCode, groupKey, nestingLevel, mode: 'PERCENT' as const, value, limitToLegAvailability: true, forceClosing: false, overbookOffer, waitlistOffer: 0,
})

/** A sensible starting allocation per aircraft family; RBD codes are active ones from RBDs Setup. */
function seedAllocation(name: string, category: string): Allocation {
  const text = `${name} ${category}`.toUpperCase()
  const allEco = text.includes('ALL ECO')
  if (text.includes('ATR')) {
    return {
      cabins: [{ cabinCode: 'Y', capacity: 70, ignoreForLeg: false, overbookSeats: 3, waitlistSeats: 5 }],
      groups: [group('Y', 1, 'Flex', 0, 'CLASSICAL'), group('Y', 2, 'Saver', 45, 'CLASSICAL')],
      rbds: [rbd('B', 'Y-1', 1, 100), rbd('H', 'Y-1', 2, 60, 2), rbd('K', 'Y-2', 1, 100), rbd('L', 'Y-2', 2, 60, 1), rbd('T', 'Y-2', 3, 25)],
    }
  }
  // No W cabin: Premium Economy is deactivated in Aircraft Cabins.
  if (text.includes('A330')) {
    return {
      cabins: [
        { cabinCode: 'J', capacity: 30, ignoreForLeg: false, overbookSeats: 1, waitlistSeats: 4 },
        { cabinCode: 'Y', capacity: 270, ignoreForLeg: false, overbookSeats: 10, waitlistSeats: 20 },
      ],
      groups: [group('J', 1, 'Business', 0, 'CLASSICAL'), group('Y', 1, 'Flex', 0, 'CLASSICAL'), group('Y', 2, 'Saver', 50, 'CLASSICAL')],
      rbds: [rbd('J', 'J-1', 1, 100), rbd('D', 'J-1', 2, 50, 1), rbd('B', 'Y-1', 1, 100, 4), rbd('H', 'Y-1', 2, 70), rbd('K', 'Y-2', 1, 100, 4), rbd('Q', 'Y-2', 2, 60, 2), rbd('T', 'Y-2', 3, 30)],
    }
  }
  // Boeing 737-800 (J12 / Y150), or all-economy 162 seats.
  if (allEco) {
    return {
      cabins: [{ cabinCode: 'Y', capacity: 162, ignoreForLeg: false, overbookSeats: 6, waitlistSeats: 10 }],
      groups: [group('Y', 1, 'Flex', 0, 'CLASSICAL'), group('Y', 2, 'Saver', 45, 'CLASSICAL')],
      rbds: [rbd('B', 'Y-1', 1, 100, 3), rbd('H', 'Y-1', 2, 70), rbd('K', 'Y-2', 1, 100, 3), rbd('L', 'Y-2', 2, 60), rbd('T', 'Y-2', 3, 25)],
    }
  }
  return {
    cabins: [
      { cabinCode: 'J', capacity: 12, ignoreForLeg: false, overbookSeats: 1, waitlistSeats: 2 },
      { cabinCode: 'Y', capacity: 150, ignoreForLeg: false, overbookSeats: 6, waitlistSeats: 10 },
    ],
    groups: [group('J', 1, 'Business', 0, 'CLASSICAL'), group('Y', 1, 'Flex', 0, 'CLASSICAL'), group('Y', 2, 'Saver', 45, 'CLASSICAL')],
    rbds: [rbd('J', 'J-1', 1, 100), rbd('D', 'J-1', 2, 50, 1), rbd('B', 'Y-1', 1, 100, 3), rbd('H', 'Y-1', 2, 70), rbd('K', 'Y-2', 1, 100, 3), rbd('L', 'Y-2', 2, 60), rbd('T', 'Y-2', 3, 25)],
  }
}

/** Restrictions inferred from the template name: aircraft, route, flight number. */
function seedRestrictions(name: string, category: string): Restrictions {
  const text = `${name} ${category}`.toUpperCase()
  const aircraftCode = text.includes('ATR') ? 'ATT' : text.includes('A330') ? '333' : '738'
  const route = /\b([A-Z]{3})-([A-Z]{3})(?:[-/]([A-Z]{3}))?\b/.exec(name.toUpperCase())
  const flight = /BS[- ]?(\d{3})/.exec(name.toUpperCase())
  const r = emptyRestrictions()
  r.aircraftTypes = [{ aircraftCode, status: 'authorized' }]
  if (route) {
    const [, a, b, c] = route
    r.cityPairs = c ? [{ origin: a, connection: b, destination: c, status: 'authorized' }] : [{ origin: a, connection: null, destination: b, status: 'authorized' }]
  }
  if (flight) r.flightNumbers = [`BS${flight[1]}`]
  r.partners = [
    { airlineCode: 'QR', name: 'Qatar Airways', status: 'authorized' },
    { airlineCode: 'EK', name: 'Emirates', status: 'authorized' },
    { airlineCode: 'GF', name: 'Gulf Air', status: 'unauthorized' },
  ]
  r.codeshareTypes = CODESHARE_TYPES.map((type) => ({ type, status: type === 'Wet lease' ? 'unauthorized' : 'authorized' }))
  return r
}

const seedTemplates = (): Omit<OfferTemplate, 'id'>[] =>
  SEED.map(([name, category, status]) => ({ name, category, status, allocation: seedAllocation(name, category), restrictions: seedRestrictions(name, category), createdAt: ts, updatedAt: ts, updatedBy: 'Admin', days: '1234567', period: '', loadFactorFrom: 0, loadFactorTo: 100, used: false }))

/** Ids continue from the prototype's 101…120. */
const templates = () => {
  const t = table<OfferTemplate>(ENTITY, () => [])
  if (!t.rows.length && !db.kv['offer-templates-seeded']) {
    t.rows = seedTemplates().map((x, i) => ({ ...x, id: 101 + i }))
    t.nextId = 101 + t.rows.length
    db.kv['offer-templates-seeded'] = { done: true }
    persist()
  }
  return t
}

/** The template table, for handlers that apply templates to schedules and flights. */
export const offerTemplateTable = () => templates()

// Seed eagerly so the generic CRUD handlers never initialise this table themselves.
templates()

const activeCabins = () => new Set(db.cabins.filter((c) => c.status === 'active').map((c) => c.code))
const activeRbds = () => new Set(rbdTable().rows.filter((r) => r.status === 'active').map((r) => r.code))
const bad = (errors: FieldErrors, status = 400) => HttpResponse.json<ApiErrorBody>({ message: 'Validation failed', errors }, { status })
const notFound = () => HttpResponse.json<ApiErrorBody>({ message: 'Offer template not found' }, { status: 404 })
const find = (id: unknown) => templates().rows.find((t) => t.id === Number(id))
/** e.g. "J12 [Business 12: J D] · Y150 [Flex 82: B H | Saver 68: K L T]" */
const summary = (a: Allocation) =>
  a.cabins.length
    ? a.cabins
        .map((c) => {
          const gs = groupsOf(a, c.cabinCode).map((g) => `${g.name || g.key} ${groupOffer(a, g)}: ${a.rbds.filter((r) => r.groupKey === g.key).map((r) => r.rbdCode).join(' ') || '—'}`)
          return `${c.cabinCode}${c.capacity}${gs.length ? ` [${gs.join(' | ')}]` : ''}`
        })
        .join(' · ')
    : 'empty'

function validateRestrictions(r: Restrictions): FieldErrors {
  const e: FieldErrors = {}
  const seen = new Set<string>()
  r.aircraftTypes.forEach((a, i) => {
    if (!MODELS.has(a.aircraftCode)) e[`aircraftTypes.${i}`] = `${a.aircraftCode} isn’t an IATA aircraft type`
    else if (seen.has(a.aircraftCode)) e[`aircraftTypes.${i}`] = `${a.aircraftCode} is listed twice`
    seen.add(a.aircraftCode)
  })
  const seenCp = new Set<string>()
  r.cityPairs.forEach((c, i) => {
    const key = `${c.origin}-${c.connection ?? ''}-${c.destination}`
    const codes = [c.origin, c.destination, ...(c.connection ? [c.connection] : [])]
    const unknown = codes.filter((x) => !db.airports.some((a) => a.iataCode === x))
    if (unknown.length) e[`cityPairs.${i}`] = `Unknown airport: ${unknown.join(', ')}`
    else if (c.origin === c.destination || c.connection === c.origin || c.connection === c.destination) e[`cityPairs.${i}`] = 'Airports must all differ'
    else if (seenCp.has(key)) e[`cityPairs.${i}`] = 'City pair listed twice'
    seenCp.add(key)
  })
  r.flightNumbers.forEach((f, i) => {
    if (!/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(f)) e[`flightNumbers.${i}`] = `${f} isn’t a valid flight number`
    else if (r.flightNumbers.indexOf(f) !== i) e[`flightNumbers.${i}`] = `${f} is listed twice`
  })
  r.partners.forEach((p, i) => {
    if (!/^[A-Z0-9]{2}$/.test(p.airlineCode)) e[`partners.${i}`] = 'Airline code must be 2 characters'
    else if (r.partners.findIndex((x) => x.airlineCode === p.airlineCode) !== i) e[`partners.${i}`] = `${p.airlineCode} is listed twice`
  })
  r.codeshareTypes.forEach((c, i) => {
    if (!(CODESHARE_TYPES as readonly string[]).includes(c.type)) e[`codeshareTypes.${i}`] = 'Unknown codeshare type'
  })
  return e
}

export const offerTemplateHandlers = [
  // Replaces the generic PUT: only name/category/status are editable here, allocation and
  // restrictions have their own endpoints and must not be reset.
  http.put(apiPath('/offer-templates/:id'), async ({ params, request }) => {
      const t = find(params.id)
      if (!t) return notFound()
      const i = (await request.json()) as OfferTemplateInput
      const name = (i.name ?? '').trim()
      const errors: FieldErrors = {}
      if (!name) errors.name = 'Name is required'
      else if (templates().rows.some((o) => o.id !== t.id && o.name.toLowerCase() === name.toLowerCase())) errors.name = `A template named “${name}” already exists`
      if (Object.keys(errors).length) return bad(errors, errors.name?.includes('exists') ? 409 : 400)
      const changes = [t.name !== name && `Name: ${t.name} → ${name}`, t.category !== i.category && `Category: ${t.category || '—'} → ${i.category || '—'}`, t.status !== i.status && `Status: ${t.status} → ${i.status}`].filter(Boolean)
      Object.assign(t, { name, category: (i.category ?? '').trim(), status: i.status, updatedAt: new Date().toISOString(), updatedBy: MOCK_USER })
      logActivity(ENTITY, String(t.id), `${t.id} ${t.name}`, 'update', changes.join('; ') || 'No changes')
      persist()
      return HttpResponse.json(t)
    }),

  http.put(apiPath('/offer-templates/:id/allocation'), async ({ params, request }) => {
    const t = find(params.id)
    if (!t) return notFound()
    const allocation = (await request.json()) as Allocation
    const errors = validateAllocation(allocation, activeCabins(), activeRbds())
    if (Object.keys(errors).length) return bad(errors)
    if (JSON.stringify(allocation) === JSON.stringify(t.allocation)) return HttpResponse.json(t)
    const before = summary(t.allocation)
    Object.assign(t, { allocation, updatedAt: new Date().toISOString(), updatedBy: MOCK_USER })
    // Push the change to every active schedule using this template (one job per schedule).
    const users = scheduleTable().rows.filter((s) => s.offerTemplateId === t.id && s.status === 'active')
    users.forEach((s) => createApplyJob(s))
    logActivity(ENTITY, String(t.id), `${t.id} ${t.name}`, 'update', `Settings: ${before} → ${summary(allocation)}${users.length ? `. Re-applying to ${users.length} schedule(s)` : ''}`)
    persist()
    return HttpResponse.json(t)
  }),

  http.put(apiPath('/offer-templates/:id/restrictions'), async ({ params, request }) => {
    const t = find(params.id)
    if (!t) return notFound()
    const raw = (await request.json()) as Restrictions
    const restrictions: Restrictions = {
      aircraftTypes: raw.aircraftTypes ?? [],
      cityPairs: (raw.cityPairs ?? []).map((c) => ({ ...c, connection: c.connection || null })),
      flightNumbers: (raw.flightNumbers ?? []).map((f) => f.replace(/\s/g, '').toUpperCase()),
      partners: (raw.partners ?? []).map((p) => ({ ...p, airlineCode: p.airlineCode.toUpperCase() })),
      codeshareTypes: raw.codeshareTypes ?? [],
    }
    const errors = validateRestrictions(restrictions)
    if (Object.keys(errors).length) return bad(errors)
    const count = (r: Restrictions) => `${r.aircraftTypes.length} aircraft, ${r.cityPairs.length} city pairs, ${r.flightNumbers.length} flights, ${r.partners.length} partners`
    const before = count(t.restrictions)
    Object.assign(t, { restrictions, updatedAt: new Date().toISOString(), updatedBy: MOCK_USER })
    logActivity(ENTITY, String(t.id), `${t.id} ${t.name}`, 'update', `Restrictions: ${before} → ${count(restrictions)}`)
    persist()
    return HttpResponse.json(t)
  }),

  http.post(apiPath('/offer-templates/:id/duplicate'), ({ params }) => {
    const tb = templates()
    const t = find(params.id)
    if (!t) return notFound()
    let name = `${t.name} (copy)`
    for (let n = 2; tb.rows.some((x) => x.name.toLowerCase() === name.toLowerCase()); n++) name = `${t.name} (copy ${n})`
    const now = new Date().toISOString()
    const copy: OfferTemplate = { ...structuredClone(t), id: tb.nextId++, name, status: 'inactive', createdAt: now, updatedAt: now, updatedBy: MOCK_USER }
    tb.rows.unshift(copy)
    logActivity(ENTITY, String(copy.id), `${copy.id} ${copy.name}`, 'create', `Duplicated from ${t.id} ${t.name} (created inactive)`)
    persist()
    return HttpResponse.json(copy, { status: 201 })
  }),

  http.get(apiPath('/offer-templates/:id/applicability'), ({ params, request }) => {
    const t = find(params.id)
    if (!t) return notFound()
    const q = new URL(request.url).searchParams
    return HttpResponse.json(checkApplicability(t.restrictions, { aircraftCode: q.get('aircraftCode') ?? '', route: (q.get('route') ?? '').split('-').filter(Boolean), flightNumber: q.get('flightNumber') ?? '' }))
  }),

  ...createCrudHandlers<OfferTemplate, OfferTemplateInput>({
    path: '/offer-templates',
    entityType: ENTITY,
    seed: () => templates().rows,
    label: (t) => `${t.id} ${t.name}`,
    // New templates start empty; allocation/restrictions are edited on their own screens.
    normalize: (i) => ({ name: (i.name ?? '').trim(), category: (i.category ?? '').trim(), status: i.status, allocation: emptyAllocation(), restrictions: emptyRestrictions() }) as unknown as OfferTemplateInput,
    validate: (i, others) => {
      const e: FieldErrors = {}
      if (!i.name) e.name = 'Name is required'
      else if (others.some((o) => o.name.toLowerCase() === i.name.toLowerCase())) e.name = `A template named “${i.name}” already exists`
      if (i.status !== 'active' && i.status !== 'inactive') e.status = 'Status is required'
      return e
    },
    conflictFields: ['name'],
    filter: (t, q) => matchesSearch(q, String(t.id), t.name, t.category) && matchesParam(q, 'status', t.status) && (!q.get('aircraftCode') || t.restrictions.aircraftTypes.some((a) => a.aircraftCode === q.get('aircraftCode') && a.status === 'authorized')),
    sort: (a, b) => a.id - b.id,
    statusLabel: (s) => (s === 'active' ? 'Active' : 'Deactivated'),
    describeCreate: () => 'Created (empty settings and restrictions)',
  }),
]
