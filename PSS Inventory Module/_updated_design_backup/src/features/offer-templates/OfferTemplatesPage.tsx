import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { referenceApi, cityPairsApi } from '@/api/endpoints'
import type { OfferTemplate } from '@/api/types'
import { AlTimelineModal } from '@/components/AlTimelineModal'
import { activityLogsApi } from '@/api/endpoints'
import { useToast } from '@/components/Toast'
import { OFFER_ENTITY, offerHooks, useDuplicateTemplate } from './hooks'
import { aircraftName, fmtPeriodDate, lc, parsePeriodDate, partnerName, restrictionTitle, splitPeriod, splitTokens } from './otUtils'
import './ot-common.css'
import './ot-list.css'
import './ot-overrides.css'

const PAGE_SIZE = 15
const CODESHARE_OPTIONS = ['Code share marketing block seat', 'Code share marketing free flow', 'Code share operating block seat', 'Code share operating free flow', 'Wet Lease']
const AIRCRAFT_OPTIONS = ['Airbus A330-300', 'Boeing 737-800', 'Boeing 737 MAX 8', 'Boeing 737-900ER', 'ATR 72-600', 'ATR 42-600', 'Bombardier Q400', 'Airbus A320-200', 'Airbus A321-200', 'Boeing 787-8', 'Boeing 787-9', 'Embraer E190']
const CATEGORY_SUGGESTIONS = ['Eid Flight', 'Seasonal', 'Boeing 737-800', 'DHC-8 Q400', 'ATR72-600', 'DOH-DAC/CGP', 'SHJ-DAC', 'UAE', 'Festival Special', 'Promotional', 'Summer Holiday', 'Winter Schedule', 'Hajj & Umrah', 'Domestic Regular', 'International Regular', 'Corporate', 'Group Booking', 'Charter']

type Filters = {
  search: string; id: string; name: string; category: string; status: string; flights: string
  airlineCode: string; flightNumbers: string; lfFrom: string; lfTo: string; notUsed: boolean
  codeShare: string[]; aircraft: string[]; cityPairs: string[]
}
const EMPTY: Filters = { search: '', id: '', name: '', category: '', status: '', flights: '', airlineCode: '', flightNumbers: '', lfFrom: '', lfTo: '', notUsed: false, codeShare: [], aircraft: [], cityPairs: [] }

function Dropdown({ label, items, selected, onChange, searchable, bulk, single }: { label: string; items: string[]; selected: string[]; onChange: (v: string[]) => void; searchable?: boolean; bulk?: boolean; single?: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])
  const toggle = (it: string) => {
    onChange(selected.includes(it) ? selected.filter((x) => x !== it) : [...selected, it])
    if (single) setOpen(false)
  }
  const shown = items.filter((i) => !q || lc(i).includes(lc(q)))
  return (
    <div className="sfb-dropdown" ref={ref}>
      <div className={`sfb-dropdown-trigger${open ? ' active' : ''}`} onClick={() => setOpen(!open)}>
        <span className={`dd-label${selected.length ? ' has-value' : ''}`}>
          {selected.length === 0 ? 'Nothing selected' : selected.length === 1 ? selected[0] : <>{selected.length} selected <span className="sfb-dd-badge">{selected.length}</span></>}
        </span>
        <i className="fa-solid fa-chevron-down dd-arrow" />
      </div>
      <div className={`sfb-dropdown-menu${open ? ' open' : ''}`}>
        {bulk && (
          <div className="sfb-dd-header">
            <button className="sfb-dd-hbtn sel-all" onClick={(e) => { e.stopPropagation(); onChange([...items]) }}>Select All</button>
            <button className="sfb-dd-hbtn desel-all" onClick={(e) => { e.stopPropagation(); onChange([]) }}>Clear</button>
          </div>
        )}
        {searchable && <div className="sfb-dd-search"><input type="text" placeholder={`Search ${label.toLowerCase()}...`} value={q} onChange={(e) => setQ(e.target.value)} onClick={(e) => e.stopPropagation()} /></div>}
        <div className="sfb-dd-list">
          {shown.map((it) => (
            <div key={it} className={`sfb-dd-option${selected.includes(it) ? ' selected' : ''}`} onClick={(e) => { e.stopPropagation(); toggle(it) }}>
              <span>{it}</span><div className="sfb-dd-check"><i className="fa-solid fa-check" /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function periodCell(period: string) {
  const parts = splitPeriod(period)
  const f = parsePeriodDate(parts[0]), t = parsePeriodDate(parts[1])
  if (!f || !t) return <>{period}</>
  const dateHtml = (d: string) => `${d.slice(0, 2)} ${d.slice(2, 5)} 20${d.slice(5)}`
  const dt = (s: string, i: number) => ({ date: parts[i].trim().split(' ')[0], time: s.split('T')[1] })
  const a = dt(f, 0), b = dt(t, 1)
  const days = Math.max(1, Math.round((new Date(t).getTime() - new Date(f).getTime()) / 86400000))
  const dur = days >= 60 ? `${Math.round(days / 30)} months` : `${days} days`
  return (
    <div className="period-cell">
      <div className="period-dates">{dateHtml(a.date)}<span className="sep">to</span>{dateHtml(b.date)}</div>
      <div className="period-sub">{a.time} – {b.time}<span className="dot">•</span><span className="dur">{dur}</span></div>
    </div>
  )
}

const detailRow = (k: string, v: string) => <div className="detail-row" key={k}><span className="detail-label">{k}:</span><span className="detail-value">{v}</span></div>

export function OfferTemplatesPage() {
  const toast = useToast()
  const all = offerHooks.useList({ page: 1, pageSize: 1000 })
  const rows: OfferTemplate[] = all.data?.items ?? []
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })
  const cityPairsQ = useQuery({ queryKey: ['city-pairs', 'list', { pageSize: 1000 }], queryFn: () => cityPairsApi.list({ pageSize: 1000 }), staleTime: 5 * 60_000 })
  const modelNames = useMemo(() => new Map((models.data ?? []).map((m) => [m.code, m.description])), [models.data])
  const cityPairOptions = useMemo(() => [...new Set((cityPairsQ.data?.items ?? []).map((c) => [c.origin, c.connection, c.destination].filter(Boolean).join(' - ')))], [cityPairsQ.data])

  const [f, setF] = useState<Filters>(EMPTY)
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<{ mode: 'add' } | { mode: 'edit'; row: OfferTemplate } | null>(null)
  const [history, setHistory] = useState<OfferTemplate | null>(null)
  const [delRow, setDelRow] = useState<OfferTemplate | null>(null)
  const [dupRow, setDupRow] = useState<OfferTemplate | null>(null)
  const [statusRow, setStatusRow] = useState<OfferTemplate | null>(null)
  const [showLog, setShowLog] = useState(false)
  const remove = offerHooks.useRemove()
  const setStatus = offerHooks.useSetStatus()
  const duplicate = useDuplicateTemplate()
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => { setF((s) => ({ ...s, [k]: v })); setPage(1) }

  const categories = useMemo(() => [...new Set(rows.map((o) => o.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [rows])

  const filtered = useMemo(() => {
    let list = [...rows].sort((a, b) => a.id - b.id)
    if (f.status) list = list.filter((o) => (f.status === 'active' ? o.status === 'active' : o.status === 'inactive'))
    if (f.category) list = list.filter((o) => (o.category || '') === f.category)
    const q = lc(f.search.trim())
    if (q) list = list.filter((o) => String(o.id).includes(q) || lc(o.name).includes(q) || lc(o.category).includes(q))
    const idTokens = splitTokens(f.id.replace(/\s+/g, ','))
    if (idTokens.length) list = list.filter((o) => idTokens.some((tok) => { const m = tok.match(/^(\d+)\s*-\s*(\d+)$/); return m ? o.id >= +m[1] && o.id <= +m[2] : String(o.id).includes(tok) }))
    const nameVal = lc(f.name.trim())
    if (nameVal) list = list.filter((o) => lc(o.name).includes(nameVal))
    const flights = splitTokens(f.flights).map(lc)
    if (flights.length) list = list.filter((o) => { const hay = [lc(o.name), ...o.restrictions.flightNumbers.map(lc)]; return flights.some((x) => hay.some((h) => h.includes(x))) })
    const code = lc(f.airlineCode.trim()), nums = splitTokens(f.flightNumbers).map(lc)
    if (code || nums.length) list = list.filter((o) => { const hay = [lc(o.name), ...o.restrictions.partners.map((p) => lc(partnerName(p))), ...o.restrictions.flightNumbers.map(lc)].join(' | '); return (!code || hay.includes(code)) && (!nums.length || nums.some((n) => hay.includes(n))) })
    const lfFrom = parseFloat(f.lfFrom), lfTo = parseFloat(f.lfTo)
    if (!isNaN(lfFrom) || !isNaN(lfTo)) list = list.filter((o) => (isNaN(lfFrom) || (o.loadFactorTo ?? 100) >= lfFrom) && (isNaN(lfTo) || (o.loadFactorFrom ?? 0) <= lfTo))
    if (f.aircraft.length) {
      const sel = f.aircraft.map(lc)
      list = list.filter((o) => {
        const saved = o.restrictions.aircraftTypes.map((a) => lc(aircraftName(modelNames, a.aircraftCode)))
        if (saved.length) return sel.some((a) => saved.some((s) => s.includes(a) || a.includes(s)))
        const cat = lc(o.category)
        return sel.some((a) => cat && (cat.includes(a) || a.includes(cat)))
      })
    }
    if (f.cityPairs.length) {
      list = list.filter((o) => {
        const saved = o.restrictions.cityPairs.map((c) => [c.origin, c.connection, c.destination].filter(Boolean).join('-').toLowerCase())
        const sel = f.cityPairs.map((c) => c.replace(/\s/g, '').toLowerCase())
        if (saved.length) return sel.some((cp) => saved.some((s) => s === cp || s.includes(cp)))
        return sel.some((cp) => cp.split('-').some((pt) => lc(o.name).includes(pt)))
      })
    }
    if (f.codeShare.length) {
      const sel = f.codeShare.map(lc)
      list = list.filter((o) => { const saved = o.restrictions.codeshareTypes.map((c) => lc(c.type)); return saved.length ? sel.some((c) => saved.some((s) => s.includes(c) || c.includes(s))) : false })
    }
    if (f.notUsed) list = list.filter((o) => !o.used)
    return list
  }, [rows, f, modelNames])

  const pages = Math.ceil(filtered.length / PAGE_SIZE)
  const cur = Math.min(page, Math.max(1, pages))
  const pageRows = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE)
  const activeCount = (['search', 'id', 'name', 'flights', 'airlineCode', 'flightNumbers'] as const).filter((k) => f[k].trim()).length + (f.status ? 1 : 0) + (f.category ? 1 : 0) + (f.lfFrom.trim() || f.lfTo.trim() ? 1 : 0) + (f.codeShare.length ? 1 : 0) + (f.aircraft.length ? 1 : 0) + (f.cityPairs.length ? 1 : 0) + (f.notUsed ? 1 : 0)
  const nextId = rows.length ? Math.max(...rows.map((t) => t.id)) + 1 : 101

  const pageNumbers = () => {
    if (pages <= 1) return null
    const out: React.ReactNode[] = []
    const add = (p: number) => out.push(<span key={p} className={`page-number${p === cur ? ' active' : ''}`} onClick={() => setPage(p)}>{p}</span>)
    add(1)
    if (pages > 2) {
      const s = Math.max(2, cur - 1), e = Math.min(pages - 1, cur + 1)
      if (s > 2) out.push(<span key="d1" className="page-number">...</span>)
      for (let i = s; i <= e; i++) add(i)
      if (e < pages - 1) out.push(<span key="d2" className="page-number">...</span>)
    }
    add(pages)
    return out
  }

  const logCategory = useMemo(() => new Map(rows.map((t) => [String(t.id), t.category || '-'])), [rows])

  return (
    <div className="ot-page ot-list">
      <div className="ot-inner">
        <div className={`search-filter-bar${showFilters ? ' visible' : ''}`} id="searchFilterBar">
          <div className="sfb-header">
            <div className="sfb-title">Quick Search &amp; Filters</div>
            <div className="sfb-actions">
              <button className="sfb-btn apply" onClick={() => setPage(1)}><i className="fa-solid fa-magnifying-glass" /> Apply</button>
              <button className="sfb-btn clear" disabled={activeCount === 0} onClick={() => { setF(EMPTY); setPage(1) }}><i className="fa-solid fa-rotate-left" /> Clear All</button>
            </div>
          </div>
          <div className="sfb-row sfb-row-1">
            <div className="sfb-field"><div className="sfb-label">Quick Search</div><input type="text" className={`sfb-input${f.search ? ' has-value' : ''}`} placeholder="ID, name or category..." value={f.search} onChange={(e) => set('search', e.target.value)} /></div>
            <div className="sfb-field"><div className="sfb-label">Template ID</div><input type="text" className={`sfb-input${f.id ? ' has-value' : ''}`} placeholder="e.g. 101, 105-110" value={f.id} onChange={(e) => set('id', e.target.value)} /></div>
            <div className="sfb-field"><div className="sfb-label">Template Name</div><input type="text" className={`sfb-input${f.name ? ' has-value' : ''}`} placeholder="Offer template name..." value={f.name} onChange={(e) => set('name', e.target.value)} /></div>
            <div className="sfb-field"><div className="sfb-label">Template Category</div>
              <select className={`sfb-select${f.category ? ' has-value' : ''}`} value={f.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">All Categories</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select></div>
            <div className="sfb-field"><div className="sfb-label">Template Status</div>
              <select className={`sfb-select${f.status ? ' has-value' : ''}`} value={f.status} onChange={(e) => set('status', e.target.value)}>
                <option value="">All Status</option><option value="active">Active</option><option value="deactivated">Deactivated</option>
              </select></div>
            <div className="sfb-field"><div className="sfb-label">Flights List</div><input type="text" className={`sfb-input${f.flights ? ' has-value' : ''}`} placeholder="Flight1, Flight2, Flight3..." value={f.flights} onChange={(e) => set('flights', e.target.value)} /></div>
          </div>
          <div className="sfb-divider" />
          <div className="sfb-row sfb-row-2">
            <div className="sfb-field"><div className="sfb-label">Code Share Type</div><Dropdown label="Code share" items={CODESHARE_OPTIONS} selected={f.codeShare} onChange={(v) => set('codeShare', v)} single /></div>
            <div className="sfb-field"><div className="sfb-label">Aircraft Types</div><Dropdown label="aircraft" items={AIRCRAFT_OPTIONS} selected={f.aircraft} onChange={(v) => set('aircraft', v)} searchable bulk /></div>
            <div className="sfb-field"><div className="sfb-label">City Pairs</div><Dropdown label="city pairs" items={cityPairOptions} selected={f.cityPairs} onChange={(v) => set('cityPairs', v)} searchable bulk /></div>
            <div className="sfb-field"><div className="sfb-label">Partner's Flight Number</div>
              <div className="sfb-input-pair">
                <input type="text" className={`sfb-input code${f.airlineCode ? ' has-value' : ''}`} placeholder="BS" maxLength={4} value={f.airlineCode} onChange={(e) => set('airlineCode', e.target.value)} />
                <input type="text" className={`sfb-input nums${f.flightNumbers ? ' has-value' : ''}`} placeholder="107, 108, 321..." value={f.flightNumbers} onChange={(e) => set('flightNumbers', e.target.value)} />
              </div></div>
            <div className="sfb-field"><div className="sfb-label">Load Factor (%)</div>
              <div className="sfb-range-pair">
                <input type="text" className={`sfb-input${f.lfFrom ? ' has-value' : ''}`} placeholder="From" inputMode="numeric" value={f.lfFrom} onChange={(e) => set('lfFrom', e.target.value)} />
                <span className="sfb-range-sep">to</span>
                <input type="text" className={`sfb-input${f.lfTo ? ' has-value' : ''}`} placeholder="To" inputMode="numeric" value={f.lfTo} onChange={(e) => set('lfTo', e.target.value)} />
              </div></div>
            <div className="sfb-field"><div className="sfb-label">Usage</div>
              <label className="sfb-switch" htmlFor="notUsedFilter">
                <input type="checkbox" id="notUsedFilter" checked={f.notUsed} onChange={(e) => set('notUsed', e.target.checked)} />
                <span className="sfb-check"><i className="fa-solid fa-check" /></span>
                <span className="sfb-switch-text">Display only not used templates</span>
              </label></div>
          </div>
        </div>

        <div className="table-section">
          <div className="data-table-card">
            <div className="table-header">
              <div className="table-header-left"><h6 className="table-title"><i className="fa-solid fa-file-contract" /><span>Offer Templates Lists</span></h6><div className="entries-info"><span>{filtered.length}</span> entries</div></div>
              <div className="table-action-buttons">
                <button className="table-action-btn primary" onClick={() => setModal({ mode: 'add' })}><i className="fa-solid fa-plus" />Add Offer Template</button>
                <button className="table-action-btn tertiary" onClick={() => setShowFilters(!showFilters)}><i className="fa-solid fa-filter" />Search by Filter</button>
                <button className="table-action-btn secondary" onClick={() => setShowLog(true)}><i className="fa-solid fa-list-check" />Activity Log</button>
              </div>
            </div>
            <div className="table-container">
              <table className="table table-custom">
                <thead><tr><th>ID</th><th>Offer Name</th><th>Category</th><th>Period - Time</th><th>Status</th><th>Settings</th><th>Restrictions</th><th>Actions</th><th>History</th></tr></thead>
                <tbody>
                  {pageRows.map((o) => (
                    <tr key={o.id}>
                      <td>{o.id}</td>
                      <td>{o.name}</td>
                      <td>{o.category || ''}</td>
                      <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>{periodCell(o.period)}</td>
                      <td><button className={`status-toggle ${o.status === 'active' ? 'status-active' : 'status-inactive'}`} onClick={() => setStatusRow(o)}>{o.status === 'active' ? 'Active' : 'Deactivated'}</button></td>
                      <td className="icon-cell"><a href={`/aircraft/offer-templates/${o.id}/settings`} target="_blank" rel="noreferrer" className="icon-btn settings-btn"><i className="fa-solid fa-gear" /></a></td>
                      <td className="icon-cell"><a href={`/aircraft/offer-templates/${o.id}/restrictions`} target="_blank" rel="noreferrer" className="icon-btn restrictions-btn" title={restrictionTitle(o)}><i className="fa-solid fa-ban" /></a></td>
                      <td className="action-cell">
                        <button className="action-btn-small edit-btn" onClick={() => setModal({ mode: 'edit', row: o })}><i className="fa-solid fa-pencil" /></button>
                        <button className="action-btn-small delete-btn" onClick={() => setDelRow(o)}><i className="fa-solid fa-trash" /></button>
                        <button className="action-btn-small duplicate-btn" onClick={() => setDupRow(o)}><i className="fa-solid fa-copy" /></button>
                      </td>
                      <td className="icon-cell"><button className="icon-btn history-btn" onClick={() => setHistory(o)}><i className="fa-solid fa-eye" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-footer">
              <div className="entries-info">Showing {filtered.length ? (cur - 1) * PAGE_SIZE + 1 : 0} to {Math.min(cur * PAGE_SIZE, filtered.length)} of {filtered.length} entries</div>
              <div className="pagination-controls">
                <button className="pagination-btn" disabled={cur === 1} onClick={() => setPage(1)}><i className="fas fa-angle-double-left" /></button>
                <button className="pagination-btn" disabled={cur === 1} onClick={() => setPage(cur - 1)}><i className="fas fa-angle-left" /></button>
                <div className="pagination-numbers">{pageNumbers()}</div>
                <button className="pagination-btn" disabled={cur === pages || pages === 0} onClick={() => setPage(cur + 1)}><i className="fas fa-angle-right" /></button>
                <button className="pagination-btn" disabled={cur === pages || pages === 0} onClick={() => setPage(pages)}><i className="fas fa-angle-double-right" /></button>
                <div><span>Go to:</span><input type="number" min={1} max={pages} className="page-input" value={cur} onChange={(e) => { const p = +e.target.value; if (p >= 1 && p <= pages) setPage(p) }} /></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {modal && <TemplateModal key={modal.mode === 'edit' ? modal.row.id : 'add'} mode={modal.mode} row={modal.mode === 'edit' ? modal.row : undefined} nextId={nextId} onClose={() => setModal(null)} />}

      {history && <HistoryModal t={history} onClose={() => setHistory(null)} />}

      {delRow && (
        <div className="modal-overlay show" onClick={(e) => e.target === e.currentTarget && setDelRow(null)}>
          <div className="modal-content">
            <div className="modal-header"><h3 className="modal-title"><i className="fa-solid fa-trash-can" /><span>Delete</span></h3><button className="modal-close" onClick={() => setDelRow(null)}>&times;</button></div>
            <div className="confirmation-content">
              <div className="confirmation-icon danger-icon"><i className="fa-solid fa-exclamation-triangle" /></div>
              <h4 className="confirmation-title">Confirm Deletion</h4>
              <p className="confirmation-message">Delete "{delRow.name}"?</p>
              <div className="delete-warning"><div className="warning-header"><i className="fa-solid fa-exclamation-circle" /><span className="warning-title">Warning</span></div><p className="warning-text">This action is permanent.</p></div>
              <div className="template-details">{detailRow('ID', String(delRow.id))}{detailRow('Name', delRow.name)}{detailRow('Status', delRow.status === 'active' ? 'active' : 'deactivated')}</div>
              <div className="confirmation-buttons">
                <button className="modal-btn cancel" onClick={() => setDelRow(null)}>Cancel</button>
                <button className="modal-btn delete" disabled={remove.isPending} onClick={() => remove.mutate(delRow.id, { onSuccess: () => { toast.success(`${delRow.name} deleted`); setDelRow(null) }, onError: (e) => { toast.error(e.message); setDelRow(null) } })}><i className="fa-solid fa-trash-can" />Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {dupRow && (
        <div className="modal-overlay show" onClick={(e) => e.target === e.currentTarget && setDupRow(null)}>
          <div className="modal-content">
            <div className="modal-header"><h3 className="modal-title"><i className="fa-solid fa-copy" /><span>Duplicate</span></h3><button className="modal-close" onClick={() => setDupRow(null)}>&times;</button></div>
            <div className="confirmation-content">
              <div className="confirmation-icon warning-icon"><i className="fa-solid fa-clone" /></div>
              <h4 className="confirmation-title">Confirm Duplication</h4>
              <p className="confirmation-message">Duplicate "{dupRow.name}"?</p>
              <div className="template-details">{detailRow('Original ID', String(dupRow.id))}{detailRow('New ID', String(nextId))}{detailRow('Original Name', dupRow.name)}{detailRow('New Name', `${dupRow.name}-Copy`)}</div>
              <div className="confirmation-buttons">
                <button className="modal-btn cancel" onClick={() => setDupRow(null)}>Cancel</button>
                <button className="modal-btn duplicate" disabled={duplicate.isPending} onClick={() => duplicate.mutate(dupRow.id, { onSuccess: (c) => { toast.success(`Created ${c.id} “${c.name}” (deactivated)`); setDupRow(null); setPage(1) }, onError: (e) => { toast.error(e.message); setDupRow(null) } })}><i className="fa-solid fa-copy" />Duplicate</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {statusRow && (() => {
        const toInactive = statusRow.status === 'active'
        return (
          <div className="modal-overlay show" onClick={(e) => e.target === e.currentTarget && setStatusRow(null)}>
            <div className="modal-content" style={{ maxWidth: 440 }}>
              <div className="modal-header">
                <h3 className="modal-title"><i className={`fa-solid ${toInactive ? 'fa-toggle-off' : 'fa-toggle-on'}`} /><span>{toInactive ? 'Deactivate Template' : 'Activate Template'}</span></h3>
                <button className="modal-close" onClick={() => setStatusRow(null)}>&times;</button>
              </div>
              <div className="confirmation-content">
                <div className="confirmation-icon" style={{ width: 64, height: 64, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', fontSize: 28, background: toInactive ? '#fef2f2' : '#f0fdf4', color: toInactive ? '#ef4444' : '#22c55e' }}>
                  <i className={`fa-solid ${toInactive ? 'fa-circle-xmark' : 'fa-circle-check'}`} />
                </div>
                <h4 className="confirmation-title">{toInactive ? 'Deactivate Offer Template?' : 'Activate Offer Template?'}</h4>
                <p className="confirmation-message">You are about to set "{statusRow.name}" to {toInactive ? 'Inactive' : 'Active'}.</p>
                <div className="template-details" style={{ margin: '14px 0' }}>
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '11px 14px', textAlign: 'left' }}>
                    {[['ID', String(statusRow.id)], ['Name', statusRow.name], ['Category', statusRow.category || '-']].map(([k, v], i) => (
                      <div key={k} style={{ display: 'flex', gap: 8, marginBottom: i < 2 ? 6 : 0, fontSize: 12.5 }}><span style={{ color: '#64748b', minWidth: 80 }}>{k}:</span><strong>{v}</strong></div>
                    ))}
                  </div>
                </div>
                <div style={{ background: '#fff8e1', border: '1px solid #ffe082', borderRadius: 6, padding: '11px 14px', margin: '10px 0 4px', textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, color: '#b45309', fontSize: 13, marginBottom: 4 }}><i className="fa-solid fa-triangle-exclamation" /> Note</div>
                  <p style={{ fontSize: 12.5, color: '#78350f', margin: 0 }}>{toInactive ? 'Deactivating this template will make it unavailable for new offers until reactivated.' : 'Activating this template will make it available for use immediately.'}</p>
                </div>
                <div className="confirmation-buttons" style={{ marginTop: 18 }}>
                  <button className="modal-btn cancel" onClick={() => setStatusRow(null)}>Cancel</button>
                  <button className="modal-btn" style={{ background: toInactive ? '#ef4444' : '#22c55e', color: '#fff' }} disabled={setStatus.isPending}
                    onClick={() => setStatus.mutate({ id: statusRow.id, status: toInactive ? 'inactive' : 'active' }, { onSuccess: () => setStatusRow(null), onError: (e) => { toast.error(e.message); setStatusRow(null) } })}>
                    <i className={`fa-solid ${toInactive ? 'fa-circle-xmark' : 'fa-circle-check'}`} /> <span>{toInactive ? 'Deactivate' : 'Activate'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      <AlTimelineModal show={showLog} onHide={() => setShowLog(false)} subtitle="Track all offer template changes" entityType={OFFER_ENTITY} csvName="activity_log" meta={(l) => `ID ${l.entityId} · ${logCategory.get(l.entityId) ?? '-'}`} />
    </div>
  )
}

function TemplateModal({ mode, row, nextId, onClose }: { mode: 'add' | 'edit'; row?: OfferTemplate; nextId: number; onClose: () => void }) {
  const toast = useToast()
  const save = offerHooks.useSave()
  const [id, setId] = useState(String(row?.id ?? nextId))
  const [name, setName] = useState(row?.name ?? '')
  const [category, setCategory] = useState(row?.category ?? '')
  const [status, setStatus] = useState<'active' | 'inactive'>(row?.status ?? 'active')
  const [fromDate, setFromDate] = useState(() => parsePeriodDate(splitPeriod(row?.period ?? '')[0]).split('T')[0] ?? '')
  const [fromTime, setFromTime] = useState(() => parsePeriodDate(splitPeriod(row?.period ?? '')[0]).split('T')[1] || '00:00')
  const [toDate, setToDate] = useState(() => parsePeriodDate(splitPeriod(row?.period ?? '')[1]).split('T')[0] ?? '')
  const [toTime, setToTime] = useState(() => parsePeriodDate(splitPeriod(row?.period ?? '')[1]).split('T')[1] || '23:59')
  const [error, setError] = useState('')
  const from = fromDate ? `${fromDate}T${fromTime || '00:00'}` : '', to = toDate ? `${toDate}T${toTime || '23:59'}` : ''
  let summary = '', bad = false, months = ''
  if (from && to) {
    const days = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000)
    if (days < 0) { bad = true; summary = '"To" must be after "From"' } else {
      const m = Math.round(days / 30.4)
      months = `${m} month${m === 1 ? '' : 's'}`
      summary = `${fmtPeriodDate(from)} → ${fmtPeriodDate(to)} · ${days} days (≈ ${months})`
    }
  }
  const quick = (m: number) => {
    if (!fromDate) return
    const d = new Date(fromDate + 'T00:00')
    d.setMonth(d.getMonth() + m); d.setDate(d.getDate() - 1)
    setToDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
    setToTime('23:59')
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (from && to && to < from) { setError('Period "To" must be after "From"'); return }
    const period = from && to ? `${fmtPeriodDate(from)} – ${fmtPeriodDate(to)}` : ''
    save.mutate(
      { id: row?.id, input: { ...(row ? {} : { id: Number(id) }), name: name.trim(), category: category.trim(), status, period, days: row?.days } },
      { onSuccess: (t) => { toast.success(`${t.id} ${t.name} ${row ? 'updated' : 'created'}`); onClose() }, onError: (err) => setError(err.message) },
    )
  }
  return (
    <div className="modal-overlay show" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="modal-header"><h3 className="modal-title"><i className="fa-solid fa-file-contract" /><span>{mode === 'edit' ? 'Edit Offer Template' : 'Add New Offer Template'}</span></h3><button className="modal-close" onClick={onClose}>&times;</button></div>
        <form onSubmit={submit}>
          <div className="form-group"><label className="form-label">ID</label><input type="number" className="form-input" value={id} onChange={(e) => setId(e.target.value)} readOnly={mode === 'edit'} required /></div>
          <div className="form-group"><label className="form-label">Offer Name</label><input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="form-group"><label className="form-label">Category</label><input type="text" className="form-input" list="templateCategoryList" placeholder="e.g. Eid Flight, Seasonal" value={category} onChange={(e) => setCategory(e.target.value)} />
            <datalist id="templateCategoryList">{CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist></div>
          <div className="form-group period-box">
            <div className="period-box-head">
              <div className="period-title"><span className="period-title-icon"><i className="fa-regular fa-calendar-check" /></span><div><strong>Period - Time</strong><small>Validity window of this template</small></div></div>
              <span className="period-badge">{months || '— months'}</span>
            </div>
            <div className="period-grid">
              <div className="period-card from">
                <div className="period-card-label"><i className="fa-solid fa-plane-departure" /> Valid From</div>
                <input type="date" className="form-input" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                <div className="period-time-wrap"><i className="fa-regular fa-clock" /><input type="time" className="form-input" value={fromTime} onChange={(e) => setFromTime(e.target.value)} /></div>
              </div>
              <div className="period-link"><i className="fa-solid fa-arrow-right" /></div>
              <div className="period-card to">
                <div className="period-card-label"><i className="fa-solid fa-plane-arrival" /> Valid To</div>
                <input type="date" className="form-input" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                <div className="period-time-wrap"><i className="fa-regular fa-clock" /><input type="time" className="form-input" value={toTime} onChange={(e) => setToTime(e.target.value)} /></div>
              </div>
            </div>
            <div className="period-quick"><span><i className="fa-solid fa-bolt" /> Quick set</span>
              {[6, 9, 12].map((m) => <button key={m} type="button" className="period-chip" onClick={() => quick(m)}>{m} months</button>)}</div>
            <div className={`period-summary${bad ? ' bad' : ''}`}>{summary}</div>
          </div>
          <div className="form-group"><label className="form-label">Status</label>
            <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')} required><option value="active">Active</option><option value="inactive">Deactivated</option></select></div>
          {error && <div className="form-error" style={{ color: '#b91c1c', margin: '0 0 10px' }}><i className="fa-solid fa-circle-exclamation" /> {error}</div>}
          <div className="modal-footer"><button type="button" className="modal-btn secondary" onClick={onClose}>Cancel</button><button type="submit" className="modal-btn primary" disabled={save.isPending}>{mode === 'edit' ? 'Update' : 'Create'}</button></div>
        </form>
      </div>
    </div>
  )
}

function HistoryModal({ t, onClose }: { t: OfferTemplate; onClose: () => void }) {
  const logs = useQuery({ queryKey: ['activity-logs', OFFER_ENTITY, '', String(t.id)], queryFn: () => activityLogsApi.list(OFFER_ENTITY, '', String(t.id)) })
  const items = logs.data ?? []
  const badge = (a: string) => (a === 'create' ? ['action-created', 'Created'] : a === 'delete' ? ['action-deleted', 'Deleted'] : a === 'status' ? ['action-status', 'Status Changed'] : ['action-modified', 'Modified'])
  const fmt = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` }
  const link = (
    <a href={`/aircraft/offer-templates/${t.id}/restrictions-log`} target="_blank" rel="noreferrer" className="history-restrictions-btn"><i className="fa-solid fa-list" /> Show Restrictions Log</a>
  )
  const entries = items.length ? items : [{ id: 0, user: t.updatedBy, timestamp: t.createdAt, action: 'create', details: '' }]
  return (
    <div className="modal-overlay show" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content hist-modal">
        <div className="hist-header">
          <div className="hist-header-left"><div className="hist-header-icon"><i className="fa-solid fa-clock-rotate-left" /></div><div className="hist-header-text"><h2>History - {t.name}</h2><p>Change history &amp; audit record</p></div></div>
          <button className="hist-close-btn" onClick={onClose}><i className="fa-solid fa-times" style={{ pointerEvents: 'none' }} /></button>
        </div>
        <div className="hist-body history-container">
          {entries.map((l, i) => {
            const [cls, text] = badge(l.action)
            return (
              <div className="history-item" key={l.id}>
                <div className="history-header">
                  <div className="history-user"><span className="hist-avatar">{(l.user || 'A').charAt(0).toUpperCase()}</span> {l.user}</div>
                  <div className="history-date"><i className="fa-solid fa-clock" /> {fmt(l.timestamp)}</div>
                </div>
                <div className="history-action">
                  <div className="history-action-text"><span className={`action-badge ${cls}`}>{text}</span></div>
                  <div className="history-details">
                    {l.action === 'create' || !l.details ? (
                      <>
                        {[['Template ID:', String(t.id)], ['Name:', t.name], ['Category:', t.category || '-'], ['Status:', t.status === 'active' ? 'active' : 'deactivated']].map(([k, v]) => (
                          <div className="history-detail-item" key={k}><span className="history-detail-label">{k}</span><span className="history-detail-value">{v}</span></div>
                        ))}
                      </>
                    ) : (
                      <div className="history-detail-item"><span className="history-detail-label">Details:</span><span className="history-detail-value">{l.details}</span></div>
                    )}
                  </div>
                  {i === entries.length - 1 && link}
                </div>
              </div>
            )
          })}
        </div>
        <div className="hist-footer"><button type="button" className="modal-btn primary" onClick={onClose}>Close</button></div>
      </div>
    </div>
  )
}
