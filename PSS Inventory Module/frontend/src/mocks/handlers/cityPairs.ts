import { http, HttpResponse } from 'msw'
import type { CityPair, CityPairInput, IdDocument, Market } from '@/api/types'
import { db, table } from '../db'
import { CITY_PAIR_SEED } from '../seed/cityPairs'
import { createCrudHandlers, diff, matchesParam, type FieldErrors } from './crud'
import { apiPath } from './util'

export const KM_TO_STATUTE_MILES = 0.621371
const ID_DOCS: IdDocument[] = ['All', 'Passport', 'Driver License', 'National ID', 'Visa']
const LANGUAGES = ['English', 'Spanish', 'French', 'Portuguese']

export const APIS_PROFILES = [
  'Not Activated',
  'APIS UAE',
  'APIS Qatar',
  'APIS China',
  'APIS Malaysia',
  'APIS Oman Inbound',
  'APIS Oman Outbound',
  'APIS India Inbound',
  'APIS India Outbound',
  'APIS Singapore Inbound',
  'APIS Singapore Outbound',
  'APIS Thailand Destination',
  'APIS Thailand Departure',
  'APIS Saudi Arabia Inbound',
  'APIS Saudi Arabia OutBound',
  'APIS Document expiration date',
]

const ts = '2026-02-01T09:00:00Z'
const airport = (code: string | null) => (code ? db.airports.find((a) => a.iataCode === code) : undefined)
const routeLabel = (r: Pick<CityPair, 'origin' | 'connection' | 'destination'>) => [r.origin, r.connection, r.destination].filter(Boolean).join(' → ')

function deriveMarket(i: Pick<CityPairInput, 'origin' | 'connection' | 'destination'>): Market {
  const countries = new Set([i.origin, i.connection, i.destination].filter(Boolean).map((c) => airport(c)?.countryCode))
  return countries.size === 1 ? 'Domestic' : 'International'
}

const derive = (i: CityPairInput) => ({
  ...i,
  market: deriveMarket(i),
  distanceMiles: Math.round(i.distanceKm * KM_TO_STATUTE_MILES),
})

const isInt = (v: unknown) => Number.isInteger(v)

function validate(i: CityPairInput, others: CityPair[]): FieldErrors {
  const e: FieldErrors = {}
  for (const [key, label] of [['origin', 'Departure'], ['destination', 'Arrival']] as const) {
    const a = airport(i[key])
    if (!i[key]) e[key] = `${label} airport is required`
    else if (!a) e[key] = `${i[key]} is not an operating airport`
    else if (a.status !== 'active') e[key] = `${i[key]} is deactivated in Operating Airports`
  }
  if (i.connection) {
    const a = airport(i.connection)
    if (!a) e.connection = `${i.connection} is not an operating airport`
    else if (a.status !== 'active') e.connection = `${i.connection} is deactivated in Operating Airports`
    else if (i.connection === i.origin || i.connection === i.destination) e.connection = 'Connection must differ from departure and arrival'
  }
  if (!e.origin && !e.destination && i.origin === i.destination) e.destination = 'Arrival must differ from departure'
  if (!e.origin && !e.destination && !e.connection && others.some((o) => o.origin === i.origin && o.destination === i.destination && (o.connection ?? null) === (i.connection ?? null)))
    e.destination = `Route ${routeLabel(i)} already exists`

  if (!isInt(i.level) || i.level < 1 || i.level > 999) e.level = 'Level must be a whole number from 1 to 999'
  if (!(typeof i.distanceKm === 'number' && i.distanceKm > 0 && i.distanceKm < 25000)) e.distanceKm = 'Distance must be between 0 and 25,000 km'
  if (i.mpm !== null && (!isInt(i.mpm) || i.mpm < 0)) e.mpm = 'MPM must be a whole number ≥ 0'
  if (i.tpm !== null && (!isInt(i.tpm) || i.tpm < 0)) e.tpm = 'TPM must be a whole number ≥ 0'
  if (!e.mpm && !e.tpm && i.mpm !== null && i.tpm !== null && i.mpm < i.tpm) e.mpm = 'MPM (maximum permitted) cannot be less than TPM'
  if (!isInt(i.ffpMiles) || i.ffpMiles < 0) e.ffpMiles = 'FFP miles must be a whole number ≥ 0'
  if (!APIS_PROFILES.includes(i.apis)) e.apis = 'Select an APIS profile'
  if (!ID_DOCS.includes(i.displayedIdCard)) e.displayedIdCard = 'Select a document type'
  if (!LANGUAGES.includes(i.language)) e.language = 'Select a language'
  if ((i.message ?? '').length > 500) e.message = 'Message must be 500 characters or fewer'
  return e
}

const seedCityPairs = () => CITY_PAIR_SEED.map((r) => ({ ...derive(r), createdAt: ts, updatedAt: ts, updatedBy: 'Admin' }))

/** The city-pair table, for handlers that reference routes by id. */
export const cityPairTable = () => table<CityPair>('city-pair', seedCityPairs)

export const cityPairHandlers = [
  http.get(apiPath('/reference/apis-profiles'), () => HttpResponse.json(APIS_PROFILES)),

  ...createCrudHandlers<CityPair, CityPairInput>({
    path: '/city-pairs',
    entityType: 'city-pair',
    seed: seedCityPairs,
    label: routeLabel,
    // market and distanceMiles are server-derived; the client can't set them.
    normalize: (i) =>
      derive({
        ...i,
        origin: i.origin?.toUpperCase(),
        destination: i.destination?.toUpperCase(),
        connection: i.connection ? i.connection.toUpperCase() : null,
        message: (i.message ?? '').trim(),
      }) as unknown as CityPairInput,
    validate,
    conflictFields: [],
    filter: (r, q) => {
      const min = q.get('levelMin'), max = q.get('levelMax')
      return (
        matchesParam(q, 'origin', r.origin) &&
        matchesParam(q, 'destination', r.destination) &&
        matchesParam(q, 'connection', r.connection ?? '') &&
        matchesParam(q, 'market', r.market) &&
        matchesParam(q, 'apis', r.apis) &&
        (!min || r.level >= Number(min)) &&
        (!max || r.level <= Number(max))
      )
    },
    describeCreate: (r) => `${r.market}, ${r.distanceKm} km, level ${r.level}, ${r.apis}`,
    describeUpdate: (b, a) =>
      diff(b, a, [
        { key: 'connection', label: 'Connection' },
        { key: 'level', label: 'Level' },
        { key: 'distanceKm', label: 'Distance km' },
        { key: 'mpm', label: 'MPM' },
        { key: 'tpm', label: 'TPM' },
        { key: 'ffpMiles', label: 'FFP miles' },
        { key: 'apis', label: 'APIS' },
        { key: 'idCardMandatory', label: 'ID card mandatory', fmt: (v) => (v ? 'Yes' : 'No') },
        { key: 'displayedIdCard', label: 'Displayed ID' },
        { key: 'dobMandatory', label: 'DOB mandatory', fmt: (v) => (v ? 'Yes' : 'No') },
        { key: 'nationalityMandatory', label: 'Nationality mandatory', fmt: (v) => (v ? 'Yes' : 'No') },
        { key: 'legUsedForInterline', label: 'Interline leg', fmt: (v) => (v ? 'Yes' : 'No') },
        { key: 'message', label: 'Message' },
      ]),
  }),
]
