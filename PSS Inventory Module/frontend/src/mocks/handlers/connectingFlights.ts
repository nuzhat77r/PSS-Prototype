import { http, HttpResponse } from 'msw'
import type { ConnectingFlight, ConnectingFlightInput, ConnectionKind, ConnectionPreview, FlightSchedule, Weekday } from '@/api/types'
import { addDays, daysText, toMinutes, weekdayOf } from '@/utils/schedule'
import { db, table } from '../db'
import { createCrudHandlers, diff, matchesParam, matchesSearch, type FieldErrors } from './crud'
import { dcsTable } from './dcsAirports'
import { scheduleTable } from './flightSchedules'
import { apiPath } from './util'

const ENTITY = 'connecting-flight'
const DEFAULT_MCT = { min: 45, max: 1440 }
const ts = '2026-03-05T09:00:00Z'

type Derived = NonNullable<ConnectionPreview['derived']>

/** The active schedule operating `flightNumber` on `date`, if any. */
const scheduleOn = (flightNumber: string, date: string) =>
  scheduleTable().rows.find((s) => s.flightNumber === flightNumber && s.status === 'active' && date >= s.startDate && date <= s.endDate && s.operatingDays.includes(weekdayOf(date)))

const country = (code: string) => db.airports.find((a) => a.iataCode === code)?.countryCode
const isDomestic = (a: string, b: string) => !!country(a) && country(a) === country(b)

/** Timing and MCT of first → second using their schedules' times (per-date retimes aren't considered). */
function timing(first: FlightSchedule, second: FlightSchedule) {
  const lastLeg = first.legs[first.legs.length - 1]
  const firstDep = toMinutes(first.legs[0].departureTime)
  // Arrival relative to the first flight's departure day, across all its legs.
  let t = firstDep
  let arrival = 0
  for (const l of first.legs) {
    let dep = Math.floor(t / 1440) * 1440 + toMinutes(l.departureTime)
    if (dep < t) dep += 1440
    arrival = Math.floor(dep / 1440) * 1440 + toMinutes(l.arrivalTime) + l.arrivalDayOffset * 1440
    t = arrival
  }
  let secondDep = Math.floor(arrival / 1440) * 1440 + toMinutes(second.legs[0].departureTime)
  if (secondDep < arrival) secondDep += 1440
  const dayOffset = Math.floor(secondDep / 1440) // days after the first flight's departure day
  const inbound = isDomestic(lastLeg.origin, lastLeg.destination) ? 'dom' : 'intl'
  const outbound = isDomestic(second.legs[0].origin, second.legs[0].destination) ? 'Dom' : 'Intl'
  const kind = (inbound + outbound) as ConnectionKind
  const hub = lastLeg.destination
  const mct = dcsTable().rows.find((d) => d.airportCode === hub && d.status === 'active')?.connectionTimes[kind] ?? DEFAULT_MCT
  return { transit: secondDep - arrival, dayOffset, kind, mct, hub }
}

/** Validates a connection and derives its read-only fields. `others` excludes the record being edited. */
function evaluate(i: ConnectingFlightInput, others: ConnectingFlight[]): { errors: FieldErrors; derived: Derived | null } {
  const e: FieldErrors = {}
  const days = [...new Set(i.operatingDays ?? [])].sort() as Weekday[]
  if (!i.firstFlightNumber) e.firstFlightNumber = 'Select the arriving flight'
  if (!i.secondFlightNumber) e.secondFlightNumber = 'Select the departing flight'
  if (i.firstFlightNumber && i.firstFlightNumber === i.secondFlightNumber) e.secondFlightNumber = 'Choose a different flight'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.validFrom ?? '')) e.validFrom = 'Start date is required'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.validTo ?? '')) e.validTo = 'End date is required'
  else if (!e.validFrom && i.validTo < i.validFrom) e.validTo = 'End must be on or after start'
  if (!days.length) e.operatingDays = 'Select at least one day'
  if (!(Number.isInteger(i.firstSegmentFarePct) && i.firstSegmentFarePct >= 0 && i.firstSegmentFarePct <= 100)) e.firstSegmentFarePct = 'Enter a whole percentage 0–100 (segment 2 gets the rest)'
  if (Object.keys(e).length) return { errors: e, derived: null }

  // Every selected date needs the first flight, and the second flight on the connection day.
  const dates: string[] = []
  for (let d = i.validFrom; d <= i.validTo; d = addDays(d, 1)) if (days.includes(weekdayOf(d))) dates.push(d)
  if (!dates.length) return { errors: { operatingDays: 'None of the selected days fall within the validity dates' }, derived: null }
  const firstSample = scheduleOn(i.firstFlightNumber, dates[0])
  const firstAny = firstSample ?? scheduleTable().rows.find((s) => s.flightNumber === i.firstFlightNumber && s.status === 'active')
  const secondAny = scheduleTable().rows.find((s) => s.flightNumber === i.secondFlightNumber && s.status === 'active')
  if (!firstAny) return { errors: { firstFlightNumber: `${i.firstFlightNumber} has no active schedule` }, derived: null }
  if (!secondAny) return { errors: { secondFlightNumber: `${i.secondFlightNumber} has no active schedule` }, derived: null }
  const hub = firstAny.legs[firstAny.legs.length - 1].destination
  if (secondAny.legs[0].origin !== hub) return { errors: { secondFlightNumber: `${i.secondFlightNumber} departs ${secondAny.legs[0].origin}, but ${i.firstFlightNumber} arrives at ${hub}` }, derived: null }
  const origin = firstAny.legs[0].origin
  const destination = secondAny.legs[secondAny.legs.length - 1].destination
  if (origin === destination) return { errors: { secondFlightNumber: `The connection would return to ${origin}` }, derived: null }

  const tm = timing(firstAny, secondAny)
  const missingFirst = dates.filter((d) => !scheduleOn(i.firstFlightNumber, d))
  const missingSecond = dates.filter((d) => !scheduleOn(i.secondFlightNumber, addDays(d, tm.dayOffset)))
  if (missingFirst.length) e.operatingDays = `${i.firstFlightNumber} doesn’t operate on ${missingFirst.length} of the ${dates.length} dates (first: ${missingFirst[0]})`
  else if (missingSecond.length) e.operatingDays = `${i.secondFlightNumber} doesn’t operate on ${missingSecond.length} of the connection dates (first: ${addDays(missingSecond[0], tm.dayOffset)})`
  if (tm.transit < tm.mct.min) e.secondFlightNumber = `Only ${tm.transit} min at ${hub}; minimum connection time is ${tm.mct.min} min`
  else if (tm.transit > tm.mct.max) e.secondFlightNumber = `${tm.transit} min at ${hub} exceeds the ${tm.mct.max} min maximum`

  const clash = others.find((o) => o.firstFlightNumber === i.firstFlightNumber && o.secondFlightNumber === i.secondFlightNumber && o.validFrom <= i.validTo && i.validFrom <= o.validTo && o.operatingDays.some((d) => days.includes(d)))
  if (clash && !e.firstFlightNumber) e.firstFlightNumber = `${i.firstFlightNumber} → ${i.secondFlightNumber} already exists for ${clash.validFrom} – ${clash.validTo} (${daysText(clash.operatingDays)})`

  return {
    errors: e,
    derived: { origin, hub, destination, transitMinutes: tm.transit, overnight: tm.dayOffset > 0, connectionKind: tm.kind, minConnectionMinutes: tm.mct.min, maxConnectionMinutes: tm.mct.max, connectionCount: dates.length - missingFirst.length },
  }
}

/** Seed: pairs of seeded schedules that genuinely connect (same-day, within 4 h, not back to origin). */
function seedConnections(): Omit<ConnectingFlight, 'id'>[] {
  const out: Omit<ConnectingFlight, 'id'>[] = []
  const rows = scheduleTable().rows.filter((s) => s.status === 'active')
  for (const a of rows) {
    for (const b of rows) {
      if (out.length >= 10 || a.id === b.id) continue
      if (a.legs[a.legs.length - 1].destination !== b.legs[0].origin || a.legs[0].origin === b.legs[b.legs.length - 1].destination) continue
      const from = a.startDate > b.startDate ? a.startDate : b.startDate
      const to = a.endDate < b.endDate ? a.endDate : b.endDate
      const days = a.operatingDays.filter((d) => b.operatingDays.includes(d))
      if (from > to || !days.length) continue
      const input: ConnectingFlightInput = { firstFlightNumber: a.flightNumber, secondFlightNumber: b.flightNumber, validFrom: from, validTo: to, operatingDays: days, firstSegmentFarePct: 50, published: out.length % 3 !== 2 }
      const r = evaluate(input, out as ConnectingFlight[])
      if (Object.keys(r.errors).length || !r.derived || r.derived.transitMinutes > 240) continue
      out.push({ ...input, ...r.derived, createdAt: ts, updatedAt: ts, updatedBy: 'Admin' })
    }
  }
  return out
}

const routeLabel = (c: Pick<ConnectingFlight, 'firstFlightNumber' | 'secondFlightNumber'>) => `${c.firstFlightNumber} → ${c.secondFlightNumber}`

export const connectingFlightHandlers = [
  // Dry run for the form's live preview; never saves.
  http.post(apiPath('/connecting-flights/preview'), async ({ request }) => {
    const body = (await request.json()) as ConnectingFlightInput & { id?: number }
    const t = table<ConnectingFlight>(ENTITY, seedConnections)
    const r = evaluate(body, t.rows.filter((c) => c.id !== body.id))
    return HttpResponse.json<ConnectionPreview>(r)
  }),

  ...createCrudHandlers<ConnectingFlight, ConnectingFlightInput>({
    path: '/connecting-flights',
    entityType: ENTITY,
    seed: seedConnections,
    label: routeLabel,
    // Derived fields (route, transit, MCT, count) are stored with the row and recomputed on every save.
    normalize: (i) => {
      const input = {
        firstFlightNumber: (i.firstFlightNumber ?? '').toUpperCase(),
        secondFlightNumber: (i.secondFlightNumber ?? '').toUpperCase(),
        validFrom: i.validFrom,
        validTo: i.validTo,
        operatingDays: [...new Set(i.operatingDays ?? [])].sort(),
        firstSegmentFarePct: i.firstSegmentFarePct,
        published: !!i.published,
      } as ConnectingFlightInput
      return { ...input, ...(evaluate(input, []).derived ?? {}) } as ConnectingFlightInput
    },
    validate: (i, others) => evaluate(i, others).errors,
    conflictFields: [],
    filter: (c, q) =>
      matchesSearch(q, c.firstFlightNumber, c.secondFlightNumber, c.origin, c.hub, c.destination) &&
      matchesParam(q, 'origin', c.origin) &&
      matchesParam(q, 'hub', c.hub) &&
      matchesParam(q, 'destination', c.destination) &&
      (!q.get('published') || String(c.published) === q.get('published')) &&
      (!q.get('from') || c.validTo >= q.get('from')!) &&
      (!q.get('to') || c.validFrom <= q.get('to')!),
    sort: (a, b) => a.origin.localeCompare(b.origin) || a.destination.localeCompare(b.destination) || a.firstFlightNumber.localeCompare(b.firstFlightNumber),
    describeCreate: (c) => `${c.origin}-${c.hub}-${c.destination}, ${c.transitMinutes} min at ${c.hub}, fare split ${c.firstSegmentFarePct}/${100 - c.firstSegmentFarePct}`,
    describeUpdate: (b, a) =>
      diff(b, a, [
        { key: 'validFrom', label: 'From' },
        { key: 'validTo', label: 'To' },
        { key: 'operatingDays', label: 'Days', fmt: (v) => daysText(v as Weekday[]) },
        { key: 'firstSegmentFarePct', label: 'Fare split', fmt: (v) => `${v}/${100 - Number(v)}` },
        { key: 'published', label: 'Published', fmt: (v) => (v ? 'Yes' : 'No') },
      ]),
  }),
]
