import { http, HttpResponse } from 'msw'
import type { ApiErrorBody, SeatMap, SeatMapInput } from '@/api/types'
import { mapTotals, pruneDeck, validateSeatMap } from '@/utils/seatMap'
import { db, logActivity, MOCK_USER, persist, table } from '../db'
import { AIRCRAFT_MODELS } from '../seed/aircraftModels'
import { SEAT_MAP_SEED } from '../seed/seatMaps'
import { aircraftTable } from './aircraftConfigs'
import { createCrudHandlers, diff, matchesSearch } from './crud'
import { apiPath } from './util'

const ENTITY = 'seat-map'
const ts = '2026-01-25T09:00:00Z'
const MODELS = new Set(AIRCRAFT_MODELS.map((m) => m.code))

/** Stored rows carry the derived totals; recomputed on every save. */
const withTotals = <T extends SeatMapInput>(i: T) => {
  const { seatsByCabin, sellableSeats } = mapTotals(i.decks)
  return { ...i, seatsByCabin, sellableSeats }
}
const seed = () => SEAT_MAP_SEED.map((s) => ({ ...withTotals(s), createdAt: ts, updatedAt: ts, updatedBy: 'Admin' }))
/** The seat-map table, for seat pricing. */
export const seatMapTable = () => table<SeatMap>(ENTITY, seed)

const context = (others: SeatMap[]) => ({
  activeCabins: new Set(db.cabins.filter((c) => c.status === 'active').map((c) => c.code)),
  aircraftModels: MODELS,
  aircraft: aircraftTable().rows,
  others,
})

const cabinsText = (m: Pick<SeatMap, 'seatsByCabin'>) => Object.entries(m.seatsByCabin).map(([c, n]) => `${c}${n}`).join(' ') || 'no seats'

export const seatMapHandlers = [
  // The seat map a tail flies, for booking/DCS consumers.
  http.get(apiPath('/seat-maps/by-registration/:reg'), ({ params }) => {
    const m = seatMapTable().rows.find((s) => s.registrations.includes(String(params.reg).toUpperCase()))
    return m ? HttpResponse.json(m) : HttpResponse.json<ApiErrorBody>({ message: `No seat map is assigned to ${params.reg}` }, { status: 404 })
  }),

  // Copy the layout under a new name, with no tails assigned.
  http.post(apiPath('/seat-maps/:id/duplicate'), ({ params }) => {
    const t = seatMapTable()
    const src = t.rows.find((s) => s.id === Number(params.id))
    if (!src) return HttpResponse.json<ApiErrorBody>({ message: 'Record not found' }, { status: 404 })
    const names = new Set(t.rows.map((s) => s.name.toLowerCase()))
    let name = `${src.name} (copy)`.slice(0, 60)
    for (let n = 2; names.has(name.toLowerCase()); n++) name = `${src.name} (copy ${n})`.slice(0, 60)
    const now = new Date().toISOString()
    const copy: SeatMap = { ...structuredClone(src), id: t.nextId++, name, registrations: [], createdAt: now, updatedAt: now, updatedBy: MOCK_USER }
    t.rows.unshift(copy)
    logActivity(ENTITY, String(copy.id), copy.name, 'create', `Duplicated from “${src.name}” (${cabinsText(copy)})`)
    persist()
    return HttpResponse.json(copy, { status: 201 })
  }),

  ...createCrudHandlers<SeatMap, SeatMapInput>({
    path: '/seat-maps',
    entityType: ENTITY,
    seed,
    label: (m) => m.name,
    // Drop references to seats/rows that no longer exist, then derive the totals.
    normalize: (i) =>
      withTotals({
        name: (i.name ?? '').trim(),
        aircraftCode: (i.aircraftCode ?? '').trim().toUpperCase(),
        hasRow13: i.hasRow13 !== false,
        decks: (i.decks ?? []).map((d) => pruneDeck(d).deck),
        registrations: [...new Set((i.registrations ?? []).map((r) => r.trim().toUpperCase()))].sort(),
      }) as unknown as SeatMapInput,
    validate: (i, others) => validateSeatMap(i, context(others)),
    conflictFields: ['name'],
    beforeDelete: (m) => (m.registrations.length ? `“${m.name}” is assigned to ${m.registrations.join(', ')}; unassign the tails first` : null),
    filter: (m, q) => {
      const assigned = q.get('assigned')
      const reg = q.get('registration')?.toUpperCase()
      return (
        matchesSearch(q, m.name, m.aircraftCode, ...m.registrations) &&
        (!q.get('aircraftCode') || m.aircraftCode === q.get('aircraftCode')) &&
        (!reg || m.registrations.includes(reg)) &&
        (!assigned || String(m.registrations.length > 0) === assigned)
      )
    },
    sort: (a, b) => a.aircraftCode.localeCompare(b.aircraftCode) || a.name.localeCompare(b.name),
    describeCreate: (m) => `${m.aircraftCode}, ${cabinsText(m)}, ${m.decks.length} deck${m.decks.length > 1 ? 's' : ''}`,
    describeUpdate: (b, a) =>
      diff(b, a, [
        { key: 'name', label: 'Name' },
        { key: 'aircraftCode', label: 'Model' },
        { key: 'hasRow13', label: 'Row 13', fmt: (v) => (v ? 'numbered' : 'skipped') },
        { key: 'registrations', label: 'Tails', fmt: (v) => (v as string[]).join(', ') || 'none' },
        { key: 'seatsByCabin', label: 'Seats', fmt: (v) => cabinsText({ seatsByCabin: v as SeatMap['seatsByCabin'] }) },
        { key: 'sellableSeats', label: 'Sellable' },
        { key: 'decks', label: 'Layout', fmt: (v) => { const d = v as SeatMap['decks']; return `${d.length} deck(s), ${d.reduce((n, x) => n + x.zones.length, 0)} zones, ${d.reduce((n, x) => n + x.exitRows.length, 0)} exit rows` } },
      ]),
  }),
]
