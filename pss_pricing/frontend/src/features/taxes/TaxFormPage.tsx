import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { designHref } from '@/design/shell'
import {
  useTaxes,
  errorText,
  fareClassLabel,
  formatStamp,
  useAircraftTypes,
  useAirports,
  useCurrencies,
  useFareClassExemptions,
  useTax,
  type Tax,
  type TaxMode,
} from './taxApi'

/* ---------------- the design's fixed enumerations, with the engine value each stands for ---------------- */

/** Exempt passenger type: design checkbox id → passenger type code (ADT/CHD/INF are the engine's; the others are stored as their PTC code). */
const PAX: [string, string, string][] = [
  ['adult_passengers', 'Adult(s)', 'ADT'],
  ['airline_staff', 'Airline Staff(s)', 'STF'],
  ['children', 'Child(ren)', 'CHD'],
  ['children_below_5', 'Child(ren) Below 5 years', 'C05'],
  ['hajj_passengers', 'HAJJ Passenger', 'HAJ'],
  ['infants', 'Infant(s)', 'INF'],
]
/** Exempt distribution channel: design id → engine channel (Back Office→BO, Front Office→WEB, Extranet/GSA→AGENCY). */
const CHANNELS: [string, string, string][] = [
  ['channel_back_office', 'Back Office', 'BO'],
  ['channel_front_office', 'Front Office', 'WEB'],
  ['channel_extranet', 'Extranet', 'AGENCY'],
  ['channel_gsa', 'GSA', 'AGENCY'],
]
/** Exempt point of sale: the design's office list (no Pricing/Inventory master exists); stored as the office id. */
const POS: [string, string, string][] = [
  ['pos_gsa_china', 'GSA Longway Aviation (China)', 'GSA-CN'],
  ['pos_abacus', 'Abacus 1B', '1B'],
  ['pos_amadeus', 'AMADEUS 1A', '1A'],
  ['pos_bo1', 'BO-1 Central Reservation', 'BO-1'],
  ['pos_bo2', 'BO-2 Revenue Accounting', 'BO-2'],
  ['pos_bo3', 'BO-3 Revenue Management', 'BO-3'],
]
/** Exempted cabins: design id → cabin code (Economy Y, Business J, First F, Premium Economy W). */
const CABINS: [string, string, string][] = [
  ['cabin_economy', 'Economy', 'Y'],
  ['cabin_business', 'Business', 'J'],
  ['cabin_first', 'First class', 'F'],
  ['cabin_premium_economy', 'Premium Economy Class', 'W'],
  ['cabin_first_class', 'First class', 'F'],
  ['cabin_premium', 'Premium', 'W'],
]
const JOURNEY: Record<string, Tax['journeyType']> = { one_way: 'ONE_WAY', round_trip: 'ROUND_TRIP', multi_city: 'MULTI_CITY' }
const FLIGHT: Record<string, Tax['flightTypes']> = { all_flights: 'ALL', direct_flights: 'DIRECT_ONLY', connecting_flights: 'CONNECTING_ONLY' }
const MODE: Record<string, TaxMode> = { value: 'VALUE', percentage: 'PERCENTAGE', formula: 'FORMULA' }
const keyOf = <T,>(m: Record<string, T>, v: T, dflt: string) => Object.entries(m).find(([, x]) => x === v)?.[0] ?? dflt

let keySeq = 0
const nextKey = () => ++keySeq

type Radio = 'ALL' | 'NONE'
type RadioKey = 'passengers' | 'fareBasis' | 'aircraft' | 'pos' | 'origin'
const RADIO_DEFAULTS: Record<RadioKey, Radio> = { passengers: 'ALL', fareBasis: 'NONE', aircraft: 'NONE', pos: 'NONE', origin: 'NONE' }

interface SectorRow {
  key: number
  dep: string
  arr: string
  mode: string
  amt: string
  currency: string
  date: string
}

interface FormState {
  code: string
  name: string
  includeInRevenue: boolean
  refundable: boolean
  applicable: boolean
  taxForAllLegs: boolean
  includedInBaseFare: boolean
  journeyType: string
  authority: string
  flightType: string
  international: boolean
  domestic: boolean
  definition: string
}

const EMPTY: FormState = {
  code: '',
  name: '',
  includeInRevenue: false,
  refundable: false,
  applicable: false,
  taxForAllLegs: false,
  includedInBaseFare: false,
  journeyType: '',
  authority: '',
  flightType: 'all_flights',
  international: false,
  domestic: false,
  definition: '',
}

/** Create New Tax (CreateNewTax.html) and Edit Tax (EditTaxSetup.html?index=<tax id>). */
export function TaxFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const [params] = useSearchParams()
  const raw = params.get('index')
  // Opened without ?index (as EditTaxSetup.html on its own), edit the first tax so the page shows a tax.
  const allTaxes = useTaxes()
  const fallbackId = mode === 'edit' && (raw === null || raw === '') ? (allTaxes.data?.[0]?.id ?? null) : null
  const id = mode === 'edit' ? (raw !== null && raw !== '' ? Number(raw) : fallbackId) : null
  const tax = useTax(id)
  if (mode === 'edit' && id !== null && tax.isLoading) {
    return (
      <>
        <div className="page_header">
          <h1 className="page_title">Edit Tax</h1>
        </div>
      </>
    )
  }
  if (mode === 'edit' && (id === null || tax.isError)) {
    return (
      <>
        <div className="page_header">
          <div>
            <h1 className="page_title">Edit Tax</h1>
            <div className="tax_meta">{tax.isError ? errorText(tax.error) : 'No tax selected.'}</div>
          </div>
          <Link to={designHref('TaxesSetup')} className="back_button">
            <span className="mdi mdi-arrow-left"></span> Back to List
          </Link>
        </div>
      </>
    )
  }
  return <TaxForm key={tax.data ? `${tax.data.id}-${tax.data.updatedAt}` : 'new'} mode={mode} tax={mode === 'edit' ? (tax.data ?? null) : null} />
}

function TaxForm({ mode, tax }: { mode: 'create' | 'edit'; tax: Tax | null }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const airports = useAirports()
  const currencies = useCurrencies()
  const fareClasses = useFareClassExemptions()
  const aircraft = useAircraftTypes()

  const edit = mode === 'edit'

  const [form, setForm] = useState<FormState>(() =>
    tax
      ? {
          code: tax.taxCode,
          name: tax.taxName,
          includeInRevenue: tax.includeInRevenue,
          refundable: tax.refundable,
          applicable: tax.applicable,
          taxForAllLegs: tax.taxForAllLegs,
          includedInBaseFare: tax.includedInBaseFare,
          journeyType: keyOf(JOURNEY, tax.journeyType, ''),
          authority: tax.authority,
          flightType: keyOf(FLIGHT, tax.flightTypes, 'all_flights'),
          international: tax.international,
          domestic: tax.domestic,
          definition: tax.definition,
        }
      : EMPTY,
  )
  const [title, setTitle] = useState(tax ? `Edit Tax - ${tax.taxName}` : 'Edit Tax')
  const [duplicate, setDuplicate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [sectors, setSectors] = useState<SectorRow[]>(() => {
    const rows = (tax?.sectors ?? []).map((s) => ({
      key: nextKey(),
      dep: s.departure,
      arr: s.arrival,
      mode: keyOf(MODE, s.mode, 'value'),
      amt: String(s.amount),
      currency: s.currency ?? 'BDT',
      date: s.effectiveDate,
    }))
    return rows.length ? rows : [{ key: nextKey(), dep: '', arr: '', mode: 'value', amt: '', currency: 'BDT', date: '' }]
  })

  // Exemption checkboxes are kept by their design id; ids of the reference lists are `<prefix>_<code>`.
  const [checked, setChecked] = useState<Set<string>>(() => {
    const ex = tax?.exemptions ?? {}
    const screen = (ex.screen ?? {}) as { channels?: string[]; cabins?: string[] }
    const s = new Set<string>()
    for (const [idx, , code] of PAX) if (ex.paxTypes?.includes(code)) s.add(idx)
    for (const c of ex.fareBases ?? []) s.add(`fb_${c}`)
    for (const c of ex.aircraftTypes ?? []) s.add(`ac_${c}`)
    for (const c of ex.originAirports ?? []) s.add(`origin_${c}`)
    for (const [idx, , code] of POS) if (ex.pointsOfSale?.includes(code)) s.add(idx)
    if (screen.channels) screen.channels.forEach((x) => s.add(x))
    else for (const ch of ex.channels ?? []) s.add(CHANNELS.find(([, , c]) => c === ch)?.[0] ?? '')
    if (screen.cabins) screen.cabins.forEach((x) => s.add(x))
    else for (const cb of ex.cabins ?? []) s.add(CABINS.find(([, , c]) => c === cb)?.[0] ?? '')
    s.delete('')
    return s
  })
  const [radios, setRadios] = useState<Record<RadioKey, Radio>>(() => ({
    ...RADIO_DEFAULTS,
    ...(((tax?.exemptions?.screen as { radios?: Record<RadioKey, Radio> } | undefined)?.radios ?? {}) as Partial<Record<RadioKey, Radio>>),
  }))

  const fcIds = useMemo(() => (fareClasses.data ?? []).map((f) => `fb_${f.fareClassCode}`), [fareClasses.data])
  const acIds = useMemo(() => (aircraft.data ?? []).map((a) => `ac_${a.code}`), [aircraft.data])
  const originIds = useMemo(() => airports.map((a) => `origin_${a.code}`), [airports])
  const radioLists: Record<RadioKey, string[]> = {
    passengers: PAX.map(([i]) => i),
    fareBasis: fcIds,
    aircraft: acIds,
    pos: POS.map(([i]) => i),
    origin: originIds,
  }

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))
  const toggle = (idx: string, on: boolean) =>
    setChecked((s) => {
      const n = new Set(s)
      if (on) n.add(idx)
      else n.delete(idx)
      return n
    })
  /** All / None: checks or clears the section's list. */
  const pickRadio = (k: RadioKey, v: Radio) => {
    setRadios((r) => ({ ...r, [k]: v }))
    setChecked((s) => {
      const n = new Set(s)
      for (const idx of radioLists[k]) {
        if (v === 'ALL') n.add(idx)
        else n.delete(idx)
      }
      return n
    })
  }
  const clear = (ids: string[]) =>
    setChecked((s) => {
      const n = new Set(s)
      ids.forEach((x) => n.delete(x))
      return n
    })
  const setSector = (key: number, patch: Partial<SectorRow>) => setSectors((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const addSectorRow = () => setSectors((rows) => [...rows, { key: nextKey(), dep: '', arr: '', mode: 'value', amt: '', currency: 'BDT', date: '' }])

  const currencyCodes = useMemo(() => {
    const codes = (currencies.data ?? []).map((c) => c.code)
    const ordered = ['BDT', 'USD', 'EUR', 'GBP', 'THB'].filter((c) => codes.includes(c))
    return [...ordered, ...codes.filter((c) => !ordered.includes(c)).sort()]
  }, [currencies.data])

  const body = () => {
    const filled = sectors.filter((r) => r.dep && r.arr && r.amt)
    const has = (idx: string) => checked.has(idx)
    const pick = (list: [string, string, string][]) => [...new Set(list.filter(([i]) => has(i)).map(([, , c]) => c))]
    const strip = (prefix: string) => [...checked].filter((x) => x.startsWith(prefix)).map((x) => x.slice(prefix.length))
    return {
      filled,
      payload: {
        taxCode: form.code.trim(),
        taxName: form.name.trim(),
        includeInRevenue: form.includeInRevenue,
        refundable: form.refundable,
        applicable: form.applicable,
        taxForAllLegs: form.taxForAllLegs,
        includedInBaseFare: form.includedInBaseFare,
        journeyType: JOURNEY[form.journeyType] ?? null,
        authority: form.authority,
        flightTypes: FLIGHT[form.flightType] ?? 'ALL',
        international: form.international,
        domestic: form.domestic,
        definition: form.definition,
        // Not on the design: kept from the record on edit, defaults on create.
        isIata: tax?.isIata ?? true,
        exemptibleByFareClass: tax?.exemptibleByFareClass ?? true,
        unit: tax?.unit ?? 'PER_COUPON',
        status: tax && tax.status !== 'DRAFT' ? tax.status : 'ACTIVE',
        effectiveFrom: tax?.effectiveFrom ?? null,
        effectiveTo: tax?.effectiveTo ?? null,
        exemptions: {
          paxTypes: pick(PAX),
          fareBases: strip('fb_'),
          aircraftTypes: strip('ac_'),
          channels: pick(CHANNELS),
          pointsOfSale: pick(POS),
          cabins: pick(CABINS),
          originAirports: strip('origin_'),
          screen: { radios, channels: CHANNELS.filter(([i]) => has(i)).map(([i]) => i), cabins: CABINS.filter(([i]) => has(i)).map(([i]) => i) },
        },
        sectors: filled.map((r) => ({
          departure: r.dep,
          arrival: r.arr,
          mode: MODE[r.mode] ?? 'VALUE',
          amount: Number(r.amt),
          currency: r.currency || null,
          effectiveDate: r.date || null,
        })),
      },
    }
  }

  const saveTax = async () => {
    const taxCode = form.code.trim()
    const taxName = form.name.trim()
    if (!taxCode || !taxName) {
      window.alert('Tax Code and Tax Name are required.')
      return
    }
    const { filled, payload } = body()
    // SRS 2.12: Effective Date is mandatory on every sector row (the design is silent).
    const undated = filled.find((r) => !r.date)
    if (undated) {
      window.alert(`Effective Date is required for sector ${undated.dep}-${undated.arr}.`)
      return
    }
    setSaving(true)
    try {
      const saved = edit && tax && !duplicate ? await api.put<Tax>(`/taxes/${tax.id}`, payload) : await api.post<Tax>('/taxes', payload)
      await qc.invalidateQueries({ queryKey: ['taxes'] })
      await qc.invalidateQueries({ queryKey: ['history'] })
      window.alert(`Tax "${taxName}" (${taxCode}) saved with ${filled.length} sector(s).`)
      if (!edit) setTimeout(() => navigate(designHref('TaxesSetup')), 800)
      else if (duplicate) navigate(designHref('EditTaxSetup', { index: saved.id }))
    } catch (e) {
      window.alert(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const duplicateTax = () => {
    const code = form.code
    const name = form.name
    if (!edit) {
      if (!code || !name) {
        window.alert('Fill Tax Code and Name first')
        return
      }
      if (window.confirm(`Duplicate tax ${code}?`)) setForm((f) => ({ ...f, code: code + '_COPY', name: name + ' (Copy)' }))
      return
    }
    if (window.confirm(`Duplicate tax "${name}" (${code})?`)) {
      setForm((f) => ({ ...f, code: code + '_COPY', name: name + ' (Copy)' }))
      setTitle('Edit Tax - ' + name + ' (Copy)')
      setDuplicate(true)
      window.alert('Tax duplicated! You are now editing the duplicate.')
    }
  }

  const deleteTax = async () => {
    const code = form.code
    if (!edit || !tax) {
      if (!code) {
        window.alert('No tax to delete')
        return
      }
      if (window.confirm(`Delete tax ${code}?`)) navigate(designHref('TaxesSetup'))
      return
    }
    if (duplicate) {
      // The duplicate is not saved yet: deleting it just discards it.
      if (window.confirm(`Are you sure you want to delete tax "${form.name}" (${code})?`)) navigate(designHref('TaxesSetup'))
      return
    }
    if (!window.confirm(`Are you sure you want to delete tax "${form.name}" (${code})?`)) return
    try {
      await api.delete(`/taxes/${tax.id}`)
      await qc.invalidateQueries({ queryKey: ['taxes'] })
      await qc.invalidateQueries({ queryKey: ['history'] })
      window.alert('Tax deleted successfully!')
      navigate(designHref('TaxesSetup'))
    } catch (e) {
      window.alert(errorText(e))
    }
  }

  const airportSelect = (value: string, onChange: (v: string) => void) => (
    <select className="form_select" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Select</option>
      {airports.map((a) => (
        <option key={a.code} value={a.code}>
          {a.code} - {a.name}
        </option>
      ))}
      <option value="ALL">ALL - All airports</option>
    </select>
  )

  const checkItem = (idx: string, label: string, cls = 'multi_select_item') => (
    <div className={cls} key={idx}>
      <input type="checkbox" className="multi_select_checkbox" id={idx} checked={checked.has(idx)} onChange={(e) => toggle(idx, e.target.checked)} />
      <label className="multi_select_label" htmlFor={idx}>
        {label}
      </label>
    </div>
  )
  const radioGroup = (k: RadioKey, name: string, allId: string, noneId: string) => (
    <div className="radio_group">
      <div className="radio_option">
        <input type="radio" className="radio_input" id={allId} name={name} checked={radios[k] === 'ALL'} onChange={() => pickRadio(k, 'ALL')} />
        <label className="radio_label" htmlFor={allId}>
          All
        </label>
      </div>
      <div className="radio_option">
        <input type="radio" className="radio_input" id={noneId} name={name} checked={radios[k] === 'NONE'} onChange={() => pickRadio(k, 'NONE')} />
        <label className="radio_label" htmlFor={noneId}>
          None
        </label>
      </div>
    </div>
  )
  const clearButton = (ids: string[]) => (
    <button className="secondary_button" style={{ marginTop: 10, fontSize: 12, padding: '8px 15px' }} onClick={() => clear(ids)}>
      Clear
    </button>
  )
  const checkbox = (idx: string, k: keyof FormState, label: string) => (
    <div className="checkbox_group">
      <input type="checkbox" className="checkbox_input" id={idx} checked={form[k] as boolean} onChange={(e) => set(k, e.target.checked as never)} />
      <label className="checkbox_label" htmlFor={idx}>
        {label}
      </label>
    </div>
  )
  const saveLabel = edit ? ' Save Changes' : 'Save Tax'

  return (
    <>
      {edit ? (
        <div className="page_header">
          <div>
            <h1 className="page_title" id="page_title">
              {title}
            </h1>
            <div className="tax_meta">
              Tax Code: <span id="tax_code_display">{tax?.taxCode ?? '-'}</span> | Last Modified: <span id="last_modified">{tax ? formatStamp(tax.updatedAt) : '-'}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to={designHref('TaxesSetup')} className="back_button">
              <span className="mdi mdi-arrow-left"></span> Back to List
            </Link>
            <button className="save_button" onClick={saveTax} disabled={saving}>
              <span className="mdi mdi-content-save"></span> Save Changes
            </button>
          </div>
        </div>
      ) : (
        <div className="page_header">
          <h1 className="page_title">Create New Tax</h1>
          <div className="action_buttons">
            <button className="cancel_button" onClick={() => navigate(designHref('TaxesSetup'))}>
              <span className="mdi mdi-close"></span>Cancel
            </button>
            <button className="save_button" onClick={saveTax} disabled={saving}>
              <span className="mdi mdi-content-save"></span>Save Tax
            </button>
          </div>
        </div>
      )}
      <div className="info_note">
        <span className="mdi mdi-information-outline" style={{ fontSize: 18 }}></span>
        Fields with <span className="required_mark">*</span> are required. Define sectors below with their own tax valuation.
      </div>
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <span className="mdi mdi-file-document-outline"></span> General Tax Information
          </div>
        </div>
        <div className="card-body">
          <div className="form_grid">
            <div className="form_group">
              <label className="form_label">
                Tax Code <span className="required_mark">*</span>
              </label>
              <input
                type="text"
                className="form_input"
                id="tax_code"
                placeholder={edit ? undefined : 'e.g. BD, E5'}
                readOnly={edit && !duplicate}
                value={form.code}
                onChange={(e) => set('code', e.target.value.toUpperCase())}
              />
            </div>
            <div className="form_group">
              <label className="form_label">
                Tax Name <span className="required_mark">*</span>
              </label>
              <input type="text" className="form_input" id="tax_name" placeholder={edit ? undefined : 'Enter tax name'} value={form.name} onChange={(e) => set('name', e.target.value)} />
            </div>
          </div>
          <div className="checkbox_cluster">
            {checkbox('include_in_revenue', 'includeInRevenue', 'Include in revenue')}
            {checkbox('refundable', 'refundable', 'Refundable')}
            {checkbox('applicable_tax', 'applicable', 'Applicable Tax')}
            {checkbox('tax_for_all_leg', 'taxForAllLegs', 'Tax for all legs')}
            {checkbox('tax_included_in_base_fare', 'includedInBaseFare', 'Included in base fare')}
          </div>
          <div className="form_grid">
            <div className="form_group">
              <label className="form_label">Journey type</label>
              <select className="form_select" id="journey_type" value={form.journeyType} onChange={(e) => set('journeyType', e.target.value)}>
                <option value="">Nothing selected</option>
                <option value="one_way">One Way</option>
                <option value="round_trip">Round Trip</option>
                <option value="multi_city">Multi City</option>
              </select>
            </div>
            <div className="form_group">
              <label className="form_label">Authority</label>
              <input
                type="text"
                className="form_input"
                id="authority"
                placeholder={edit ? undefined : 'e.g. Civil Aviation'}
                value={form.authority}
                onChange={(e) => set('authority', e.target.value)}
              />
            </div>
          </div>
          <div className="section_subtitle">Flight Types</div>
          <div className="radio_group">
            {(
              [
                ['all_flights', 'All flight types'],
                ['direct_flights', 'Direct flights only'],
                ['connecting_flights', 'Connecting flights only'],
              ] as const
            ).map(([idx, label]) => (
              <div className="radio_option" key={idx}>
                <input type="radio" className="radio_input" id={idx} name="flight_types" checked={form.flightType === idx} onChange={() => set('flightType', idx)} />
                <label className="radio_label" htmlFor={idx}>
                  {label}
                </label>
              </div>
            ))}
          </div>
          <div className="checkbox_cluster" style={{ marginTop: 0 }}>
            {checkbox('international', 'international', 'International')}
            {checkbox('domestic', 'domestic', 'Domestic')}
          </div>
          <div className="form_group">
            <label className="form_label">Definition</label>
            <textarea
              className="form_textarea"
              id="definition"
              placeholder={edit ? undefined : 'Enter tax description or legal basis...'}
              value={form.definition}
              onChange={(e) => set('definition', e.target.value)}
            ></textarea>
          </div>
        </div>
      </div>
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <span className="mdi mdi-airplane-takeoff"></span> City-Pair Sectors & Tax Valuation
          </div>
          <button className="add_sector_btn" type="button" onClick={addSectorRow}>
            <span className="mdi mdi-plus"></span> Add Sector
          </button>
        </div>
        <div className="card-body">
          <div className="sector_table_container">
            <table className="sector_table" id="sectorTable">
              <thead>
                <tr>
                  <th>Departure</th>
                  <th>Arrival</th>
                  <th>Tax Mode</th>
                  <th>Amount *</th>
                  <th>Currency</th>
                  <th>Effective Date</th>
                  <th style={{ width: 40 }}></th>
                </tr>
              </thead>
              <tbody id="sectorBody">
                {sectors.map((r) => (
                  <tr key={r.key}>
                    <td>{airportSelect(r.dep, (v) => setSector(r.key, { dep: v }))}</td>
                    <td>{airportSelect(r.arr, (v) => setSector(r.key, { arr: v }))}</td>
                    <td>
                      <select className="form_select" value={r.mode} onChange={(e) => setSector(r.key, { mode: e.target.value })}>
                        <option value="value">Value</option>
                        <option value="percentage">Percentage</option>
                        <option value="formula">Formula</option>
                      </select>
                    </td>
                    <td>
                      <input type="number" step="0.01" className="form_input" placeholder="0.00" value={r.amt} onChange={(e) => setSector(r.key, { amt: e.target.value })} />
                    </td>
                    <td>
                      <select className="form_select" value={r.currency} onChange={(e) => setSector(r.key, { currency: e.target.value })}>
                        {(currencyCodes.includes(r.currency) || !r.currency ? currencyCodes : [r.currency, ...currencyCodes]).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input type="date" className="form_input" value={r.date} onChange={(e) => setSector(r.key, { date: e.target.value })} />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="mdi mdi-delete remove_sector" onClick={() => setSectors((rows) => rows.filter((x) => x.key !== r.key))}></span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, color: '#64748b', marginTop: 15 }}>
            <span className="mdi mdi-information-outline"></span> Each sector requires departure, arrival, and amount.
          </p>
        </div>
      </div>
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <span className="mdi mdi-shield-off-outline"></span> Tax Exemption Settings
          </div>
        </div>
        <div className="card-body">
          <div className="exempt_section">
            <div className="section_subtitle">Exempt passenger type:</div>
            {radioGroup('passengers', 'passenger_exemption', 'exempt_all_passengers', 'exempt_none_passengers')}
            <div className="multi_select_container">{PAX.map(([idx, label]) => checkItem(idx, label))}</div>
          </div>
          <div className="exempt_section">
            <div className="section_subtitle">Exempt fare basis:</div>
            {radioGroup('fareBasis', 'fare_basis_exemption', 'exempt_all_fare_basis', 'exempt_none_fare_basis')}
            <div className="section_subtitle">Flight departure country, from which the tax is exempted</div>
            <div className="multi_select_container">{(fareClasses.data ?? []).map((f) => checkItem(`fb_${f.fareClassCode}`, fareClassLabel(f)))}</div>
            {clearButton(fcIds)}
          </div>
          <div className="exempt_section">
            <div className="section_subtitle">Exempt aircraft type:</div>
            {radioGroup('aircraft', 'aircraft_exemption', 'exempt_all_aircraft', 'exempt_none_aircraft')}
            <div className="multi_select_container">{(aircraft.data ?? []).map((a) => checkItem(`ac_${a.code}`, a.description))}</div>
            <div className="section_subtitle" style={{ marginTop: 20 }}>
              Exempt distribution channel
            </div>
            <div className="multi_select_container">{CHANNELS.map(([idx, label]) => checkItem(idx, label))}</div>
          </div>
          <div className="exempt_section">
            <div className="section_subtitle">Exempt point of sale:</div>
            {radioGroup('pos', 'pos_exemption', 'exempt_all_pos', 'exempt_none_pos')}
            <div className="multi_select_container">{POS.map(([idx, label]) => checkItem(idx, label))}</div>
            <div className="section_subtitle" style={{ marginTop: 20 }}>
              Exempted Cabins
            </div>
            <div className="multi_select_container">{CABINS.map(([idx, label]) => checkItem(idx, label))}</div>
            {clearButton([...POS.map(([i]) => i), ...CABINS.map(([i]) => i)])}
          </div>
          <div className="exempt_section">
            <div className="section_subtitle">Exempt Origin Airport:</div>
            {radioGroup('origin', 'origin_exemption', 'exempt_all_origin', 'exempt_none_origin')}
            <div className="exempt_grid">{airports.map((a) => checkItem(`origin_${a.code}`, a.name, 'exempt_item'))}</div>
            {clearButton(originIds)}
          </div>
        </div>
      </div>
      <div className="button_group">
        <button className="secondary_button" onClick={duplicateTax}>
          <span className="mdi mdi-content-copy"></span>
          {edit ? ' Duplicate Tax' : 'Duplicate Tax'}
        </button>
        <button className="danger_button" onClick={deleteTax}>
          <span className="mdi mdi-delete"></span>
          {edit ? ' Delete Tax' : 'Delete Tax'}
        </button>
        <button className="save_button" onClick={saveTax} style={{ marginLeft: 'auto' }} disabled={saving}>
          <span className="mdi mdi-content-save"></span>
          {saveLabel}
        </button>
      </div>
    </>
  )
}
