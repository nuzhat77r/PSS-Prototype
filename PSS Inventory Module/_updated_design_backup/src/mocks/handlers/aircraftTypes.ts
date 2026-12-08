import { http, HttpResponse } from 'msw'
import type { AircraftType, AircraftTypeInput } from '@/api/types'
import { AIRCRAFT_MODELS } from '../seed/aircraftModels'
import { createCrudHandlers, diff, matchesSearch, type FieldErrors } from './crud'
import { apiPath } from './util'

const MODEL_BY_CODE = new Map(AIRCRAFT_MODELS.map((m) => [m.code, m]))
const WEIGHTS = [
  ['manWeight', 'Man'],
  ['womanWeight', 'Woman'],
  ['childWeight', 'Child'],
  ['infantWeight', 'Infant'],
] as const

const seedTs = '2026-01-10T09:00:00Z'
// Prototype seed, de-duplicated: it held several rows per model with conflicting weights.
const SEED: [string, number, number, number, number][] = [
  ['ATT', 80, 75, 35, 10],
  ['738', 82, 77, 36, 11],
  ['7M8', 81, 76, 36, 10],
  ['DH4', 79, 74, 34, 9],
  ['333', 83, 78, 37, 11],
  ['312', 80, 75, 35, 10],
]

function validate(input: AircraftTypeInput, others: AircraftType[]): FieldErrors {
  const errors: FieldErrors = {}
  if (!input.code || !MODEL_BY_CODE.has(input.code)) errors.code = 'Select an aircraft type from the list'
  else if (others.some((o) => o.code === input.code)) errors.code = `Weights for ${input.code} already exist — edit that record instead`
  for (const [key, label] of WEIGHTS) {
    const v = input[key]
    if (typeof v !== 'number' || !Number.isFinite(v)) errors[key] = `${label} weight is required`
    else if (v <= 0 || v > 200) errors[key] = `${label} weight must be between 0 and 200 kg`
  }
  return errors
}

export const aircraftTypeHandlers = [
  http.get(apiPath('/reference/aircraft-models'), () => HttpResponse.json(AIRCRAFT_MODELS)),

  ...createCrudHandlers<AircraftType, AircraftTypeInput>({
    path: '/aircraft-types',
    entityType: 'aircraft-type',
    seed: () =>
      SEED.map(([code, manWeight, womanWeight, childWeight, infantWeight]) => ({
        code,
        description: MODEL_BY_CODE.get(code)!.description,
        manWeight, womanWeight, childWeight, infantWeight,
        createdAt: seedTs, updatedAt: seedTs, updatedBy: 'Admin',
      })),
    label: (r) => `${r.code} - ${r.description}`,
    // Description always comes from the catalogue, never from the client.
    normalize: (i) => ({ ...i, description: MODEL_BY_CODE.get(i.code)?.description ?? '' }) as AircraftTypeInput,
    validate,
    conflictFields: ['code'],
    filter: (r, q) => matchesSearch(q, r.code, r.description),
    describeCreate: (r) => WEIGHTS.map(([k, l]) => `${l}: ${r[k]} kg`).join('; '),
    describeUpdate: (b, a) => diff(b, a, [{ key: 'code', label: 'Type' }, ...WEIGHTS.map(([key, label]) => ({ key, label, fmt: (v: unknown) => `${v} kg` }))]),
  }),
]
