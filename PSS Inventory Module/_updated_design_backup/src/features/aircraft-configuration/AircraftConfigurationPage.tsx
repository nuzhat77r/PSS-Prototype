import { useMemo, useState } from 'react'
import type { AircraftConfig, AircraftOpsStatus } from '@/api/types'
import { useToast } from '@/components/Toast'
import { GoToPager } from '@/features/aircraft-shared/GoToPager'
import { TimelineLogModal, type TimelineVariant } from '@/features/aircraft-shared/TimelineLogModal'
import { exportCsv } from '@/utils/exportCsv'
import { AircraftConfigForm } from './AircraftConfigForm'
import { OPS_STATUSES, OPS_STATUS_LABELS } from './constants'
import { CONFIG_ENTITY, configHooks, useDuplicateAircraft, useSetOpsStatus } from './hooks'
import './aircraft-configuration.css'

const PAGE_SIZE = 15
type SortKey = 'type' | 'code' | 'registration' | 'airline'
type Editing = { mode: 'add' } | { mode: 'edit'; row: AircraftConfig } | null

const LOG_VARIANT: TimelineVariant = {
  subtitle: 'Track all aircraft configuration changes',
  searchPlaceholder: 'Search aircraft, user…',
  categories: [
    { key: 'added', stat: 'Created', tab: 'Created' },
    { key: 'edited', stat: 'Updated', tab: 'Updated' },
    { key: 'deleted', stat: 'Deleted', tab: 'Deleted' },
  ],
  titleFor: (c) => ({ added: 'CREATED', edited: 'UPDATED', deleted: 'DELETED', export: 'EXPORT' })[c],
  aircraftEntries: true,
  exportFileName: 'Activity_Log',
}

const sortValue = (a: AircraftConfig, k: SortKey) => (k === 'type' ? a.aircraftType : k === 'code' ? a.aircraftCode : k === 'registration' ? a.registration : a.airline)

export function AircraftConfigurationPage() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | AircraftOpsStatus>('all')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<AircraftConfig | null>(null)
  const [duplicating, setDuplicating] = useState<AircraftConfig | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()

  // The fleet is small, so it is loaded whole and searched, sorted and paged here, like the prototype.
  const { data, isFetching, error } = configHooks.useList({ pageSize: 1000 })
  // Newest first; the seeded fleet (all created together) keeps its original order, like the prototype.
  const all = useMemo(() => [...(data?.items ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id - b.id), [data])
  const remove = configHooks.useRemove()
  const setOps = useSetOpsStatus()
  const duplicate = useDuplicateAircraft()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let rows = all.filter(
      (a) =>
        (!q || a.aircraftType.toLowerCase().includes(q) || a.aircraftCode.toLowerCase().includes(q) || a.registration.toLowerCase().includes(q) || a.airline.toLowerCase().includes(q)) &&
        (statusFilter === 'all' || a.operationalStatus === statusFilter),
    )
    if (sort) {
      const dir = sort.dir === 'asc' ? 1 : -1
      rows = [...rows].sort((a, b) => sortValue(a, sort.key).localeCompare(sortValue(b, sort.key), undefined, { numeric: true, sensitivity: 'base' }) * dir)
    }
    return rows
  }, [all, search, statusFilter, sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const split = editing !== null

  const clickSort = (key: SortKey) => {
    setSort((s) => (!s || s.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null))
    setPage(1)
  }

  const nextCopyReg = (src: AircraftConfig) => {
    const base = src.registration.replace(/-COPY\d*$/, '')
    let reg = `${base}-COPY`
    let n = 2
    while (all.some((a) => a.registration === reg)) reg = `${base}-COPY${n++}`
    return reg
  }

  const handleExport = () =>
    exportCsv(
      'aircraft_list.csv',
      [
        { header: 'Aircraft Type', value: (a: AircraftConfig) => a.aircraftType },
        { header: 'Aircraft Code', value: (a) => a.aircraftCode },
        { header: 'Registration', value: (a) => a.registration },
        { header: 'Airline', value: (a) => a.airline },
        { header: 'Total Seats', value: (a) => a.totalSeats },
        { header: 'Jump Seats', value: (a) => a.jumpSeats },
        { header: 'Status', value: (a) => OPS_STATUS_LABELS[a.operationalStatus] },
      ],
      filtered,
    )

  const header = (
    <div className="table-header">
      <h2 className="table-title">Aircraft Configuration</h2>
      <div className="search-filter-container">
        <div className="search-box">
          <input type="text" placeholder="Search aircraft, code, registration, airline..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          <i className="fas fa-search search-icon" />
        </div>
        <div className="status-filter">
          <label htmlFor="acStatusFilter">Status:</label>
          <select id="acStatusFilter" className="status-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as 'all' | AircraftOpsStatus); setPage(1) }}>
            <option value="all">All Status</option>
            {OPS_STATUSES.map((s) => <option key={s} value={s}>{OPS_STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <div className="table-action-buttons">
          <button type="button" className="btn-add" onClick={() => setEditing({ mode: 'add' })}><i className="fas fa-plus" />Add New Aircraft</button>
          <button type="button" className="btn-activity-log" onClick={() => setShowLogs(true)}><i className="fas fa-history" />Activity Log</button>
          <button type="button" className="btn-activity-log" onClick={handleExport}><i className="fas fa-download" />Export</button>
        </div>
      </div>
    </div>
  )

  const sortHeader = (key: SortKey, label: string) => {
    const on = sort?.key === key
    return (
      <th className={`sortable${on ? ' sorted' : ''}`} aria-sort={on ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none'} onClick={() => clickSort(key)}>
        {label}
        <i className={`fas sort-ico ${on ? (sort!.dir === 'asc' ? 'fa-sort-up' : 'fa-sort-down') : 'fa-sort'}`} />
      </th>
    )
  }

  const table = (
    <>
      <div className="table-responsive" style={{ opacity: isFetching && data ? 0.6 : 1 }}>
        <table className="aircraft-table">
          <thead>
            <tr>
              {sortHeader('type', 'Aircraft Type')}
              {sortHeader('code', 'Aircraft Code')}
              {sortHeader('registration', 'Registration')}
              {sortHeader('airline', 'Airline')}
              <th>Total Seats</th>
              <th>Jump Seats</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {error ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', color: '#b91c1c' }}>{error.message}</td></tr>
            ) : data && rows.length === 0 ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', color: '#64748b', padding: 30 }}>No aircraft match the current filters</td></tr>
            ) : (
              rows.map((a) => (
                <tr key={a.id}>
                  <td>{a.aircraftType}</td>
                  <td>{a.aircraftCode}</td>
                  <td>{a.registration}</td>
                  <td>{a.airline}</td>
                  <td>{a.totalSeats}</td>
                  <td>{a.jumpSeats}</td>
                  <td>
                    <span className={`status-wrap st-${a.operationalStatus}`}>
                      <select
                        className="row-status-select"
                        aria-label="Aircraft status"
                        value={a.operationalStatus}
                        onChange={(e) => setOps.mutate({ id: a.id, status: e.target.value as AircraftOpsStatus }, { onError: (err) => toast.error(err.message) })}
                      >
                        {OPS_STATUSES.map((s) => <option key={s} value={s}>{OPS_STATUS_LABELS[s]}</option>)}
                      </select>
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button type="button" className="table-btn edit" title="Edit aircraft" aria-label="Edit aircraft" onClick={() => setEditing({ mode: 'edit', row: a })}><i className="fas fa-edit" /></button>
                      <button type="button" className="table-btn duplicate" title="Duplicate aircraft" aria-label="Duplicate aircraft" onClick={() => setDuplicating(a)}><i className="fas fa-copy" /></button>
                      <button type="button" className="table-btn delete" title="Delete aircraft" aria-label="Delete aircraft" onClick={() => setDeleting(a)}><i className="fas fa-trash" /></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="pagination-container" style={{ padding: 0 }}>
        <GoToPager page={current} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} emptyText="Showing 0 to 0 of 0 entries" />
      </div>
    </>
  )

  return (
    <div className="acfg">
      {split ? (
        <div className="split-container active">
          <div className="split-table-container">
            {header}
            {table}
          </div>
          <AircraftConfigForm
            key={editing.mode === 'edit' ? editing.row.id : 'add'}
            row={editing.mode === 'edit' ? editing.row : undefined}
            onClose={() => setEditing(null)}
            onSaved={() => setPage(1)}
          />
        </div>
      ) : (
        <div className="full-table-container">
          {header}
          {table}
        </div>
      )}

      <div className={`modal-overlay${duplicating ? ' active' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && setDuplicating(null)}>
        {duplicating && (
          <div className="modal-content">
            <div className="modal-header">
              <div className="modal-icon dup"><i className="fas fa-copy" /></div>
              <h3 className="modal-title">Duplicate Aircraft</h3>
              <button type="button" className="modal-close" onClick={() => setDuplicating(null)}><i className="fas fa-times" /></button>
            </div>
            <p className="modal-message">{`Create a copy of ${duplicating.aircraftType} (${duplicating.registration})? The copy keeps the same configuration and gets a new registration number.`}</p>
            <div className="dup-preview">
              <div className="dp-col">
                <div className="dp-label">Original</div>
                <div className="dp-reg">{duplicating.registration}</div>
                <div>{duplicating.aircraftType} · {duplicating.totalSeats} seats</div>
              </div>
              <i className="fas fa-arrow-right" />
              <div className="dp-col dp-new">
                <div className="dp-label">New copy</div>
                <div className="dp-reg">{nextCopyReg(duplicating)}</div>
                <div>{duplicating.aircraftType} · {duplicating.totalSeats} seats</div>
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-modal btn-modal-cancel" onClick={() => setDuplicating(null)}>Cancel</button>
              <button
                type="button"
                className="btn-modal btn-modal-dup"
                disabled={duplicate.isPending}
                onClick={() =>
                  duplicate.mutate(duplicating.id, {
                    onSuccess: (copy) => {
                      toast.success(`Aircraft duplicated as ${copy.registration}. Open Edit to adjust it.`)
                      setPage(1)
                      setDuplicating(null)
                    },
                    onError: (e) => {
                      toast.error(e.message)
                      setDuplicating(null)
                    },
                  })
                }
              >
                <i className="fas fa-copy" /> Duplicate
              </button>
            </div>
          </div>
        )}
      </div>

      <div className={`modal-overlay${deleting ? ' active' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && setDeleting(null)}>
        {deleting && (
          <div className="modal-content">
            <div className="modal-header">
              <div className="modal-icon"><i className="fas fa-exclamation-triangle" /></div>
              <h3 className="modal-title">Confirm Deletion</h3>
              <button type="button" className="modal-close" onClick={() => setDeleting(null)}><i className="fas fa-times" /></button>
            </div>
            <p className="modal-message">{`Are you sure you want to delete aircraft ${deleting.aircraftType} (${deleting.registration})? This action cannot be undone.`}</p>
            <div className="modal-actions">
              <button type="button" className="btn-modal btn-modal-cancel" onClick={() => setDeleting(null)}>Cancel</button>
              <button
                type="button"
                className="btn-modal btn-modal-delete"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(deleting.id, {
                    onSuccess: () => {
                      toast.success('Aircraft deleted successfully!')
                      if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
                      setDeleting(null)
                    },
                    onError: (e) => {
                      toast.error(e.message)
                      setDeleting(null)
                    },
                  })
                }
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </div>

      <TimelineLogModal show={showLogs} onHide={() => setShowLogs(false)} entityType={CONFIG_ENTITY} variant={LOG_VARIANT} />
    </div>
  )
}
