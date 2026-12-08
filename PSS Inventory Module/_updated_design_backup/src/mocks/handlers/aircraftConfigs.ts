import type { AircraftConfig, AircraftConfigInput } from '@/api/types'
import { db, table } from '../db'
import { AIRCRAFT_MODELS } from '../seed/aircraftModels'
import { createCrudHandlers, diff, matchesParam, matchesSearch, type FieldErrors } from './crud'

const MODEL_BY_CODE = new Map(AIRCRAFT_MODELS.map((m) => [m.code, m.description]))
const REG_RE = /^[A-Z0-9]{1,2}-[A-Z0-9]{2,5}$|^N[0-9]{1,5}[A-Z]{0,2}$/
const AIRLINE_RE = /^[A-Z0-9]{2}$/
const ts = '2026-01-12T09:00:00Z'

// Prototype seed, with its model codes mapped onto the IATA catalogue
// (AT7→ATT, 310→312, 748→74H, 773 "777-300ER"→77W).
const SEED: [string, string, number, number, 'active' | 'inactive', [string, number][]][] = [
  ['ATT', 'S2-AGE', 70, 1, 'active', [['Y', 70]]],
  ['738', 'S2-AGF', 162, 2, 'active', [['J', 12], ['Y', 150]]],
  ['7M8', 'S2-AGG', 200, 3, 'active', [['J', 8], ['Y', 192]]],
  ['DH4', 'S2-AGH', 78, 1, 'active', [['Y', 78]]],
  ['333', 'S2-AGI', 300, 4, 'active', [['J', 30], ['W', 24], ['Y', 246]]],
  ['312', 'S2-AGJ', 240, 3, 'active', [['J', 20], ['Y', 220]]],
  ['77W', 'S2-AGK', 396, 5, 'active', [['F', 8], ['J', 42], ['W', 28], ['Y', 318]]],
  ['320', 'S2-AGL', 180, 2, 'inactive', [['Y', 180]]],
  ['789', 'S2-AGM', 296, 6, 'active', [['J', 30], ['W', 21], ['Y', 245]]],
  ['359', 'S2-AGN', 325, 4, 'active', [['J', 36], ['W', 24], ['Y', 265]]],
  ['ATT', 'S2-AGO', 70, 1, 'inactive', [['Y', 70]]],
  ['32Q', 'S2-AGP', 240, 5, 'active', [['J', 16], ['Y', 224]]],
  ['74H', 'S2-AGQ', 410, 8, 'inactive', []],
  ['DH4', 'S2-AGR', 78, 1, 'active', [['Y', 78]]],
  ['388', 'S2-AGS', 555, 4, 'active', []],
  ['738', 'S2-AGT', 162, 2, 'active', [['J', 12], ['Y', 150]]],
  ['312', 'S2-AGU', 240, 3, 'inactive', []],
  ['77W', 'S2-AGV', 396, 5, 'active', []],
]

const intIn = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max

function validate(i: AircraftConfigInput, others: AircraftConfig[]): FieldErrors {
  const e: FieldErrors = {}
  if (!MODEL_BY_CODE.has(i.aircraftCode)) e.aircraftCode = 'Select an aircraft type from the list'
  if (!REG_RE.test(i.registration)) e.registration = 'Registration must look like S2-AJA (prefix, hyphen, 2–5 characters)'
  else if (others.some((o) => o.registration === i.registration)) e.registration = `${i.registration} is already registered`
  if (!AIRLINE_RE.test(i.airline)) e.airline = 'Airline must be a 2-character IATA code, e.g. BS'
  if (i.status !== 'active' && i.status !== 'inactive') e.status = 'Status is required'
  if (!intIn(i.totalSeats, 1, 900)) e.totalSeats = 'Total seats must be a whole number between 1 and 900'
  if (!intIn(i.jumpSeats, 0, 20)) e.jumpSeats = 'Jump seats must be between 0 and 20'

  // Cabin layout: known active cabins, no duplicates, seats sum to total.
  const activeCabins = new Set(db.cabins.filter((c) => c.status === 'active').map((c) => c.code))
  const seen = new Set<string>()
  i.cabins.forEach((c, idx) => {
    if (!activeCabins.has(c.cabinCode)) e[`cabins.${idx}.cabinCode`] = 'Select an active cabin'
    else if (seen.has(c.cabinCode)) e[`cabins.${idx}.cabinCode`] = 'Each cabin can appear once'
    seen.add(c.cabinCode)
    if (!intIn(c.seats, 1, 900)) e[`cabins.${idx}.seats`] = 'Enter seats (1–900)'
  })
  const sum = i.cabins.reduce((s, c) => s + (Number(c.seats) || 0), 0)
  if (i.cabins.length && !e.totalSeats && sum !== i.totalSeats) e.cabins = `Cabin seats add up to ${sum}, but total seats is ${i.totalSeats}`

  if (i.totalAllowedWeightKg !== null && !(i.totalAllowedWeightKg > 0)) e.totalAllowedWeightKg = 'Must be greater than 0'
  if (i.maxWeightKg !== null && !(i.maxWeightKg > 0)) e.maxWeightKg = 'Must be greater than 0'
  if (i.totalAllowedWeightKg !== null && i.maxWeightKg !== null && i.maxWeightKg > i.totalAllowedWeightKg)
    e.maxWeightKg = 'Max weight cannot exceed total allowed weight'
  if (i.alertThresholdPct !== null && !intIn(i.alertThresholdPct, 1, 100)) e.alertThresholdPct = 'Enter a percentage from 1 to 100'
  return e
}

export const seedAircraftConfigs = (): Omit<AircraftConfig, 'id'>[] =>
  SEED.map(([aircraftCode, registration, totalSeats, jumpSeats, status, cabins]) => ({
    aircraftCode,
    aircraftType: MODEL_BY_CODE.get(aircraftCode)!,
    registration,
    airline: 'BS',
    status,
    totalSeats,
    jumpSeats,
    cabins: cabins.map(([cabinCode, seats]) => ({ cabinCode, seats })),
    modifiableByExternal: false,
    totalAllowedWeightKg: null,
    maxWeightKg: null,
    alertThresholdPct: null,
    operationalStatus: status === 'active' ? 'available' : 'unavailable',
    restrictions: [],
    ssrStock: [],
    ssrReplace: false,
    statusSchedule: [],
    statusProcessed: [],
    createdAt: ts,
    updatedAt: ts,
    updatedBy: 'Admin',
  }))

/** The fleet table, for other handlers that validate against it. */
export const aircraftTable = () => table<AircraftConfig>('aircraft-config', seedAircraftConfigs)

const cabinsText = (c: AircraftConfig['cabins']) => (c.length ? c.map((x) => `${x.cabinCode}${x.seats}`).join(' ') : '—')

export const aircraftConfigHandlers = createCrudHandlers<AircraftConfig, AircraftConfigInput>({
  path: '/aircraft-configurations',
  entityType: 'aircraft-config',
  seed: seedAircraftConfigs,
  label: (r) => `${r.registration} (${r.aircraftCode})`,
  normalize: (i) =>
    ({
      ...i,
      registration: i.registration.trim().toUpperCase(),
      airline: i.airline.trim().toUpperCase(),
      aircraftType: MODEL_BY_CODE.get(i.aircraftCode) ?? '',
    }) as AircraftConfigInput,
  validate,
  conflictFields: ['registration'],
  filter: (r, q) => matchesSearch(q, r.registration, r.aircraftCode, r.aircraftType, r.airline) && matchesParam(q, 'status', r.status) && matchesParam(q, 'aircraftCode', r.aircraftCode),
  statusLabel: (s) => (s === 'active' ? 'Active' : 'Deactivated'),
  describeCreate: (r) => `Added ${r.aircraftType}, ${r.totalSeats} seats (${cabinsText(r.cabins)})`,
  describeUpdate: (b, a) =>
    diff(b, a, [
      { key: 'status', label: 'Status' },
      { key: 'totalSeats', label: 'Total seats' },
      { key: 'jumpSeats', label: 'Jump seats' },
      { key: 'cabins', label: 'Cabins', fmt: (v) => cabinsText(v as AircraftConfig['cabins']) },
      { key: 'modifiableByExternal', label: 'External edits', fmt: (v) => (v ? 'Allowed' : 'Blocked') },
      { key: 'totalAllowedWeightKg', label: 'Total allowed weight' },
      { key: 'maxWeightKg', label: 'Max weight' },
      { key: 'alertThresholdPct', label: 'Alert threshold %' },
    ]),
})
