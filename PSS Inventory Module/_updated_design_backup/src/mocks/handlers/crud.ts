import { http, HttpResponse } from 'msw'
import type { ApiErrorBody, Paginated } from '@/api/types'
import { logActivity, MOCK_USER, persist, table } from '../db'
import { apiPath } from './util'

/** Fields every CRUD entity carries; the handler maintains the audit ones. */
interface BaseRow {
  id: number
  createdAt: string
  updatedAt: string
  updatedBy: string
  status?: 'active' | 'inactive'
}

export type FieldErrors = Record<string, string>

interface CrudOptions<T extends BaseRow, Input> {
  /** URL segment, e.g. "/aircraft-types". */
  path: string
  /** Table name in the mock db, also the activity-log entityType. */
  entityType: string
  seed: () => Omit<T, 'id'>[]
  label: (row: T) => string
  /** Return field errors, or {} when valid. `rows` excludes the row being edited. */
  validate: (input: Input, otherRows: T[]) => FieldErrors
  /** Fields that must be unique → a clash returns 409 instead of 400. */
  conflictFields?: string[]
  /** Query-string filter. Return true to keep the row. */
  filter?: (row: T, q: URLSearchParams) => boolean
  /** Sort for list responses; receives the query so ?sort=&dir= can be honoured. */
  sort?: (a: T, b: T, q: URLSearchParams) => number
  /** Normalise input before storing (trim, uppercase, etc.). */
  normalize?: (input: Input) => Input
  /** Human-readable diff for update log entries. */
  describeUpdate?: (before: T, after: T) => string
  describeCreate?: (row: T) => string
  statusLabel?: (s: string) => string
  /** Return a message to refuse a status change (400), e.g. a draft that isn't complete. */
  beforeStatus?: (row: T, status: 'active' | 'inactive') => string | null
  /** Return a message to refuse deletion (409), e.g. the record is still referenced. */
  beforeDelete?: (row: T) => string | null
  /** Side effects after a successful create (before = null) or update, e.g. starting a job. */
  afterSave?: (before: T | null, after: T) => void
}

const nowIso = () => new Date().toISOString()

/**
 * Standard REST handlers for a mock collection:
 *   GET    {path}?page&pageSize&...filters   → Paginated<T>
 *   GET    {path}/:id                        → T
 *   POST   {path}                            → 201 T
 *   PUT    {path}/:id                        → T
 *   PATCH  {path}/:id/status {status}        → T   (only if rows have a status)
 *   DELETE {path}/:id                        → 204
 * Every mutation writes an activity-log entry.
 */
export function createCrudHandlers<T extends BaseRow, Input extends object>(o: CrudOptions<T, Input>) {
  const t = () => table<T>(o.entityType, o.seed)
  const notFound = () => HttpResponse.json<ApiErrorBody>({ message: 'Record not found' }, { status: 404 })
  const invalid = (errors: FieldErrors) =>
    HttpResponse.json<ApiErrorBody>(
      { message: 'Validation failed', errors },
      { status: Object.keys(errors).some((k) => o.conflictFields?.includes(k)) ? 409 : 400 },
    )
  const statusLabel = o.statusLabel ?? ((s: string) => s)

  return [
    http.get(apiPath(o.path), ({ request }) => {
      const q = new URL(request.url).searchParams
      let items = o.filter ? t().rows.filter((r) => o.filter!(r, q)) : [...t().rows]
      if (o.sort) items = items.sort((a, b) => o.sort!(a, b, q))
      const pageSize = Math.min(Math.max(Number(q.get('pageSize')) || 15, 1), 1000)
      const page = Math.max(Number(q.get('page')) || 1, 1)
      const start = (page - 1) * pageSize
      return HttpResponse.json<Paginated<T>>({ items: items.slice(start, start + pageSize), total: items.length, page, pageSize })
    }),

    http.get(apiPath(`${o.path}/:id`), ({ params }) => {
      const row = t().rows.find((r) => r.id === Number(params.id))
      return row ? HttpResponse.json(row) : notFound()
    }),

    http.post(apiPath(o.path), async ({ request }) => {
      const raw = (await request.json()) as Input
      const input = o.normalize ? o.normalize(raw) : raw
      const errors = o.validate(input, t().rows)
      if (Object.keys(errors).length) return invalid(errors)
      const ts = nowIso()
      const row = { ...input, id: t().nextId++, createdAt: ts, updatedAt: ts, updatedBy: MOCK_USER } as unknown as T
      t().rows.unshift(row)
      logActivity(o.entityType, String(row.id), o.label(row), 'create', o.describeCreate?.(row) ?? `Created ${o.label(row)}`)
      o.afterSave?.(null, row)
      persist()
      return HttpResponse.json(row, { status: 201 })
    }),

    http.put(apiPath(`${o.path}/:id`), async ({ params, request }) => {
      const rows = t().rows
      const idx = rows.findIndex((r) => r.id === Number(params.id))
      if (idx === -1) return notFound()
      const raw = (await request.json()) as Input
      const input = o.normalize ? o.normalize(raw) : raw
      const errors = o.validate(input, rows.filter((_, i) => i !== idx))
      if (Object.keys(errors).length) return invalid(errors)
      const before = rows[idx]
      const after = { ...before, ...input, id: before.id, updatedAt: nowIso(), updatedBy: MOCK_USER } as T
      rows[idx] = after
      logActivity(o.entityType, String(after.id), o.label(after), 'update', o.describeUpdate?.(before, after) ?? `Updated ${o.label(after)}`)
      o.afterSave?.(before, after)
      persist()
      return HttpResponse.json(after)
    }),

    http.patch(apiPath(`${o.path}/:id/status`), async ({ params, request }) => {
      const row = t().rows.find((r) => r.id === Number(params.id))
      if (!row) return notFound()
      const { status } = (await request.json()) as { status: string }
      if (status !== 'active' && status !== 'inactive') return HttpResponse.json<ApiErrorBody>({ message: 'Invalid status' }, { status: 400 })
      const refusal = o.beforeStatus?.(row, status)
      if (refusal) return HttpResponse.json<ApiErrorBody>({ message: refusal }, { status: 400 })
      const previous = row.status ?? 'active'
      Object.assign(row, { status, updatedAt: nowIso(), updatedBy: MOCK_USER })
      logActivity(o.entityType, String(row.id), o.label(row), 'status', `Status: ${statusLabel(previous)} → ${statusLabel(status)}`)
      persist()
      return HttpResponse.json(row)
    }),

    http.delete(apiPath(`${o.path}/:id`), ({ params }) => {
      const tb = t()
      const row = tb.rows.find((r) => r.id === Number(params.id))
      if (!row) return notFound()
      const blocked = o.beforeDelete?.(row)
      if (blocked) return HttpResponse.json<ApiErrorBody>({ message: blocked }, { status: 409 })
      tb.rows = tb.rows.filter((r) => r.id !== row.id)
      logActivity(o.entityType, String(row.id), o.label(row), 'delete', `Deleted ${o.label(row)}`)
      persist()
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}

// ---------- small helpers for filters / validation / diffs ----------

/** Case-insensitive "contains" over several fields for a `search` query param. */
export const matchesSearch = (q: URLSearchParams, ...fields: (string | null | undefined)[]) => {
  const s = q.get('search')?.trim().toLowerCase()
  return !s || fields.some((f) => f?.toLowerCase().includes(s))
}

/** Exact-match filter: passes when the param is absent. */
export const matchesParam = (q: URLSearchParams, key: string, value: unknown) => {
  const v = q.get(key)
  return !v || String(value) === v
}

export function diff<T>(before: T, after: T, fields: { key: keyof T; label: string; fmt?: (v: T[keyof T]) => string }[]): string {
  const changes = fields
    .filter((f) => JSON.stringify(before[f.key]) !== JSON.stringify(after[f.key]))
    .map((f) => {
      const fmt = f.fmt ?? ((v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v)))
      return `${f.label}: ${fmt(before[f.key])} → ${fmt(after[f.key])}`
    })
  return changes.length ? changes.join('; ') : 'No changes'
}

export const isPositiveNumber = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0

/** Generic ?sort=<field>&dir=asc|desc comparator over the given sortable fields. */
export function sortBy<T>(fields: (keyof T)[], fallback: keyof T) {
  return (a: T, b: T, q: URLSearchParams) => {
    const f = (fields as string[]).includes(q.get('sort') ?? '') ? (q.get('sort') as keyof T) : fallback
    const dir = q.get('dir') === 'desc' ? -1 : 1
    const av = a[f], bv = b[f]
    const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv))
    return cmp * dir
  }
}
