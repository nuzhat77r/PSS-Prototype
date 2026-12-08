import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DcsAirport } from '@/api/types'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { AirportActivityLog } from '@/features/operating-airports/AirportActivityLog'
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
  { l1: 'Email', sort: 'email', td: (r) => r.email, },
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
    td: (r) => <StatusBadge status={r.sendSsrDoc ? 'active' : 'inactive'} inactiveLabel="Deactivated" />,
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

  // ---- Show / Hide columns popover (anchored under its button) ----
  const [panelOpen, setPanelOpen] = useState(false)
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
  useEffect(() => {
    if (!panelOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPanelOpen(false)
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.col-menu')) setPanelOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [panelOpen])

  const showCol = (name: string) => !hidden.has(name)
  const openEdit = (r: DcsAirport) => setEditing({ mode: 'edit', row: r })

  const header = (c: { l1: string; l2?: string }) => (c.l2 ? <>{c.l1}<br />{c.l2}</> : c.l1)
  const columns: Column<DcsAirport>[] = [
    ...COLUMNS.filter((c) => showCol(colName(c))).map<Column<DcsAirport>>((c) => ({ key: colName(c), header: header(c), sortKey: c.sort, render: (r) => c.td(r, nameOf(r.airportCode)) })),
    ...(showCol('History')
      ? [{
          key: 'history',
          header: 'History',
          align: 'center' as const,
          render: (r: DcsAirport) => (
            <div className="action-cell">
              <button className="action-btn action-btn-view" title="View History" onClick={() => setHistory(r)}><i className="fa-solid fa-eye" /></button>
            </div>
          ),
        }]
      : []),
    ...(showCol('Actions')
      ? [{
          key: 'actions',
          header: 'Actions',
          align: 'center' as const,
          render: (r: DcsAirport) => (
            <div className="action-cell">
              <button className="action-btn action-btn-edit" title="Edit" onClick={() => openEdit(r)}><i className="fa-solid fa-pencil" /></button>
              <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDeleting(r)}><i className="fa-solid fa-trash" /></button>
            </div>
          ),
        }]
      : []),
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-terminal"
        title="DCS Airports"
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add DCS Airport</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Log</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export Data</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="dcs-search">Search</label>
            <input id="dcs-search" className="input-app" placeholder="Search airport, IATA, Type B, email..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group">
            <label htmlFor="dcs-fstatus">Status</label>
            <select id="dcs-fstatus" className="input-app" value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1) }}>
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="deactivated">Deactivated</option>
            </select>
          </div>
          <div className="col-menu">
            <button className="btn-app btn-app-outline" type="button" aria-haspopup="true" aria-expanded={panelOpen} title="Choose columns to hide" onClick={() => setPanelOpen((o) => !o)}>
              <i className="fa-solid fa-table-columns" /> Show / Hide
              {hidden.size > 0 && <span className="col-hidden-badge">{hidden.size}</span>}
            </button>
            {panelOpen && (
              <div className="col-popover" role="dialog" aria-label="Show or hide columns">
                <div className="col-popover-head">
                  <b>Show / Hide columns</b>
                  <span>{hidden.size ? `${hidden.size} of ${ALL_COLUMN_NAMES.length} columns hidden` : `All ${ALL_COLUMN_NAMES.length} columns shown`}</span>
                </div>
                <div className="col-popover-hint">Tick the columns you want to <b>hide</b>.</div>
                <ul className="col-popover-list">
                  {ALL_COLUMN_NAMES.map((name) => {
                    const isHidden = hidden.has(name)
                    return (
                      <li key={name}>
                        <label className="col-popover-item">
                          <input type="checkbox" checked={isHidden} onChange={(e) => toggleHidden(name, e.target.checked)} />
                          <span className="col-popover-name">{name}</span>
                          <span className={`col-popover-state${isHidden ? ' off' : ''}`}>{isHidden ? <><i className="fa-solid fa-eye-slash" /> Hidden</> : <><i className="fa-solid fa-eye" /> Shown</>}</span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
                <div className="col-popover-foot">
                  <button type="button" className="btn-app btn-app-outline btn-sm-app" disabled={hidden.size === 0} onClick={() => setHidden(new Set())}><i className="fa-solid fa-eye" /> Show all</button>
                  <button type="button" className="btn-app btn-app-primary btn-sm-app" onClick={() => setPanelOpen(false)}>Done</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <SplitLayout
        ratio="1fr 1fr"
        panel={
          editing && (
            <DcsAirportForm
              key={editing.mode === 'edit' ? editing.row.id : 'add'}
              row={editing.mode === 'edit' ? editing.row : undefined}
              takenAirports={all.map((r) => r.airportCode)}
              onClose={() => setEditing(null)}
            />
          )
        }
      >
        <div className="dcs-table" style={{ minWidth: 0 }}>
        <DataTable
          columns={columns}
          rows={data ? pageRows : undefined}
          rowKey={(r) => r.id}
          emptyMessage="No DCS airports match the current filters"
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          sort={sort ? { key: sort.key, dir: sort.dir } : undefined}
          onSort={(s) => toggleSort(s.key)}
          footer={<Pagination page={current} pageSize={ROWS_PER_PAGE} total={filtered.length} onPageChange={setPage} />}
        />
        </div>
      </SplitLayout>

      <ConfirmModal
        show={deleting !== null}
        title="Confirm Deletion"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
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
        <p className="mb-0">{deleting ? `Are you sure you want to delete DCS airport ${nameOf(deleting.airportCode)} (${deleting.airportCode})? This action cannot be undone.` : ''}</p>
      </ConfirmModal>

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
    </>
  )
}
