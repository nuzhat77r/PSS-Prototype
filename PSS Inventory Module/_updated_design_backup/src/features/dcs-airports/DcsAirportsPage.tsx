import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { DcsAirport } from '@/api/types'
import { useToast } from '@/components/Toast'
import { AirportActivityLog } from '@/features/operating-airports/AirportActivityLog'
import { UaPagination } from '@/features/operating-airports/UaPagination'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useRecordActivity } from '@/features/operating-airports/queries'
import { exportCsv } from '@/utils/exportCsv'
import { DcsAirportForm } from './DcsAirportForm'
import { DcsHistoryModal } from './DcsHistoryModal'
import { DCS_ENTITY, dcsHooks, EXTERNAL_DCS_LABEL } from './dcsMeta'
import './dcs-airports.css'

const ROWS_PER_PAGE = 20
const STORE_KEY = 'dcsHiddenColumns'
type Editing = { mode: 'add' } | { mode: 'edit'; row: DcsAirport } | null

interface Col {
  /** Header text, one or two lines. */
  l1: string
  l2?: string
  sort?: string
  td: (r: DcsAirport, name: string) => ReactNode
  tdClass?: string
}

/** Sortable value per column key. */
const sortValue = (r: DcsAirport, name: string, key: string): string | number => {
  switch (key) {
    case 'airportName': return name.toLowerCase()
    case 'iataCode': return r.airportCode.toLowerCase()
    case 'typeBAddress': return r.typeBAddress1.toLowerCase()
    case 'email': return r.email.toLowerCase()
    case 'pnlTimeLimit': return r.pnlTimeLimitMin
    case 'adlTimeLimit': return r.adlTimeLimitMin
    case 'startCheckin': return r.startCheckinMin
    case 'endCheckin': return r.endCheckinMin
    case 'depTerm': return r.departureTerminal.toLowerCase()
    case 'arrTerm': return r.arrivalTerminal.toLowerCase()
    case 'sendSsrDoc': return r.sendSsrDoc ? 1 : 0
    case 'externalDcs': return EXTERNAL_DCS_LABEL[r.externalDcs].toLowerCase()
    case 'goShowLimit': return r.goShowLimitDays
    default: return ''
  }
}

const COLUMNS: Col[] = [
  { l1: 'Airport Name', sort: 'airportName', td: (_r, name) => name },
  { l1: 'IATA Code', sort: 'iataCode', td: (r) => r.airportCode },
  { l1: 'Type B', l2: 'Address 1', sort: 'typeBAddress', td: (r) => r.typeBAddress1 },
  { l1: 'Email', sort: 'email', td: (r) => r.email, tdClass: 'email-cell' },
  { l1: 'PNL Time', l2: 'Limit (min)', sort: 'pnlTimeLimit', td: (r) => r.pnlTimeLimitMin },
  { l1: 'ADL Time', l2: 'Limit (min)', sort: 'adlTimeLimit', td: (r) => r.adlTimeLimitMin },
  { l1: 'Start', l2: 'Check-in (min)', sort: 'startCheckin', td: (r) => r.startCheckinMin },
  { l1: 'End', l2: 'Check-in (min)', sort: 'endCheckin', td: (r) => r.endCheckinMin },
  { l1: 'Dep.', l2: 'Term', sort: 'depTerm', td: (r) => r.departureTerminal },
  { l1: 'Arr.', l2: 'Term', sort: 'arrTerm', td: (r) => r.arrivalTerminal },
  {
    l1: 'Send SSR DOC in',
    l2: 'PNL/ADL/PRL',
    sort: 'sendSsrDoc',
    td: (r) => <span className={`status-badge ${r.sendSsrDoc ? 'status-active' : 'status-deactivated'}`}>{r.sendSsrDoc ? 'Active' : 'Deactivated'}</span>,
  },
  { l1: 'External', l2: 'DCs', sort: 'externalDcs', td: (r) => EXTERNAL_DCS_LABEL[r.externalDcs] },
  { l1: 'Go-show time', l2: 'limit (days)', sort: 'goShowLimit', td: (r) => r.goShowLimitDays },
]
// History and Actions columns are not sortable and are appended in the render.
const colName = (c: { l1: string; l2?: string }) => [c.l1, c.l2].filter(Boolean).join(' ')
const ALL_COLUMN_NAMES = [...COLUMNS.map(colName), 'History', 'Actions']

export function DcsAirportsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | 'active' | 'deactivated'>('all')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<DcsAirport | null>(null)
  const [history, setHistory] = useState<DcsAirport | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()
  const record = useRecordActivity(DCS_ENTITY)

  // The prototype keeps the whole list client-side (search, sort and 20 rows per page).
  const { data } = dcsHooks.useList({ pageSize: 1000 })
  const remove = dcsHooks.useRemove()
  const all = useMemo(() => data?.items ?? [], [data])
  const nameOf = (code: string) => airports.byCode.get(code)?.name ?? code

  const [hidden, setHidden] = useState<Set<string>>(() => {
    try {
      const saved: string[] = JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]')
      return new Set(saved.filter((n) => ALL_COLUMN_NAMES.includes(n)))
    } catch {
      return new Set()
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify([...hidden]))
    } catch {
      /* storage unavailable */
    }
  }, [hidden])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const rows = all.filter((r) => {
      const matches = !q || [nameOf(r.airportCode), r.airportCode, r.typeBAddress1, r.email].some((v) => v.toLowerCase().includes(q))
      const matchesStatus = status === 'all' || (status === 'active' ? r.sendSsrDoc : !r.sendSsrDoc)
      return matches && matchesStatus
    })
    if (sort) {
      rows.sort((a, b) => {
        const av = sortValue(a, nameOf(a.airportCode), sort.key)
        const bv = sortValue(b, nameOf(b.airportCode), sort.key)
        if (av < bv) return sort.dir === 'asc' ? -1 : 1
        if (av > bv) return sort.dir === 'asc' ? 1 : -1
        return 0
      })
    }
    return rows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, search, status, sort, airports.byCode])

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * ROWS_PER_PAGE, current * ROWS_PER_PAGE)

  const toggleSort = (key: string) => setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))

  const handleExport = () => {
    try {
      exportCsv(
        `DCS_Airports_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`,
        [
          { header: 'Airport Name', value: (r: DcsAirport) => nameOf(r.airportCode) },
          { header: 'IATA Code', value: (r) => r.airportCode },
          { header: 'Type B Address 1', value: (r) => r.typeBAddress1 },
          { header: 'Email', value: (r) => r.email },
          { header: 'PNL Time Limit (min)', value: (r) => r.pnlTimeLimitMin },
          { header: 'ADL Time Limit (min)', value: (r) => r.adlTimeLimitMin },
          { header: 'Start Check-in (min)', value: (r) => r.startCheckinMin },
          { header: 'End Check-in (min)', value: (r) => r.endCheckinMin },
          { header: 'Dep. Term', value: (r) => r.departureTerminal },
          { header: 'Arr. Term', value: (r) => r.arrivalTerminal },
          { header: 'Send SSR DOC in PNL/ADL/PRL', value: (r) => (r.sendSsrDoc ? 'Active' : 'Deactivated') },
          { header: 'External DCs', value: (r) => EXTERNAL_DCS_LABEL[r.externalDcs] },
          { header: 'Go-show time limit (days)', value: (r) => r.goShowLimitDays },
        ],
        filtered,
      )
      toast.success('Data exported successfully!')
      void record('export', 'DCS Airports', `Exported ${filtered.length} DCS airports`)
    } catch {
      toast.error('Error exporting data. Please try again.')
    }
  }

  // ---- Show / Hide columns panel ----
  const [panelOpen, setPanelOpen] = useState(false)
  const [panelPos, setPanelPos] = useState({ left: 12, top: 100, maxH: 360 })
  const btnRef = useRef<HTMLButtonElement>(null)
  const place = () => {
    const b = btnRef.current
    if (!b) return
    const r = b.getBoundingClientRect()
    const w = 330
    const m = 12
    const top = r.bottom + 8
    setPanelPos({ left: Math.min(Math.max(r.left, m), window.innerWidth - w - m), top, maxH: Math.max(160, Math.min(360, window.innerHeight - top - m - 190)) })
  }
  useEffect(() => {
    if (!panelOpen) return
    place()
    window.addEventListener('resize', place)
    document.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      document.removeEventListener('scroll', place, true)
    }
  }, [panelOpen])
  const toggleHidden = (name: string, hide: boolean) =>
    setHidden((h) => {
      const n = new Set(h)
      if (hide) {
        if (n.size >= ALL_COLUMN_NAMES.length - 1) {
          toast.error('At least one column must stay visible.')
          return h
        }
        n.add(name)
      } else n.delete(name)
      return n
    })

  const showCol = (name: string) => !hidden.has(name)
  const openEdit = (r: DcsAirport) => setEditing({ mode: 'edit', row: r })

  const table = (
    <div className="table-container">
      <div className="table-header">
        <h2 className="table-title">DCS Airports</h2>
        <div className="search-filter-container">
          <div className="search-box">
            <input type="text" placeholder="Search airport, IATA, Type B, email..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
            <i className="fas fa-search search-icon" />
          </div>
          <div className="filter-dropdown">
            <label htmlFor="dcs-status-filter">Status:</label>
            <select id="dcs-status-filter" className="filter-select" value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1) }}>
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="deactivated">Deactivated</option>
            </select>
          </div>
          <div className="action-buttons-group">
            <button ref={btnRef} className={`btn-columns${panelOpen ? ' open' : ''}`} type="button" aria-haspopup="true" aria-expanded={panelOpen} title="Choose columns to hide" onClick={() => setPanelOpen((o) => !o)}>
              <i className="fas fa-table-columns" />
              Show / Hide
              {hidden.size > 0 && <span className="col-hidden-badge" style={{ display: 'inline-flex' }}>{hidden.size}</span>}
            </button>
            <button className="btn-activity-log" onClick={() => setShowLogs(true)}>
              <i className="fas fa-history" />
              Activity Log
            </button>
            <button className="btn-secondary" onClick={handleExport}>
              <i className="fas fa-download" />
              Export Data
            </button>
            <button className="btn-add-dcs" onClick={() => setEditing({ mode: 'add' })}>
              <i className="fas fa-plus" />
              Add DCS Airport
            </button>
          </div>
        </div>
      </div>

      <div className="table-responsive-wrapper">
        <div className="table-responsive">
          <table className="dcs-table" id="dcsTable">
            <thead>
              <tr>
                {COLUMNS.map((c) => {
                  const dir = sort && sort.key === c.sort ? sort.dir : null
                  return showCol(colName(c)) ? (
                    <th key={colName(c)} className={dir ? `sort-${dir}` : undefined} onClick={() => c.sort && toggleSort(c.sort)}>
                      <div className="column-name-two-line">
                        <div className="sort-indicator-container">
                          <span className="column-name-text">
                            <span className="line1">{c.l1}</span>
                            {c.l2 && <span className="line2">{c.l2}</span>}
                          </span>
                          <span className="sort-indicator"><i className={`fas ${dir ? (dir === 'asc' ? 'fa-sort-up' : 'fa-sort-down') : 'fa-sort'}`} /></span>
                        </div>
                      </div>
                    </th>
                  ) : null
                })}
                {showCol('History') && (
                  <th><div className="column-name-two-line"><span className="column-name-text"><span className="line1">History</span></span></div></th>
                )}
                {showCol('Actions') && (
                  <th><div className="column-name-two-line"><span className="column-name-text"><span className="line1">Actions</span></span></div></th>
                )}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.id}>
                  {COLUMNS.map((c) => (showCol(colName(c)) ? <td key={colName(c)} className={c.tdClass}>{c.td(r, nameOf(r.airportCode))}</td> : null))}
                  {showCol('History') && (
                    <td>
                      <button className="history-icon" title="View History" onClick={() => setHistory(r)}>
                        <i className="fas fa-eye" />
                      </button>
                    </td>
                  )}
                  {showCol('Actions') && (
                    <td>
                      <div className="action-icons">
                        <button className="action-icon" title="Edit" onClick={() => openEdit(r)}><i className="fas fa-edit" /></button>
                        <button className="action-icon" title="Delete" onClick={() => setDeleting(r)}><i className="fas fa-trash" /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {data && pageRows.length === 0 && (
                <tr><td colSpan={ALL_COLUMN_NAMES.length - hidden.size} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>No DCS airports match the current filters</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <UaPagination page={current} pageSize={ROWS_PER_PAGE} total={filtered.length} onPage={setPage} />
    </div>
  )

  return (
    <div className="ua-dcs">
      <div className={`split-layout${editing ? ' active' : ''}`}>
        {table}
        {editing && (
          <DcsAirportForm
            key={editing.mode === 'edit' ? editing.row.id : 'add'}
            row={editing.mode === 'edit' ? editing.row : undefined}
            takenAirports={all.map((r) => r.airportCode)}
            onClose={() => setEditing(null)}
          />
        )}
      </div>

      {/* Show / Hide columns */}
      <div
        className={`col-panel${panelOpen ? ' open' : ''}`}
        role="dialog"
        aria-label="Show or hide columns"
        style={{ left: panelPos.left, top: panelPos.top }}
      >
        <div className="col-panel-head">
          <div className="col-panel-title">
            <b>Show / Hide columns</b>
            <span>{hidden.size ? `${hidden.size} of ${ALL_COLUMN_NAMES.length} columns hidden` : `All ${ALL_COLUMN_NAMES.length} columns shown`}</span>
          </div>
          <button type="button" className="col-panel-close" aria-label="Close" title="Close" onClick={() => setPanelOpen(false)}><i className="fas fa-times" /></button>
        </div>
        <div className="col-panel-hint">Tick the columns you want to <b>hide</b>. This panel stays open until you close it.</div>
        <ul className="col-list" style={{ maxHeight: panelPos.maxH }}>
          {ALL_COLUMN_NAMES.map((name) => {
            const isHidden = hidden.has(name)
            return (
              <li key={name}>
                <label className="col-item">
                  <input type="checkbox" checked={isHidden} onChange={(e) => toggleHidden(name, e.target.checked)} />
                  <span className="col-box"><i className="fas fa-check" /></span>
                  <span className="col-name">{name}</span>
                  <span className="col-state">{isHidden ? <><i className="fas fa-eye-slash" /> Hidden</> : <><i className="fas fa-eye" /> Shown</>}</span>
                </label>
              </li>
            )
          })}
        </ul>
        <div className="col-panel-foot">
          <button type="button" className="col-foot-btn" disabled={hidden.size === 0} style={{ opacity: hidden.size === 0 ? 0.5 : 1 }} onClick={() => setHidden(new Set())}><i className="fas fa-eye" /> Show all</button>
          <button type="button" className="col-foot-btn primary" onClick={() => setPanelOpen(false)}>Done</button>
        </div>
      </div>

      {/* Delete Confirmation */}
      <div className={`modal-overlay${deleting ? ' active' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && setDeleting(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-icon"><i className="fas fa-exclamation-triangle" /></div>
            <h3 className="modal-title">Confirm Deletion</h3>
            <button className="modal-close" onClick={() => setDeleting(null)}><i className="fas fa-times" /></button>
          </div>
          <p className="modal-message">
            {deleting ? `Are you sure you want to delete DCS airport ${nameOf(deleting.airportCode)} (${deleting.airportCode})? This action cannot be undone.` : ''}
          </p>
          <div className="modal-actions">
            <button className="btn-modal btn-modal-cancel" onClick={() => setDeleting(null)} disabled={remove.isPending}>Cancel</button>
            <button
              className="btn-modal btn-modal-delete"
              disabled={remove.isPending}
              onClick={() =>
                deleting &&
                remove.mutate(deleting.id, {
                  onSuccess: () => {
                    toast.success('DCS Airport deleted successfully!')
                    if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
                    setDeleting(null)
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      <DcsHistoryModal row={history} name={history ? nameOf(history.airportCode) : ''} onClose={() => setHistory(null)} />

      <AirportActivityLog
        show={showLogs}
        onHide={() => setShowLogs(false)}
        entityType={DCS_ENTITY}
        subtitle="Track all DCS airport configuration changes"
        tabs={['added', 'edited', 'deleted', 'view']}
        badges={{ create: 'CREATE', update: 'EDIT', status: 'EDIT', delete: 'DELETE', export: 'EXPORT', view: 'VIEW' }}
        exportFileName="DCS_Airports_Activity_Log"
      />
    </div>
  )
}
