import { useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { Paginated } from '@/api/crud'
import { useReference } from '@/api/inventory'
import { errorText, useFareClasses, usePaxTypes, type WaiverApi } from './penaltyApi'

interface Item {
  code: string
  name: string
}
interface Leg extends Item {
  origin: string
  destination: string
}
type ListType = 'fare_basis' | 'leg' | 'pax_type'

const EMPTY_FORM = {
  transactionFrom: '',
  transactionTo: '',
  transactionInclude: true,
  travelFrom: '',
  travelTo: '',
  travelInclude: true,
  bookingFrom: '',
  bookingTo: '',
  bookingInclude: true,
  flightFrom: '',
  flightTo: '',
  bookingPeriodFrom: '',
  bookingPeriodTo: '',
  flightNumbers: '',
  ffpLevel: '',
  modification: true,
  refund: true,
}
type Form = typeof EMPTY_FORM

const itemsPerPage = 5
const legCode = (o: string, d: string) => `${o} - ${d}`

/** The prototype's display strings for a saved waiver. */
function periods(w: WaiverApi) {
  let validityPeriod = '-'
  if (w.transactionFrom || w.travelFrom || w.bookingFrom) {
    validityPeriod = ''
    if (w.transactionFrom) validityPeriod += `Trans: ${w.transactionFrom}${w.transactionTo ? ` to ${w.transactionTo}` : ''} `
    if (w.travelFrom) validityPeriod += `Travel: ${w.travelFrom}${w.travelTo ? ` to ${w.travelTo}` : ''} `
    if (w.bookingFrom) validityPeriod += `Book: ${w.bookingFrom}${w.bookingTo ? ` to ${w.bookingTo}` : ''}`
    validityPeriod = validityPeriod.trim()
  } else if (w.transactionTo || w.travelTo || w.bookingTo) {
    validityPeriod = [w.transactionTo && `Trans: to ${w.transactionTo}`, w.travelTo && `Travel: to ${w.travelTo}`, w.bookingTo && `Book: to ${w.bookingTo}`].filter(Boolean).join(' ')
  }
  const range = (a: string | null, b: string | null) => (a || b ? `${a ? `From: ${a} ` : ''}${b ? `To: ${b}` : ''}`.trim() : '-')
  return { validityPeriod, flightPeriod: range(w.flightFrom, w.flightTo), bookingPeriod: range(w.bookingPeriodFrom, w.bookingPeriodTo) }
}

const Check = ({ on }: { on: boolean }) =>
  on ? <i className="mdi mdi-check-circle" style={{ color: '#26a69a' }} /> : <i className="mdi mdi-close-circle" style={{ color: '#e53e3e' }} />

/** PenaltyWaiverSetup.html: SELECT PARAMETERS lists, Search (results + summary), Add Waiver Rule (every combination), Edit. */
export function PenaltyWaiverSetupPage() {
  const qc = useQueryClient()
  const ref = useReference()
  const fareClasses = useFareClasses()
  const paxTypes = usePaxTypes()
  const waivers = useQuery({ queryKey: ['/penalty-waivers', 'all', {}], queryFn: () => api.get<Paginated<WaiverApi>>('/penalty-waivers', { pageSize: 1000 }).then((p) => p.items) })
  const formRef = useRef<HTMLDivElement>(null)

  // Data for the lists
  const fareBasisData = useMemo<Item[]>(
    () => (fareClasses.data ?? []).slice().sort((a, b) => a.code.localeCompare(b.code)).map((f) => ({ code: f.code, name: f.name })),
    [fareClasses.data],
  )
  const legsData = useMemo<Leg[]>(() => {
    const m = new Map<string, Leg>()
    const add = (o: string, d: string) => {
      const code = legCode(o, d)
      if (!m.has(code)) m.set(code, { code, name: code, origin: o, destination: d })
    }
    for (const p of ref.data?.cityPairs ?? []) if (p.status === 'active' || !p.status) add(p.origin, p.destination)
    for (const w of waivers.data ?? []) add(w.origin, w.destination)
    return [...m.values()].sort((a, b) => a.code.localeCompare(b.code))
  }, [ref.data, waivers.data])
  const paxTypesData = useMemo<Item[]>(() => {
    const list = (paxTypes.data ?? []).filter((p) => p.status === 'ACTIVE').map((p) => ({ code: p.code, name: p.designation }))
    if (!list.some((p) => p.code === 'INS')) list.push({ code: 'INS', name: 'Infant without seat' })
    return list
  }, [paxTypes.data])

  // Selected items storage (arrays for multiple selection)
  const [selectedFareBasis, setSelectedFareBasis] = useState<Item[]>([])
  const [selectedLegs, setSelectedLegs] = useState<Leg[]>([])
  const [selectedPaxTypes, setSelectedPaxTypes] = useState<Item[]>([])
  const [filters, setFilters] = useState({ fare_basis: '', leg: '', pax_type: '' })

  const [view, setView] = useState<'none' | 'results' | 'form'>('none')
  const [query, setQuery] = useState('')
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [editing, setEditing] = useState<WaiverApi | null>(null)
  const [form, setForm] = useState<Form>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  // The parameters the last Search ran with (results stay as searched).
  const [searched, setSearched] = useState<{ fb: string[]; legs: string[]; pax: string[] }>({ fb: [], legs: [], pax: [] })

  const fcName = (code: string) => fareClasses.data?.find((f) => f.code === code)?.name ?? code
  const paxName = (code: string) => paxTypesData.find((p) => p.code === code)?.name ?? paxTypes.data?.find((p) => p.code === code)?.designation ?? code

  // Filter waiver rules based on the searched parameters (no parameter selected: every waiver rule, SRS AF-1)
  const filteredRules = useMemo(
    () =>
      (waivers.data ?? [])
        .filter(
          (w) =>
            (!searched.fb.length || searched.fb.includes(w.fareBasis)) &&
            (!searched.legs.length || searched.legs.includes(legCode(w.origin, w.destination))) &&
            (!searched.pax.length || searched.pax.includes(w.paxType)),
        )
        .sort((a, b) => a.id - b.id),
    [waivers.data, searched],
  )

  const toggleSelection = (item: Item | Leg, type: ListType) => {
    const toggle = <T extends Item>(arr: T[]) => (arr.some((s) => s.code === item.code) ? arr.filter((s) => s.code !== item.code) : [...arr, item as T])
    if (type === 'fare_basis') setSelectedFareBasis(toggle)
    else if (type === 'leg') setSelectedLegs(toggle)
    else setSelectedPaxTypes(toggle)
  }

  const renderList = (type: ListType, data: Item[], selected: Item[]) => {
    const term = filters[type].toLowerCase()
    return data
      .filter((item) => item.code.toLowerCase().includes(term) || item.name.toLowerCase().includes(term))
      .map((item) => {
        const isSelected = selected.some((s) => s.code === item.code)
        return (
          <div key={item.code} className={`list_item${isSelected ? ' selected' : ''}`} onClick={() => toggleSelection(item, type)}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <input type="checkbox" className="checkbox" checked={isSelected} data-code={item.code} data-type={type} onClick={(e) => e.stopPropagation()} onChange={() => toggleSelection(item, type)} />
              <span className="item_code">{item.code}</span> {item.name}
            </div>
          </div>
        )
      })
  }

  const paramsLines = () => (
    <>
      {selectedFareBasis.length > 0 && (
        <div>
          <strong>Fare Basis:</strong> {selectedFareBasis.map((i) => `${i.code} (${i.name})`).join(', ')}
        </div>
      )}
      {selectedLegs.length > 0 && (
        <div>
          <strong>Legs:</strong> {selectedLegs.map((i) => `${i.code} (${i.name})`).join(', ')}
        </div>
      )}
      {selectedPaxTypes.length > 0 && (
        <div>
          <strong>Passenger Types:</strong> {selectedPaxTypes.map((i) => `${i.code} (${i.name})`).join(', ')}
        </div>
      )}
    </>
  )
  const [summaryParams, setSummaryParams] = useState<React.ReactNode>(null)
  const [formParams, setFormParams] = useState<React.ReactNode>(null)

  // Search button click handler (Search Flow)
  const search = async () => {
    let q = 'Q'
    if (selectedFareBasis.length > 0) q += ' Fare Basis: ' + selectedFareBasis.map((i) => i.code).join(', ')
    if (selectedLegs.length > 0) q += ' | Legs: ' + selectedLegs.map((i) => i.code).join(', ')
    if (selectedPaxTypes.length > 0) q += ' | Pax Types: ' + selectedPaxTypes.map((i) => i.code).join(', ')
    const s = { fb: selectedFareBasis.map((i) => i.code), legs: selectedLegs.map((i) => i.code), pax: selectedPaxTypes.map((i) => i.code) }
    const rows = ((await waivers.refetch()).data ?? []).filter(
      (w) => (!s.fb.length || s.fb.includes(w.fareBasis)) && (!s.legs.length || s.legs.includes(legCode(w.origin, w.destination))) && (!s.pax.length || s.pax.includes(w.paxType)),
    )
    const combinationCount = selectedFareBasis.length * selectedLegs.length * selectedPaxTypes.length
    setSearched(s)
    setQuery(q)
    setSummaryParams(
      <>
        {paramsLines()}
        <div style={{ marginTop: '10px', color: '#26a69a', fontWeight: 600 }}>Found {rows.length} waiver rules</div>
        {combinationCount > 0 && <div style={{ marginTop: '5px', color: '#64748b', fontSize: '11px' }}>{combinationCount} potential new waiver combinations</div>}
      </>,
    )
    setSummaryOpen(true)
    setView('results')
    setCurrentPage(1)
    window.alert(`Search performed. Showing ${rows.length} waiver rules.`)
  }

  // Add Waiver Rule button click handler (Add Flow)
  const addWaiver = () => {
    setEditing(null)
    setFormParams(paramsLines())
    setForm(EMPTY_FORM)
    setView('form')
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth' }), 0)
  }

  // Edit waiver rule (opens the form for editing)
  const editWaiverRule = (w: WaiverApi) => {
    setEditing(w)
    setForm({
      transactionFrom: w.transactionFrom ?? '',
      transactionTo: w.transactionTo ?? '',
      transactionInclude: w.transactionInclusive,
      travelFrom: w.travelFrom ?? '',
      travelTo: w.travelTo ?? '',
      travelInclude: w.travelInclusive !== false,
      bookingFrom: w.bookingFrom ?? '',
      bookingTo: w.bookingTo ?? '',
      bookingInclude: w.bookingInclusive !== false,
      flightFrom: w.flightFrom ?? '',
      flightTo: w.flightTo ?? '',
      bookingPeriodFrom: w.bookingPeriodFrom ?? '',
      bookingPeriodTo: w.bookingPeriodTo ?? '',
      flightNumbers: w.eligibleFlightNumbers,
      ffpLevel: w.ffpLevel ?? '',
      modification: w.waiveModification,
      refund: w.waiveRefund,
    })
    setFormParams(<div>Editing existing rule: {`${fcName(w.fareBasis)}, ${legCode(w.origin, w.destination)}, ${paxName(w.paxType)}`}</div>)
    setView('form')
    setSummaryOpen(false)
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth' }), 0)
  }

  const fields = () => ({
    transactionFrom: form.transactionFrom || null,
    transactionTo: form.transactionTo || null,
    transactionInclusive: form.transactionInclude,
    travelFrom: form.travelFrom || null,
    travelTo: form.travelTo || null,
    travelInclusive: form.travelInclude,
    bookingFrom: form.bookingFrom || null,
    bookingTo: form.bookingTo || null,
    bookingInclusive: form.bookingInclude,
    flightFrom: form.flightFrom || null,
    flightTo: form.flightTo || null,
    bookingPeriodFrom: form.bookingPeriodFrom || null,
    bookingPeriodTo: form.bookingPeriodTo || null,
    eligibleFlightNumbers: form.flightNumbers.trim(),
    ffpLevel: form.ffpLevel || null,
    waiveModification: form.modification,
    waiveRefund: form.refund,
  })

  const clearSelections = () => {
    setSelectedFareBasis([])
    setSelectedLegs([])
    setSelectedPaxTypes([])
  }

  // Save waiver button click handler
  const save = async () => {
    if (!form.modification && !form.refund) {
      window.alert('Please select at least one transaction type (Modification or Refund).')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await api.put(`/penalty-waivers/${editing.id}`, {
          fareBasis: editing.fareBasis,
          origin: editing.origin,
          destination: editing.destination,
          paxType: editing.paxType,
          reason: editing.reason,
          status: editing.status,
          ...fields(),
        })
        window.alert('Waiver rule updated successfully!')
      } else {
        const r = await api.post<{ created: number }>('/penalty-waivers/bulk', {
          fareBases: selectedFareBasis.map((i) => i.code),
          legs: selectedLegs.map((l) => ({ origin: (l as Leg).origin, destination: (l as Leg).destination })),
          paxTypes: selectedPaxTypes.map((i) => i.code),
          ...fields(),
        })
        window.alert(`${r.created} new waiver rules added successfully!`)
        clearSelections()
      }
      qc.invalidateQueries({ queryKey: ['/penalty-waivers'] })
      qc.invalidateQueries({ queryKey: ['version'] })
      setView('none')
      setForm(EMPTY_FORM)
      setEditing(null)
    } catch (e) {
      window.alert(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const cancel = () => {
    if (window.confirm('Are you sure you want to cancel? All unsaved changes will be lost.')) {
      setView('none')
      setForm(EMPTY_FORM)
      setEditing(null)
    }
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const canAdd = selectedFareBasis.length > 0 && selectedLegs.length > 0 && selectedPaxTypes.length > 0
  const totalPages = Math.ceil(filteredRules.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const currentItems = filteredRules.slice(startIndex, startIndex + itemsPerPage)
  const showResults = view === 'results' && filteredRules.length > 0

  const listBox = (type: ListType, title: string, countId: string, clearId: string, searchId: string, listId: string, placeholder: string, data: Item[], selected: Item[], clear: () => void) => (
    <div className="list_wrapper">
      <div className="list_header">
        <div className="list_title">
          {title}
          <span className="selected_count" id={countId}>
            {selected.length}
          </span>
        </div>
        <button className="clear_btn" id={clearId} onClick={clear}>
          Clear
        </button>
      </div>
      <div className="list_search">
        <input type="text" className="list_search_input" id={searchId} placeholder={placeholder} value={filters[type]} onChange={(e) => setFilters((f) => ({ ...f, [type]: e.target.value }))} />
      </div>
      <div className="multi_select_list" id={listId}>
        {renderList(type, data, selected)}
      </div>
      {type === 'pax_type' && (
        <button
          className="delete_all_btn"
          id="delete_all_pax"
          onClick={() => {
            if (window.confirm('Are you sure you want to delete all passenger types?')) setSelectedPaxTypes([])
          }}
        >
          <span className="mdi mdi-delete-outline" />
          Delete All
        </button>
      )}
    </div>
  )

  const dateGroup = (label: string, from: keyof Form, to: keyof Form, inc: keyof Form, ids: [string, string, string]) => (
    <div className="date_group">
      <label className="date_label">{label}</label>
      <div className="date_range">
        <input type="date" className="date_range_input" id={ids[0]} value={form[from] as string} onChange={(e) => set(from, e.target.value as never)} />
        <span className="date_range_to">to</span>
        <input type="date" className="date_range_input" id={ids[1]} value={form[to] as string} onChange={(e) => set(to, e.target.value as never)} />
      </div>
      <div className="include_checkbox">
        <input type="checkbox" id={ids[2]} checked={form[inc] as boolean} onChange={(e) => set(inc, e.target.checked as never)} />
        <label className="include_label" htmlFor={ids[2]}>
          Include
        </label>
      </div>
    </div>
  )

  const periodInput = (label: string, k: keyof Form, id: string) => (
    <div className="period_group">
      <label className="period_label">{label}</label>
      <input type="date" className="period_input" id={id} value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} />
    </div>
  )

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Penalty Waiver Setup</h1>
      </div>

      <div className="waiver_container">
        {/* Search Query Display */}
        <div className="search_query" id="search_query_display" style={{ display: view === 'results' ? 'block' : undefined }}>
          <span className="query_label">Search Query:</span> <span id="query_text">{query || 'No search performed yet'}</span>
        </div>

        {/* Parameter Selection Section */}
        <div className="section_card">
          <span className="card_header">SELECT PARAMETERS</span>

          <div className="lists_container">
            {listBox('fare_basis', 'Fare Basis', 'fare_basis_count', 'clear_fare_basis', 'fare_basis_search', 'fare_basis_list', 'Search fare basis...', fareBasisData, selectedFareBasis, () => setSelectedFareBasis([]))}
            {listBox('leg', 'Legs', 'legs_count', 'clear_legs', 'legs_search', 'legs_list', 'Search legs...', legsData, selectedLegs, () => setSelectedLegs([]))}
            {listBox('pax_type', 'Passenger Types', 'pax_types_count', 'clear_pax_types', 'pax_types_search', 'pax_types_list', 'Search passenger types...', paxTypesData, selectedPaxTypes, () =>
              setSelectedPaxTypes([]),
            )}
          </div>

          {/* Action Buttons */}
          <div className="actions_section">
            <button className="search_btn" id="search_parameters_btn" onClick={search}>
              <span className="mdi mdi-magnify" />
              Search
            </button>
            <button className="add_waiver_btn" id="add_waiver_btn" disabled={!canAdd} onClick={addWaiver}>
              <span className="mdi mdi-plus-circle-outline" />
              Add Waiver Rule
            </button>
          </div>
        </div>

        {/* Search Results Summary */}
        <div className="search_summary" id="search_summary" style={{ display: view === 'results' && summaryOpen ? 'block' : undefined }}>
          <div className="summary_header">
            <span>Search Results Summary</span>
            <button className="close_summary" id="close_summary" onClick={() => setSummaryOpen(false)}>
              &times;
            </button>
          </div>
          <div className="summary_content" id="summary_content">
            {summaryParams}
          </div>
        </div>

        {/* No Results Message */}
        <div className="section_card no_results" id="no_results_message" style={{ display: view === 'results' && !filteredRules.length ? 'block' : undefined }}>
          <div className="no_results_icon">
            <span className="mdi mdi-database-search" />
          </div>
          <div>No waiver rules found for the selected parameters</div>
          <div style={{ marginTop: '10px', fontSize: '12px', color: '#94a3b8' }}>Try selecting different parameters or create a new waiver rule</div>
        </div>

        {/* Penalty Waiver Form for Adding New Rules (Hidden by default) */}
        <div className="section_card waiver_form" id="waiver_form" ref={formRef} style={{ display: view === 'form' ? 'block' : undefined }}>
          <span className="card_header" id="waiver_form_title">
            {editing ? 'EDIT PENALTY WAIVER RULE' : 'ADD PENALTY WAIVER RULE'}
          </span>

          {/* Selected Parameters Display */}
          <div id="selected_params_display" style={{ marginBottom: '25px', padding: '15px', background: '#f8f9fa', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '12px', color: 'var(--pss-body-primary)', fontWeight: 600, marginBottom: '10px' }}>Selected Parameters:</div>
            <div id="selected_params_content" style={{ fontSize: '11px', color: '#334155', lineHeight: 1.6 }}>
              {formParams}
            </div>
          </div>

          {/* Validity Periods Section */}
          <div className="validity_periods">
            <span className="validity_header">VALIDITY PERIODS (LT)</span>
            <div className="validity_grid">
              {dateGroup('Modification/Refund transaction from', 'transactionFrom', 'transactionTo', 'transactionInclude', ['transaction_from', 'transaction_to', 'transaction_include'])}
              {dateGroup('Travel date from', 'travelFrom', 'travelTo', 'travelInclude', ['travel_from', 'travel_to', 'travel_include'])}
              {dateGroup('Booking date from', 'bookingFrom', 'bookingTo', 'bookingInclude', ['booking_from', 'booking_to', 'booking_include'])}
            </div>

            {/* Flight Period Fields */}
            <div className="period_fields">
              {periodInput('Flight period from', 'flightFrom', 'flight_from')}
              {periodInput('Flight period to', 'flightTo', 'flight_to')}
            </div>

            {/* Booking Period Fields */}
            <div className="booking_periods">
              <div className="period_fields">
                {periodInput('Booking period from', 'bookingPeriodFrom', 'booking_period_from')}
                {periodInput('Booking period to', 'bookingPeriodTo', 'booking_period_to')}
              </div>
            </div>
          </div>

          {/* Additional Conditions Section */}
          <div className="additional_conditions">
            <span className="condition_header">ADDITIONAL CONDITIONS</span>
            <div className="condition_row">
              <label className="condition_label">Eligible flight number(s)</label>
              <div style={{ flex: 1 }}>
                <input
                  type="text"
                  className="condition_input"
                  id="flight_numbers"
                  placeholder="e.g., 100-110, 200A, 1100, 6000-6999"
                  value={form.flightNumbers}
                  onChange={(e) => set('flightNumbers', e.target.value)}
                />
                <span className="condition_hint">Enter flight numbers separated by commas, ranges with hyphen (e.g., 100-110)</span>
              </div>
            </div>
            <div className="condition_row">
              <label className="condition_label">FFP level</label>
              <div style={{ flex: 1 }}>
                <select className="condition_input" id="ffp_level" value={form.ffpLevel} onChange={(e) => set('ffpLevel', e.target.value)}>
                  <option value="">Choose option</option>
                  <option value="SILVER">SILVER</option>
                  <option value="GOLD">GOLD</option>
                  <option value="PLATINUM">PLATINUM</option>
                  <option value="DIAMOND">DIAMOND</option>
                  <option value="NONE">None</option>
                </select>
              </div>
            </div>
          </div>

          {/* Transaction Types Section */}
          <div className="transaction_types">
            <span className="transaction_header">TRANSACTION TYPE(S)</span>
            <div className="type_checkboxes">
              <label className="type_checkbox">
                <input type="checkbox" id="modification_check" checked={form.modification} onChange={(e) => set('modification', e.target.checked)} />
                <span className="type_label">Modification</span>
              </label>
              <label className="type_checkbox">
                <input type="checkbox" id="refund_check" checked={form.refund} onChange={(e) => set('refund', e.target.checked)} />
                <span className="type_label">Refund</span>
              </label>
            </div>
          </div>

          {/* Form Actions */}
          <div className="form_actions">
            <button className="save_button" id="save_waiver_btn" onClick={save} disabled={saving}>
              <span className="mdi mdi-content-save" />
              Save
            </button>
            <button className="cancel_button" id="cancel_waiver_btn" onClick={cancel}>
              Cancel
            </button>
          </div>
        </div>

        {/* Results Table (Hidden by default) */}
        <div className="table_card" id="results_table" style={{ display: showResults ? 'block' : undefined }}>
          <div className="table_container">
            <table className="data_table">
              <thead className="table_header">
                <tr>
                  <th style={{ width: '30px' }} />
                  <th>Fare basis</th>
                  <th>Leg</th>
                  <th>Pax. type</th>
                  <th>Validity period</th>
                  <th>Flight period</th>
                  <th>Booking period</th>
                  <th>Eligible flight number(s)</th>
                  <th>FFP level</th>
                  <th>Modification penalty</th>
                  <th>Refund penalty</th>
                  <th style={{ width: '60px' }}>Actions</th>
                </tr>
              </thead>
              <tbody className="table_body" id="waiver_table_body">
                {currentItems.map((w, index) => {
                  const p = periods(w)
                  return (
                    <tr key={w.id}>
                      <td>
                        <input type="checkbox" className="table_checkbox" data-index={startIndex + index} />
                      </td>
                      <td title={w.fareBasis}>{fcName(w.fareBasis)}</td>
                      <td>{w.origin === 'ALL' && w.destination === 'ALL' ? 'ALL' : legCode(w.origin, w.destination)}</td>
                      <td>{paxName(w.paxType)}</td>
                      <td>{p.validityPeriod}</td>
                      <td>{p.flightPeriod}</td>
                      <td>{p.bookingPeriod}</td>
                      <td>{w.eligibleFlightNumbers || '-'}</td>
                      <td>{w.ffpLevel || '-'}</td>
                      <td>
                        <Check on={w.waiveModification} />
                      </td>
                      <td>
                        <Check on={w.waiveRefund} />
                      </td>
                      <td>
                        <i className="mdi mdi-pencil edit_icon" title="Edit Rule" data-id={w.id} onClick={() => editWaiverRule(w)} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination (Hidden by default) */}
        <div className="pagination_card" id="pagination_section" style={{ display: showResults ? 'flex' : undefined }}>
          <div className="counter_text" id="counter_label">
            Showing {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredRules.length)} of {filteredRules.length} waiver rules
          </div>
          <div className="pagination_controls">
            <button className="page_btn" id="prev_page" disabled={currentPage === 1} onClick={() => currentPage > 1 && setCurrentPage(currentPage - 1)}>
              <span className="mdi mdi-chevron-left" />
              Previous
            </button>
            <span className="page_info" id="page_info">
              Page {currentPage} / {totalPages}
            </span>
            <button className="page_btn" id="next_page" disabled={currentPage === totalPages || totalPages === 0} onClick={() => currentPage < totalPages && setCurrentPage(currentPage + 1)}>
              Next
              <span className="mdi mdi-chevron-right" />
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
