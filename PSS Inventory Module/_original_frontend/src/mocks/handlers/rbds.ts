import type { Combinability, Rbd, RbdInput, SalesChannelKey } from '@/api/types'
import { formatDuration } from '@/utils/duration'
import { table } from '../db'
import { DEFAULT_TIME_LIMITS, RBD_SEED } from '../seed/rbds'
import { createCrudHandlers, diff, matchesParam, matchesSearch, sortBy, type FieldErrors } from './crud'

export const CHANNELS: SalesChannelKey[] = ['backOffice', 'frontOffice', 'extranetAgency', 'gds']
const COMBINABILITY: Combinability[] = ['NOT_APPLICABLE', 'NOT_COMBINABLE', 'FULLY_COMBINABLE', 'PARTIALLY_COMBINABLE', 'COMBINATION_ONLY']
const ts = '2026-01-05T09:00:00Z'
const isInt = (v: unknown) => Number.isInteger(v)

function validate(i: RbdInput, others: Rbd[]): FieldErrors {
  const e: FieldErrors = {}
  if (!/^[A-Z]$/.test(i.code)) e.code = 'RBD code must be a single letter A–Z'
  else if (others.some((o) => o.code === i.code)) e.code = `RBD ${i.code} already exists`
  if (!i.name?.trim()) e.name = 'Name is required'
  if (!isInt(i.level) || i.level < 0 || i.level > 200) e.level = 'Level must be a whole number from 0 to 200'
  if (i.status !== 'active' && i.status !== 'inactive') e.status = 'Status is required'
  if (i.ffpClass !== 'NO_FFP' && i.ffpClass !== 'FFP_ONLY') e.ffpClass = 'FFP class is required'
  if (!COMBINABILITY.includes(i.combinability)) e.combinability = 'Select a combinability type'
  if (i.maxAvailability !== null && (!isInt(i.maxAvailability) || i.maxAvailability < 0)) e.maxAvailability = 'Must be a whole number ≥ 0'

  // Time-limit bands, per channel: from > to, non-negative, no overlapping windows.
  for (const ch of CHANNELS) {
    const rules = i.timeLimits?.channels?.[ch] ?? []
    rules.forEach((r, idx) => {
      const k = `timeLimits.${ch}.${idx}`
      if ([r.fromMinutes, r.toMinutes, r.afterBookingMinutes, r.beforeFlightMinutes].some((v) => !isInt(v) || v < 0)) e[k] = 'All values must be whole numbers ≥ 0'
      else if (r.fromMinutes <= r.toMinutes) e[k] = '"From" must be further from departure than "To"'
      else if (r.afterBookingMinutes === 0) e[k] = '"After booking" must be greater than 0'
    })
    const sorted = rules.map((r, idx) => ({ ...r, idx })).sort((a, b) => b.fromMinutes - a.fromMinutes)
    for (let n = 1; n < sorted.length; n++) {
      if (sorted[n].fromMinutes > sorted[n - 1].toMinutes && !e[`timeLimits.${ch}.${sorted[n].idx}`])
        e[`timeLimits.${ch}.${sorted[n].idx}`] = `Overlaps the ${formatDuration(sorted[n - 1].fromMinutes)} – ${formatDuration(sorted[n - 1].toMinutes)} band`
    }
  }
  return e
}

const seedRbds = (): Omit<Rbd, 'id'>[] =>
  RBD_SEED.map((r) => ({
    ...r,
    timeLimits: { enabled: true, channels: structuredClone(DEFAULT_TIME_LIMITS) },
    createdAt: ts,
    updatedAt: ts,
    updatedBy: 'System',
  }))

/** The RBD table, for handlers that validate against active RBDs. */
export const rbdTable = () => table<Rbd>('rbd', seedRbds)

const bandCount = (r: Rbd) => CHANNELS.map((c) => r.timeLimits.channels[c].length).join('/')

export const rbdHandlers = createCrudHandlers<Rbd, RbdInput>({
  path: '/rbds',
  entityType: 'rbd',
  seed: seedRbds,
  label: (r) => `${r.code} - ${r.name}`,
  normalize: (i) => ({
    ...i,
    code: i.code?.trim().toUpperCase(),
    name: i.name?.trim(),
    // Store each channel's bands furthest-from-departure first.
    timeLimits: {
      enabled: !!i.timeLimits?.enabled,
      channels: Object.fromEntries(CHANNELS.map((c) => [c, [...(i.timeLimits?.channels?.[c] ?? [])].sort((a, b) => b.fromMinutes - a.fromMinutes)])) as Rbd['timeLimits']['channels'],
    },
  }),
  validate,
  conflictFields: ['code'],
  filter: (r, q) => matchesSearch(q, r.code, r.name, String(r.level)) && matchesParam(q, 'status', r.status),
  sort: sortBy<Rbd>(['code', 'name', 'level'], 'code'),
  statusLabel: (s) => (s === 'active' ? 'Active' : 'Deactivated'),
  describeCreate: (r) => `Level ${r.level}, ${r.broadcastToGds ? 'broadcast to GDS' : 'not broadcast'}, ${r.combinability.toLowerCase().replace(/_/g, ' ')}`,
  describeUpdate: (b, a) =>
    diff(b, a, [
      { key: 'name', label: 'Name' },
      { key: 'code', label: 'Code' },
      { key: 'level', label: 'Level' },
      { key: 'status', label: 'Status' },
      { key: 'broadcastToGds', label: 'Broadcast to GDS', fmt: (v) => (v ? 'Yes' : 'No') },
      { key: 'ffpClass', label: 'FFP class' },
      { key: 'maxAvailability', label: 'Max availability' },
      { key: 'combinability', label: 'Combinability' },
      { key: 'timeLimits', label: 'Time limits (BO/FO/Agency/GDS bands)', fmt: (v) => { const t = v as Rbd['timeLimits']; return `${t.enabled ? 'on' : 'off'} ${bandCount({ timeLimits: t } as Rbd)}` } },
    ]),
})
