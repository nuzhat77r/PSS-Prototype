/**
 * The 18 "Configure <Category>" forms of CreateRules.html (pricing_design_v3), as the design renders them
 * (load*Form functions), with the design's default rows. A form edits a draft; `toDraft` / `fromDraft` convert
 * between the stored category config (API shape) and the draft. Fields the design does not show ("ext") are kept.
 */
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import type { CategoryId, Cfg } from './model'

let seq = 0
const k = () => `r${++seq}`
const keyed = <T extends Cfg>(rows: T[] | undefined): T[] => (rows ?? []).map((r) => ({ ...r, _k: k() }))
const strip = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(strip)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([key]) => !key.startsWith('_')).map(([key, x]) => [key, strip(x)]))
  return v
}
const num = (v: unknown, dflt = 0) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : dflt
}
const int = (v: unknown, dflt = 0) => Math.trunc(num(v, dflt))
const orNull = (v: unknown) => (v === '' || v === undefined ? null : v)
const splitList = (s: string) => s.split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean)

export const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const DAY_SHORT = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

const ELIGIBILITY_DEFAULTS = [
  { name: 'Adult(s)', ptc: 'ADT', basePercent: 100, yqyrPercent: 100, roundTripCoef: 100 },
  { name: 'Child(ren)', ptc: 'CHD', basePercent: 75, yqyrPercent: 100, roundTripCoef: 100 },
  { name: 'Infant(s)', ptc: 'INF', basePercent: 25, yqyrPercent: 0, roundTripCoef: 100 },
  { name: 'Infant(s) with seat', ptc: 'INS', basePercent: 75, yqyrPercent: 100, roundTripCoef: 100 },
  { name: 'Passenger occupying two seats', ptc: 'TWO', basePercent: 200, yqyrPercent: 200, roundTripCoef: 100 },
]
const PTC_NAMES: Record<string, string> = Object.fromEntries(ELIGIBILITY_DEFAULTS.map((p) => [p.ptc, p.name]))
const DEFAULT_FLIGHTS = 'BS101, BS102, BS111, BS115, BS121, BS131, BS141, BS201, BS211, BS301'
const TLM_DEFAULTS = [
  { from: '1000', fromUnit: 'Days', to: '30', toUnit: 'Days', afterBooking: '24 Hours', beforeFlight: '48 Hours', status: 'active' },
  { from: '30', fromUnit: 'Days', to: '14', toUnit: 'Days', afterBooking: '12 Hours', beforeFlight: '24 Hours', status: 'active' },
  { from: '14', fromUnit: 'Days', to: '7', toUnit: 'Days', afterBooking: '6 Hours', beforeFlight: '12 Hours', status: 'active' },
  { from: '7', fromUnit: 'Days', to: '3', toUnit: 'Days', afterBooking: '3 Hours', beforeFlight: '6 Hours', status: 'inactive' },
  { from: '3', fromUnit: 'Days', to: '0', toUnit: 'Days', afterBooking: '1 Hour', beforeFlight: '3 Hours', status: 'active' },
]
const stayRow = (duration: number | string = 6, unit = 'Days') => ({ _k: k(), effectiveFrom: '', effectiveTo: '', duration, unit, note: '' })
const chargeRow = (amount: number | string = 0) => ({ _k: k(), amount, currency: 'BDT', type: 'Per Stopover' })
const combRow = () => ({ _k: k(), loc: '', zone: '', city: '', airport: '', permitted: true })
const blackoutRow = () => ({ _k: k(), startDate: '', startTime: '00:00', endDate: '', endTime: '23:59', comment: '' })
const seasonRow = () => ({ _k: k(), startDate: '2026-01-01', startTime: '00:00', endDate: '2026-06-30', endTime: '23:59', seasonType: 'seasonal', comment: '' })
const salesRow = () => ({ _k: k(), startDate: '2026-01-20', endDate: '2026-12-31', advanceBookingDays: 0, bookingStartTime: '00:00', bookingEndTime: '23:59' })
const travelRow = () => ({ _k: k(), effectiveFrom: '2026-01-20', effectiveTo: '2026-12-31', days: [...WEEKDAYS], earliestDeparture: '00:00', latestDeparture: '23:59' })
const partnerRow = (code = '', name = '', routes = '') => ({ _k: k(), code, name, agreementType: 'bilateral', routes, status: 'permitted', fareBasis: '' })

/** Draft for the form of `cat`: the stored config, or the design's defaults when not configured yet. */
export function toDraft(cat: CategoryId, stored: Cfg | undefined): Cfg {
  const s = stored ?? {}
  switch (cat) {
    case 'eligibility':
      return { ...s, passengerTypes: stored ? keyed(s.passengerTypes).map((p) => ({ ...p, name: p.name || PTC_NAMES[p.ptc] || '', effectiveDate: p.effectiveDate ?? '', discontinueDate: p.discontinueDate ?? '', custom: !PTC_NAMES[p.ptc] && !p.name }))
        : ELIGIBILITY_DEFAULTS.map((p) => ({ ...p, _k: k(), selected: true, effectiveDate: '', discontinueDate: '' })) }
    case 'day_time':
      return { days: [...WEEKDAYS], ...s, timeWindows: s.timeWindows?.length ? keyed(s.timeWindows) : [{ _k: k(), earliest: '00:00', latest: '23:59' }] }
    case 'seasonality':
      return { ...s, periods: s.periods?.length ? keyed(s.periods) : [seasonRow()] }
    case 'flight_application':
      return { filterType: 'eligible', ...s, flightText: stored ? (s.flightNumbers ?? []).join(', ') : DEFAULT_FLIGHTS }
    case 'min_max_stay':
      return { ...s, minStay: stored ? keyed(s.minStay).map((r) => ({ ...r, effectiveFrom: r.effectiveFrom ?? '', effectiveTo: r.effectiveTo ?? '' })) : [stayRow(6, 'Days')],
        maxStay: stored ? keyed(s.maxStay).map((r) => ({ ...r, effectiveFrom: r.effectiveFrom ?? '', effectiveTo: r.effectiveTo ?? '' })) : [stayRow(12, 'Months')] }
    case 'stopover':
      return { minStopovers: 0, maxStopovers: 2, permitted: true, ...s, charges: stored ? keyed(s.charges) : [chargeRow(0), chargeRow(50)] }
    case 'transfer':
      return { allowDirect: true, allowMultiLeg: false, allowConnecting: false, maxTransfers: 2, ...s, arrivalText: (s.arrivalFlights ?? []).join(', ') }
    case 'combinations':
      return { ...s, rows: s.rows?.length ? keyed(s.rows) : [combRow()] }
    case 'blackouts':
      return { ...s, periods: s.periods?.length ? keyed(s.periods) : [blackoutRow()] }
    case 'time_limit_management':
      return { ...s, rules: stored ? keyed(s.rules).map((r) => ({ ...r, from: String(r.from), to: String(r.to) })) : TLM_DEFAULTS.map((r) => ({ ...r, _k: k() })) }
    case 'sales_restriction':
      return { ...s, periods: stored ? keyed(s.periods) : [salesRow()] }
    case 'travel_restriction':
      return { ...s, periods: s.periods?.length ? keyed(s.periods) : [travelRow()] }
    case 'point_of_sales':
      return { filterType: 'eligible', countries: [], cities: [], airports: [], zones: [], onlyCashCustomers: false, paymentWithECoupons: false, ...s }
    case 'tickets':
      return { maxTicketsPerPnr: 9, ...s }
    case 'ffp':
      return { mileageAccrualRatePct: 100, economyClassMultiplier: 1.0, businessClassMultiplier: 1.5, firstClassMultiplier: 2.0, silverTierMultiplier: 1.25,
        goldTierMultiplier: 1.5, platinumTierMultiplier: 2.0, titaniumTierMultiplier: 3.0, ...s }
    case 'additional_rules':
      return { oneWayAllowed: true, openJawAllowed: false, allowMulticity: false, openJawType: 'single', sundayRule: true, cancelReturnIfNoShow: true, ...s }
    case 'ticket_endorsement':
      return { endorsementText: 'Non Endorsable / Non Re-Routable / Valid on BS', nonRefundable: false, ...s }
    case 'interline':
      return { interlineStatus: 'permitted', ticketIssuance: 'own_carrier', journeyType: 'all', allowBsp: true, allowArc: true, allowSita: false, requireIata: true,
        prorateMethod: 'arbitrary', carrierShare: 50, prorateCurrency: 'USD', includeTaxesProrate: false, applyYqyr: true, usePublishedFares: true,
        endorsementText: 'VALID ON BS/AA/BA ONLY', reissuePermittedBy: 'issuing_carrier', allowRefundByPartner: false, requireMco: false, allowEticketInterline: true,
        ...s, partners: stored ? keyed(s.partners) : [partnerRow('AA', 'American Airlines', 'DAC-JFK'), partnerRow('BA', 'British Airways', 'DAC-LHR')] }
  }
}

/** The config to store for a draft (API shape). */
export function fromDraft(cat: CategoryId, d: Cfg): Cfg {
  const out = strip(d) as Cfg
  switch (cat) {
    case 'eligibility':
      out.passengerTypes = out.passengerTypes.filter((p: Cfg) => String(p.ptc ?? '').trim()).map(({ custom: _c, ...p }: Cfg) => ({
        ...p, ptc: String(p.ptc).trim().toUpperCase(), effectiveDate: orNull(p.effectiveDate), discontinueDate: orNull(p.discontinueDate),
        basePercent: num(p.basePercent, 100), yqyrPercent: num(p.yqyrPercent, 100), roundTripCoef: num(p.roundTripCoef, 100) }))
      break
    case 'flight_application':
      out.flightNumbers = splitList(out.flightText ?? '')
      delete out.flightText
      break
    case 'min_max_stay':
      for (const key of ['minStay', 'maxStay']) out[key] = out[key].map((r: Cfg) => ({ ...r, effectiveFrom: orNull(r.effectiveFrom), effectiveTo: orNull(r.effectiveTo), duration: int(r.duration) }))
      break
    case 'stopover':
      Object.assign(out, { minStopovers: int(out.minStopovers), maxStopovers: int(out.maxStopovers, 2), charges: out.charges.map((c: Cfg) => ({ ...c, amount: num(c.amount) })) })
      break
    case 'transfer':
      Object.assign(out, { maxTransfers: int(out.maxTransfers, 2), arrivalFlights: splitList(out.arrivalText ?? '') })
      delete out.arrivalText
      break
    case 'combinations':
      out.rows = out.rows.filter((r: Cfg) => r.loc || r.zone || r.city || r.airport)
      break
    case 'blackouts':
      out.periods = out.periods.filter((p: Cfg) => p.startDate || p.endDate || p.comment)
      break
    case 'time_limit_management':
      out.rules = out.rules.map((r: Cfg) => ({ ...r, from: int(r.from), to: int(r.to) }))
      break
    case 'sales_restriction':
      out.periods = out.periods.map((p: Cfg) => ({ ...p, advanceBookingDays: int(p.advanceBookingDays) }))
      break
    case 'tickets':
      out.maxTicketsPerPnr = int(out.maxTicketsPerPnr, 9)
      break
    case 'ffp':
      for (const key of Object.keys(out)) out[key] = key === 'mileageAccrualRatePct' ? int(out[key], 100) : num(out[key])
      break
    case 'interline':
      out.carrierShare = num(out.carrierShare, 50)
      out.partners = out.partners.filter((p: Cfg) => String(p.code ?? '').trim()).map((p: Cfg) => ({ ...p, code: String(p.code).trim().toUpperCase() }))
      break
  }
  return out
}

// ---------------------------------------------------------------- summaries on the category cards

const UNIT_SHORT = (r?: Cfg) => (r ? `${r.duration} ${r.unit}` : '-')

/** "Configured Data" items of a category card (label, value). */
export function summaryItems(cat: CategoryId, c: Cfg): [string, string][] {
  switch (cat) {
    case 'eligibility': {
      const pts: Cfg[] = c.passengerTypes ?? []
      return pts.length ? [['Passengers:', `${pts.length} types`], ['Adult:', `${pts.find((p) => p.ptc === 'ADT')?.basePercent ?? 100}%`]] : []
    }
    case 'day_time': return [['Rules:', `${(c.timeWindows ?? []).length} configured`]]
    case 'seasonality': return [['Periods:', `${(c.periods ?? []).length} configured`]]
    case 'flight_application': return [['Filter:', c.filterType === 'eligible' ? 'Eligible' : c.filterType === 'all' ? 'All' : 'Exclude']]
    case 'min_max_stay': return [['Min Stay:', UNIT_SHORT(c.minStay?.[0])], ['Max Stay:', UNIT_SHORT(c.maxStay?.[0])]]
    case 'stopover': return [['Stopovers:', c.permitted === false ? 'Not permitted' : String(c.maxStopovers)]]
    case 'transfer': {
      const t = [c.allowDirect && 'Direct', c.allowMultiLeg && 'MultiLeg', c.allowConnecting && 'Connecting'].filter(Boolean) as string[]
      const out: [string, string][] = t.length ? [['Types:', t.join(', ')]] : []
      if ((c.arrivalFlights ?? []).length) out.push(['Arrival Flights:', 'Configured'])
      return out
    }
    case 'combinations': return (c.rows ?? []).length ? [['Locations:', `${c.rows.length} configured`]] : []
    case 'blackouts': return c.periods?.[0]?.startDate ? [['Blackout:', fmtDay(c.periods[0].startDate)]] : []
    case 'time_limit_management': return (c.rules ?? []).length ? [['Rules:', `${c.rules.length} configured`]] : []
    case 'sales_restriction': return c.periods?.[0]?.startDate ? [['Validity:', fmtDay(c.periods[0].startDate)]] : []
    case 'travel_restriction': return [['Operating Days:', `${(c.periods?.[0]?.days ?? WEEKDAYS).length || 7} days`]]
    case 'point_of_sales': return [['POS:', c.filterType === 'all' ? 'All' : 'Configured']]
    case 'tickets': return [['Max Tickets:', String(c.maxTicketsPerPnr)]]
    case 'ffp': return [['Mileage:', `${c.mileageAccrualRatePct}%`]]
    case 'additional_rules': return [['One-way:', c.oneWayAllowed ? 'Yes' : 'No'], ...(c.openJawAllowed ? [['Open Jaw:', c.openJawType === 'double' ? 'Double' : 'Single'] as [string, string]] : [])]
    case 'ticket_endorsement': return c.endorsementText ? [['Endorsement:', `${String(c.endorsementText).substring(0, 20)}...`]] : []
    case 'interline': return [['Interline:', c.interlineStatus === 'permitted' ? 'Allowed' : c.interlineStatus === 'not_permitted' ? 'Not Allowed' : 'Restricted']]
  }
}

function fmtDay(s: string) {
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ---------------------------------------------------------------- the forms

export interface PosOptions {
  country: string[]
  city: string[]
  airport: string[]
  zone: string[]
}

interface FormProps {
  cat: CategoryId
  draft: Cfg
  setDraft: (d: Cfg) => void
  currencies: string[]
  pos: PosOptions
}

const S = {
  th: { padding: 10, textAlign: 'center', fontSize: 11, color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0' } as CSSProperties,
  cellInput: { width: 70, padding: '4px 6px', border: '1px solid #e2e8f0', borderRadius: 4, fontSize: 12, textAlign: 'center' } as CSSProperties,
  dateInput: { padding: '4px 6px', border: '1px solid #e2e8f0', borderRadius: 4, fontSize: 12 } as CSSProperties,
  colHead: { fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' } as CSSProperties,
  blockTitle: { fontSize: 12, fontWeight: 700, color: '#1a5276', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, paddingBottom: 6, borderBottom: '2px solid #e2e8f0' } as CSSProperties,
  trash: { background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4, borderRadius: 3, display: 'inline-flex', alignItems: 'center' } as CSSProperties,
  panel: { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '16px 20px', marginBottom: 18 } as CSSProperties,
  panelTitle: { fontSize: 12, fontWeight: 700, color: '#1a5276', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 } as CSSProperties,
  fieldLabel: { fontSize: 12, color: '#64748b', fontWeight: 600, display: 'block', marginBottom: 6 } as CSSProperties,
  check: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155', cursor: 'pointer' } as CSSProperties,
  partnerTh: { padding: '9px 6px', textAlign: 'left', fontSize: 11, color: '#1d4ed8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4 } as CSSProperties,
  tlmTh: { padding: '10px 6px', textAlign: 'left', fontSize: 11, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 } as CSSProperties,
}

const Trash = ({ onClick, style }: { onClick: () => void; style?: CSSProperties }) => (
  <button type="button" onClick={onClick} style={{ ...S.trash, ...style }}><span className="mdi mdi-delete" style={{ fontSize: 16 }}></span></button>
)

function Section({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <div className="form_section">
      <div className="form_section_title">
        <span className={`mdi ${icon}`}></span>
        {title}
      </div>
      {children}
    </div>
  )
}

const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`

export function CategoryForm({ cat, draft: d, setDraft, currencies, pos }: FormProps) {
  const set = (patch: Cfg) => setDraft({ ...d, ...patch })
  const rows = (key: string): Cfg[] => d[key] ?? []
  const setRow = (key: string, i: number, patch: Cfg) => set({ [key]: rows(key).map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const addRow = (key: string, row: Cfg) => set({ [key]: [...rows(key), row] })
  const delRow = (key: string, i: number) => set({ [key]: rows(key).filter((_, j) => j !== i) })
  const ccys = currencies.length ? currencies : ['USD', 'EUR', 'GBP', 'BDT']
  const ccyOptions = (value: string) => (ccys.includes(value) ? ccys : [...ccys, value]).map((c) => <option key={c} value={c}>{c}</option>)

  switch (cat) {
    case 'eligibility':
      return (
        <Section icon="mdi-account-group-outline" title="Eligibility & Passenger Type">
          <div style={{ fontSize: 12, color: '#64748b', marginTop: -8, marginBottom: 16 }}>Configure which passenger types are eligible for this fare and their pricing percentages.</div>
          <div style={{ background: '#f9fcf8', border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', marginBottom: 16 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ ...S.th, textAlign: 'left', minWidth: 160 }}>PASSENGER TYPE</th>
                  <th style={{ ...S.th, width: 80 }}>IDENTITY CODE</th>
                  <th style={{ ...S.th, width: 130 }}>EFFECTIVE DATE</th>
                  <th style={{ ...S.th, width: 130 }}>DISCONTINUE DATE</th>
                  <th style={{ ...S.th, width: 90 }}>% OF BASE PRICE</th>
                  <th style={{ ...S.th, width: 80 }}>% OF YQ/YR</th>
                  <th style={{ ...S.th, width: 120 }}>RT COEF. (% 2×OW)</th>
                  <th style={{ ...S.th, width: 70 }}>REMOVE</th>
                </tr>
              </thead>
              <tbody id="eligibilityTableBody_cr">
                {rows('passengerTypes').map((p, i) => (
                  <tr key={p._k} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: 10, fontSize: 13 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input type="checkbox" checked={p.selected !== false} onChange={(e) => setRow('passengerTypes', i, { selected: e.target.checked })} style={{ width: 16, height: 16 }} />
                        {p.custom ? <input type="text" placeholder="Passenger type name" value={p.name ?? ''} onChange={(e) => setRow('passengerTypes', i, { name: e.target.value })}
                          style={{ flex: 1, padding: '4px 6px', border: '1px solid #e2e8f0', borderRadius: 4, fontSize: 12 }} /> : <span>{p.name}</span>}
                      </label>
                    </td>
                    <td style={{ padding: 10, textAlign: 'center' }}><input type="text" value={p.ptc ?? ''} placeholder="e.g. ADT" onChange={(e) => setRow('passengerTypes', i, { ptc: e.target.value })} style={S.cellInput} /></td>
                    <td style={{ padding: 10, textAlign: 'center' }}><input type="date" value={p.effectiveDate ?? ''} onChange={(e) => setRow('passengerTypes', i, { effectiveDate: e.target.value })} style={S.dateInput} /></td>
                    <td style={{ padding: 10, textAlign: 'center' }}><input type="date" value={p.discontinueDate ?? ''} onChange={(e) => setRow('passengerTypes', i, { discontinueDate: e.target.value })} style={S.dateInput} /></td>
                    {(['basePercent', 'yqyrPercent', 'roundTripCoef'] as const).map((f) => (
                      <td key={f} style={{ padding: 10, textAlign: 'center' }}><input type="number" value={p[f] ?? ''} min="0" max="1000" onChange={(e) => setRow('passengerTypes', i, { [f]: e.target.value })} style={S.cellInput} /></td>
                    ))}
                    <td style={{ padding: 10, textAlign: 'center' }}>
                      <button type="button" onClick={() => delRow('passengerTypes', i)} style={{ background: 'transparent', border: '1px solid #fca5a5', color: '#ef4444', padding: '4px 8px', borderRadius: 3, fontSize: 11, cursor: 'pointer' }}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button type="button" id="addEligibilityRow" onClick={() => addRow('passengerTypes', { _k: k(), custom: true, name: '', ptc: '', selected: true, effectiveDate: '', discontinueDate: '', basePercent: 100, yqyrPercent: 100, roundTripCoef: 100 })}
              style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--pss-primary)', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 5, fontSize: 13, cursor: 'pointer', fontWeight: 500 }}>
              <span className="mdi mdi-plus"></span> Add New Passenger Type
            </button>
          </div>
          <div style={{ marginTop: 16, padding: 12, background: '#f0f8ff', borderRadius: 4, borderLeft: '3px solid #1a5276' }}>
            <div style={{ fontSize: 11, color: '#1a5276', fontWeight: 600, marginBottom: 3 }}>Configuration Note</div>
            <div style={{ fontSize: 12, color: '#334155' }}>Configure passenger type eligibility and pricing percentages. Uncheck to exclude a passenger type from this fare.</div>
          </div>
        </Section>
      )

    case 'day_time': {
      const days: string[] = d.days ?? []
      return (
        <Section icon="mdi-clock-outline" title="Day & Time Restrictions">
          <div className="compact_section">
            <div className="compact_section_title">Days of Week</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 20 }}>
              {WEEKDAYS.map((w, i) => (
                <div className="checkbox_field" key={w}>
                  <input type="checkbox" id={`day${DAY_NAMES[i].slice(0, 3)}`} checked={days.includes(w)} onChange={(e) => set({ days: e.target.checked ? WEEKDAYS.filter((x) => x === w || days.includes(x)) : days.filter((x) => x !== w) })} />
                  <label htmlFor={`day${DAY_NAMES[i].slice(0, 3)}`}>{DAY_NAMES[i]}</label>
                </div>
              ))}
            </div>
          </div>
          <div className="compact_section">
            <div className="compact_section_title">Time Restrictions</div>
            <div id="timeRowsContainer">
              {rows('timeWindows').map((r, i) => (
                <div className="time-row" key={r._k}>
                  <div>
                    <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Earliest Time</div>
                    <input type="time" className="modal_input" value={r.earliest} onChange={(e) => setRow('timeWindows', i, { earliest: e.target.value })} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Latest Time</div>
                    <input type="time" className="modal_input" value={r.latest} onChange={(e) => setRow('timeWindows', i, { latest: e.target.value })} />
                  </div>
                  <button type="button" className="remove-time-btn" onClick={() => delRow('timeWindows', i)}><span className="mdi mdi-delete"></span></button>
                </div>
              ))}
            </div>
            <button type="button" id="addTimeRow" className="add-row-btn" onClick={() => addRow('timeWindows', { _k: k(), earliest: '00:00', latest: '23:59' })}>
              <span className="mdi mdi-plus"></span> Add Time Restriction
            </button>
          </div>
        </Section>
      )
    }

    case 'seasonality':
      return (
        <Section icon="mdi-weather-sunny" title="Advance Seasonality Setup">
          <div className="compact_section">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 1fr 90px 130px 1fr 36px', gap: 10, padding: '0 0 6px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 }}>
              <div>Start Date</div><div>Time</div><div>End Date</div><div>Time</div><div>Season Type</div><div>Comment</div><div></div>
            </div>
            <div id="seasonalityRowsContainer">
              {rows('periods').map((r, i) => (
                <div className="seasonality-row" key={r._k}>
                  <input type="date" className="modal_input" value={r.startDate} onChange={(e) => setRow('periods', i, { startDate: e.target.value })} style={{ width: '100%' }} />
                  <input type="time" className="modal_input" value={r.startTime} onChange={(e) => setRow('periods', i, { startTime: e.target.value })} style={{ width: '100%' }} />
                  <input type="date" className="modal_input" value={r.endDate} onChange={(e) => setRow('periods', i, { endDate: e.target.value })} style={{ width: '100%' }} />
                  <input type="time" className="modal_input" value={r.endTime} onChange={(e) => setRow('periods', i, { endTime: e.target.value })} style={{ width: '100%' }} />
                  <select className="modal_select" value={r.seasonType} onChange={(e) => setRow('periods', i, { seasonType: e.target.value })} style={{ width: '100%' }}>
                    <option value="seasonal">Seasonal</option>
                    <option value="promotional">Promotional</option>
                    <option value="holiday">Holiday</option>
                  </select>
                  <input type="text" className="modal_input" placeholder="e.g. Eid season..." value={r.comment ?? ''} onChange={(e) => setRow('periods', i, { comment: e.target.value })} style={{ width: '100%' }} />
                  <button type="button" className="remove-seasonality-btn" onClick={() => delRow('periods', i)} style={{ alignSelf: 'center' }}><span className="mdi mdi-delete"></span></button>
                </div>
              ))}
            </div>
            <button type="button" id="addSeasonalityRow" className="add-seasonality-btn" onClick={() => addRow('periods', seasonRow())}>
              <span className="mdi mdi-plus"></span> Add Seasonal Period
            </button>
          </div>
        </Section>
      )

    case 'flight_application':
      return (
        <Section icon="mdi-airplane" title="Flight Application">
          <div className="compact_form">
            <div className="compact_section">
              <div className="compact_section_title">Flight Filter</div>
              <div className="form_field">
                <label>Filter Type</label>
                <select id="flightFilterType" className="modal_select" value={d.filterType} onChange={(e) => set({ filterType: e.target.value })}>
                  <option value="eligible">Eligible Flights</option>
                  <option value="exclude">Excluded Flights</option>
                  <option value="all">All Flights</option>
                </select>
              </div>
              <div className="form_field">
                <label>Flight Numbers</label>
                <textarea id="flightNumbers" className="modal_textarea" rows={3} placeholder="Enter flight numbers separated by commas" value={d.flightText} onChange={(e) => set({ flightText: e.target.value })}></textarea>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>Common BS flights: BS101 (DAC-CGP), BS111 (DAC-JSR), BS121 (DAC-RJH), BS131 (DAC-SPD), BS141 (DAC-CXB), BS201 (DAC-DXB), BS301 (DAC-MSQ)</div>
              </div>
            </div>
          </div>
        </Section>
      )

    case 'min_max_stay': {
      const grid = '120px 120px 90px 90px 1fr 44px'
      const block = (key: 'minStay' | 'maxStay', title: string, containerId: string, addId: string) => (
        <div style={key === 'minStay' ? { marginBottom: 24 } : undefined}>
          <div style={S.blockTitle}>{title}</div>
          <div style={{ display: 'grid', gridTemplateColumns: grid, gap: 8, padding: '6px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0' }}>
            <div>Eff. Date From</div><div>Eff. Date To</div><div>Duration</div><div>Unit</div><div>Note</div><div></div>
          </div>
          <div id={containerId}>
            {rows(key).map((r, i) => (
              <div className="stay-row" key={r._k} style={{ display: 'grid', gridTemplateColumns: grid, gap: 8, alignItems: 'center', padding: '8px 4px', borderBottom: '1px solid #f1f5f9' }}>
                <input type="date" className="stay-input" value={r.effectiveFrom ?? ''} onChange={(e) => setRow(key, i, { effectiveFrom: e.target.value })} style={{ padding: '5px 8px', fontSize: 12, border: '1px solid #cbd5e1', borderRadius: 4 }} />
                <input type="date" className="stay-input" value={r.effectiveTo ?? ''} onChange={(e) => setRow(key, i, { effectiveTo: e.target.value })} style={{ padding: '5px 8px', fontSize: 12, border: '1px solid #cbd5e1', borderRadius: 4 }} />
                <input type="number" className="stay-input" placeholder="Duration" value={r.duration} min="0" onChange={(e) => setRow(key, i, { duration: e.target.value })} style={{ padding: '6px 8px', fontSize: 13 }} />
                <select className="stay-select" value={r.unit} onChange={(e) => setRow(key, i, { unit: e.target.value })} style={{ padding: '6px 8px', fontSize: 13, borderRadius: 4, border: '1px solid #cbd5e1' }}>
                  <option value="Days">Days</option>
                  <option value="Months">Months</option>
                  <option value="Years">Years</option>
                  <option value="Hours">Hours</option>
                </select>
                <input type="text" className="stay-input" placeholder="Comment / Note" value={r.note ?? ''} onChange={(e) => setRow(key, i, { note: e.target.value })} style={{ padding: '6px 8px', fontSize: 13 }} />
                <Trash onClick={() => delRow(key, i)} />
              </div>
            ))}
          </div>
          <button type="button" className="add-stay-btn" style={{ marginTop: 8 }} id={addId} onClick={() => addRow(key, stayRow())}>
            <span className="mdi mdi-plus"></span> Add Row
          </button>
        </div>
      )
      return (
        <Section icon="mdi-calendar-clock" title="Min & Max Stay">
          {block('minStay', 'Minimum Stay', 'minStayRowsContainer', 'addMinStayRow')}
          {block('maxStay', 'Maximum Stay', 'maxStayRowsContainer', 'addMaxStayRow')}
        </Section>
      )
    }

    case 'stopover': {
      const label = { fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 } as CSSProperties
      const grid = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 100px 44px', gap: 10 } as CSSProperties
      const charges = rows('charges')
      return (
        <Section icon="mdi-map-marker-path" title="Stopover">
          <div style={{ display: 'flex', gap: 30, alignItems: 'flex-end', marginBottom: 20, padding: 16, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <div style={{ flex: 1 }}>
              <div style={label}>Minimum Stopovers</div>
              <input type="number" id="minStopovers" className="modal_input" value={d.minStopovers} min="0" onChange={(e) => set({ minStopovers: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={label}>Maximum Stopovers</div>
              <input type="number" id="maxStopovers" className="modal_input" value={d.maxStopovers} min="0" onChange={(e) => set({ maxStopovers: e.target.value })} style={{ width: '100%' }} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={label}>Permitted</div>
              <select id="stopoverPermitted" className="modal_select" value={d.permitted === false ? 'no' : 'yes'} onChange={(e) => set({ permitted: e.target.value === 'yes' })} style={{ width: '100%' }}>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
          </div>
          <div className="compact_section_title" style={{ marginBottom: 10 }}>Stopover Charges</div>
          <div style={{ overflowX: 'auto' }}>
            <div style={{ ...grid, padding: '8px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0', minWidth: 500 }}>
              <div>Stopover #</div><div>Charge Amount</div><div>Currency</div><div>Type</div><div></div>
            </div>
            <div id="stopoverChargesContainer" style={{ minWidth: 500 }}>
              {charges.map((c, i) => (
                <div className="so-charge-row" key={c._k} style={{ ...grid, alignItems: 'center', padding: '8px 4px', borderBottom: '1px solid #f1f5f9' }}>
                  <div style={{ fontSize: 13, color: '#334155' }}>{i === 1 && charges.length === 2 ? '2nd+ Stopover' : `${ordinal(i + 1)} Stopover`}</div>
                  <input type="number" className="modal_input" value={c.amount} min="0" onChange={(e) => setRow('charges', i, { amount: e.target.value })} style={{ padding: '6px 8px', fontSize: 13 }} />
                  <select className="modal_select" value={c.currency} onChange={(e) => setRow('charges', i, { currency: e.target.value })} style={{ padding: '6px 8px', fontSize: 13 }}>{ccyOptions(c.currency)}</select>
                  <select className="modal_select" value={c.type} onChange={(e) => setRow('charges', i, { type: e.target.value })} style={{ padding: '6px 8px', fontSize: 13 }}>
                    <option>Per Stopover</option>
                    <option>Flat</option>
                    <option>Per Pax</option>
                  </select>
                  <Trash onClick={() => delRow('charges', i)} />
                </div>
              ))}
            </div>
          </div>
          <button type="button" id="addStopoverChargeRow" className="add-stay-btn" style={{ marginTop: 10 }} onClick={() => addRow('charges', chargeRow(0))}>
            <span className="mdi mdi-plus"></span> Add Charge Row
          </button>
        </Section>
      )
    }

    case 'transfer':
      return (
        <Section icon="mdi-transfer" title="Transfer">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <div className="compact_section_title">Transfer Types</div>
              {([['transferDirect', 'allowDirect', 'Direct Transfer'], ['transferMultiLeg', 'allowMultiLeg', 'Multi-leg Transfer'], ['transferConnecting', 'allowConnecting', 'Connecting Transfer']] as const).map(([id, f, l]) => (
                <div className="checkbox_field" key={id}>
                  <input type="checkbox" id={id} checked={!!d[f]} onChange={(e) => set({ [f]: e.target.checked })} />
                  <label htmlFor={id}>{l}</label>
                </div>
              ))}
            </div>
            <div>
              <div className="compact_section_title">Transfer Limits</div>
              <div className="form_field">
                <label>Maximum Transfers</label>
                <input type="number" id="maxTransfers" className="modal_input" value={d.maxTransfers} min="0" onChange={(e) => set({ maxTransfers: e.target.value })} />
              </div>
            </div>
          </div>
          <div className="form_field" style={{ marginTop: 20 }}>
            <label>Define Arrival Flight</label>
            <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Enter flight numbers separated by commas</div>
            <textarea id="arrivalFlights" className="modal_textarea" rows={2} placeholder="e.g., BS101, BS102, BS103" value={d.arrivalText} onChange={(e) => set({ arrivalText: e.target.value })}></textarea>
          </div>
        </Section>
      )

    case 'combinations': {
      const grid = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1.5fr 44px', gap: 8 } as CSSProperties
      const inp = { padding: '6px 8px', fontSize: 12 } as CSSProperties
      return (
        <Section icon="mdi-link-variant" title="Combinations">
          <div style={{ overflowX: 'auto' }}>
            <div style={{ ...grid, padding: '8px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0', minWidth: 560 }}>
              <div>LOC</div><div>Zone</div><div>City</div><div>Airport Code</div><div>Domestic / International</div><div></div>
            </div>
            <div id="combinationsRowsContainer" style={{ minWidth: 560 }}>
              {rows('rows').map((r, i) => (
                <div className="comb-modal-row" key={r._k} style={{ ...grid, alignItems: 'center', padding: '8px 4px', borderBottom: '1px solid #f1f5f9' }}>
                  <input type="text" className="modal_input" placeholder="e.g. DAC" value={r.loc} onChange={(e) => setRow('rows', i, { loc: e.target.value })} style={inp} />
                  <input type="text" className="modal_input" placeholder="e.g. Zone1" value={r.zone} onChange={(e) => setRow('rows', i, { zone: e.target.value })} style={inp} />
                  <input type="text" className="modal_input" placeholder="e.g. Dhaka" value={r.city} onChange={(e) => setRow('rows', i, { city: e.target.value })} style={inp} />
                  <input type="text" className="modal_input" placeholder="e.g. DAC" value={r.airport} onChange={(e) => setRow('rows', i, { airport: e.target.value })} style={inp} />
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center', fontSize: 12 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}><input type="radio" name={`domintl_${r._k}`} value="permitted" checked={r.permitted !== false} onChange={() => setRow('rows', i, { permitted: true })} /> Permitted</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}><input type="radio" name={`domintl_${r._k}`} value="not_permitted" checked={r.permitted === false} onChange={() => setRow('rows', i, { permitted: false })} /> Not Permitted</label>
                  </div>
                  <Trash onClick={() => delRow('rows', i)} />
                </div>
              ))}
            </div>
          </div>
          <button type="button" id="addCombinationsRow" className="add-stay-btn" style={{ marginTop: 10 }} onClick={() => addRow('rows', combRow())}>
            <span className="mdi mdi-plus"></span> Add Row
          </button>
        </Section>
      )
    }

    case 'blackouts': {
      const grid = { display: 'grid', gridTemplateColumns: '140px 80px 140px 80px 1fr 44px', gap: 8 } as CSSProperties
      const sub = { fontSize: 10, color: '#94a3b8', marginBottom: 3 } as CSSProperties
      const inp = { padding: '5px 8px', fontSize: 12, width: '100%' } as CSSProperties
      return (
        <Section icon="mdi-calendar-remove" title="Blackouts">
          <div style={{ overflowX: 'auto' }}>
            <div style={{ ...grid, padding: '8px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0', minWidth: 620 }}>
              <div>Start Date</div><div>Start Time</div><div>End Date</div><div>End Time</div><div>Comment</div><div></div>
            </div>
            <div id="blackoutRowsContainer" style={{ minWidth: 620 }}>
              {rows('periods').map((r, i) => (
                <div className="blackout-modal-row" key={r._k} style={{ ...grid, alignItems: 'center', padding: '10px 4px', borderBottom: '1px solid #f1f5f9' }}>
                  <div><div style={sub}>Start Date</div><input type="date" className="modal_input" value={r.startDate} onChange={(e) => setRow('periods', i, { startDate: e.target.value })} style={inp} /></div>
                  <div><div style={sub}>Start Time</div><input type="time" className="modal_input" value={r.startTime} onChange={(e) => setRow('periods', i, { startTime: e.target.value })} style={inp} /></div>
                  <div><div style={sub}>End Date</div><input type="date" className="modal_input" value={r.endDate} onChange={(e) => setRow('periods', i, { endDate: e.target.value })} style={inp} /></div>
                  <div><div style={sub}>End Time</div><input type="time" className="modal_input" value={r.endTime} onChange={(e) => setRow('periods', i, { endTime: e.target.value })} style={inp} /></div>
                  <div><div style={sub}>Comment</div><input type="text" className="modal_input" placeholder="Comment..." value={r.comment ?? ''} onChange={(e) => setRow('periods', i, { comment: e.target.value })} style={inp} /></div>
                  <Trash onClick={() => delRow('periods', i)} style={{ alignSelf: 'flex-end', marginBottom: 2 }} />
                </div>
              ))}
            </div>
          </div>
          <button type="button" id="addBlackoutRow" className="add-stay-btn" style={{ marginTop: 10 }} onClick={() => addRow('periods', blackoutRow())}>
            <span className="mdi mdi-plus"></span> Add Row
          </button>
        </Section>
      )
    }

    case 'time_limit_management': {
      const unitSel = (v: string, on: (x: string) => void) => (
        <select className="modal_select" value={v} onChange={(e) => on(e.target.value)} style={{ padding: '5px 8px', fontSize: 13, width: 90 }}>
          <option>Days</option>
          <option>Hours</option>
          <option>Months</option>
        </select>
      )
      const numIn = { width: 80, padding: '5px 8px', fontSize: 13 } as CSSProperties
      const txtIn = { width: 100, padding: '5px 8px', fontSize: 13 } as CSSProperties
      return (
        <Section icon="mdi-timer-outline" title="Time Limit Management">
          <div style={{ fontSize: 12, color: '#64748b', marginTop: -8, marginBottom: 16 }}>Rules apply based on days before departure. Ticketing must be completed within the specified window.</div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
              <thead>
                <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
                  {['FROM', 'UNIT', 'TO', 'UNIT', 'AFTER BOOKING', 'BEFORE FLIGHT', 'STATUS'].map((h, i) => <th key={i} style={S.tlmTh}>{h}</th>)}
                  <th style={{ padding: '10px 6px' }}></th>
                </tr>
              </thead>
              <tbody id="tlmRulesBody">
                {rows('rules').map((r, i) => (
                  <tr className="tlm-rule-row" key={r._k}>
                    <td style={{ padding: '8px 6px' }}><input type="number" className="modal_input" value={r.from} min="0" onChange={(e) => setRow('rules', i, { from: e.target.value })} style={numIn} /></td>
                    <td style={{ padding: '8px 6px' }}>{unitSel(r.fromUnit, (x) => setRow('rules', i, { fromUnit: x }))}</td>
                    <td style={{ padding: '8px 6px' }}><input type="number" className="modal_input" value={r.to} min="0" onChange={(e) => setRow('rules', i, { to: e.target.value })} style={numIn} /></td>
                    <td style={{ padding: '8px 6px' }}>{unitSel(r.toUnit, (x) => setRow('rules', i, { toUnit: x }))}</td>
                    <td style={{ padding: '8px 6px' }}><input type="text" className="modal_input" value={r.afterBooking} placeholder="e.g. 24 Hours" onChange={(e) => setRow('rules', i, { afterBooking: e.target.value })} style={txtIn} /></td>
                    <td style={{ padding: '8px 6px' }}><input type="text" className="modal_input" value={r.beforeFlight} placeholder="e.g. 48 Hours" onChange={(e) => setRow('rules', i, { beforeFlight: e.target.value })} style={txtIn} /></td>
                    <td style={{ padding: '8px 6px' }}>
                      <select className="modal_select" value={r.status} onChange={(e) => setRow('rules', i, { status: e.target.value })} style={{ padding: '5px 6px', fontSize: 12, width: 90 }}>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </td>
                    <td style={{ padding: '8px 6px' }}><button type="button" onClick={() => delRow('rules', i)} style={S.trash} title="Remove"><span className="mdi mdi-delete" style={{ fontSize: 16 }}></span></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 14, alignItems: 'center' }}>
            <button type="button" id="addTLMRule" className="add-stay-btn" onClick={() => addRow('rules', { _k: k(), from: '', fromUnit: 'Days', to: '', toUnit: 'Days', afterBooking: '', beforeFlight: '', status: 'active' })}>
              <span className="mdi mdi-plus"></span> Add Rule
            </button>
            <button type="button" id="clearTLMRules" onClick={() => { if (window.confirm('Clear all time limit rules?')) set({ rules: [] }) }}
              style={{ background: 'transparent', border: '1px solid #cbd5e1', color: '#64748b', padding: '7px 14px', borderRadius: 5, cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="mdi mdi-close-circle-outline"></span> Clear All
            </button>
          </div>
        </Section>
      )
    }

    case 'sales_restriction':
      return (
        <Section icon="mdi-cart-outline" title="Sales Restriction - Booking periods">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 100px 110px 110px 36px', gap: 10, padding: '0 0 6px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 }}>
            <div>Start Date</div><div>End Date</div><div>Adv. Booking Days</div><div>Booking Start Time</div><div>Booking End Time</div><div></div>
          </div>
          <div id="salesRestrictionRowsContainer">
            {rows('periods').map((r, i) => (
              <div className="sales-restriction-row" key={r._k}>
                <div><input type="date" className="modal_input" value={r.startDate} onChange={(e) => setRow('periods', i, { startDate: e.target.value })} style={{ width: '100%' }} /></div>
                <div><input type="date" className="modal_input" value={r.endDate} onChange={(e) => setRow('periods', i, { endDate: e.target.value })} style={{ width: '100%' }} /></div>
                <div><input type="number" className="modal_input" value={r.advanceBookingDays} min="0" onChange={(e) => setRow('periods', i, { advanceBookingDays: e.target.value })} style={{ width: '100%' }} /></div>
                <div><input type="time" className="modal_input" value={r.bookingStartTime} onChange={(e) => setRow('periods', i, { bookingStartTime: e.target.value })} style={{ width: '100%' }} /></div>
                <div><input type="time" className="modal_input" value={r.bookingEndTime} onChange={(e) => setRow('periods', i, { bookingEndTime: e.target.value })} style={{ width: '100%' }} /></div>
                <button type="button" className="remove-sales-row-btn" onClick={() => delRow('periods', i)} style={{ alignSelf: 'center' }}><span className="mdi mdi-delete"></span></button>
              </div>
            ))}
          </div>
          <button type="button" id="addSalesRestrictionRow" className="add-more-btn" onClick={() => addRow('periods', salesRow())}>
            <span className="mdi mdi-plus"></span> Add More
          </button>
        </Section>
      )

    case 'travel_restriction': {
      const grid = { display: 'grid', gridTemplateColumns: '120px 120px 180px 110px 110px 44px', gap: 10 } as CSSProperties
      const sub = { fontSize: 11, color: '#64748b', marginBottom: 4 } as CSSProperties
      const inp = { padding: '5px 8px', fontSize: 12 } as CSSProperties
      return (
        <Section icon="mdi-calendar-check" title="Travel Restriction - Operation Periods">
          <div style={{ overflowX: 'auto', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: 12, marginTop: 10 }}>
            <div style={{ ...grid, padding: '6px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0', minWidth: 700 }}>
              <div>Eff. Date From</div><div>Eff. Date To</div><div>Operating Days</div><div>Time Frame</div><div></div>
            </div>
            <div id="travelRestrictionRowsContainer">
              {rows('periods').map((r, i) => {
                const days: string[] = r.days ?? []
                return (
                  <div className="tr-row" key={r._k} style={{ ...grid, alignItems: 'start', padding: '10px 4px', borderBottom: '1px solid #f1f5f9', minWidth: 700 }}>
                    <div><div style={sub}>Eff. Date From</div><input type="date" className="modal_input" value={r.effectiveFrom} onChange={(e) => setRow('periods', i, { effectiveFrom: e.target.value })} style={inp} /></div>
                    <div><div style={sub}>Eff. Date To</div><input type="date" className="modal_input" value={r.effectiveTo} onChange={(e) => setRow('periods', i, { effectiveTo: e.target.value })} style={inp} /></div>
                    <div>
                      <div style={sub}>Operating Days</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {WEEKDAYS.map((w, j) => (
                          <label key={w} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11 }}>
                            <input type="checkbox" checked={days.includes(w)} onChange={(e) => setRow('periods', i, { days: e.target.checked ? WEEKDAYS.filter((x) => x === w || days.includes(x)) : days.filter((x) => x !== w) })} /> {DAY_SHORT[j]}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div><div style={sub}>Earliest Dep.</div><input type="time" className="modal_input" value={r.earliestDeparture} onChange={(e) => setRow('periods', i, { earliestDeparture: e.target.value })} style={inp} /></div>
                    <div><div style={sub}>Latest Dep.</div><input type="time" className="modal_input" value={r.latestDeparture} onChange={(e) => setRow('periods', i, { latestDeparture: e.target.value })} style={inp} /></div>
                    <Trash onClick={() => delRow('periods', i)} style={{ marginTop: 18 }} />
                  </div>
                )
              })}
            </div>
          </div>
          <button type="button" id="addTravelRestrictionRow" className="add-stay-btn" style={{ marginTop: 10 }} onClick={() => addRow('periods', travelRow())}>
            <span className="mdi mdi-plus"></span> Add Row
          </button>
        </Section>
      )
    }

    case 'point_of_sales': {
      const lab = { fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 6 } as CSSProperties
      const fields: [keyof PosOptions, string, string][] = [['country', 'countries', 'Country Code'], ['city', 'cities', 'City Code'], ['airport', 'airports', 'Airport Code'], ['zone', 'zones', 'Zone']]
      return (
        <Section icon="mdi-storefront-outline" title="Point of Sales">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', whiteSpace: 'nowrap' }}>Filter Type</label>
            <select id="posFilterType" className="modal_select" value={d.filterType} onChange={(e) => set({ filterType: e.target.value })} style={{ maxWidth: 200 }}>
              <option value="eligible">Eligible</option>
              <option value="excluded">Excluded</option>
              <option value="all">All</option>
            </select>
          </div>
          <div style={{ ...S.blockTitle, marginBottom: 14 }}>Points of Sale</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginBottom: 20 }}>
            {fields.map(([key, field, title]) => (
              <div className="pos-tag-field" key={key}>
                <label style={lab}>{title}</label>
                <TagPicker id={key} options={pos[key]} value={d[field] ?? []} onChange={(v) => set({ [field]: v })} />
              </div>
            ))}
          </div>
          <div style={{ ...S.blockTitle, marginBottom: 12 }}>Payment Restrictions</div>
          <div style={{ display: 'flex', gap: 24 }}>
            <label style={S.check}><input type="checkbox" id="onlyCashCustomers" checked={!!d.onlyCashCustomers} onChange={(e) => set({ onlyCashCustomers: e.target.checked })} style={{ width: 15, height: 15 }} /> Only for cash down customers</label>
            <label style={S.check}><input type="checkbox" id="paymentWithECoupons" checked={!!d.paymentWithECoupons} onChange={(e) => set({ paymentWithECoupons: e.target.checked })} style={{ width: 15, height: 15 }} /> Payment with e-coupons</label>
          </div>
        </Section>
      )
    }

    case 'tickets':
      return (
        <Section icon="mdi-ticket-outline" title="Tickets">
          <div className="form_field" style={{ maxWidth: 220 }}>
            <label>Max Tickets per PNR</label>
            <input type="number" id="maxTicketsPerPNR" className="modal_input" value={d.maxTicketsPerPnr} min="1" max="99" onChange={(e) => set({ maxTicketsPerPnr: e.target.value })} />
          </div>
        </Section>
      )

    case 'ffp': {
      const big = (color: string, border: string, size = 18): CSSProperties => ({ width: '100%', textAlign: 'center', fontSize: size, fontWeight: 700, color, border: 'none', borderBottom: `2px solid ${border}`, borderRadius: 0, padding: '4px 0' })
      const card = (border = '#e2e8f0'): CSSProperties => ({ background: '#fff', border: `1px solid ${border}`, borderRadius: 6, padding: 14, textAlign: 'center' })
      const head = (color: string, mb = 8): CSSProperties => ({ fontSize: 11, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: mb })
      const foot = { fontSize: 10, color: '#94a3b8', marginTop: 4 } as CSSProperties
      const classes: [string, string, string, string][] = [['economyClassMultiplier', 'Economy', '#64748b', '#e2e8f0'], ['businessClassMultiplier', 'Business', '#2563eb', '#dbeafe'], ['firstClassMultiplier', 'First Class', '#d97706', '#fef3c7']]
      const tiers: [string, string, string, string, string, string][] = [
        ['silverTierMultiplier', '🥈 Silver', '#64748b', '#475569', '#e2e8f0', '#e2e8f0'], ['goldTierMultiplier', '🥇 Gold', '#d97706', '#d97706', '#fef3c7', '#fef3c7'],
        ['platinumTierMultiplier', '💎 Platinum', '#2563eb', '#2563eb', '#dbeafe', '#dbeafe'], ['titaniumTierMultiplier', '🔱 Titanium', '#7c3aed', '#7c3aed', '#ede9fe', '#ede9fe']]
      return (
        <Section icon="mdi-airplane-ticket" title="FFP (Frequent Flyer Program)">
          <div style={S.panel}>
            <div style={{ ...S.panelTitle, marginBottom: 12 }}><span className="mdi mdi-ticket-percent-outline" style={{ fontSize: 15 }}></span> Mileage Accrual</div>
            <div style={{ maxWidth: 260 }}>
              <label style={{ fontSize: 12, color: '#64748b', display: 'block', marginBottom: 5 }}>Mileage accrual rate (%)</label>
              <input type="number" id="mileageAccrualRate" className="modal_input" value={d.mileageAccrualRatePct} min="0" max="1000" onChange={(e) => set({ mileageAccrualRatePct: e.target.value })} style={{ width: '100%' }} />
            </div>
          </div>
          <div style={S.panel}>
            <div style={S.panelTitle}><span className="mdi mdi-seat-recline-extra" style={{ fontSize: 15 }}></span> Class Multipliers</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16 }}>
              {classes.map(([f, l, color, border]) => (
                <div key={f} style={card()}>
                  <div style={head(color)}>{l}</div>
                  <input type="number" id={f} className="modal_input" value={d[f]} min="0" step="0.1" onChange={(e) => set({ [f]: e.target.value })} style={big(f === 'economyClassMultiplier' ? '#334155' : color, border)} />
                  <div style={foot}>× base miles</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ ...S.panel, marginBottom: 0 }}>
            <div style={S.panelTitle}><span className="mdi mdi-crown-outline" style={{ fontSize: 15 }}></span> Tier Multipliers</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14 }}>
              {tiers.map(([f, l, hc, ic, cardBorder, border]) => (
                <div key={f} style={card(cardBorder)}>
                  <div style={head(hc, 4)}>{l}</div>
                  <input type="number" id={f} className="modal_input" value={d[f]} min="0" step="0.05" onChange={(e) => set({ [f]: e.target.value })} style={big(ic, border, 16)} />
                  <div style={foot}>× multiplier</div>
                </div>
              ))}
            </div>
          </div>
        </Section>
      )
    }

    case 'additional_rules': {
      const cb = (id: string, label: string) => (
        <div className="checkbox_field">
          <input type="checkbox" id={id} checked={!!d[id]} onChange={(e) => set({ [id]: e.target.checked })} />
          <label htmlFor={id}>{label}</label>
        </div>
      )
      return (
        <Section icon="mdi-plus-circle-outline" title="Additional Rules">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <div className="compact_section_title">Flight Types</div>
              {cb('oneWayAllowed', 'One-way allowed')}
              {cb('openJawAllowed', 'Open jaw allowed')}
              {cb('allowMulticity', 'Allow multicity')}
              <div className="compact_section_title" style={{ marginTop: 15 }}>Open Jaw Types</div>
              <div className="open-jaw-types">
                <label><input type="radio" name="openJawType" id="singleOpenJaw" checked={d.openJawType !== 'double'} onChange={() => set({ openJawType: 'single' })} /> Single Open Jaw</label>
                <label><input type="radio" name="openJawType" id="doubleOpenJaw" checked={d.openJawType === 'double'} onChange={() => set({ openJawType: 'double' })} /> Double Open Jaw</label>
              </div>
            </div>
            <div>
              <div className="compact_section_title">Other Rules</div>
              {cb('sundayRule', 'Sunday rule')}
              {cb('cancelReturnIfNoShow', 'Cancel return if no show')}
            </div>
          </div>
        </Section>
      )
    }

    case 'ticket_endorsement':
      return (
        <Section icon="mdi-sticker-text-outline" title="Ticket Endorsement">
          <div className="form_field">
            <label>Endorsement Text</label>
            <textarea id="endorsementText" className="modal_textarea" rows={3} value={d.endorsementText} onChange={(e) => set({ endorsementText: e.target.value })}></textarea>
          </div>
          <div className="checkbox_field" style={{ marginTop: 10 }}>
            <input type="checkbox" id="nonRefundable" checked={!!d.nonRefundable} onChange={(e) => set({ nonRefundable: e.target.checked })} />
            <label htmlFor="nonRefundable">Non-Refundable</label>
          </div>
        </Section>
      )

    case 'interline': {
      const sel = (id: string, field: string, opts: [string, string][]) => (
        <select id={id} className="modal_select" value={d[field]} onChange={(e) => set({ [field]: e.target.value })} style={{ width: '100%' }}>
          {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )
      const chk = (id: string, field: string, label: string) => (
        <label style={S.check}><input type="checkbox" id={id} checked={!!d[field]} onChange={(e) => set({ [field]: e.target.checked })} style={{ width: 15, height: 15 }} /> {label}</label>
      )
      const pin = { padding: '5px 8px', fontSize: 13, width: '100%' } as CSSProperties
      return (
        <Section icon="mdi-airplane-multiple" title="Interline">
          <div style={S.panel}>
            <div style={S.panelTitle}><span className="mdi mdi-cog-outline" style={{ fontSize: 15 }}></span> General Settings</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
              <div><label style={S.fieldLabel}>Interline Status</label>{sel('interlineStatus', 'interlineStatus', [['permitted', 'Permitted'], ['not_permitted', 'Not Permitted'], ['restricted', 'Restricted']])}</div>
              <div><label style={S.fieldLabel}>Ticket Issuance</label>{sel('ticketIssuanceBy', 'ticketIssuance', [['own_carrier', 'Own Carrier Only'], ['any_partner', 'Any Partner'], ['specified', 'Specified Partners Only']])}</div>
              <div><label style={S.fieldLabel}>Journey Type</label>{sel('interlineJourneyType', 'journeyType', [['all', 'All (OW & RT)'], ['ow_only', 'One-Way Only'], ['rt_only', 'Round-Trip Only']])}</div>
            </div>
            <div style={{ display: 'flex', gap: 24, marginTop: 14, flexWrap: 'wrap' }}>
              {chk('allowBSP', 'allowBsp', 'Allow BSP Settlement')}
              {chk('allowARC', 'allowArc', 'Allow ARC Settlement')}
              {chk('allowSITA', 'allowSita', 'Allow SITA Settlement')}
              {chk('requireIATA', 'requireIata', 'Require IATA Membership')}
            </div>
          </div>
          <div style={S.panel}>
            <div style={S.panelTitle}><span className="mdi mdi-airplane-landing" style={{ fontSize: 15 }}></span> Partner Airlines</div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
                <thead>
                  <tr style={{ background: '#e8f0fe', borderBottom: '2px solid #c7d7fd' }}>
                    <th style={{ ...S.partnerTh, width: 80 }}>Code</th>
                    <th style={S.partnerTh}>Airline Name</th>
                    <th style={S.partnerTh}>Agreement Type</th>
                    <th style={S.partnerTh}>Route(s)</th>
                    <th style={S.partnerTh}>Status</th>
                    <th style={S.partnerTh}>Fare Basis</th>
                    <th style={{ padding: '9px 6px', width: 44 }}></th>
                  </tr>
                </thead>
                <tbody id="interlinePartnersBody">
                  {rows('partners').map((p, i) => (
                    <tr className="interline-partner-row" key={p._k}>
                      <td style={{ padding: '8px 6px' }}><input type="text" className="modal_input" placeholder="e.g. AA" maxLength={3} value={p.code} onChange={(e) => setRow('partners', i, { code: e.target.value })} style={{ width: 70, padding: '5px 8px', fontSize: 13, textTransform: 'uppercase' }} /></td>
                      <td style={{ padding: '8px 6px' }}><input type="text" className="modal_input" placeholder="e.g. American Airlines" value={p.name} onChange={(e) => setRow('partners', i, { name: e.target.value })} style={pin} /></td>
                      <td style={{ padding: '8px 6px' }}>
                        <select className="modal_select" value={p.agreementType} onChange={(e) => setRow('partners', i, { agreementType: e.target.value })} style={pin}>
                          <option value="bilateral">Bilateral</option>
                          <option value="multilateral">Multilateral</option>
                          <option value="codeshare">Codeshare</option>
                          <option value="special_prorate">Special Prorate</option>
                        </select>
                      </td>
                      <td style={{ padding: '8px 6px' }}><input type="text" className="modal_input" placeholder="e.g. DAC-LHR or ALL" value={p.routes} onChange={(e) => setRow('partners', i, { routes: e.target.value })} style={pin} /></td>
                      <td style={{ padding: '8px 6px' }}>
                        <select className="modal_select" value={p.status} onChange={(e) => setRow('partners', i, { status: e.target.value })} style={pin}>
                          <option value="permitted">Permitted</option>
                          <option value="not_permitted">Not Permitted</option>
                          <option value="restricted">Restricted</option>
                        </select>
                      </td>
                      <td style={{ padding: '8px 6px' }}><input type="text" className="modal_input" placeholder="e.g. YLOWBS, BLOWBS" value={p.fareBasis} onChange={(e) => setRow('partners', i, { fareBasis: e.target.value })} style={pin} /></td>
                      <td style={{ padding: '8px 6px' }}><button type="button" onClick={() => delRow('partners', i)} style={S.trash} title="Remove"><span className="mdi mdi-delete" style={{ fontSize: 16 }}></span></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" id="addInterlinePartnerRow" className="add-stay-btn" style={{ marginTop: 10 }} onClick={() => addRow('partners', partnerRow())}>
              <span className="mdi mdi-plus"></span> Add Partner Airline
            </button>
          </div>
          <div style={S.panel}>
            <div style={S.panelTitle}><span className="mdi mdi-percent-outline" style={{ fontSize: 15 }}></span> Prorate Rules</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
              <div><label style={S.fieldLabel}>Prorate Method</label>{sel('prorateMethod', 'prorateMethod', [['mileage', 'Mileage Based'], ['arbitrary', 'Arbitrary Prorate'], ['equal_split', 'Equal Split'], ['ual', 'UAL Method']])}</div>
              <div><label style={S.fieldLabel}>Carrier Share (%)</label><input type="number" id="carrierShare" className="modal_input" value={d.carrierShare} min="0" max="100" onChange={(e) => set({ carrierShare: e.target.value })} style={{ width: '100%' }} /></div>
              <div><label style={S.fieldLabel}>Currency for Prorate</label>{sel('prorateCurrency', 'prorateCurrency', [['USD', 'USD'], ['EUR', 'EUR'], ['GBP', 'GBP'], ['BDT', 'BDT'], ['NUC', 'NUC (IATA)']])}</div>
            </div>
            <div style={{ display: 'flex', gap: 24, marginTop: 14, flexWrap: 'wrap' }}>
              {chk('includeTaxesProrate', 'includeTaxesProrate', 'Include taxes in prorate')}
              {chk('applyYQYR', 'applyYqyr', 'Apply YQ/YR to partner sectors')}
              {chk('usePublishedFares', 'usePublishedFares', 'Use published fares for prorate')}
            </div>
          </div>
          <div style={{ ...S.panel, marginBottom: 0 }}>
            <div style={S.panelTitle}><span className="mdi mdi-ticket-outline" style={{ fontSize: 15 }}></span> Ticketing &amp; Endorsement Rules</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div><label style={S.fieldLabel}>Endorsement Box Text</label><input type="text" id="interlineEndorsement" className="modal_input" value={d.endorsementText} onChange={(e) => set({ endorsementText: e.target.value })} style={{ width: '100%' }} /></div>
              <div><label style={S.fieldLabel}>Reissue Permitted By</label>{sel('reissuePermittedBy', 'reissuePermittedBy', [['any', 'Any Interline Partner'], ['issuing_carrier', 'Issuing Carrier Only'], ['none', 'Not Permitted']])}</div>
            </div>
            <div style={{ display: 'flex', gap: 24, marginTop: 14, flexWrap: 'wrap' }}>
              {chk('allowRefundByPartner', 'allowRefundByPartner', 'Allow refund by partner airline')}
              {chk('requireMCO', 'requireMco', 'Require MCO for upgrade')}
              {chk('allowETktInterline', 'allowEticketInterline', 'Allow e-ticket interline')}
            </div>
          </div>
        </Section>
      )
    }
  }
}

/** The design's type-ahead tag picker (Point of Sales): options are "CODE - Name", tags show the code. */
function TagPicker({ id, options, value, onChange }: { id: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const codeOf = (o: string) => o.split(' - ')[0]
  const matches = useMemo(() => {
    const ql = q.toLowerCase()
    return options.filter((o) => !value.includes(codeOf(o)) && (!ql || o.toLowerCase().includes(ql))).slice(0, 8)
  }, [options, value, q])
  const add = (o: string) => {
    const c = codeOf(o)
    if (!value.includes(c)) onChange([...value, c])
    setQ('')
    setOpen(false)
  }
  const hl = (o: string) => {
    if (!q) return o
    const i = o.toLowerCase().indexOf(q.toLowerCase())
    return i < 0 ? o : <>{o.slice(0, i)}<strong>{o.slice(i, i + q.length)}</strong>{o.slice(i + q.length)}</>
  }
  return (
    <>
      <div className="pos-tag-box" id={`pos-${id}-box`} onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
        <div className="pos-tags" id={`pos-${id}-tags`}>
          {value.map((c) => (
            <span className="pos-tag" key={c}>{c}<button type="button" className="pos-tag-remove" title="Remove" onClick={() => onChange(value.filter((x) => x !== c))}>×</button></span>
          ))}
        </div>
        <input type="text" className="pos-tag-input" id={`pos-${id}-input`} placeholder="Type to search..." autoComplete="off" value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); if (matches[0]) add(matches[0]) }
            if (e.key === 'Escape') setOpen(false)
            if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1))
          }} />
      </div>
      <div className="pos-dropdown" id={`pos-${id}-dropdown`} style={{ display: open && matches.length ? 'block' : 'none' }}>
        {matches.map((o) => <div className="pos-dropdown-item" key={o} onMouseDown={(e) => { e.preventDefault(); add(o) }}>{hl(o)}</div>)}
      </div>
    </>
  )
}
