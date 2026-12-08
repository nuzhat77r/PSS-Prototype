import { useMemo, useRef, useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import type { CityPair } from '@/api/types'
import { useToast } from '@/components/Toast'
import { AirportActivityLog } from '@/features/operating-airports/AirportActivityLog'
import { UaPagination } from '@/features/operating-airports/UaPagination'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { formatNumber } from '@/utils/format'
import { exportCsv } from '@/utils/exportCsv'
import { CityPairForm } from './CityPairForm'
import { APIS_PROFILES, CITY_PAIR_ENTITY, cityPairHooks, routeText } from './cityPairMeta'
import './city-pairs.css'

const ROWS_PER_PAGE = 20
const NO_FILTERS = { departure: '', arrival: '', connecting: '', apis: '', levelMin: '', levelMax: '', market: '' }
type Editing = { mode: 'add' } | { mode: 'edit'; row: CityPair } | null

const LEVEL_RANGES = [
  { badge: 'lvl-1', range: '1–50', text: <>Posted for sale on the <strong>public website</strong></> },
  { badge: 'lvl-2', range: '51–85', text: <>Posted for sale on <strong>back office &amp; extranet</strong> sites</> },
  { badge: 'lvl-3', range: '86–99', text: <>Posted for sale on the <strong>back office</strong> site only</> },
  { badge: 'lvl-4', range: '100–149', text: <><strong>Not posted</strong> for sale</> },
  { badge: 'lvl-5', range: '150+', text: <><strong>Hidden</strong> from Sales, Pricing &amp; Report Center</> },
]

export function CityPairsPage() {
  const [f, setF] = useState(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<CityPair | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()

  // The prototype filters and pages the whole list in the browser.
  const { data } = cityPairHooks.useList({ pageSize: 1000 })
  const remove = cityPairHooks.useRemove()
  const all = useMemo(() => data?.items ?? [], [data])

  /** "DAC - Dhaka", the prototype's airport text (code - city). */
  const airportText = (code: string | null) => (code ? `${code} - ${airports.byCode.get(code)?.city ?? code}` : '')

  const filtered = useMemo(() => {
    const has = (text: string, q: string) => !q || text.toLowerCase().includes(q.toLowerCase())
    const lo = f.levelMin === '' ? null : parseInt(f.levelMin, 10)
    const hi = f.levelMax === '' ? null : parseInt(f.levelMax, 10)
    return all.filter(
      (r) =>
        has(airportText(r.origin), f.departure.trim()) &&
        has(airportText(r.destination), f.arrival.trim()) &&
        (!f.connecting.trim() || (r.connection !== null && has(airportText(r.connection), f.connecting.trim()))) &&
        (!f.apis || r.apis === f.apis) &&
        (lo === null || Number.isNaN(lo) || r.level >= lo) &&
        (hi === null || Number.isNaN(hi) || r.level <= hi) &&
        (!f.market || r.market === f.market),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, f, airports.byCode])

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * ROWS_PER_PAGE, current * ROWS_PER_PAGE)

  const setFilter = (k: keyof typeof NO_FILTERS, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }

  const handleExport = () =>
    exportCsv(
      'city_pairs.csv',
      [
        { header: 'Departure Airport', value: (r: CityPair) => airportText(r.origin) },
        { header: 'Connecting Airport', value: (r) => airportText(r.connection) },
        { header: 'Arrival Airport', value: (r) => airportText(r.destination) },
        { header: 'APIS Activated', value: (r) => r.apis },
        { header: 'Level', value: (r) => r.level },
        { header: 'Distance (Km)', value: (r) => r.distanceKm },
        { header: 'Distance (Miles)', value: (r) => r.distanceMiles },
        { header: 'MPM', value: (r) => r.mpm ?? '' },
        { header: 'TPM', value: (r) => r.tpm ?? '' },
        { header: 'Market', value: (r) => r.market },
        { header: 'FFP Miles', value: (r) => r.ffpMiles },
      ],
      filtered,
    )

  // ---- Level range tooltip (fixed-positioned so it escapes the scrolling table) ----
  const iconRef = useRef<HTMLSpanElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ show: boolean; left: number; top: number }>({ show: false, left: 0, top: 0 })
  const showTip = () => {
    const icon = iconRef.current
    if (!icon) return
    const r = icon.getBoundingClientRect()
    const tw = tipRef.current?.offsetWidth ?? 300
    const th = tipRef.current?.offsetHeight ?? 220
    const gap = 10
    const left = Math.max(8, Math.min(r.left + r.width / 2 - tw / 2, window.innerWidth - tw - 8))
    let top = r.bottom + gap
    if (top + th > window.innerHeight - 8) top = r.top - th - gap
    setTip({ show: true, left, top })
  }
  const hideTip = () => setTip((t) => ({ ...t, show: false }))

  const cell = (code: string | null) => {
    // The prototype prints "-  - Not specified" for an empty airport.
    const text = airportText(code)
    const [c, ...rest] = text ? text.split(' - ') : ['-', 'Not specified']
    return (
      <div className="airport-info">
        <span className="airport-code">{c}</span>
        <span className="airport-separator">-</span>
        <span className="airport-name">{rest.join(' - ')}</span>
      </div>
    )
  }

  return (
    <div className="ua-cp">
      <div className="page-header">
        <div className="page-title">City Pairs</div>
        <div className="action-buttons">
          <button className="btn btn-primary-custom" onClick={() => setEditing({ mode: 'add' })}>
            <i className="fa-solid fa-plus" /> New City Pair
          </button>
          <button className="btn btn-info-custom" onClick={() => setShowLogs(true)}>
            <i className="fa-solid fa-history" /> Activity Logs
          </button>
          <button className="btn btn-outline-custom" onClick={handleExport}>
            <i className="fa-solid fa-download" /> Export Data
          </button>
        </div>
      </div>

      <h6 className="search-title search-title-above"><i className="fa-solid fa-search" /> Search &amp; Filter</h6>
      <div className="search-panel">
        <div className="search-header-row">
          <div className="search-filters-row">
            <div className="filter-group">
              <label>Departure Airport</label>
              <input type="text" className="form-control-custom" placeholder="Search departure" value={f.departure} onChange={(e) => setFilter('departure', e.target.value)} />
            </div>
            <div className="filter-group">
              <label>Arrival Airport</label>
              <input type="text" className="form-control-custom" placeholder="Search arrival" value={f.arrival} onChange={(e) => setFilter('arrival', e.target.value)} />
            </div>
            <div className="filter-group">
              <label>Connecting Airport</label>
              <input type="text" className="form-control-custom" placeholder="Search connecting" value={f.connecting} onChange={(e) => setFilter('connecting', e.target.value)} />
            </div>
            <div className="filter-group">
              <label>APIS Filter</label>
              <select className="form-select-custom" value={f.apis} onChange={(e) => setFilter('apis', e.target.value)}>
                <option value="">Nothing selected</option>
                {APIS_PROFILES.map((a) => <option key={a} value={a}>{a}</option>)}
                <option value="Not Activated">Not Activated</option>
              </select>
            </div>
            <div className="filter-group">
              <label>Level between</label>
              <div className="range-inputs">
                <input type="number" className="form-control-custom" placeholder="Min" min={1} max={999} value={f.levelMin} onChange={(e) => setFilter('levelMin', e.target.value)} />
                <span className="range-separator">and</span>
                <input type="number" className="form-control-custom" placeholder="Max" min={1} max={999} value={f.levelMax} onChange={(e) => setFilter('levelMax', e.target.value)} />
              </div>
            </div>
            <div className="filter-group">
              <label>Market</label>
              <select className="form-select-custom" value={f.market} onChange={(e) => setFilter('market', e.target.value)}>
                <option value="">Nothing Selected</option>
                <option value="Domestic">Domestic</option>
                <option value="International">International</option>
              </select>
            </div>
            <div className="search-actions">
              <button className="search-action-btn" onClick={() => { setF(NO_FILTERS); setPage(1) }}>Clear Filters</button>
              <button className="search-action-btn active" onClick={() => setPage(1)}>Apply Filters</button>
            </div>
          </div>
        </div>
      </div>

      <div className={`split-view-container ${editing ? 'table-with-form' : 'table-only'}`}>
        <div className="table-section">
          <div className="data-table-card">
            <div className="table-container">
              <table className="table table-custom">
                <thead>
                  <tr>
                    <th>Departure Airport</th>
                    <th>Connecting Airport</th>
                    <th>Arrival Airport</th>
                    <th>APIS Activated</th>
                    <th>
                      <div className="level-header">
                        Level
                        <span ref={iconRef} className="info-icon" tabIndex={0} aria-label="Level range information" onMouseEnter={showTip} onMouseLeave={hideTip} onFocus={showTip} onBlur={hideTip}>
                          <i className="fa-solid fa-circle-info" />
                        </span>
                      </div>
                    </th>
                    <th>Distance (Km)</th>
                    <th>Distance (Miles)</th>
                    <th>MPM</th>
                    <th>TPM</th>
                    <th>Market</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <tr key={r.id}>
                      <td>{cell(r.origin)}</td>
                      <td>{cell(r.connection)}</td>
                      <td>{cell(r.destination)}</td>
                      <td><span className="apis-text">{r.apis || 'Not Activated'}</span></td>
                      <td>{r.level}</td>
                      <td>{formatNumber(r.distanceKm)}</td>
                      <td>{formatNumber(r.distanceMiles)}</td>
                      <td><span className="numeric-text">{r.mpm ?? '—'}</span></td>
                      <td><span className="numeric-text">{r.tpm ?? '—'}</span></td>
                      <td><span className="market-text">{r.market}</span></td>
                      <td>
                        <div className="action-cell">
                          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing({ mode: 'edit', row: r })}><i className="fa-solid fa-pencil" /></button>
                          <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDeleting(r)}><i className="fa-solid fa-trash" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {data && pageRows.length === 0 && (
                    <tr><td colSpan={11} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>No city pairs match the current filters</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <UaPagination variant="footer" page={current} pageSize={ROWS_PER_PAGE} total={filtered.length} onPage={setPage} />
          </div>
        </div>

        {editing && <CityPairForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} />}
      </div>

      <div ref={tipRef} className={`info-tooltip${tip.show ? ' show' : ''}`} id="levelInfoTooltip" role="tooltip" style={{ left: tip.left, top: tip.top }}>
        <div className="info-tooltip-title"><i className="fa-solid fa-layer-group" /> Sales Visibility by Level</div>
        <div className="info-tooltip-body">
          {LEVEL_RANGES.map((l) => (
            <div className="level-range-row" key={l.badge}>
              <span className={`level-range-badge ${l.badge}`}>{l.range}</span>
              <span className="level-range-desc">{l.text}</span>
            </div>
          ))}
        </div>
      </div>

      <Modal show={deleting !== null} onHide={() => setDeleting(null)}>
        <Modal.Header closeButton>
          <Modal.Title as="h5">Confirm Delete</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>Are you sure you want to delete this city pair? This action cannot be undone.</p>
          <p><strong>City Pair:</strong> <span>{deleting && routeText(deleting)}</span></p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setDeleting(null)} disabled={remove.isPending}>Cancel</Button>
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() =>
              deleting &&
              remove.mutate(deleting.id, {
                onSuccess: () => {
                  toast.success(`${routeText(deleting)} deleted`)
                  if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
                  setDeleting(null)
                },
                onError: (e) => toast.error(e.message),
              })
            }
          >
            Delete
          </Button>
        </Modal.Footer>
      </Modal>

      <AirportActivityLog
        show={showLogs}
        onHide={() => setShowLogs(false)}
        entityType={CITY_PAIR_ENTITY}
        title="Activity Logs"
        subtitle="Track all city pair changes"
        tabs={['added', 'edited', 'deleted']}
        badges={{ create: 'CREATE', update: 'UPDATE', status: 'UPDATE', delete: 'DELETE' }}
        limit={10}
        maxWidth={760}
        exportFileName="city-pairs-activity-logs"
      />
    </div>
  )
}
