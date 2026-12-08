import { http, HttpResponse } from 'msw'
import type { FlightSchedule, PublishTimetableInput, Timetable, TimetableEntry, TimetablePublication, TimetableRoute } from '@/api/types'
import { addDays } from '@/utils/schedule'
import { db, logActivity, MOCK_USER, persist, table } from '../db'
import type { FieldErrors } from './crud'
import { scheduleTable } from './flightSchedules'
import { apiPath, todayIso } from './util'

const ENTITY = 'timetable'
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const publications = () => table<TimetablePublication>('timetable-publication', () => [])
const latest = () => publications().rows.at(-1) ?? null

const airport = (code: string) => db.airports.find((a) => a.iataCode === code)
const invalid = (errors: FieldErrors) => HttpResponse.json({ message: 'Validation failed', errors }, { status: 400 })

/** The timetable over [from, to]: active, published schedules, one route per leg and per multi-leg O&D. */
function build(from: string, to: string) {
  const active = scheduleTable().rows.filter((s) => s.status === 'active' && s.startDate <= to && s.endDate >= from)
  const routes = new Map<string, TimetableRoute>()
  const add = (s: FlightSchedule, i: number, j: number) => {
    const first = s.legs[i]
    const last = s.legs[j]
    const key = `${first.origin}-${last.destination}`
    let route = routes.get(key)
    if (!route) {
      const a = airport(first.origin)
      const b = airport(last.destination)
      route = { origin: first.origin, destination: last.destination, originCity: a?.city ?? first.origin, destinationCity: b?.city ?? last.destination, domestic: !!a && a.countryCode === b?.countryCode, entries: [] }
      routes.set(key, route)
    }
    // Days from this route's departure to its arrival: each leg's own offset plus any overnight wait at a stop.
    let offset = 0
    for (let k = i; k <= j; k++) {
      if (k > i && s.legs[k].departureTime < s.legs[k - 1].arrivalTime) offset += 1
      offset += s.legs[k].arrivalDayOffset
    }
    const entry: TimetableEntry = {
      scheduleId: s.id,
      flightNumber: s.flightNumber,
      operatedBy: s.flightNumber.slice(0, 2),
      via: s.legs.slice(i, j).map((l) => l.destination),
      departureTime: first.departureTime,
      // A next-day departure of the first leg (later legs' days aren't worked out here).
      ...(i === 0 && s.legs[0].departureDayOffset ? { departureDayOffset: s.legs[0].departureDayOffset } : {}),
      arrivalTime: last.arrivalTime,
      arrivalDayOffset: offset,
      departureTerminal: first.departureTerminal,
      arrivalTerminal: last.arrivalTerminal,
      aircraftType: s.aircraftType,
      startDate: s.startDate > from ? s.startDate : from,
      endDate: s.endDate < to ? s.endDate : to,
      operatingDays: s.operatingDays,
    }
    route.entries.push(entry)
  }
  for (const s of active) {
    if (!s.published) continue
    for (let i = 0; i < s.legs.length; i++) for (let j = i; j < s.legs.length; j++) if (s.legs[i].origin !== s.legs[j].destination) add(s, i, j)
  }
  const list = [...routes.values()]
  for (const r of list) r.entries.sort((a, b) => a.departureTime.localeCompare(b.departureTime) || a.startDate.localeCompare(b.startDate) || a.flightNumber.localeCompare(b.flightNumber))
  list.sort((a, b) => Number(b.domestic) - Number(a.domestic) || a.originCity.localeCompare(b.originCity) || a.destinationCity.localeCompare(b.destinationCity))
  return { routes: list, unpublishedSchedules: active.filter((s) => !s.published).length }
}

/** djb2 over the timetable content; identical timetables hash identically. */
function fingerprint(routes: TimetableRoute[]) {
  const s = JSON.stringify(routes.map((r) => [r.origin, r.destination, r.entries.map((e) => [e.flightNumber, e.via, e.departureTime, e.arrivalTime, e.arrivalDayOffset, e.departureTerminal, e.arrivalTerminal, e.aircraftType, e.startDate, e.endDate, e.operatingDays])]))
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(16).padStart(8, '0')
}

export const timetableHandlers = [
  // Defaults to the next 90 days.
  http.get(apiPath('/timetable'), ({ request }) => {
    const q = new URL(request.url).searchParams
    const from = q.get('from') || todayIso()
    const to = q.get('to') || addDays(from, 90)
    if (!DATE_RE.test(from)) return invalid({ from: 'Enter a valid start date' })
    if (!DATE_RE.test(to) || to < from) return invalid({ to: 'End date must be on or after the start date' })
    const { routes, unpublishedSchedules } = build(from, to)
    const type = q.get('type')
    const origin = q.get('origin')
    const destination = q.get('destination')
    const pub = latest()
    return HttpResponse.json<Timetable>({
      routes: routes.filter((r) => (!type || r.domestic === (type === 'domestic')) && (!origin || r.origin === origin) && (!destination || r.destination === destination)),
      unpublishedSchedules,
      latestPublication: pub,
      changedSincePublication: !!pub && fingerprint(build(pub.from, pub.to).routes) !== pub.fingerprint,
    })
  }),

  http.get(apiPath('/timetable/publications'), () => HttpResponse.json([...publications().rows].reverse())),

  http.post(apiPath('/timetable/publications'), async ({ request }) => {
    const i = (await request.json()) as PublishTimetableInput
    const e: FieldErrors = {}
    if (!DATE_RE.test(i.from ?? '')) e.from = 'Start date is required'
    if (!DATE_RE.test(i.to ?? '')) e.to = 'End date is required'
    else if (!e.from && i.to < i.from) e.to = 'End date must be on or after the start date'
    if ((i.note ?? '').length > 200) e.note = 'Keep the note under 200 characters'
    if (Object.keys(e).length) return invalid(e)
    const { routes } = build(i.from, i.to)
    if (!routes.length) return invalid({ from: 'No published schedules operate in this period' })
    const fp = fingerprint(routes)
    const prev = latest()
    if (prev && prev.fingerprint === fp && prev.from === i.from && prev.to === i.to) return HttpResponse.json({ message: `Version ${prev.id} already publishes this exact timetable` }, { status: 409 })
    const t = publications()
    const pub: TimetablePublication = {
      id: t.nextId++,
      from: i.from,
      to: i.to,
      note: (i.note ?? '').trim(),
      routeCount: routes.length,
      entryCount: routes.reduce((n, r) => n + r.entries.length, 0),
      fingerprint: fp,
      publishedAt: new Date().toISOString(),
      publishedBy: MOCK_USER,
    }
    t.rows.push(pub)
    logActivity(ENTITY, String(pub.id), `Timetable v${pub.id}`, 'create', `Published ${pub.from} – ${pub.to}: ${pub.routeCount} routes, ${pub.entryCount} flights${pub.note ? `. ${pub.note}` : ''}`)
    persist()
    return HttpResponse.json(pub, { status: 201 })
  }),
]
