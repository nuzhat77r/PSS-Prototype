import { http, HttpResponse } from 'msw'
import type {
  DcsFlight,
  DcsFlightStatus,
  DcsSummary,
  InventoryKpis,
  RevenueSummary,
  RevenueTrendPoint,
  RouteRevenue,
  SalesByChannel,
  SalesChannel,
  SalesSummary,
} from '@/api/types'
import { apiPath, between, eachDay, previousPeriod, rangeFrom, seeded, todayIso } from './util'

/**
 * Mock Sales / Revenue / DCS / Inventory analytics. Numbers are generated
 * deterministically from (date, route) so they are consistent between widgets
 * and across reloads. The real backend will aggregate these from bookings,
 * tickets and DCS check-in records.
 */

interface RouteDef {
  origin: string
  destination: string
  flightsPerDay: number
  capacity: number
  avgFare: number // BDT
  distanceKm: number
}

const ROUTES: RouteDef[] = [
  { origin: 'DAC', destination: 'CGP', flightsPerDay: 6, capacity: 164, avgFare: 5200, distanceKm: 215 },
  { origin: 'DAC', destination: 'CXB', flightsPerDay: 5, capacity: 164, avgFare: 6100, distanceKm: 300 },
  { origin: 'DAC', destination: 'ZYL', flightsPerDay: 3, capacity: 72, avgFare: 4600, distanceKm: 195 },
  { origin: 'DAC', destination: 'JSR', flightsPerDay: 3, capacity: 72, avgFare: 4300, distanceKm: 165 },
  { origin: 'DAC', destination: 'SPD', flightsPerDay: 2, capacity: 72, avgFare: 4500, distanceKm: 290 },
  { origin: 'DAC', destination: 'CCU', flightsPerDay: 2, capacity: 164, avgFare: 11800, distanceKm: 245 },
  { origin: 'DAC', destination: 'KUL', flightsPerDay: 1, capacity: 436, avgFare: 38500, distanceKm: 2600 },
  { origin: 'DAC', destination: 'DXB', flightsPerDay: 1, capacity: 436, avgFare: 52000, distanceKm: 3550 },
  { origin: 'DAC', destination: 'MCT', flightsPerDay: 1, capacity: 164, avgFare: 44000, distanceKm: 3300 },
  { origin: 'CGP', destination: 'DXB', flightsPerDay: 1, capacity: 164, avgFare: 50500, distanceKm: 3700 },
]

const CHANNEL_SHARE: Record<SalesChannel, number> = { WEB: 0.31, AGENCY: 0.27, GDS: 0.14, MOBILE: 0.12, FO: 0.1, BO: 0.06 }
const ANCILLARY_RATIO = 0.085

const routeKey = (r: RouteDef) => `${r.origin}-${r.destination}`

function routeDay(route: RouteDef, date: string) {
  const key = `${routeKey(route)}|${date}`
  const capacity = route.capacity * route.flightsPerDay
  const lf = 0.58 + seeded(`lf|${key}`) * 0.37
  const seatsSold = Math.round(capacity * lf)
  const fareFactor = 0.85 + seeded(`fare|${key}`) * 0.3
  const passengerRevenue = Math.round(seatsSold * route.avgFare * fareFactor)
  return { capacity, seatsSold, passengerRevenue, flights: route.flightsPerDay, ask: capacity * route.distanceKm }
}

function aggregate(from: string, to: string) {
  const days = eachDay(from, to)
  let capacity = 0, seatsSold = 0, passengerRevenue = 0, ask = 0
  for (const date of days) {
    for (const route of ROUTES) {
      const d = routeDay(route, date)
      capacity += d.capacity
      seatsSold += d.seatsSold
      passengerRevenue += d.passengerRevenue
      ask += d.ask
    }
  }
  const ancillaryRevenue = Math.round(passengerRevenue * ANCILLARY_RATIO)
  return { days, capacity, seatsSold, passengerRevenue, ancillaryRevenue, totalRevenue: passengerRevenue + ancillaryRevenue, ask }
}

const pctChange = (current: number, previous: number) => (previous ? Math.round(((current - previous) / previous) * 1000) / 10 : 0)

const DCS_STATUSES_BY_HOUR = (hoursToStd: number): DcsFlightStatus => {
  if (hoursToStd < -0.25) return 'DEPARTED'
  if (hoursToStd < 0.5) return 'BOARDING'
  if (hoursToStd < 0.75) return 'CHECK_IN_CLOSED'
  if (hoursToStd < 3) return 'CHECK_IN_OPEN'
  return 'SCHEDULED'
}

function dcsFlights(date: string): DcsFlight[] {
  const flights: DcsFlight[] = []
  const now = Date.now()
  let n = 101
  for (const route of ROUTES) {
    for (let i = 0; i < route.flightsPerDay; i++) {
      const flightNumber = `BS${n++}`
      const key = `${flightNumber}|${date}`
      const hour = 6 + Math.floor(((i + 1) * 16) / (route.flightsPerDay + 1))
      const minute = String(between(`min|${key}`, 0, 5) * 10).padStart(2, '0')
      const std = new Date(`${date}T${String(hour).padStart(2, '0')}:${minute}:00+06:00`)
      const hoursToStd = (std.getTime() - now) / 3_600_000
      const paxBooked = Math.round(route.capacity * (0.58 + seeded(`lf|${routeKey(route)}|${date}`) * 0.37))
      let status = DCS_STATUSES_BY_HOUR(hoursToStd)
      if (seeded(`delay|${key}`) < 0.08 && status !== 'DEPARTED') status = 'DELAYED'
      const checkInShare = status === 'SCHEDULED' ? 0 : status === 'CHECK_IN_OPEN' ? Math.min(1, Math.max(0.1, 1 - hoursToStd / 3)) * 0.92 : 0.97
      const paxCheckedIn = Math.round(paxBooked * checkInShare)
      const paxBoarded = status === 'DEPARTED' ? paxCheckedIn : status === 'BOARDING' ? Math.round(paxCheckedIn * 0.6) : 0
      flights.push({
        flightNumber,
        origin: route.origin,
        destination: route.destination,
        std: std.toISOString(),
        aircraftReg: `S2-AJ${String.fromCharCode(65 + between(`reg|${key}`, 0, 12))}`,
        gate: status === 'SCHEDULED' ? null : String(between(`gate|${key}`, 1, 12)),
        status,
        paxBooked,
        paxCheckedIn,
        paxBoarded,
        capacity: route.capacity,
      })
    }
  }
  return flights.sort((a, b) => a.std.localeCompare(b.std))
}

export const analyticsHandlers = [
  http.get(apiPath('/inventory/kpis'), () => {
    const today = aggregate(todayIso(), todayIso())
    const kpis: InventoryKpis = {
      totalInventorySeats: today.capacity,
      activeFlights: ROUTES.reduce((s, r) => s + r.flightsPerDay, 0),
      capacityUsagePct: Math.round((today.seatsSold / today.capacity) * 100),
      aircraftAvailable: 18,
      lowInventoryAlerts: ROUTES.filter((r) => routeDay(r, todayIso()).seatsSold / routeDay(r, todayIso()).capacity > 0.9).length,
    }
    return HttpResponse.json(kpis)
  }),

  http.get(apiPath('/sales/summary'), ({ request }) => {
    const range = rangeFrom(request)
    const cur = aggregate(range.from, range.to)
    const prev = previousPeriod(range.from, range.to)
    const before = aggregate(prev.from, prev.to)
    const bookings = Math.round(cur.seatsSold / 1.6)
    const summary: SalesSummary = {
      range,
      bookings,
      seatsSold: cur.seatsSold,
      ticketsIssued: Math.round(cur.seatsSold * 0.94),
      cancellations: Math.round(bookings * 0.035),
      seatsSoldChangePct: pctChange(cur.seatsSold, before.seatsSold),
    }
    return HttpResponse.json(summary)
  }),

  http.get(apiPath('/sales/by-channel'), ({ request }) => {
    const range = rangeFrom(request)
    const cur = aggregate(range.from, range.to)
    const rows: SalesByChannel[] = (Object.entries(CHANNEL_SHARE) as [SalesChannel, number][]).map(([channel, share]) => ({
      channel,
      seatsSold: Math.round(cur.seatsSold * share),
      revenue: Math.round(cur.totalRevenue * share),
    }))
    return HttpResponse.json(rows)
  }),

  http.get(apiPath('/revenue/summary'), ({ request }) => {
    const range = rangeFrom(request)
    const cur = aggregate(range.from, range.to)
    const prev = previousPeriod(range.from, range.to)
    const before = aggregate(prev.from, prev.to)
    const summary: RevenueSummary = {
      range,
      currency: 'BDT',
      totalRevenue: cur.totalRevenue,
      passengerRevenue: cur.passengerRevenue,
      ancillaryRevenue: cur.ancillaryRevenue,
      rask: Math.round((cur.totalRevenue / cur.ask) * 100) / 100,
      totalRevenueChangePct: pctChange(cur.totalRevenue, before.totalRevenue),
    }
    return HttpResponse.json(summary)
  }),

  http.get(apiPath('/revenue/trend'), ({ request }) => {
    const range = rangeFrom(request)
    const points: RevenueTrendPoint[] = eachDay(range.from, range.to).map((date) => {
      const day = aggregate(date, date)
      return { date, revenue: day.totalRevenue, bookings: Math.round(day.seatsSold / 1.6) }
    })
    return HttpResponse.json(points)
  }),

  http.get(apiPath('/revenue/by-route'), ({ request }) => {
    const range = rangeFrom(request)
    const days = eachDay(range.from, range.to)
    const rows: RouteRevenue[] = ROUTES.map((route) => {
      let capacity = 0, seatsSold = 0, revenue = 0
      for (const date of days) {
        const d = routeDay(route, date)
        capacity += d.capacity
        seatsSold += d.seatsSold
        revenue += Math.round(d.passengerRevenue * (1 + ANCILLARY_RATIO))
      }
      return {
        route: routeKey(route),
        origin: route.origin,
        destination: route.destination,
        flights: route.flightsPerDay * days.length,
        capacity,
        seatsSold,
        loadFactorPct: Math.round((seatsSold / capacity) * 100),
        revenue,
      }
    })
    return HttpResponse.json(rows.sort((a, b) => b.revenue - a.revenue))
  }),

  http.get(apiPath('/dcs/summary'), ({ request }) => {
    const date = new URL(request.url).searchParams.get('date') || todayIso()
    const flights = dcsFlights(date)
    const sum = (f: (x: DcsFlight) => number) => flights.reduce((s, x) => s + f(x), 0)
    const departed = flights.filter((f) => f.status === 'DEPARTED' || f.status === 'DELAYED')
    const onTime = departed.filter((f) => f.status === 'DEPARTED').length
    const paxBooked = sum((f) => f.paxBooked)
    const paxCheckedIn = sum((f) => f.paxCheckedIn)
    const summary: DcsSummary = {
      date,
      flightsScheduled: flights.length,
      flightsOpenForCheckIn: flights.filter((f) => f.status === 'CHECK_IN_OPEN').length,
      paxBooked,
      paxCheckedIn,
      paxBoarded: sum((f) => f.paxBoarded),
      checkInRatePct: paxBooked ? Math.round((paxCheckedIn / paxBooked) * 100) : 0,
      onTimePerformancePct: departed.length ? Math.round((onTime / departed.length) * 100) : 100,
    }
    return HttpResponse.json(summary)
  }),

  http.get(apiPath('/dcs/flights'), ({ request }) => {
    const date = new URL(request.url).searchParams.get('date') || todayIso()
    return HttpResponse.json(dcsFlights(date))
  }),
]
