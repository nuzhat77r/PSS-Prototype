import { http, HttpResponse } from 'msw'
import type { Allocation, ApiErrorBody, AvailabilityStatus, FlightAvailability, CabinInventory, DatedFlight, DatedFlightUpdate, FlightLeg, FlightOffer, FlightSchedule, JobFlightResult, OfferTemplate, Passenger, Pnr, RbdAvailability, TransferRequest, TransferResult, Weekday } from '@/api/types'
import { TRANSFER_REASONS } from '@/api/types'
import { groupOffer, rbdOffer } from '@/utils/allocation'
import { addDays, blockMinutes, TIME_RE, weekdayOf } from '@/utils/schedule'
import { bucket, logActivity, persist } from '../db'
import { aircraftTable } from './aircraftConfigs'
import { scheduleTable } from './flightSchedules'
import { offerTemplateTable } from './offerTemplates'
import { rbdTable } from './rbds'
import { apiPath, seeded, todayIso } from './util'

/**
 * Dated flights are generated from Flight Schedules (one per operating day). Per-date changes
 * live in the `flight-state` bucket; bookings are generated deterministically as PNRs and
 * materialised into `flight-pnrs` the first time they're changed, so counts always come from PNRs.
 */

const ENTITY = 'dated-flight'
const MAX_WINDOW_DAYS = 92

interface FlightState {
  salesOpen?: boolean
  locked?: boolean
  status?: DatedFlight['status']
  aircraftRegistration?: string
  legTimes?: { departureTime: string; arrivalTime: string; arrivalDayOffset: number; departureDayOffset?: number }[]
  /** Offer template last applied to this date by a background job (null = none). */
  offerTemplateId?: number | null
  /** Cabin capacities used when the template was applied (after "limit to aircraft capacity"). */
  offerCapacities?: Record<string, number>
}
const state = () => bucket<FlightState>('flight-state')
const storedPnrs = () => bucket<Pnr[]>('flight-pnrs')

const FIRST = ['RAHMAN', 'FARHANA', 'KARIM', 'NUSRAT', 'ARIF', 'SADIA', 'TANVIR', 'NADIA', 'HASAN', 'MIM', 'RAFI', 'SHIRIN', 'IMRAN', 'TASNIM', 'JAMAL', 'RUMANA']
const LAST = ['KHAN', 'AHMED', 'HOSSAIN', 'ISLAM', 'CHOWDHURY', 'SARKAR', 'UDDIN', 'BEGUM', 'MIAH', 'ROY', 'DAS', 'TALUKDER']
const CHANNELS = ['Website', 'Travel Agency', 'Mobile App', 'GDS', 'Back Office']
const RBD_BY_CABIN: Record<string, string[]> = { F: ['F', 'A'], J: ['J', 'C', 'D'], W: ['W', 'E'], Y: ['Y', 'B', 'H', 'K', 'M', 'L', 'Q', 'T'] }
const LOCATOR_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const flightId = (s: Pick<FlightSchedule, 'flightNumber'>, date: string) => `${s.flightNumber}-${date}`
const parseId = (id: string) => {
  const m = /^(.+)-(\d{4}-\d{2}-\d{2})$/.exec(id)
  return m ? { flightNumber: m[1], date: m[2] } : null
}

function aircraftCabins(reg: string): { cabinCode: string; capacity: number }[] {
  const ac = aircraftTable().rows.find((a) => a.registration === reg)
  if (!ac) return [{ cabinCode: 'Y', capacity: 0 }]
  return ac.cabins.length ? ac.cabins.map((c) => ({ cabinCode: c.cabinCode, capacity: c.seats })) : [{ cabinCode: 'Y', capacity: ac.totalSeats }]
}

/** Deterministic PNR list for a flight (used until the flight's bookings are first changed). */
function generatePnrs(id: string, date: string, cabins: { cabinCode: string; capacity: number }[]): Pnr[] {
  const daysOut = Math.round((new Date(`${date}T00:00:00Z`).getTime() - new Date(`${todayIso()}T00:00:00Z`).getTime()) / 86_400_000)
  // Demand: busier closer to departure; a few flights oversold.
  const base = 0.35 + seeded(`lf|${id}`) * 0.55 + (daysOut < 3 ? 0.1 : daysOut < 10 ? 0.05 : 0) + (seeded(`ob|${id}`) < 0.06 ? 0.12 : 0)
  const ticketShare = daysOut <= 0 ? 1 : daysOut < 3 ? 0.9 : daysOut < 14 ? 0.7 : 0.5
  const pnrs: Pnr[] = []
  let n = 0
  for (const c of cabins) {
    let seats = Math.round(c.capacity * Math.min(base * (c.cabinCode === 'Y' ? 1 : 0.8), 1.08))
    while (seats > 0) {
      const key = `${id}|${n++}`
      const size = Math.min(seats, 1 + Math.floor(seeded(`sz|${key}`) * (seeded(`fam|${key}`) < 0.2 ? 4 : 2)))
      const last = LAST[Math.floor(seeded(`ln|${key}`) * LAST.length)]
      const ticketed = seeded(`tk|${key}`) < ticketShare
      const passengers: Passenger[] = Array.from({ length: size }, (_, p) => ({
        name: `${last}/${FIRST[Math.floor(seeded(`fn|${key}|${p}`) * FIRST.length)]}`,
        type: p > 0 && seeded(`ch|${key}|${p}`) < 0.2 ? 'CHD' : 'ADT',
        ticketNumber: ticketed ? `098${String(Math.floor(seeded(`tn|${key}|${p}`) * 1e10)).padStart(10, '0')}` : null,
      }))
      const rbds = RBD_BY_CABIN[c.cabinCode] ?? ['Y']
      pnrs.push({
        locator: Array.from({ length: 6 }, (_, k) => LOCATOR_CHARS[Math.floor(seeded(`loc|${key}|${k}`) * LOCATOR_CHARS.length)]).join(''),
        flightId: id,
        cabinCode: c.cabinCode,
        rbd: rbds[Math.floor(seeded(`rbd|${key}`) * rbds.length)],
        passengers,
        bookedBy: CHANNELS[Math.floor(seeded(`ch|${key}`) * CHANNELS.length)],
        createdAt: addDays(date, -Math.max(1, Math.floor(seeded(`ca|${key}`) * 60))) + 'T10:00:00Z',
      })
      seats -= size
    }
  }
  return pnrs
}

const seatTaking = (p: Pnr) => p.passengers.filter((x) => x.type !== 'INF').length

function inventory(cabins: { cabinCode: string; capacity: number }[], pnrs: Pnr[], id: string): CabinInventory[] {
  return cabins.map((c) => {
    const mine = pnrs.filter((p) => p.cabinCode === c.cabinCode)
    const booked = mine.reduce((s, p) => s + seatTaking(p), 0)
    const ticketed = mine.reduce((s, p) => s + p.passengers.filter((x) => x.type !== 'INF' && x.ticketNumber).length, 0)
    const voided = Math.floor(seeded(`void|${id}|${c.cabinCode}`) * Math.min(4, booked / 10 + 1))
    return { cabinCode: c.cabinCode, capacity: c.capacity, booked, ticketed, unticketed: booked - ticketed, voided, available: c.capacity - booked }
  })
}

function build(s: FlightSchedule, date: string): DatedFlight {
  const id = flightId(s, date)
  const st = state()[id] ?? {}
  const reg = st.aircraftRegistration ?? s.aircraftRegistration
  const ac = aircraftTable().rows.find((a) => a.registration === reg)
  // A date's times are complete: without departureDayOffset they depart on the flight date (as the backend).
  const legs: FlightLeg[] = s.legs.map((l, i) => {
    const t = st.legTimes?.[i]
    if (!t) return l
    const { departureDayOffset: _schedule, ...rest } = l
    return { ...rest, ...t }
  })
  const cabinsCfg = aircraftCabins(reg)
  const pnrs = storedPnrs()[id] ?? generatePnrs(id, date, aircraftCabins(s.aircraftRegistration))
  const status = st.status ?? 'scheduled'
  const cabins = inventory(cabinsCfg, status === 'cancelled' ? [] : pnrs, id)
  const sum = (k: 'capacity' | 'booked' | 'ticketed' | 'unticketed' | 'voided' | 'available') => cabins.reduce((t, c) => t + c[k], 0)
  const capacity = sum('capacity')
  return {
    id,
    scheduleId: s.id,
    flightNumber: s.flightNumber,
    date,
    weekday: weekdayOf(date),
    legs,
    aircraftRegistration: reg,
    aircraftType: ac?.aircraftType ?? '',
    cabins,
    capacity,
    booked: sum('booked'),
    ticketed: sum('ticketed'),
    unticketed: sum('unticketed'),
    voided: sum('voided'),
    available: sum('available'),
    loadFactorPct: capacity ? Math.round((sum('booked') / capacity) * 100) : 0,
    salesOpen: status === 'cancelled' ? false : (st.salesOpen ?? s.salesOpen),
    locked: !!st.locked,
    status,
    modified: !!(st.aircraftRegistration || st.legTimes || st.salesOpen !== undefined),
  }
}

function findFlight(id: string): { schedule: FlightSchedule; flight: DatedFlight } | null {
  const p = parseId(id)
  if (!p) return null
  const schedule = scheduleTable().rows.find((s) => s.flightNumber === p.flightNumber && s.status === 'active' && p.date >= s.startDate && p.date <= s.endDate && s.operatingDays.includes(weekdayOf(p.date)))
  return schedule ? { schedule, flight: build(schedule, p.date) } : null
}

/** Materialise a flight's PNRs so they can be changed. */
function pnrsFor(schedule: FlightSchedule, flight: DatedFlight): Pnr[] {
  const store = storedPnrs()
  if (!store[flight.id]) store[flight.id] = generatePnrs(flight.id, flight.date, aircraftCabins(schedule.aircraftRegistration))
  return store[flight.id]
}

const err = (status: number, message: string, errors?: Record<string, string>) => HttpResponse.json<ApiErrorBody>({ message, errors }, { status })
const notFound = () => err(404, 'Flight not found')
const lockedErr = (f: DatedFlight) => err(409, `${f.flightNumber} on ${f.date} is locked; unlock it first`)
const routeText = (legs: FlightLeg[]) => [legs[0]?.origin, ...legs.map((l) => l.destination)].join('-')
const label = (f: DatedFlight) => `${f.flightNumber} ${f.date} ${routeText(f.legs)}`
const needRemarks = (r: unknown) => (typeof r === 'string' && r.trim() ? null : err(400, 'Validation failed', { remarks: 'Remarks are required' }))

// ---------- Offer templates on dated flights ----------

/**
 * Applies a template to every future flight of a schedule (used by background jobs).
 * Flights edited individually are skipped unless overwriteManualChanges; a flight fails when the
 * template needs more seats in a cabin than the aircraft has (unless limitToAircraftCapacity) or
 * uses a cabin the aircraft doesn't have.
 */
export function applyTemplateToSchedule(schedule: FlightSchedule, template: OfferTemplate): JobFlightResult[] {
  const results: JobFlightResult[] = []
  const today = todayIso()
  for (let d = schedule.startDate > today ? schedule.startDate : today; d <= schedule.endDate; d = addDays(d, 1)) {
    if (!schedule.operatingDays.includes(weekdayOf(d))) continue
    const f = build(schedule, d)
    if (f.status === 'cancelled') {
      results.push({ flightId: f.id, outcome: 'skipped', message: 'Cancelled' })
      continue
    }
    if (f.modified && !schedule.offerOptions?.overwriteManualChanges) {
      results.push({ flightId: f.id, outcome: 'skipped', message: 'Edited individually; not overwritten' })
      continue
    }
    const seats = new Map(f.cabins.map((c) => [c.cabinCode, c.capacity]))
    const problems: string[] = []
    const caps: Record<string, number> = {}
    for (const c of template.allocation.cabins) {
      const have = seats.get(c.cabinCode)
      if (have === undefined) problems.push(`aircraft ${f.aircraftRegistration} has no ${c.cabinCode} cabin`)
      else if (c.capacity > have && !schedule.offerOptions?.limitToAircraftCapacity) problems.push(`template needs ${c.capacity} ${c.cabinCode} seats, aircraft has ${have}`)
      else caps[c.cabinCode] = Math.min(c.capacity, have ?? c.capacity)
    }
    if (problems.length) {
      results.push({ flightId: f.id, outcome: 'failed', message: problems.join('; ') })
      continue
    }
    state()[f.id] = { ...state()[f.id], offerTemplateId: template.id, offerCapacities: caps }
    const capped = template.allocation.cabins.filter((c) => caps[c.cabinCode] < c.capacity)
    results.push({ flightId: f.id, outcome: 'applied', message: capped.length ? `Capped ${capped.map((c) => `${c.cabinCode} ${c.capacity}→${caps[c.cabinCode]}`).join(', ')}` : 'Applied' })
  }
  return results
}

function flightOffer(schedule: FlightSchedule, flight: DatedFlight): FlightOffer {
  const st = state()[flight.id] ?? {}
  const notes: string[] = []
  const template = st.offerTemplateId ? offerTemplateTable().rows.find((t) => t.id === st.offerTemplateId) : undefined
  const cabins = flight.cabins.map((c) => ({ cabinCode: c.cabinCode, capacity: c.capacity, booked: c.booked, available: c.available }))
  if (!template) {
    notes.push(schedule.offerTemplateId ? 'The schedule’s template hasn’t been applied to this date (see Background Jobs).' : 'No offer template is assigned to this schedule.')
    return { flightId: flight.id, template: null, notes, cabins, rbds: [] }
  }
  if (template.status !== 'active') notes.push(`Template ${template.id} is deactivated; its allocation is shown for reference.`)
  // Evaluate the allocation with the capacities used when it was applied.
  const alloc: Allocation = {
    ...template.allocation,
    cabins: template.allocation.cabins.map((c) => ({ ...c, capacity: st.offerCapacities?.[c.cabinCode] ?? c.capacity })),
  }
  const pnrs = storedPnrs()[flight.id] ?? generatePnrs(flight.id, flight.date, aircraftCabins(schedule.aircraftRegistration))
  const bookedBy = (pred: (p: Pnr) => boolean) => pnrs.filter(pred).reduce((s, p) => s + seatTaking(p), 0)
  const rbds: RbdAvailability[] = alloc.rbds.map((r) => {
    const g = alloc.groups.find((x) => x.key === r.groupKey)!
    const cabin = alloc.cabins.find((c) => c.cabinCode === g.cabinCode)!
    const groupRbds = new Set(alloc.rbds.filter((x) => x.groupKey === g.key).map((x) => x.rbdCode))
    const authorized = rbdOffer(alloc, r) + r.overbookOffer
    const booked = bookedBy((p) => p.rbd === r.rbdCode)
    const groupLeft = groupOffer(alloc, g) + cabin.overbookSeats - bookedBy((p) => groupRbds.has(p.rbd))
    const cabinLeft = cabin.capacity + cabin.overbookSeats - bookedBy((p) => p.cabinCode === cabin.cabinCode)
    const available = r.forceClosing ? 0 : Math.max(0, Math.min(authorized - booked, groupLeft, cabinLeft))
    return { rbdCode: r.rbdCode, cabinCode: cabin.cabinCode, groupName: g.name, nestingLevel: r.nestingLevel, authorized, booked, available, closed: r.forceClosing || available === 0 }
  })
  const unmapped = [...new Set(pnrs.filter((p) => !alloc.rbds.some((r) => r.rbdCode === p.rbd)).map((p) => p.rbd))]
  if (unmapped.length) notes.push(`Bookings in RBD ${unmapped.join(', ')} aren’t in this template; they count against their cabin only.`)
  return { flightId: flight.id, template: { id: template.id, name: template.name }, notes, cabins, rbds }
}

/** Every scheduled (active-schedule) flight in [from, to], sorted by date and departure. */
function flightsInWindow(from: string, to: string): { schedule: FlightSchedule; flight: DatedFlight }[] {
  const out: { schedule: FlightSchedule; flight: DatedFlight }[] = []
  for (const s of scheduleTable().rows) {
    if (s.status !== 'active') continue
    const start = s.startDate > from ? s.startDate : from
    const end = s.endDate < to ? s.endDate : to
    for (let d = start; d <= end; d = addDays(d, 1)) if (s.operatingDays.includes(weekdayOf(d))) out.push({ schedule: s, flight: build(s, d) })
  }
  return out.sort((a, b) => a.flight.date.localeCompare(b.flight.date) || a.flight.legs[0].departureTime.localeCompare(b.flight.legs[0].departureTime))
}

function availability(schedule: FlightSchedule, f: DatedFlight): FlightAvailability {
  const offer = flightOffer(schedule, f)
  const gds = new Set(rbdTable().rows.filter((r) => r.broadcastToGds).map((r) => r.code))
  const rbds = offer.rbds.map((r) => ({ ...r, broadcastToGds: gds.has(r.rbdCode) }))
  const status: AvailabilityStatus =
    f.status === 'cancelled' ? 'CANCELLED' : !f.salesOpen || f.locked ? 'SALES_CLOSED' : f.available <= 0 || (rbds.length > 0 && rbds.every((r) => r.closed)) ? 'SOLD_OUT' : 'OPEN'
  const { id, flightNumber, date, legs, aircraftRegistration, aircraftType, capacity, booked, ticketed, available, loadFactorPct, salesOpen, locked } = f
  return {
    flight: { id, flightNumber, date, legs, aircraftRegistration, aircraftType, capacity, booked, ticketed, available, loadFactorPct, salesOpen, locked },
    status,
    template: offer.template,
    rbds,
    navs: rbds.map((r) => r.rbdCode + (r.closed ? 0 : Math.min(r.available, 9))).join(' '),
  }
}

export const datedFlightHandlers = [
  http.get(apiPath('/availability'), ({ request }) => {
    const q = new URL(request.url).searchParams
    const from = q.get('from') || todayIso()
    const to = q.get('to') || addDays(from, 6)
    if (to < from) return err(400, 'Validation failed', { to: '"To" must be on or after "From"' })
    if ((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000 > 31) return err(400, 'Validation failed', { to: 'Choose a window of at most 31 days' })
    const fn = q.get('flightNumber')?.replace(/\s/g, '').toUpperCase()
    const days = (q.get('days') ?? '').split(',').filter(Boolean).map(Number)
    const rbd = q.get('rbd')?.toUpperCase()
    const cabin = q.get('cabin')?.toUpperCase()
    const group = q.get('group')?.toLowerCase()
    const tpl = q.get('offerTemplateId') ? Number(q.get('offerTemplateId')) : null
    const items: FlightAvailability[] = []
    for (const { schedule, flight } of flightsInWindow(from, to)) {
      const route = [flight.legs[0].origin, ...flight.legs.map((l) => l.destination)]
      if (fn && !flight.flightNumber.includes(fn)) continue
      if (q.get('aircraftRegistration') && flight.aircraftRegistration !== q.get('aircraftRegistration')) continue
      if (q.get('origin') && !route.slice(0, -1).includes(q.get('origin')!)) continue
      if (q.get('destination') && !route.slice(1).includes(q.get('destination')!)) continue
      if (days.length && !days.includes(flight.weekday)) continue
      const a = availability(schedule, flight)
      if (q.get('onlyOpenForSale') === 'true' && a.status !== 'OPEN') continue
      if (tpl !== null && a.template?.id !== tpl) continue
      // RBD-level filters narrow the RBD list; a flight with no matching RBD is dropped.
      const rbdFilters = !!(rbd || cabin || group || q.get('onlyGds') === 'true')
      if (rbdFilters) {
        a.rbds = a.rbds.filter((r) => (!rbd || r.rbdCode === rbd) && (!cabin || r.cabinCode === cabin) && (!group || r.groupName.toLowerCase() === group) && (q.get('onlyGds') !== 'true' || r.broadcastToGds))
        if (!a.rbds.length) continue
        a.navs = a.rbds.map((r) => r.rbdCode + (r.closed ? 0 : Math.min(r.available, 9))).join(' ')
      }
      items.push(a)
    }
    const pageSize = Math.min(Math.max(Number(q.get('pageSize')) || 15, 1), 500)
    const page = Math.max(Number(q.get('page')) || 1, 1)
    return HttpResponse.json({ items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize })
  }),

  http.get(apiPath('/dated-flights/:id/offer'), ({ params }) => {
    const found = findFlight(String(params.id))
    return found ? HttpResponse.json(flightOffer(found.schedule, found.flight)) : notFound()
  }),

  http.get(apiPath('/dated-flights'), ({ request }) => {
    const q = new URL(request.url).searchParams
    const from = q.get('from') || todayIso()
    const to = q.get('to') || addDays(from, 13)
    if (to < from) return err(400, 'Validation failed', { to: '"To" must be on or after "From"' })
    if ((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000 > MAX_WINDOW_DAYS) return err(400, 'Validation failed', { to: `Choose a window of at most ${MAX_WINDOW_DAYS} days` })

    const fn = q.get('flightNumber')?.replace(/\s/g, '').toUpperCase()
    const days = (q.get('days') ?? '').split(',').filter(Boolean).map(Number) as Weekday[]
    const lfMin = q.get('loadFactorMin') ? Number(q.get('loadFactorMin')) : null
    const lfMax = q.get('loadFactorMax') ? Number(q.get('loadFactorMax')) : null
    const flights: DatedFlight[] = []
    for (const s of scheduleTable().rows) {
      if (s.status !== 'active') continue
      if (fn && !s.flightNumber.includes(fn)) continue
      const start = s.startDate > from ? s.startDate : from
      const end = s.endDate < to ? s.endDate : to
      for (let d = start; d <= end; d = addDays(d, 1)) {
        const wd = weekdayOf(d)
        if (!s.operatingDays.includes(wd) || (days.length && !days.includes(wd))) continue
        const f = build(s, d)
        const route = [f.legs[0].origin, ...f.legs.map((l) => l.destination)]
        if (q.get('aircraftRegistration') && f.aircraftRegistration !== q.get('aircraftRegistration')) continue
        if (q.get('origin') && !route.slice(0, -1).includes(q.get('origin')!)) continue
        if (q.get('destination') && !route.slice(1).includes(q.get('destination')!)) continue
        if (lfMin !== null && f.loadFactorPct < lfMin) continue
        if (lfMax !== null && f.loadFactorPct > lfMax) continue
        if (q.get('onlyAvailable') === 'true' && f.available <= 0) continue
        if (q.get('onlyOverbooked') === 'true' && f.available >= 0) continue
        if (q.get('pendingTicketing') === 'true' && f.unticketed === 0) continue
        if (q.get('includeLocked') === 'false' && f.locked) continue
        if (q.get('includeCancelled') !== 'true' && f.status === 'cancelled') continue
        flights.push(f)
      }
    }
    flights.sort((a, b) => a.date.localeCompare(b.date) || a.legs[0].departureTime.localeCompare(b.legs[0].departureTime) || a.flightNumber.localeCompare(b.flightNumber))
    const pageSize = Math.min(Math.max(Number(q.get('pageSize')) || 15, 1), 1000)
    const page = Math.max(Number(q.get('page')) || 1, 1)
    return HttpResponse.json({ items: flights.slice((page - 1) * pageSize, page * pageSize), total: flights.length, page, pageSize })
  }),

  http.get(apiPath('/dated-flights/:id'), ({ params }) => {
    const found = findFlight(String(params.id))
    return found ? HttpResponse.json(found.flight) : notFound()
  }),

  http.get(apiPath('/dated-flights/:id/pnrs'), ({ params }) => {
    const found = findFlight(String(params.id))
    if (!found) return notFound()
    if (found.flight.status === 'cancelled') return HttpResponse.json([])
    return HttpResponse.json(storedPnrs()[found.flight.id] ?? generatePnrs(found.flight.id, found.flight.date, aircraftCabins(found.schedule.aircraftRegistration)))
  }),

  // Per-date change: aircraft swap and/or leg times.
  http.patch(apiPath('/dated-flights/:id'), async ({ params, request }) => {
    const found = findFlight(String(params.id))
    if (!found) return notFound()
    const { flight } = found
    if (flight.locked) return lockedErr(flight)
    if (flight.status === 'cancelled') return err(409, 'Cancelled flights can’t be edited')
    const body = (await request.json()) as DatedFlightUpdate
    const r = needRemarks(body.remarks)
    if (r) return r
    const errors: Record<string, string> = {}
    const st = { ...(state()[flight.id] ?? {}) }
    const changes: string[] = []

    if (body.aircraftRegistration && body.aircraftRegistration !== flight.aircraftRegistration) {
      const ac = aircraftTable().rows.find((a) => a.registration === body.aircraftRegistration)
      if (!ac) errors.aircraftRegistration = 'Unknown aircraft'
      else if (ac.status !== 'active') errors.aircraftRegistration = `${ac.registration} is deactivated`
      else {
        // Every booked cabin must fit on the new aircraft.
        const newCabins = aircraftCabins(ac.registration)
        const overflow = flight.cabins
          .filter((c) => c.booked > 0)
          .map((c) => ({ c, cap: newCabins.find((n) => n.cabinCode === c.cabinCode)?.capacity ?? 0 }))
          .filter(({ c, cap }) => c.booked > cap)
        if (overflow.length) errors.aircraftRegistration = `Doesn’t fit current bookings: ${overflow.map(({ c, cap }) => `${c.cabinCode} ${c.booked} booked / ${cap} seats`).join(', ')}. Transfer passengers first.`
        else {
          changes.push(`Aircraft ${flight.aircraftRegistration} → ${ac.registration}`)
          st.aircraftRegistration = ac.registration === found.schedule.aircraftRegistration ? undefined : ac.registration
          if (!storedPnrs()[flight.id]) pnrsFor(found.schedule, flight) // freeze bookings before capacity changes
        }
      }
    }
    if (body.legTimes) {
      if (body.legTimes.length !== flight.legs.length) errors.legTimes = 'Provide times for every leg'
      body.legTimes.forEach((t, i) => {
        if (!TIME_RE.test(t.departureTime) || !TIME_RE.test(t.arrivalTime)) errors[`legTimes.${i}`] = 'Use HH:mm'
        else if (i > 0 && t.departureDayOffset) errors[`legTimes.${i}`] = 'Only the first leg can depart the next day; later legs follow the previous arrival'
        else if ((t.departureDayOffset ?? 0) < 0 || (t.departureDayOffset ?? 0) > 1) errors[`legTimes.${i}`] = 'Departure day: same day (0) or next day (+1)'
        else if (blockMinutes(t) <= 0) errors[`legTimes.${i}`] = 'Arrival must be after departure (+1 day for overnight)'
      })
      if (!Object.keys(errors).some((k) => k.startsWith('legTimes'))) {
        const sameTimes = (t: { departureTime: string; arrivalTime: string; arrivalDayOffset: number; departureDayOffset?: number }, l: { departureTime: string; arrivalTime: string; arrivalDayOffset: number; departureDayOffset?: number }) =>
          t.departureTime === l.departureTime && t.arrivalTime === l.arrivalTime && t.arrivalDayOffset === l.arrivalDayOffset && (t.departureDayOffset || 0) === (l.departureDayOffset || 0)
        const changed = body.legTimes.some((t, i) => !sameTimes(t, flight.legs[i]))
        if (changed) {
          changes.push(`Times ${body.legTimes.map((t) => `${t.departureTime}-${t.arrivalTime}`).join(', ')}`)
          const same = body.legTimes.every((t, i) => sameTimes(t, found.schedule.legs[i]))
          st.legTimes = same ? undefined : body.legTimes
        }
      }
    }
    if (Object.keys(errors).length) return err(400, 'Validation failed', errors)
    if (!changes.length) return HttpResponse.json(flight)
    state()[flight.id] = st
    const updated = build(found.schedule, flight.date)
    logActivity(ENTITY, flight.id, label(updated), 'update', `${changes.join('; ')}. Remarks: ${body.remarks.trim()}`)
    persist()
    return HttpResponse.json(updated)
  }),

  http.patch(apiPath('/dated-flights/:id/sales'), async ({ params, request }) => {
    const found = findFlight(String(params.id))
    if (!found) return notFound()
    const { flight } = found
    if (flight.locked) return lockedErr(flight)
    if (flight.status === 'cancelled') return err(409, 'Cancelled flights can’t be opened for sale')
    const { salesOpen, remarks } = (await request.json()) as { salesOpen: boolean; remarks: string }
    const r = needRemarks(remarks)
    if (r) return r
    state()[flight.id] = { ...state()[flight.id], salesOpen: salesOpen === found.schedule.salesOpen ? undefined : salesOpen }
    const updated = build(found.schedule, flight.date)
    logActivity(ENTITY, flight.id, label(updated), 'status', `Sales: ${flight.salesOpen ? 'Open' : 'Closed'} → ${salesOpen ? 'Open' : 'Closed'}. Remarks: ${remarks.trim()}`)
    persist()
    return HttpResponse.json(updated)
  }),

  http.patch(apiPath('/dated-flights/:id/lock'), async ({ params, request }) => {
    const found = findFlight(String(params.id))
    if (!found) return notFound()
    const { locked, remarks } = (await request.json()) as { locked: boolean; remarks: string }
    const r = needRemarks(remarks)
    if (r) return r
    state()[found.flight.id] = { ...state()[found.flight.id], locked: locked || undefined }
    const updated = build(found.schedule, found.flight.date)
    logActivity(ENTITY, found.flight.id, label(updated), 'status', `${locked ? 'Emergency lock applied' : 'Unlocked'}. Remarks: ${remarks.trim()}`)
    persist()
    return HttpResponse.json(updated)
  }),

  http.post(apiPath('/dated-flights/:id/cancel'), async ({ params, request }) => {
    const found = findFlight(String(params.id))
    if (!found) return notFound()
    const { flight } = found
    if (flight.locked) return lockedErr(flight)
    const { remarks } = (await request.json()) as { remarks: string }
    const r = needRemarks(remarks)
    if (r) return r
    if (flight.booked > 0) return err(409, `${flight.booked} passengers are still booked on ${flight.flightNumber} ${flight.date}. Transfer them before cancelling.`)
    state()[flight.id] = { ...state()[flight.id], status: 'cancelled' }
    const updated = build(found.schedule, flight.date)
    logActivity(ENTITY, flight.id, label(updated), 'status', `Flight cancelled. Remarks: ${remarks.trim()}`)
    persist()
    return HttpResponse.json(updated)
  }),

  http.post(apiPath('/dated-flights/:id/reinstate'), async ({ params, request }) => {
    const found = findFlight(String(params.id))
    if (!found) return notFound()
    const { remarks } = (await request.json()) as { remarks: string }
    const r = needRemarks(remarks)
    if (r) return r
    state()[found.flight.id] = { ...state()[found.flight.id], status: undefined }
    // A reinstated flight starts empty: its passengers were moved away before cancelling.
    storedPnrs()[found.flight.id] = storedPnrs()[found.flight.id] ?? []
    const updated = build(found.schedule, found.flight.date)
    logActivity(ENTITY, found.flight.id, label(updated), 'status', `Flight reinstated. Remarks: ${remarks.trim()}`)
    persist()
    return HttpResponse.json(updated)
  }),

  http.post(apiPath('/dated-flights/:id/transfer'), async ({ params, request }) => {
    const src = findFlight(String(params.id))
    if (!src) return notFound()
    const body = (await request.json()) as TransferRequest
    const dst = findFlight(body.toFlightId)
    const errors: Record<string, string> = {}
    if (!dst) errors.toFlightId = 'Select a destination flight'
    if (!body.locators?.length) errors.locators = 'Select at least one PNR'
    if (!TRANSFER_REASONS.includes(body.reason)) errors.reason = 'Select a reason'
    if (Object.keys(errors).length || !dst) return err(400, 'Validation failed', errors)
    const [a, b] = [src.flight, dst.flight]
    if (a.id === b.id) return err(400, 'Validation failed', { toFlightId: 'Choose a different flight' })
    if (a.locked) return lockedErr(a)
    if (b.locked) return lockedErr(b)
    if (b.status === 'cancelled') return err(400, 'Validation failed', { toFlightId: 'Destination flight is cancelled' })
    const ends = (f: DatedFlight) => `${f.legs[0].origin}-${f.legs[f.legs.length - 1].destination}`
    if (ends(a) !== ends(b)) return err(400, 'Validation failed', { toFlightId: `Destination flight must also fly ${ends(a)}` })

    const fromList = pnrsFor(src.schedule, a)
    const toList = pnrsFor(dst.schedule, b)
    const moving = fromList.filter((p) => body.locators.includes(p.locator))
    if (moving.length !== body.locators.length) return err(400, 'Validation failed', { locators: 'Some PNRs are no longer on this flight' })

    // Seat check per cabin; an involuntary downgrade may place passengers in any lower cabin with room.
    const downgrade = body.reason.startsWith('Involuntary downgrade')
    const ORDER = ['F', 'J', 'W', 'Y']
    const free = new Map(b.cabins.map((c) => [c.cabinCode, c.available]))
    const placements: { pnr: Pnr; cabin: string }[] = []
    for (const p of moving) {
      const need = seatTaking(p)
      const candidates = downgrade ? ORDER.slice(ORDER.indexOf(p.cabinCode)) : [p.cabinCode]
      const cabin = candidates.find((c) => (free.get(c) ?? 0) >= need)
      if (!cabin) return err(409, `Not enough seats in ${downgrade ? 'any cabin' : `cabin ${p.cabinCode}`} on ${b.flightNumber} ${b.date} for PNR ${p.locator} (${need} pax)`)
      free.set(cabin, (free.get(cabin) ?? 0) - need)
      placements.push({ pnr: p, cabin })
    }
    storedPnrs()[a.id] = fromList.filter((p) => !body.locators.includes(p.locator))
    toList.push(...placements.map(({ pnr, cabin }) => ({ ...pnr, flightId: b.id, cabinCode: cabin, rbd: cabin === pnr.cabinCode ? pnr.rbd : (RBD_BY_CABIN[cabin]?.[0] ?? pnr.rbd) })))
    const moved = placements.reduce((s, x) => s + x.pnr.passengers.length, 0)
    const note = `${body.reason}${body.remarks?.trim() ? `: ${body.remarks.trim()}` : ''}`
    const locs = placements.map((x) => x.pnr.locator + (x.cabin !== x.pnr.cabinCode ? ` (${x.pnr.cabinCode}→${x.cabin})` : '')).join(', ')
    const from = build(src.schedule, a.date)
    const to = build(dst.schedule, b.date)
    logActivity(ENTITY, a.id, label(from), 'update', `Transferred ${moved} pax to ${b.flightNumber} ${b.date}: ${locs}. ${note}`)
    logActivity(ENTITY, b.id, label(to), 'update', `Received ${moved} pax from ${a.flightNumber} ${a.date}: ${locs}. ${note}`)
    persist()
    const result: TransferResult = { moved, from, to }
    return HttpResponse.json(result as never)
  }),
]
