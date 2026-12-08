import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReference } from '@/api/inventory'
import { designHref } from '@/design/shell'
import { dmy, downloadFile, errorText, fareApi, fareBasisLabel, paxLabel, PAX_LABEL, useCurrencies, useFareClasses, usePassengerTypes, useSeasons, type Fare, type PenaltyLine } from './api'

interface Item {
  value: string
  label: string
  /** Airport dropdowns show code + name in two spans. */
  airport?: { code: string; name: string }
}

/** The design's custom_dropdown (single select). Only one list is open at a time; a click elsewhere closes it. */
function CustomDropdown({ id, items, value, onChange, open, setOpen, airport }: { id: string; items: Item[]; value: string; onChange: (v: string) => void; open: string | null; setOpen: (id: string | null) => void; airport?: boolean }) {
  const current = items.find((i) => i.value === value) ?? items[0]
  return (
    <div className={`custom_dropdown${airport ? ' airport_dropdown' : ''}`} id={id}>
      <div
        className="dropdown_selected"
        onClick={(e) => {
          e.stopPropagation()
          setOpen(open === id ? null : id)
        }}
      >
        <span>{current?.label ?? ''}</span>
        <span className="mdi mdi-chevron-down" />
      </div>
      <div className={`dropdown_list${open === id ? ' show' : ''}`}>
        {items.map((it) => (
          <div
            key={it.value}
            className={`dropdown_item${it.value === (current?.value ?? '') ? ' selected' : ''}`}
            data-value={it.value}
            onClick={(e) => {
              e.stopPropagation()
              onChange(it.value)
              setOpen(null)
            }}
          >
            {it.airport ? (
              <>
                <span className="airport_code">{it.airport.code}</span>
                <span className="airport_name">{it.airport.name}</span>
              </>
            ) : (
              it.label
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

const CHOOSE = '– Choose –'
const fmt = (n: number | null | undefined) => (n === null || n === undefined ? '' : n.toLocaleString('en-US', { maximumFractionDigits: 2 }))
interface Filters {
  period: string
  ptc: string
  fareClassCode: string
  baggageUnit: string
  origin: string
  destination: string
  currency: string
}
const EMPTY: Filters = { period: '', ptc: '', fareClassCode: '', baggageUnit: '', origin: '', destination: '', currency: '' }

// Table sorting (on the loaded results). 'id' = order of creation: newest first by default, so a fare just
// created on Fares Setup is at the top of page 1 instead of on the last page.
type SortKey = 'id' | 'period' | 'seasonStart' | 'origin' | 'destination' | 'fareBasis' | 'ptc' | 'currency' | 'ow' | 'rt' | 'gdsOw' | 'gdsRt' | 'weight'
type SortDir = 'asc' | 'desc'
const SORT_PRESETS: { value: string; label: string; key: SortKey; dir: SortDir }[] = [
  { value: 'id-desc', label: 'Newest first', key: 'id', dir: 'desc' },
  { value: 'id-asc', label: 'Oldest first', key: 'id', dir: 'asc' },
  { value: 'origin-asc', label: 'Departure (A-Z)', key: 'origin', dir: 'asc' },
  { value: 'destination-asc', label: 'Arrival (A-Z)', key: 'destination', dir: 'asc' },
  { value: 'fareBasis-asc', label: 'Fare basis (A-Z)', key: 'fareBasis', dir: 'asc' },
  { value: 'ow-asc', label: 'OW fare (low to high)', key: 'ow', dir: 'asc' },
  { value: 'ow-desc', label: 'OW fare (high to low)', key: 'ow', dir: 'desc' },
  { value: 'seasonStart-asc', label: 'Season start (earliest)', key: 'seasonStart', dir: 'asc' },
]

/** ViewFares.html: search fares, view their penalties, export the results. */
export function ViewFaresScreen() {
  const navigate = useNavigate()
  const seasons = useSeasons()
  const pts = usePassengerTypes()
  const fcs = useFareClasses()
  const ccys = useCurrencies()
  const reference = useReference()
  const [open, setOpen] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>(EMPTY)
  const [resultsPerPage, setResultsPerPage] = useState('1000')
  const [displayGDS, setDisplayGDS] = useState(false)
  const [searched, setSearched] = useState<{ filters: Filters; gds: boolean; limit: number } | null>(null)
  const [allResults, setAllResults] = useState<Fare[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'id', dir: 'desc' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [modalFare, setModalFare] = useState<Fare | null>(null)
  const [penalties, setPenalties] = useState<PenaltyLine[] | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = () => setOpen(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])
  useEffect(() => {
    document.body.style.overflow = modalFare ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [modalFare])

  const periodItems: Item[] = useMemo(
    () => [{ value: '', label: CHOOSE }, ...(seasons.data ?? []).map((s) => ({ value: s.code, label: `${dmy(s.startDate)} – ${dmy(s.endDate)} : ${s.name}` }))],
    [seasons.data],
  )
  const paxItems: Item[] = useMemo(
    () => [{ value: '', label: CHOOSE }, ...(pts.data ?? []).filter((p) => p.status === 'ACTIVE').map((p) => ({ value: p.code, label: paxLabel(p) }))],
    [pts.data],
  )
  const fbItems: Item[] = useMemo(() => [{ value: '', label: CHOOSE }, ...(fcs.data ?? []).map((fc) => ({ value: fc.code, label: fareBasisLabel(fc) }))], [fcs.data])
  const airportItems: Item[] = useMemo(
    () => [
      { value: '', label: CHOOSE },
      ...(reference.data?.airports ?? [])
        .filter((a) => a.status === 'active')
        .sort((a, b) => a.iataCode.localeCompare(b.iataCode))
        .map((a) => ({ value: a.iataCode, label: `${a.iataCode} – ${a.city || a.name}`, airport: { code: a.iataCode, name: a.city || a.name } })),
    ],
    [reference.data],
  )
  const ccyItems: Item[] = useMemo(() => [{ value: '', label: 'All currency' }, ...(ccys.data ?? []).map((c) => ({ value: c.code, label: c.code }))], [ccys.data])
  const baggageItems: Item[] = [{ value: '', label: CHOOSE }, { value: 'KG', label: 'Weight' }, { value: 'PC', label: 'Piece' }]

  const set = (k: keyof Filters) => (v: string) => setFilters((f) => ({ ...f, [k]: v }))
  const query = (f: Filters, limit: number) => ({ ...f, pageSize: limit, sort: 'id' })
  const limit = () => Math.max(1, Math.min(10000, parseInt(resultsPerPage) || 1000))

  const searchFares = async (scroll = true) => {
    const lim = limit()
    setLoading(true)
    setError(null)
    try {
      const page = await fareApi.list(query(filters, lim))
      setAllResults(page.items)
      setCurrentPage(1)
      setSearched({ filters, gds: displayGDS, limit: lim })
      if (scroll) cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (e) {
      setError(errorText(e))
    } finally {
      setLoading(false)
    }
  }
  // As ViewFares.html: the results are shown as soon as the page opens (all fares), Search then filters them.
  const firstLoad = useRef(false)
  useEffect(() => {
    if (firstLoad.current) return
    firstLoad.current = true
    void searchFares(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const clearSearch = () => {
    setFilters(EMPTY)
    setDisplayGDS(false)
  }

  const exportAs = (format: 'xlsx' | 'pdf') => {
    const s = searched ?? { filters, gds: displayGDS, limit: limit() }
    downloadFile('/fares/export', { ...query(s.filters, s.limit), format, gds: s.gds }, `fares.${format}`).catch((e) => setError(errorText(e)))
  }

  const viewFareDetails = (fare: Fare) => {
    setModalFare(fare)
    setPenalties(null)
    fareApi.penalties(fare.id).then(setPenalties).catch(() => setPenalties([]))
  }

  const gds = searched?.gds ?? false
  const cols = gds ? 16 : 14
  const totalPages = Math.ceil(allResults.length / pageSize)
  const start = (currentPage - 1) * pageSize
  const end = Math.min(start + pageSize, allResults.length)
  const period = (f: Fare) => f.seasonName ?? 'All year'
  const pax = (code: string) => PAX_LABEL[code] ?? pts.data?.find((p) => p.code === code)?.designation ?? code
  const fb = (f: Fare) => fareBasisLabel({ rbdCode: f.rbdCode, name: f.fareClassName, code: f.fareClassCode })
  const weight = (f: Fare) => (f.baggageAllowance === null ? '–' : `${fmt(f.baggageAllowance)} ${f.baggageUnit === 'PC' ? 'pc' : 'kg'}`)

  // Sorted copy of the results; empty values (no season, no RT fare, ...) always go last.
  const sortValue = (f: Fare, key: SortKey): string | number | null => {
    switch (key) {
      case 'id': return f.id
      case 'period': return f.seasonName
      case 'seasonStart': return f.seasonStart ?? f.effectiveFrom
      case 'origin': return f.origin
      case 'destination': return f.destination
      case 'fareBasis': return f.fareClassCode
      case 'ptc': return pax(f.ptc)
      case 'currency': return f.currency
      case 'ow': return f.owAmount || null
      case 'rt': return f.rtAmount || null
      case 'gdsOw': return f.gdsOwAmount || null
      case 'gdsRt': return f.gdsRtAmount || null
      case 'weight': return f.baggageAllowance
    }
  }
  const sortedResults = useMemo(() => {
    const factor = sort.dir === 'asc' ? 1 : -1
    return [...allResults].sort((a, b) => {
      const va = sortValue(a, sort.key)
      const vb = sortValue(b, sort.key)
      if (va === null || va === '') return vb === null || vb === '' ? b.id - a.id : 1
      if (vb === null || vb === '') return -1
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), undefined, { numeric: true })
      return cmp !== 0 ? cmp * factor : b.id - a.id
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allResults, sort, pts.data])
  const sortBy = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'id' ? 'desc' : 'asc' }))
    setCurrentPage(1)
  }
  const sortPreset = SORT_PRESETS.find((p) => p.key === sort.key && p.dir === sort.dir)?.value ?? ''
  const th = (label: string, key: SortKey) => (
    <th onClick={() => sortBy(key)} style={{ cursor: 'pointer', userSelect: 'none' }} title={`Sort by ${label}`}
      aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      {label}{' '}
      <span className={`mdi ${sort.key !== key ? 'mdi-swap-vertical' : sort.dir === 'asc' ? 'mdi-arrow-up' : 'mdi-arrow-down'}`}
        style={{ opacity: sort.key === key ? 1 : 0.35, fontSize: 13 }} />
    </th>
  )

  let body: ReactNode
  if (!searched || (loading && !allResults.length)) {
    body = (
      <tr><td colSpan={cols} style={{ padding: 0 }}><div className="empty_state">
        <span className="mdi mdi-database-search" />
        <h3>No fares loaded</h3>
        <p>{error ?? <>Apply your search filters above and click <strong>Search</strong> to view fares.</>}</p>
      </div></td></tr>
    )
  } else if (!allResults.length) {
    body = <tr><td colSpan={cols} style={{ padding: 0 }}><div className="empty_state"><span className="mdi mdi-database-search" /><h3>No fares found</h3><p>Try adjusting your search filters.</p></div></td></tr>
  } else {
    body = sortedResults.slice(start, end).map((item) => (
      <tr key={item.id}>
        <td>{period(item)}</td>
        <td>{dmy(item.seasonStart ?? item.effectiveFrom) || '–'}</td>
        <td>{dmy(item.seasonEnd ?? item.effectiveTo) || '–'}</td>
        <td><span className="flight_pill">{item.origin}</span></td>
        <td><span className="flight_pill">{item.destination}</span></td>
        <td><button className="fare_basis_link" onClick={() => viewFareDetails(item)}>{fb(item)}</button></td>
        <td>{pax(item.ptc)}</td>
        <td><span className="currency_pill">{item.currency}</span></td>
        <td className="fare_amount">{item.owAmount ? fmt(item.owAmount) : '–'}</td>
        <td className="fare_amount">{item.rtAmount ? fmt(item.rtAmount) : '–'}</td>
        {gds && <td className="fare_amount">{item.gdsOwAmount ? fmt(item.gdsOwAmount) : '–'}</td>}
        {gds && <td className="fare_amount">{item.gdsRtAmount ? fmt(item.gdsRtAmount) : '–'}</td>}
        <td>{item.couponsOw ?? 0}</td>
        <td>{item.couponsRt ?? 0}</td>
        <td>{weight(item)}</td>
        <td><div className="table_actions">
          <button className="action_button view_btn" onClick={() => viewFareDetails(item)}><span className="mdi mdi-eye" /> View</button>
          <button className="action_button edit_btn" onClick={() => navigate(designHref('FaresSetup', { fareClassIds: item.fareClassId }))}><span className="mdi mdi-pencil" /> Edit</button>
        </div></td>
      </tr>
    ))
  }

  const f = modalFare
  return (
    <>
      <div className="page_header">
        <h1 className="page_title">View Fares</h1>
      </div>

      {/* SEARCH CARD */}
      <div className="search_card">
        <div className="search_section_title"><span className="mdi mdi-magnify" /> Search Fares</div>
        <div className="note_text">* Please fill in at least one filter to speed up the search.</div>

        <div className="search_inputs_row">
          <div className="search_input_group">
            <label className="search_input_label">Period</label>
            <CustomDropdown id="periodDropdown" items={periodItems} value={filters.period} onChange={set('period')} open={open} setOpen={setOpen} />
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Passenger Type</label>
            <CustomDropdown id="passengerDropdown" items={paxItems} value={filters.ptc} onChange={set('ptc')} open={open} setOpen={setOpen} />
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Fare Basis</label>
            <CustomDropdown id="fareBasisDropdown" items={fbItems} value={filters.fareClassCode} onChange={set('fareClassCode')} open={open} setOpen={setOpen} />
          </div>
        </div>

        <div className="search_inputs_row">
          <div className="search_input_group">
            <label className="search_input_label">Type of Baggage</label>
            <CustomDropdown id="baggageDropdown" items={baggageItems} value={filters.baggageUnit} onChange={set('baggageUnit')} open={open} setOpen={setOpen} />
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Departure Airport</label>
            <CustomDropdown id="departureDropdown" items={airportItems} value={filters.origin} onChange={set('origin')} open={open} setOpen={setOpen} airport />
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Arrival Airport</label>
            <CustomDropdown id="arrivalDropdown" items={airportItems} value={filters.destination} onChange={set('destination')} open={open} setOpen={setOpen} airport />
          </div>
        </div>

        <div className="search_inputs_row">
          <div className="search_input_group" style={{ maxWidth: 220 }}>
            <label className="search_input_label">Currency</label>
            <CustomDropdown id="currencyDropdown" items={ccyItems} value={filters.currency} onChange={set('currency')} open={open} setOpen={setOpen} />
          </div>
          <div className="search_input_group" style={{ maxWidth: 160 }}>
            <label className="search_input_label">Results per page</label>
            <input type="number" className="search_input" id="resultsPerPage" value={resultsPerPage} min={1} max={10000} onChange={(e) => setResultsPerPage(e.target.value)} />
          </div>
          <div className="search_input_group" style={{ display: 'flex', alignItems: 'flex-end', maxWidth: 220 }}>
            <div className="checkbox_container">
              <input type="checkbox" className="checkbox_input" id="displayGDS" checked={displayGDS} onChange={(e) => setDisplayGDS(e.target.checked)} />
              <label className="checkbox_label" htmlFor="displayGDS">Display GDS fares</label>
            </div>
          </div>
        </div>

        <div className="action_buttons_row">
          <button className="search_button" onClick={() => void searchFares()} disabled={loading}><span className="mdi mdi-magnify" /> Search</button>
          <button className="clear_button" onClick={clearSearch}><span className="mdi mdi-close" /> Clear</button>
        </div>
      </div>

      {/* RESULTS TABLE */}
      <div className="rules_card" ref={cardRef}>
        <div className="table_top_header">
          <div className="table_title_text"><span className="mdi mdi-table" /> Fare Display</div>
          <div className="table_top_actions">
            <label htmlFor="fareSortSelect" style={{ fontSize: 13, color: '#475569', fontWeight: 600 }}>Sort by</label>
            <select id="fareSortSelect" className="page_size_select" value={sortPreset}
              onChange={(e) => { const p = SORT_PRESETS.find((x) => x.value === e.target.value); if (p) { setSort({ key: p.key, dir: p.dir }); setCurrentPage(1) } }}>
              {!sortPreset && <option value="">Custom (column)</option>}
              {SORT_PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            <button className="export_btn" onClick={() => exportAs('xlsx')}><span className="mdi mdi-microsoft-excel" /> Export .xlsx</button>
            <button className="export_btn" onClick={() => exportAs('pdf')}><span className="mdi mdi-file-pdf-box" /> Export .pdf</button>
          </div>
        </div>
        <div className="fares_table_container">
          <table className="fares_table">
            <thead>
              <tr>
                {th('Period', 'period')}
                {th('Season Start', 'seasonStart')}
                <th>Season End</th>
                {th('Departure', 'origin')}
                {th('Arrival', 'destination')}
                {th('Fare Basis', 'fareBasis')}
                {th('Passenger', 'ptc')}
                {th('Currency', 'currency')}
                {th('OW', 'ow')}
                {th('RT', 'rt')}
                {gds && th('GDS OW', 'gdsOw')}
                {gds && th('GDS RT', 'gdsRt')}
                <th>Coupons OW</th>
                <th>Coupons RT</th>
                {th('Weight', 'weight')}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="fares_results_body">{body}</tbody>
          </table>
        </div>
        <div className="pagination" id="pagination_bar" style={{ display: searched && allResults.length ? 'flex' : 'none' }}>
          <div className="page_size_selector">
            <span className="page_size_label">Rows per page:</span>
            <select className="page_size_select" id="pageSizeSelect" value={pageSize} onChange={(e) => { setPageSize(parseInt(e.target.value)); setCurrentPage(1) }}>
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>
          <span className="pagination_info" id="paginationInfo">Showing {allResults.length ? start + 1 : 0} to {end} of {allResults.length} fares</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button className="pagination_button" id="prevPageBtn" onClick={() => setCurrentPage((p) => p - 1)} disabled={currentPage <= 1}><span className="mdi mdi-chevron-left" /> Prev</button>
            <span className="pagination_info" id="pageInfo">Page {currentPage} of {Math.max(totalPages, 1)}</span>
            <button className="pagination_button" id="nextPageBtn" onClick={() => setCurrentPage((p) => p + 1)} disabled={currentPage >= totalPages}>Next <span className="mdi mdi-chevron-right" /></button>
          </div>
        </div>
      </div>

      {/* PENALTY DETAIL MODAL */}
      <div className={`modal_overlay${f ? ' show' : ''}`} id="penaltyModal" onClick={(e) => { if (e.target === e.currentTarget) setModalFare(null) }}>
        <div className="modal_box">
          <div className="modal_header">
            <div className="modal_title"><span className="mdi mdi-alert-circle-outline" /> Modification &amp; Refund Penalties Management</div>
            <button className="modal_close" onClick={() => setModalFare(null)}><span className="mdi mdi-close" /></button>
          </div>
          <div className="modal_body">
            <div className="fare_info_strip" id="modal_fare_strip">
              {f && (
                <>
                  <div className="fare_info_card"><div className="fare_info_label">Fare Basis</div><div className="fare_info_value" style={{ fontSize: 11, lineHeight: 1.4 }}>{fb(f)}</div></div>
                  <div className="fare_info_card"><div className="fare_info_label">Route</div><div className="fare_info_value">{f.origin} → {f.destination}</div></div>
                  <div className="fare_info_card"><div className="fare_info_label">Season</div><div className="fare_info_value" style={{ fontSize: 11 }}>{period(f)}</div></div>
                  <div className="fare_info_card"><div className="fare_info_label">Passenger</div><div className="fare_info_value">{pax(f.ptc)}</div></div>
                  <div className="fare_info_card"><div className="fare_info_label">OW Fare</div><div className="fare_info_value">{f.currency} {fmt(f.owAmount)}</div></div>
                  <div className="fare_info_card"><div className="fare_info_label">RT Fare</div><div className="fare_info_value">{f.rtAmount ? `${f.currency} ${fmt(f.rtAmount)}` : '–'}</div></div>
                </>
              )}
            </div>
            <div className="penalty_section_title"><span className="mdi mdi-table-edit" /> Penalty Rules by Validity Period</div>
            <div className="penalty_table_wrap">
              <table className="penalty_table">
                <thead>
                  <tr>
                    <th className="left">Class</th>
                    <th>Flight</th>
                    <th>Pass. Type</th>
                    <th>Seasons / Periods</th>
                    <th className="left">Validity Period</th>
                    <th>Modification Penalty Type</th>
                    <th>Modif. Penalties</th>
                    <th>Refund Penalty Type</th>
                    <th>Refund Penalties</th>
                    <th>Currency</th>
                    <th>Application Type</th>
                  </tr>
                </thead>
                <tbody id="penalty_table_body">
                  {penalties && penalties.length === 0 && (
                    <tr><td colSpan={11} style={{ textAlign: 'center', padding: 30, color: '#94a3b8' }}>No penalty rules defined for this fare.</td></tr>
                  )}
                  {penalties?.map((p, i) => (
                    <tr key={i}>
                      <td className="left class_cell">{p.cls}</td>
                      <td><span className="flight_pill">{p.flight}</span></td>
                      <td>{p.passenger}</td>
                      <td>{p.season}</td>
                      <td className="validity_cell">{p.validity}</td>
                      <td><span className="penalty_type_badge">{p.modType}</span></td>
                      <td className="penalty_amount">{typeof p.mod === 'number' ? p.mod.toLocaleString() : p.mod}</td>
                      <td><span className="penalty_type_badge">{p.refType}</span></td>
                      <td className={typeof p.ref === 'number' ? 'refund_amount' : 'penalty_amount'}>{typeof p.ref === 'number' ? p.ref.toLocaleString() : p.ref}</td>
                      <td><span className="currency_pill">{p.currency}</span></td>
                      <td><span className="app_type_badge">{p.application}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="modal_footer">
            <button className="modal_btn secondary" onClick={() => setModalFare(null)}><span className="mdi mdi-close" /> Close</button>
            <button className="modal_btn primary" onClick={() => f && downloadFile(`/fares/${f.id}/penalties/export`, {}, `penalties_fare_${f.id}.pdf`).catch(() => undefined)}>
              <span className="mdi mdi-file-pdf-box" /> Export PDF
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
