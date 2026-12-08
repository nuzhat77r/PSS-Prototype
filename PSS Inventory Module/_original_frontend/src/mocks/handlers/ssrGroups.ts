import { http, HttpResponse } from 'msw'
import type { SsrGroup, SsrGroupInput } from '@/api/types'
import { SSR_CATALOG, SSR_GROUP_SEED } from '../seed/ssr'
import { createCrudHandlers, diff, matchesSearch, sortBy, type FieldErrors } from './crud'
import { apiPath } from './util'

const KNOWN = new Set(SSR_CATALOG.map((s) => s.code))
const ts = '2026-01-15T09:00:00Z'

function validate(i: SsrGroupInput, others: SsrGroup[]): FieldErrors {
  const e: FieldErrors = {}
  if (!i.name) e.name = 'Group name is required'
  else if (i.name.length > 60) e.name = 'Keep the name under 60 characters'
  else if (others.some((o) => o.name.toLowerCase() === i.name.toLowerCase())) e.name = `A group named "${i.name}" already exists`
  if (i.description.length > 200) e.description = 'Description must be 200 characters or fewer'
  const unknown = i.codes.filter((c) => !KNOWN.has(c))
  if (!i.codes.length) e.codes = 'Select at least one SSR code'
  else if (unknown.length) e.codes = `Unknown SSR codes: ${unknown.join(', ')}`
  return e
}

export const ssrGroupHandlers = [
  http.get(apiPath('/reference/ssr-codes'), () => HttpResponse.json(SSR_CATALOG)),

  ...createCrudHandlers<SsrGroup, SsrGroupInput>({
    path: '/ssr-groups',
    entityType: 'ssr-group',
    seed: () => SSR_GROUP_SEED.map((g) => ({ ...g, createdAt: ts, updatedAt: ts, updatedBy: 'Admin' })),
    label: (r) => r.name,
    normalize: (i) => ({
      name: (i.name ?? '').trim(),
      description: (i.description ?? '').trim(),
      codes: [...new Set((i.codes ?? []).map((c) => c.trim().toUpperCase()).filter(Boolean))],
    }),
    validate,
    conflictFields: ['name'],
    filter: (r, q) => {
      const codes = (q.get('codes') ?? '').split(',').filter(Boolean)
      return matchesSearch(q, r.name, r.description) && (!codes.length || codes.some((c) => r.codes.includes(c)))
    },
    sort: sortBy<SsrGroup>(['name'], 'name'),
    describeCreate: (r) => `Codes: ${r.codes.join(', ')}`,
    describeUpdate: (b, a) =>
      diff(b, a, [
        { key: 'name', label: 'Name' },
        { key: 'description', label: 'Description' },
        { key: 'codes', label: 'Codes', fmt: (v) => (v as string[]).join(', ') },
      ]),
  }),
]
