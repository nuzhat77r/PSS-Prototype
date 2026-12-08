import { http, HttpResponse } from 'msw'
import type {
  ApiErrorBody,
  ConnectionKind,
  FlightSchedule,
  FlightScheduleInput,
  ScheduleExtend,
  ScheduleFlag,
  ScheduleFlagChange,
  ScheduleSplit,
  Weekday,
} from '@/api/types'
import { addDays, countFlights, daysText, routeOf, TIME_RE, toMinutes, weekdayOf } from '@/utils/schedule'
import { db, logActivity, MOCK_USER, persist, table } from '../db'
import { SCHEDULE_SEED } from '../seed/flightSchedules'
import { checkApplicability } from '@/utils/allocation'
import { aircraftTable } from './aircraftConfigs'
import { createApplyJob, ensureSeedJobs } from './jobs'
import { offerTemplateTable } from './offerTemplates'
import { createCrudHandlers, diff, type FieldErrors } from './crud'
import { apiPath } from './util'

const ENTITY = 'flight-schedule'
const ts = '2026-03-01T09:00:00Z'
const FLIGHT_NO_RE = /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/
const KINDS: ConnectionKind[] = ['domDom', 'intlDom', 'domIntl', 'intlIntl']

const defaults = (): Omit<FlightScheduleInput, 'flightNumber' | 'aircraftRegistration' | 'startDate' | 'endDate' | 'operatingDays' | 'legs' | 'status' | 'salesOpen' | 'webCheckin' | 'published'> => ({
  excessBaggage: { weightPerAircraftKg: null, maxPiecesPerCoupon: null, weightPerCouponKg: null },
  connectionTimeOverrides: { domDom: null, intlDom: null, domIntl: null, intlIntl: null },
  trafficRestriction: 'NONE',
  offerTemplateId: null,
  offerOptions: { overwriteManualChanges: false, limitToAircraftCapacity: true },
  ssrLimits: [],
  aircraftChangeRules: { replacePassengerConstraints: true, replaceSsrSet: true, allowOverbooking: false, replaceSeatMapRules: true, notifyPassengersOnTimeChange: true },
  comment: { language: 'English', general: '', gdsPublication: '', gdsBooking: '', displayOn: { backOffice: true, frontOffice: false, extranet: false, ticket: false, dcs: false } },
})

const aircraftTypeOf = (reg: string) => aircraftTable().rows.find((a) => a.registration === reg)?.aircraftType ?? ''
const derive = <T extends FlightScheduleInput>(i: T) => ({ ...i, aircraftType: aircraftTypeOf(i.aircraftRegistration), flightCount: countFlights(i.startDate, i.endDate, i.operatingDays) })

// Generic templates from the Offer Templates seed: 102 "CGP-Domestic BOEING" (737-800), 107 "CGP 2024" (ATR).
const SEED_TEMPLATE_BY_AIRCRAFT: Record<string, number> = { '738': 102, ATT: 107 }

const seedSchedules = (): Omit<FlightSchedule, 'id'>[] =>
    SCHEDULE_SEED.map((s) =>
      derive({
        ...defaults(),
        ...(s as unknown as FlightScheduleInput),
        operatingDays: [...s.operatingDays] as Weekday[],
        legs: s.legs.map((l) => ({ ...l })),
        status: s.status as FlightSchedule['status'],
        offerTemplateId: SEED_TEMPLATE_BY_AIRCRAFT[aircraftTable().rows.find((a) => a.registration === s.aircraftRegistration)?.aircraftCode ?? ''] ?? null,
      }),
    ).map((s) => ({ ...s, createdAt: ts, updatedAt: ts, updatedBy: 'Admin' }))

const schedules = () => {
  const t = table<FlightSchedule>(ENTITY, seedSchedules)
  ensureSeedJobs(t.rows)
  return t
}

const label = (s: Pick<FlightSchedule, 'flightNumber' | 'legs'>) => `${s.flightNumber} ${routeOf(s.legs).join('-')}`
const overlaps = (a: { startDate: string; endDate: string; operatingDays: Weekday[] }, b: typeof a) =>
  a.startDate <= b.endDate && b.startDate <= a.endDate && a.operatingDays.some((d) => b.operatingDays.includes(d)) &&
  // The shared days must actually fall inside the shared date window.
  countFlights(a.startDate > b.startDate ? a.startDate : b.startDate, a.endDate < b.endDate ? a.endDate : b.endDate, a.operatingDays.filter((d) => b.operatingDays.includes(d))) > 0

function validate(i: FlightScheduleInput, others: FlightSchedule[]): FieldErrors {
  const e: FieldErrors = {}
  if (!FLIGHT_NO_RE.test(i.flightNumber)) e.flightNumber = 'Flight number must be an airline code + number, e.g. BS101'
  const ac = aircraftTable().rows.find((a) => a.registration === i.aircraftRegistration)
  if (!ac) e.aircraftRegistration = 'Select an aircraft from Aircraft Configuration'
  else if (ac.status !== 'active') e.aircraftRegistration = `${ac.registration} is deactivated`

  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.startDate)) e.startDate = 'Start date is required'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.endDate)) e.endDate = 'End date is required'
  else if (!e.startDate && i.endDate < i.startDate) e.endDate = 'End date must be on or after the start date'
  const days = [...new Set(i.operatingDays)].filter((d) => d >= 1 && d <= 7)
  if (!days.length) e.operatingDays = 'Select at least one operating day'
  else if (!e.startDate && !e.endDate && countFlights(i.startDate, i.endDate, days) === 0) e.operatingDays = 'None of the selected days fall within the validity period'

  if (!e.flightNumber && !e.operatingDays && !e.endDate) {
    const clash = others.find((o) => o.flightNumber === i.flightNumber && overlaps(o, { ...i, operatingDays: days }))
    if (clash) e.flightNumber = `${i.flightNumber} already operates on some of these days (${clash.startDate} → ${clash.endDate}, ${daysText(clash.operatingDays)})`
  }

  // Legs: 1–6, active airports, chained, times in order.
  if (!i.legs.length) e.legs = 'Add at least one leg'
  if (i.legs.length > 6) e.legs = 'A schedule can have at most 6 legs'
  let prevArrival: number | null = null
  i.legs.forEach((l, n) => {
    const k = `legs.${n}`
    for (const [f, code] of [['origin', l.origin], ['destination', l.destination]] as const) {
      const ap = db.airports.find((a) => a.iataCode === code)
      if (!ap) e[`${k}.${f}`] = 'Select an operating airport'
      else if (ap.status !== 'active') e[`${k}.${f}`] = `${code} is deactivated`
    }
    if (l.origin && l.origin === l.destination) e[`${k}.destination`] = 'Arrival must differ from departure'
    if (n > 0 && l.origin !== i.legs[n - 1].destination) e[`${k}.origin`] = `Leg ${n + 1} must depart from ${i.legs[n - 1].destination || 'the previous arrival'}`
    if (!TIME_RE.test(l.departureTime)) e[`${k}.departureTime`] = 'Use HH:mm'
    if (!TIME_RE.test(l.arrivalTime)) e[`${k}.arrivalTime`] = 'Use HH:mm'
    if (!Number.isInteger(l.arrivalDayOffset) || l.arrivalDayOffset < 0 || l.arrivalDayOffset > 2) e[`${k}.arrivalDayOffset`] = '0–2 days'
    // Next-day departure (as the backend): 0 or 1, first leg only.
    const depDay = l.departureDayOffset ?? 0
    if (!Number.isInteger(depDay) || depDay < 0 || depDay > 1) e[`${k}.departureDayOffset`] = 'Departure day: same day (0) or next day (+1)'
    else if (n > 0 && depDay) e[`${k}.departureDayOffset`] = 'Only the first leg can depart the next day; later legs follow the previous arrival'
    const depKey = k + '.departureTime'
    const arrKey = k + '.arrivalTime'
    if (!e[depKey] && !e[arrKey] && !e[`${k}.departureDayOffset`]) {
      // Absolute minutes from the first departure's midnight; a leg that departs "earlier" than the
      // previous arrival is taken to be the next day.
      let dep = toMinutes(l.departureTime) + (prevArrival === null ? depDay * 1440 : Math.floor(prevArrival / 1440) * 1440)
      if (prevArrival !== null && dep < prevArrival) dep += 1440
      const arr = Math.floor(dep / 1440) * 1440 + toMinutes(l.arrivalTime) + l.arrivalDayOffset * 1440
      if (arr <= dep) e[arrKey] = 'Arrival must be after departure (set +1 day for overnight legs)'
      else if (arr - dep > 20 * 60) e[arrKey] = 'Block time over 20 hours; check the times'
      if (prevArrival !== null && dep - prevArrival < 20) e[depKey] = 'Needs at least 20 min ground time after the previous leg'
      prevArrival = arr
    }
  })

  const eb = i.excessBaggage
  for (const [f, v] of Object.entries(eb)) if (v !== null && !(Number.isInteger(v) && v >= 0)) e[`excessBaggage.${f}`] = 'Whole number ≥ 0'
  for (const k of KINDS) {
    const v = i.connectionTimeOverrides[k]
    if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= 2880)) e[`connectionTimeOverrides.${k}`] = '0–2880 min'
  }
  const seenSsr = new Set<string>()
  i.ssrLimits.forEach((s, n) => {
    const k = `ssrLimits.${n}`
    const key = `${s.ssrCode}|${s.cabinCode}`
    if (!s.ssrCode) e[k] = 'Select an SSR code'
    else if (seenSsr.has(key)) e[k] = `${s.ssrCode} is already limited for this cabin`
    else if (!(Number.isInteger(s.maxQuantity) && s.maxQuantity >= 0)) e[k] = 'Max quantity must be a whole number ≥ 0'
    else if (!(Number.isInteger(s.availableUntilMin) && s.availableUntilMin >= 0)) e[k] = 'Availability limit must be whole minutes ≥ 0'
    seenSsr.add(key)
  })
  if (i.comment.general.length > 1000) e['comment.general'] = 'Max 1000 characters'

  // Offer template: active and allowed by its restrictions for this aircraft/route/flight.
  if (i.offerTemplateId) {
    const tpl = offerTemplateTable().rows.find((t) => t.id === i.offerTemplateId)
    if (!tpl) e.offerTemplateId = 'Select an existing offer template'
    else if (tpl.status !== 'active') e.offerTemplateId = 'Template ' + tpl.id + ' is deactivated'
    else if (ac) {
      const res = checkApplicability(tpl.restrictions, { aircraftCode: ac.aircraftCode, route: routeOf(i.legs), flightNumber: i.flightNumber })
      if (!res.applies) e.offerTemplateId = 'Template ' + tpl.id + ' can’t be used here: ' + res.reasons.join('; ')
    }
  }
  return e
}

const FLAG_LABEL: Record<ScheduleFlag, [string, string, string]> = {
  status: ['Flight', 'Active', 'Inactive'],
  salesOpen: ['Sales', 'Open', 'Closed'],
  webCheckin: ['Web check-in', 'On', 'Off'],
  published: ['Publication', 'Published', 'Unpublished'],
}
const flagValue = (s: FlightSchedule, f: ScheduleFlag) => (f === 'status' ? s.status === 'active' : s[f])

const bad = (message: string, errors?: FieldErrors) => HttpResponse.json<ApiErrorBody>({ message, errors }, { status: 400 })
const notFound = () => HttpResponse.json<ApiErrorBody>({ message: 'Schedule not found' }, { status: 404 })
const findSchedule = (id: unknown) => schedules().rows.find((s) => s.id === Number(id))

export const flightScheduleHandlers = [
  // Flag toggles with mandatory remarks (the prototype's confirm-with-remarks flow).
  http.patch(apiPath('/flight-schedules/:id/flags'), async ({ params, request }) => {
    const s = findSchedule(params.id)
    if (!s) return notFound()
    const { flag, value, remarks } = (await request.json()) as ScheduleFlagChange
    if (!(flag in FLAG_LABEL)) return bad('Unknown flag')
    if (!remarks?.trim()) return bad('Validation failed', { remarks: 'Remarks are required for status changes' })
    const [name, on, off] = FLAG_LABEL[flag]
    const before = flagValue(s, flag)
    if (flag === 'status') s.status = value ? 'active' : 'inactive'
    else s[flag] = value
    Object.assign(s, { updatedAt: new Date().toISOString(), updatedBy: MOCK_USER })
    logActivity(ENTITY, String(s.id), label(s), 'status', `${name}: ${before ? on : off} → ${value ? on : off}. Remarks: ${remarks.trim()}`)
    persist()
    return HttpResponse.json(s)
  }),

  http.post(apiPath('/flight-schedules/:id/split'), async ({ params, request }) => {
    const t = schedules()
    const s = findSchedule(params.id)
    if (!s) return notFound()
    const body = (await request.json()) as ScheduleSplit
    const now = new Date().toISOString()
    let original: FlightSchedule, copy: FlightSchedule
    if (body.mode === 'date') {
      if (!(body.splitDate > s.startDate && body.splitDate <= s.endDate)) return bad('Validation failed', { splitDate: `Split date must be after ${s.startDate} and on or before ${s.endDate}` })
      original = derive({ ...s, endDate: addDays(body.splitDate, -1) }) as FlightSchedule
      copy = derive({ ...structuredClone(s), startDate: body.splitDate }) as FlightSchedule
    } else {
      const moved = s.operatingDays.filter((d) => body.days.includes(d))
      const kept = s.operatingDays.filter((d) => !body.days.includes(d))
      if (!moved.length || !kept.length) return bad('Validation failed', { days: 'Move at least one day and keep at least one day on the original schedule' })
      original = derive({ ...s, operatingDays: kept }) as FlightSchedule
      copy = derive({ ...structuredClone(s), operatingDays: moved }) as FlightSchedule
    }
    for (const part of [original, copy]) if (part.flightCount === 0) return bad('Validation failed', { [body.mode === 'date' ? 'splitDate' : 'days']: 'Both parts must contain at least one flight' })
    Object.assign(s, original, { updatedAt: now, updatedBy: MOCK_USER })
    const created = { ...copy, id: t.nextId++, createdAt: now, updatedAt: now, updatedBy: MOCK_USER }
    t.rows.unshift(created)
    const how = body.mode === 'date' ? `at ${body.splitDate}` : `moving ${daysText(created.operatingDays)}`
    logActivity(ENTITY, String(s.id), label(s), 'update', `Split ${how}; this schedule now ${s.startDate} → ${s.endDate}, ${daysText(s.operatingDays)}`)
    logActivity(ENTITY, String(created.id), label(created), 'create', `Created by splitting schedule #${s.id} ${how}`)
    createApplyJob(created)
    persist()
    return HttpResponse.json([s, created])
  }),

  http.post(apiPath('/flight-schedules/:id/extend'), async ({ params, request }) => {
    const s = findSchedule(params.id)
    if (!s) return notFound()
    const body = (await request.json()) as ScheduleExtend
    const errors: FieldErrors = {}
    if (!(body.endDate > s.endDate)) errors.endDate = `New end date must be after ${s.endDate}`
    if (!body.operatingDays?.length) errors.operatingDays = 'Select at least one operating day'
    if (Object.keys(errors).length) return bad('Validation failed', errors)
    const next = { ...s, endDate: body.endDate, operatingDays: [...new Set(body.operatingDays)].sort() as Weekday[] }
    const errs = validate(next, schedules().rows.filter((o) => o.id !== s.id))
    if (Object.keys(errs).length) return HttpResponse.json<ApiErrorBody>({ message: 'Validation failed', errors: errs }, { status: 409 })
    const added = countFlights(addDays(s.endDate, 1), body.endDate, next.operatingDays)
    Object.assign(s, derive(next), { updatedAt: new Date().toISOString(), updatedBy: MOCK_USER })
    logActivity(ENTITY, String(s.id), label(s), 'update', `Extended to ${s.endDate} (${daysText(s.operatingDays)}): +${added} flights`)
    createApplyJob(s)
    persist()
    return HttpResponse.json(s)
  }),

  ...createCrudHandlers<FlightSchedule, FlightScheduleInput>({
    path: '/flight-schedules',
    entityType: ENTITY,
    seed: seedSchedules,
    label,
    normalize: (i) =>
      derive({
        ...defaults(),
        ...i,
        flightNumber: (i.flightNumber ?? '').replace(/\s+/g, '').toUpperCase(),
        operatingDays: [...new Set(i.operatingDays ?? [])].sort() as Weekday[],
        legs: (i.legs ?? []).map(({ departureDayOffset, ...l }) => ({
          ...l, origin: l.origin?.toUpperCase(), destination: l.destination?.toUpperCase(), arrivalDayOffset: Number(l.arrivalDayOffset) || 0,
          // Stored only when set, as the backend does.
          ...(departureDayOffset ? { departureDayOffset } : {}),
        })),
        ssrLimits: (i.ssrLimits ?? []).map((s) => ({ ...s, ssrCode: s.ssrCode?.toUpperCase() })),
      }) as unknown as FlightScheduleInput,
    validate,
    conflictFields: ['flightNumber'],
    filter: (r, q) => {
      const fn = q.get('flightNumber')?.replace(/\s+/g, '').toUpperCase()
      const days = (q.get('days') ?? '').split(',').filter(Boolean).map(Number)
      const route = routeOf(r.legs)
      const bool = (k: string, v: boolean) => !q.get(k) || String(v) === q.get(k)
      return (
        (!fn || r.flightNumber.includes(fn)) &&
        (!q.get('aircraftRegistration') || r.aircraftRegistration === q.get('aircraftRegistration')) &&
        (!q.get('origin') || route.slice(0, -1).includes(q.get('origin')!)) &&
        (!q.get('destination') || route.slice(1).includes(q.get('destination')!)) &&
        (!days.length || r.operatingDays.some((d) => days.includes(d))) &&
        (!q.get('from') || r.endDate >= q.get('from')!) &&
        (!q.get('to') || r.startDate <= q.get('to')!) &&
        (!q.get('status') || r.status === q.get('status')) &&
        bool('salesOpen', r.salesOpen) &&
        bool('published', r.published)
      )
    },
    sort: (a, b) => a.flightNumber.localeCompare(b.flightNumber, undefined, { numeric: true }) || a.startDate.localeCompare(b.startDate),
    describeCreate: (r) => `${r.startDate} → ${r.endDate}, ${daysText(r.operatingDays)}, ${r.aircraftRegistration}: ${r.flightCount} flights`,
    describeUpdate: (b, a) =>
      diff(b, a, [
        { key: 'flightNumber', label: 'Flight' },
        { key: 'aircraftRegistration', label: 'Aircraft' },
        { key: 'startDate', label: 'Start' },
        { key: 'endDate', label: 'End' },
        { key: 'operatingDays', label: 'Days', fmt: (v) => daysText(v as Weekday[]) },
        { key: 'legs', label: 'Legs', fmt: (v) => (v as FlightSchedule['legs']).map((l) => `${l.origin}-${l.destination} ${l.departureTime}-${l.arrivalTime}`).join(', ') },
        { key: 'ssrLimits', label: 'SSR limits', fmt: (v) => String((v as unknown[]).length) },
        { key: 'trafficRestriction', label: 'Traffic restriction' },
        { key: 'offerTemplateId', label: 'Offer template' },
      ]),
    // (Re)apply the offer template when it, its options, or what it depends on changes.
    afterSave: (before, after) => {
      if (!after.offerTemplateId) return
      const keys = ['offerTemplateId', 'offerOptions', 'aircraftRegistration', 'startDate', 'endDate', 'operatingDays', 'legs'] as const
      if (!before || keys.some((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))) createApplyJob(after)
    },
  }),
]

/** Dated departures a schedule generates, for the Flight List screen. */
export function scheduleDates(s: FlightSchedule): string[] {
  const out: string[] = []
  for (let d = s.startDate; d <= s.endDate; d = addDays(d, 1)) if (s.operatingDays.includes(weekdayOf(d))) out.push(d)
  return out
}
export { schedules as scheduleTable }
