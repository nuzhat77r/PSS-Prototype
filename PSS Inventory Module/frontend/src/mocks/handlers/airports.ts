import { http, HttpResponse } from 'msw'
import type { ApiErrorBody, OperatingAirport, Paginated } from '@/api/types'
import { db, logActivity, MOCK_USER, persist } from '../db'
import { apiPath } from './util'

const ENTITY = 'operating-airport'
const label = (a: OperatingAirport) => `${a.name} (${a.iataCode})`
const statusLabel = (s: string) => (s === 'active' ? 'Active' : 'Deactivated')
const notFound = () => HttpResponse.json<ApiErrorBody>({ message: 'Airport not found' }, { status: 404 })

export const airportHandlers = [
  http.get(apiPath('/operating-airports'), ({ request }) => {
    const q = new URL(request.url).searchParams
    const search = q.get('search')?.trim().toLowerCase() ?? ''
    const status = q.get('status')
    const items = db.airports.filter(
      (a) =>
        (!status || a.status === status) &&
        (!search || [a.name, a.iataCode, a.icaoCode ?? '', a.city].some((v) => v.toLowerCase().includes(search))),
    )
    const pageSize = Math.min(Math.max(Number(q.get('pageSize')) || 15, 1), 1000)
    const page = Math.max(Number(q.get('page')) || 1, 1)
    const start = (page - 1) * pageSize
    return HttpResponse.json<Paginated<OperatingAirport>>({ items: items.slice(start, start + pageSize), total: items.length, page, pageSize })
  }),

  http.get(apiPath('/operating-airports/:id'), ({ params }) => {
    const airport = db.airports.find((a) => a.id === Number(params.id))
    return airport ? HttpResponse.json(airport) : notFound()
  }),

  http.patch(apiPath('/operating-airports/:id/status'), async ({ params, request }) => {
    const airport = db.airports.find((a) => a.id === Number(params.id))
    if (!airport) return notFound()
    const { status } = (await request.json()) as { status: string }
    if (status !== 'active' && status !== 'inactive') return HttpResponse.json<ApiErrorBody>({ message: 'Invalid status' }, { status: 400 })
    const previous = airport.status
    Object.assign(airport, { status, updatedAt: new Date().toISOString(), updatedBy: MOCK_USER })
    logActivity(ENTITY, String(airport.id), label(airport), 'status', `Status: ${statusLabel(previous)} → ${statusLabel(status)}`)
    persist()
    return HttpResponse.json(airport)
  }),
]
