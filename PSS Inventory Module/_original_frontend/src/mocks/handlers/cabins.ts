import { http, HttpResponse } from 'msw'
import type { AircraftCabin, AircraftCabinInput, ApiErrorBody, Paginated } from '@/api/types'
import { db, logActivity, MOCK_USER, persist } from '../db'
import { apiPath } from './util'

const ENTITY = 'aircraft-cabin'
const label = (c: Pick<AircraftCabin, 'name' | 'code'>) => `${c.name} (${c.code})`
const yn = (v: string) => (v === 'yes' ? 'Yes' : 'No')

function validate(input: Partial<AircraftCabinInput>, excludeId?: number): ApiErrorBody | null {
  const errors: Record<string, string> = {}
  if (!input.name?.trim()) errors.name = 'Cabin name is required'
  if (!input.code || !/^[A-Z]$/.test(input.code)) errors.code = 'Cabin code must be a single letter A–Z'
  else if (db.cabins.some((c) => c.code === input.code && c.id !== excludeId)) errors.code = `Cabin code ${input.code} is already in use`
  if (input.status !== 'active' && input.status !== 'inactive') errors.status = 'Status is required'
  for (const key of ['showBO', 'showFO', 'showAgency'] as const) {
    if (input[key] !== 'yes' && input[key] !== 'no') errors[key] = 'Must be yes or no'
  }
  return Object.keys(errors).length ? { message: 'Validation failed', errors } : null
}

function describeChanges(before: AircraftCabin, after: AircraftCabinInput): string {
  const changes: string[] = []
  if (before.name !== after.name) changes.push(`Name: ${before.name} → ${after.name}`)
  if (before.code !== after.code) changes.push(`Code: ${before.code} → ${after.code}`)
  if (before.status !== after.status) changes.push(`Status: ${before.status} → ${after.status}`)
  if (before.showBO !== after.showBO) changes.push(`Show BO: ${yn(before.showBO)} → ${yn(after.showBO)}`)
  if (before.showFO !== after.showFO) changes.push(`Show FO: ${yn(before.showFO)} → ${yn(after.showFO)}`)
  if (before.showAgency !== after.showAgency) changes.push(`Show Agency: ${yn(before.showAgency)} → ${yn(after.showAgency)}`)
  return changes.length ? changes.join('; ') : 'No changes'
}

const notFound = () => HttpResponse.json<ApiErrorBody>({ message: 'Cabin not found' }, { status: 404 })

export const cabinHandlers = [
  http.get(apiPath('/aircraft-cabins'), ({ request }) => {
    const q = new URL(request.url).searchParams
    const name = q.get('name')?.toLowerCase() ?? ''
    const code = q.get('code')?.toUpperCase() ?? ''
    const items = db.cabins.filter(
      (c) =>
        (!q.get('status') || c.status === q.get('status')) &&
        (!name || c.name.toLowerCase().includes(name)) &&
        (!code || c.code.includes(code)) &&
        (!q.get('showBO') || c.showBO === q.get('showBO')) &&
        (!q.get('showFO') || c.showFO === q.get('showFO')) &&
        (!q.get('showAgency') || c.showAgency === q.get('showAgency')),
    )
    const pageSize = Math.min(Math.max(Number(q.get('pageSize')) || 15, 1), 1000)
    const page = Math.max(Number(q.get('page')) || 1, 1)
    const start = (page - 1) * pageSize
    return HttpResponse.json<Paginated<AircraftCabin>>({ items: items.slice(start, start + pageSize), total: items.length, page, pageSize })
  }),

  http.get(apiPath('/aircraft-cabins/:id'), ({ params }) => {
    const cabin = db.cabins.find((c) => c.id === Number(params.id))
    return cabin ? HttpResponse.json(cabin) : notFound()
  }),

  http.post(apiPath('/aircraft-cabins'), async ({ request }) => {
    const input = (await request.json()) as AircraftCabinInput
    const error = validate(input)
    if (error) return HttpResponse.json(error, { status: error.errors?.code?.includes('in use') ? 409 : 400 })
    const now = new Date().toISOString()
    const cabin: AircraftCabin = { ...input, name: input.name.trim(), id: db.nextCabinId++, createdAt: now, updatedAt: now, updatedBy: MOCK_USER }
    db.cabins.unshift(cabin)
    logActivity(ENTITY, String(cabin.id), label(cabin), 'create', `Created cabin ${cabin.name} with code ${cabin.code}`)
    persist()
    return HttpResponse.json(cabin, { status: 201 })
  }),

  http.put(apiPath('/aircraft-cabins/:id'), async ({ params, request }) => {
    const idx = db.cabins.findIndex((c) => c.id === Number(params.id))
    if (idx === -1) return notFound()
    const input = (await request.json()) as AircraftCabinInput
    const error = validate(input, db.cabins[idx].id)
    if (error) return HttpResponse.json(error, { status: error.errors?.code?.includes('in use') ? 409 : 400 })
    const before = db.cabins[idx]
    const updated: AircraftCabin = { ...before, ...input, name: input.name.trim(), updatedAt: new Date().toISOString(), updatedBy: MOCK_USER }
    db.cabins[idx] = updated
    logActivity(ENTITY, String(updated.id), label(updated), 'update', describeChanges(before, input))
    persist()
    return HttpResponse.json(updated)
  }),

  http.patch(apiPath('/aircraft-cabins/:id/status'), async ({ params, request }) => {
    const cabin = db.cabins.find((c) => c.id === Number(params.id))
    if (!cabin) return notFound()
    const { status } = (await request.json()) as { status: string }
    if (status !== 'active' && status !== 'inactive') return HttpResponse.json<ApiErrorBody>({ message: 'Invalid status' }, { status: 400 })
    const previous = cabin.status
    Object.assign(cabin, { status, updatedAt: new Date().toISOString(), updatedBy: MOCK_USER })
    logActivity(ENTITY, String(cabin.id), label(cabin), 'status', `Status: ${previous} → ${status}`)
    persist()
    return HttpResponse.json(cabin)
  }),

  http.delete(apiPath('/aircraft-cabins/:id'), ({ params }) => {
    const cabin = db.cabins.find((c) => c.id === Number(params.id))
    if (!cabin) return notFound()
    db.cabins = db.cabins.filter((c) => c.id !== cabin.id)
    logActivity(ENTITY, String(cabin.id), label(cabin), 'delete', `Deleted cabin ${cabin.name} (${cabin.code})`)
    persist()
    return new HttpResponse(null, { status: 204 })
  }),
]
