import type { Continent, MetroCity, MetroCityInput } from '@/api/types'
import { METRO_SEED } from '../seed/metroCities'
import { createCrudHandlers, diff, matchesParam, matchesSearch, sortBy, type FieldErrors } from './crud'

const CONTINENTS: Continent[] = ['Africa', 'Americas', 'Asia', 'Europe', 'Oceania']
const IATA_RE = /^[A-Z]{3}$/
const ts = '2026-01-08T09:00:00Z'

function validate(i: MetroCityInput, others: MetroCity[]): FieldErrors {
  const e: FieldErrors = {}
  if (!IATA_RE.test(i.code)) e.code = 'Metro code must be 3 letters, e.g. LON'
  else if (others.some((o) => o.code === i.code)) e.code = `Metro code ${i.code} already exists`
  if (!i.name) e.name = 'City name is required'
  if (!i.country) e.country = 'Country is required'
  if (!CONTINENTS.includes(i.continent)) e.continent = 'Select a continent'
  const bad = i.airports.filter((a) => !IATA_RE.test(a))
  if (bad.length) e.airports = `Not valid IATA codes: ${bad.join(', ')}`
  else if (new Set(i.airports).size < 2) e.airports = 'A metropolitan code groups at least 2 airports'
  else {
    const clash = i.airports.map((a) => ({ a, owner: others.find((o) => o.airports.includes(a)) })).filter((x) => x.owner)
    if (clash.length) e.airports = clash.map((c) => `${c.a} already belongs to ${c.owner!.code}`).join('; ')
  }
  return e
}

export const metroCityHandlers = createCrudHandlers<MetroCity, MetroCityInput>({
  path: '/metro-cities',
  entityType: 'metro-city',
  seed: () => METRO_SEED.map((m) => ({ ...m, createdAt: ts, updatedAt: ts, updatedBy: 'Admin' })),
  label: (r) => `${r.code} - ${r.name}`,
  normalize: (i) => ({
    ...i,
    code: (i.code ?? '').trim().toUpperCase(),
    name: (i.name ?? '').trim(),
    country: (i.country ?? '').trim(),
    airports: [...new Set((i.airports ?? []).map((a) => a.trim().toUpperCase()).filter(Boolean))],
  }),
  validate,
  conflictFields: ['code'],
  filter: (r, q) => matchesSearch(q, r.code, r.name, r.country, ...r.airports) && matchesParam(q, 'continent', r.continent),
  sort: sortBy<MetroCity>(['code'], 'code'),
  describeCreate: (r) => `Airports: ${r.airports.join(', ')}`,
  describeUpdate: (b, a) =>
    diff(b, a, [
      { key: 'code', label: 'Code' },
      { key: 'name', label: 'Name' },
      { key: 'country', label: 'Country' },
      { key: 'continent', label: 'Continent' },
      { key: 'airports', label: 'Airports', fmt: (v) => (v as string[]).join(', ') },
    ]),
})
