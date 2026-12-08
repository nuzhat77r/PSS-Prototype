import type { ConnectionKind, DcsAirport, DcsAirportInput, ExternalDcs } from '@/api/types'
import { db, table } from '../db'
import { createCrudHandlers, diff, matchesParam, matchesSearch, type FieldErrors } from './crud'

// Airports from the prototype's list, one configuration each (it generated 30 rows over 23
// airports, so several airports had two conflicting configurations).
const AIRPORTS = ['DAC', 'CGP', 'ZYL', 'RJH', 'SPD', 'BZL', 'JSR', 'CXB', 'KTM', 'MAA', 'DEL', 'KUL', 'SIN', 'DXB', 'DOH', 'AUH', 'RUH', 'JED', 'MCT', 'BKK', 'HKG', 'CAN', 'KMG']
const AIRLINE = 'BS'
const DEPTS = ['KK', 'TZ', 'RR', 'AP']
const ts = '2026-01-20T09:00:00Z'
const KINDS: ConnectionKind[] = ['domDom', 'intlDom', 'domIntl', 'intlIntl']
export const TYPE_B_RE = /^[A-Z0-9]{7}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function seedRow(code: string, i: number): Omit<DcsAirport, 'id'> {
  const addr = (dept: string) => `${code}${dept}${AIRLINE}`
  const email = `dcs.${code.toLowerCase()}@us-bangla.com`
  const domestic = i < 8
  return {
    airportCode: code,
    status: i % 7 === 3 ? 'inactive' : 'active',
    externalDcs: (['ALTEA', 'QUICK_DCS', 'NONE'] as ExternalDcs[])[i % 3],
    showInAgency: i % 2 === 0,
    typeBAddress1: addr(DEPTS[0]),
    typeBAddress2: i % 3 === 0 ? addr(DEPTS[1]) : '',
    typeBAddressMan: i % 4 === 0 ? addr(DEPTS[2]) : '',
    email,
    pnlTimeLimitMin: [1200, 1440, 900, 1800][i % 4],
    adlTimeLimitMin: [20, 30, 40, 15][i % 4],
    multipleAdl: i % 2 === 0,
    autoReloadPnl: i % 2 === 0,
    pnlCapitalLetters: i % 2 === 0,
    orderByClassOfService: i % 3 === 0,
    allowSpaceInNames: i % 2 === 0,
    sendSsrDoc: !domestic,
    priorityToMvt: true,
    palTimeLimitMin: 0,
    calTimeLimitMin: 0,
    palTypeBAddress1: i % 4 === 0 ? addr(DEPTS[3]) : '',
    palTypeBAddress2: '',
    palTypeBAddressMan: '',
    palEmail: i % 3 === 0 ? `pal.${code.toLowerCase()}@us-bangla.com` : '',
    startCheckinMin: domestic ? 120 : [180, 240, 180, 210][i % 4],
    endCheckinMin: domestic ? 45 : 60,
    startBoardingMin: domestic ? 30 : 45,
    endBoardingMin: domestic ? 10 : 15,
    airportControlTimeMin: 200,
    departureTerminal: domestic && code !== 'DAC' ? '' : 'T1',
    arrivalTerminal: domestic && code !== 'DAC' ? '' : 'T1',
    classicBoarding: i % 2 === 0,
    barcodeReader: i % 3 !== 1,
    realWeight: i % 3 === 0,
    allowGoShow: i % 2 === 0,
    goShowLimitDays: [180, 365, 90, 270][i % 4],
    // Domestic-only airports get tighter domestic MCTs; everything else keeps the prototype defaults.
    connectionTimes: {
      domDom: { min: domestic ? 30 : 45, max: 1440 },
      intlDom: { min: 60, max: 1440 },
      domIntl: { min: 90, max: 1440 },
      intlIntl: { min: 60, max: 1440 },
    },
    bagTag: (['automated', 'manual', 'mixed'] as const)[i % 3],
    groupCheckin: i % 2 === 0,
    samePnrOnly: i % 3 === 0,
    authorizeThroughCheckin: !domestic,
    specialBaggageCounter: i % 3 === 0,
    groupBaggagePooling: i % 2 === 0,
    excessBaggagePayment: true,
    apisContactName: domestic ? '' : 'APIS Desk',
    apisPhone: domestic ? '' : '+880 2 5566 7788',
    apisEmail: domestic ? '' : 'apis@us-bangla.com',
    salesClosingBoMin: 2,
    salesClosingExtranetMin: 2,
    salesClosingWebMin: 2,
    salesClosingGdsMin: 2,
    createdAt: ts,
    updatedAt: ts,
    updatedBy: 'Admin',
  }
}

const seedDcs = () => AIRPORTS.map(seedRow)

/** The DCS airport table (for minimum connection times). */
export const dcsTable = () => table<DcsAirport>('dcs-airport', seedDcs)

const nonNegInt = (v: unknown, max = 100000) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max

function validate(i: DcsAirportInput, others: DcsAirport[]): FieldErrors {
  const e: FieldErrors = {}
  const ap = db.airports.find((a) => a.iataCode === i.airportCode)
  if (!ap) e.airportCode = 'Select an operating airport'
  else if (others.some((o) => o.airportCode === i.airportCode)) e.airportCode = `${i.airportCode} already has a DCS configuration`

  for (const k of ['typeBAddress1', 'typeBAddress2', 'typeBAddressMan', 'palTypeBAddress1', 'palTypeBAddress2', 'palTypeBAddressMan'] as const) {
    if (i[k] && !TYPE_B_RE.test(i[k])) e[k] = 'Type B address must be 7 letters/digits, e.g. DACKKBS'
  }
  if (!i.typeBAddress1) e.typeBAddress1 = 'Primary Type B address is required'
  for (const k of ['email', 'palEmail', 'apisEmail'] as const) if (i[k] && !EMAIL_RE.test(i[k])) e[k] = 'Enter a valid email address'

  for (const k of ['pnlTimeLimitMin', 'adlTimeLimitMin', 'palTimeLimitMin', 'calTimeLimitMin', 'startCheckinMin', 'endCheckinMin', 'startBoardingMin', 'endBoardingMin', 'airportControlTimeMin'] as const) {
    if (!nonNegInt(i[k], 10080)) e[k] = 'Enter whole minutes (0–10080)'
  }
  // Timeline, in minutes before departure: check-in opens > closes ≥ boarding starts > boarding ends.
  if (!e.startCheckinMin && !e.endCheckinMin && i.startCheckinMin <= i.endCheckinMin) e.endCheckinMin = 'Check-in must close after it opens (fewer minutes before departure)'
  if (!e.endCheckinMin && !e.startBoardingMin && i.startBoardingMin > i.endCheckinMin) e.startBoardingMin = 'Boarding can’t start before check-in closes'
  if (!e.startBoardingMin && !e.endBoardingMin && i.startBoardingMin <= i.endBoardingMin) e.endBoardingMin = 'Boarding must end after it starts'
  if (!nonNegInt(i.goShowLimitDays, 365)) e.goShowLimitDays = 'Enter days (0–365)'

  for (const k of KINDS) {
    const c = i.connectionTimes?.[k]
    if (!c || !nonNegInt(c.min, 2880) || !nonNegInt(c.max, 2880)) e[`connectionTimes.${k}`] = 'Enter minutes (0–2880)'
    else if (c.min > c.max) e[`connectionTimes.${k}`] = 'Minimum can’t exceed maximum'
  }
  if (!['automated', 'manual', 'mixed'].includes(i.bagTag)) e.bagTag = 'Select a bag-tag mode'
  if (!['NONE', 'ALTEA', 'QUICK_DCS'].includes(i.externalDcs)) e.externalDcs = 'Select an external DCS'
  return e
}

const bool = (v: unknown) => (v ? 'Yes' : 'No')

export const dcsAirportHandlers = createCrudHandlers<DcsAirport, DcsAirportInput>({
  path: '/dcs-airports',
  entityType: 'dcs-airport',
  seed: seedDcs,
  label: (r) => `${r.airportCode} DCS`,
  normalize: (i) => {
    const up = (s: string) => (s ?? '').trim().toUpperCase()
    return {
      ...i,
      airportCode: up(i.airportCode),
      typeBAddress1: up(i.typeBAddress1),
      typeBAddress2: up(i.typeBAddress2),
      typeBAddressMan: up(i.typeBAddressMan),
      palTypeBAddress1: up(i.palTypeBAddress1),
      palTypeBAddress2: up(i.palTypeBAddress2),
      palTypeBAddressMan: up(i.palTypeBAddressMan),
      email: (i.email ?? '').trim(),
      palEmail: (i.palEmail ?? '').trim(),
      apisEmail: (i.apisEmail ?? '').trim(),
    }
  },
  validate,
  conflictFields: ['airportCode'],
  filter: (r, q) => {
    const ap = db.airports.find((a) => a.iataCode === r.airportCode)
    return matchesSearch(q, r.airportCode, ap?.name, ap?.city, r.typeBAddress1, r.email) && matchesParam(q, 'status', r.status) && matchesParam(q, 'externalDcs', r.externalDcs)
  },
  sort: (a, b) => a.airportCode.localeCompare(b.airportCode),
  statusLabel: (s) => (s === 'active' ? 'Active' : 'Deactivated'),
  describeCreate: (r) => `Check-in ${r.startCheckinMin}→${r.endCheckinMin} min, boarding ${r.startBoardingMin}→${r.endBoardingMin} min, ${r.externalDcs}`,
  describeUpdate: (b, a) =>
    diff(b, a, [
      { key: 'externalDcs', label: 'External DCS' },
      { key: 'typeBAddress1', label: 'Type B 1' },
      { key: 'email', label: 'Email' },
      { key: 'pnlTimeLimitMin', label: 'PNL limit' },
      { key: 'adlTimeLimitMin', label: 'ADL limit' },
      { key: 'startCheckinMin', label: 'Check-in opens' },
      { key: 'endCheckinMin', label: 'Check-in closes' },
      { key: 'startBoardingMin', label: 'Boarding starts' },
      { key: 'endBoardingMin', label: 'Boarding ends' },
      { key: 'connectionTimes', label: 'Connection times', fmt: (v) => KINDS.map((k) => `${(v as DcsAirport['connectionTimes'])[k].min}-${(v as DcsAirport['connectionTimes'])[k].max}`).join('/') },
      { key: 'bagTag', label: 'Bag tag' },
      { key: 'sendSsrDoc', label: 'Send SSR DOC', fmt: bool },
      { key: 'allowGoShow', label: 'Go-show', fmt: bool },
      { key: 'goShowLimitDays', label: 'Go-show limit (days)' },
    ]),
})
