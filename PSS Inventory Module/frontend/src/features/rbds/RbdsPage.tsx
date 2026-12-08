import { useMemo, useState } from 'react'
import type { Rbd } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column, type SortState } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { formatDuration } from '@/utils/duration'
import { exportCsv } from '@/utils/exportCsv'
import { RbdForm } from './RbdForm'
import { LevelInfo } from './LevelInfo'
import { RBD_ENTITY, rbdHooks } from './hooks'
import { CHANNELS, COMBINABILITY_LABEL, FFP_LABEL, levelTier } from './rbdMeta'
import './rbds.css'

const PAGE_SIZE = 20
const STATUS = { active: 'Active', inactive: 'Deactivated' } as const
type Editing = { mode: 'add' } | { mode: 'edit'; row: Rbd } | null

export function RbdsPage() {
  const [search, setSearch] = useState('')
  const [byName, setByName] = useState(true)
  const [byCode, setByCode] = useState(true)
  const [byLevel, setByLevel] = useState(true)
  const [lo, setLo] = useState('')
  const [hi, setHi] = useState('')
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('')
  const [sort, setSort] = useState<SortState | undefined>(undefined)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<Rbd | null>(null)
  /** Why the backend refused the delete (409, e.g. "T is used by templates; deactivate it instead"). */
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [toggling, setToggling] = useState<Rbd | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()

  const { data, isFetching, error } = rbdHooks.useList({ pageSize: 1000 })
  const all = useMemo(() => data?.items ?? [], [data])
  const remove = rbdHooks.useRemove()
  const setStatusMut = rbdHooks.useSetStatus()

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase()
    let l = parseInt(lo)
    let h = parseInt(hi)
    if (!Number.isNaN(l) && !Number.isNaN(h) && l > h) [l, h] = [h, l]
    const res = all.filter((r) => {
      const ok = (!status || r.status === status) && (Number.isNaN(l) || r.level >= l) && (Number.isNaN(h) || r.level <= h)
      if (!s) return ok
      const m = (byName && r.name.toLowerCase().includes(s)) || (byCode && r.code.toLowerCase().includes(s)) || (byLevel && String(r.level).includes(s))
      return ok && m
    })
    const k = sort?.key ?? 'code'
    const dir = sort?.dir ?? 'asc'
    return [...res].sort((a, b) => {
      const av = k === 'name' ? a.name.toLowerCase() : k === 'level' ? a.level : a.code.toLowerCase()
      const bv = k === 'name' ? b.name.toLowerCase() : k === 'level' ? b.level : b.code.toLowerCase()
      const c = av > bv ? 1 : av < bv ? -1 : 0
      return dir === 'asc' ? c : -c
    })
  }, [all, search, byName, byCode, byLevel, lo, hi, status, sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const cp = Math.min(page, totalPages)
  const rows = filtered.slice((cp - 1) * PAGE_SIZE, cp * PAGE_SIZE)
  const reset = (fn: () => void) => {
    fn()
    setPage(1)
  }

  const handleExport = () =>
    exportCsv(
      'rbds.csv',
      [
        { header: 'Code', value: (r: Rbd) => r.code },
        { header: 'Name', value: (r) => r.name },
        { header: 'Level', value: (r) => r.level },
        { header: 'Access Tier', value: (r) => levelTier(r.level).label },
        { header: 'Broadcast to GDS', value: (r) => (r.broadcastToGds ? 'Yes' : 'No') },
        { header: 'FFP Class', value: (r) => FFP_LABEL[r.ffpClass] },
        { header: 'Max Availability', value: (r) => r.maxAvailability ?? '' },
        { header: 'Combinability', value: (r) => COMBINABILITY_LABEL[r.combinability] },
        { header: 'Status', value: (r) => STATUS[r.status] },
        { header: 'Template', value: (r) => r.templateName ?? '' },
        { header: 'Time Limits', value: (r) => (r.timeLimits.enabled ? 'Enabled' : 'Disabled') },
        ...CHANNELS.map((c) => ({
          header: `${c.label} bands`,
          value: (r: Rbd) => r.timeLimits.channels[c.key].map((b) => `${formatDuration(b.fromMinutes)}→${formatDuration(b.toMinutes)}: +${formatDuration(b.afterBookingMinutes)} / -${formatDuration(b.beforeFlightMinutes)}`).join(' | '),
        })),
      ],
      filtered,
    )

  const compact = editing !== null
  const columns: Column<Rbd>[] = [
    { key: 'name', header: 'RBD Name', sortKey: 'name', render: (r) => <strong>{r.name}</strong> },
    { key: 'code', header: 'RBD Code', align: 'center', width: '90px', sortKey: 'code', render: (r) => <span className="rbd-letter">{r.code}</span> },
    {
      key: 'level',
      header: <><LevelInfo />RBD Level</>,
      sortKey: 'level',
      render: (r) => {
        const t = levelTier(r.level)
        return <span className="level-cell">{r.level} {!compact && <span className={`tier-chip ${t.className}`}>{t.label}</span>}</span>
      },
    },
    ...(compact ? [] : [{ key: 'gds', header: 'Broadcast to GDS', align: 'center' as const, render: (r: Rbd) => <span className={`indicator ${r.broadcastToGds ? 'indicator-yes' : 'indicator-no'}`}>{r.broadcastToGds ? 'Yes' : 'No'}</span> }]),
    { key: 'status', header: 'Status', align: 'center', render: (r) => <StatusBadge status={r.status} inactiveLabel="Deactivated" onClick={() => setToggling(r)} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '100px',
      render: (r) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing({ mode: 'edit', row: r })}><i className="fa-solid fa-pencil" /></button>
          <button className="action-btn action-btn-delete" title="Delete" onClick={() => { setDeleteError(null); setDeleting(r) }}><i className="fa-solid fa-trash" /></button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-cube"
        title="RBDs Setup"
        subtitle="Booking classes (A–Z), their access level and ticketing time limits per sales channel."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add New RBD</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="rbd-search">Search</label>
            <input id="rbd-search" className="input-app" placeholder="Search by Name, RBD Code, RBD Level..." value={search} onChange={(e) => reset(() => setSearch(e.target.value))} />
            <div className="rbd-search-in">
              <span>Search in:</span>
              <label><input type="checkbox" checked={byName} onChange={(e) => reset(() => setByName(e.target.checked))} /> Name</label>
              <label><input type="checkbox" checked={byCode} onChange={(e) => reset(() => setByCode(e.target.checked))} /> RBD Code</label>
              <label><input type="checkbox" checked={byLevel} onChange={(e) => reset(() => setByLevel(e.target.checked))} /> RBD Level</label>
            </div>
          </div>
          <div className="filter-group">
            <label htmlFor="rbd-lo">Class level between</label>
            <div className="rbd-range">
              <input id="rbd-lo" type="number" min={1} step={1} className="input-app" aria-label="Minimum class level" value={lo} onChange={(e) => reset(() => setLo(e.target.value))} />
              <span>and</span>
              <input type="number" min={1} step={1} className="input-app" aria-label="Maximum class level" value={hi} onChange={(e) => reset(() => setHi(e.target.value))} />
            </div>
          </div>
          <div className="filter-group">
            <label htmlFor="rbd-fstatus">Status</label>
            <select id="rbd-fstatus" className="input-app" value={status} onChange={(e) => reset(() => setStatus(e.target.value as typeof status))}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
        </div>
      </section>

      <SplitLayout
        ratio="1fr 1fr"
        panel={
          editing && (
            <RbdForm
              key={editing.mode === 'edit' ? editing.row.id : 'add'}
              row={editing.mode === 'edit' ? editing.row : undefined}
              all={all}
              onClose={() => setEditing(null)}
            />
          )
        }
      >
        <DataTable
          columns={columns}
          rows={isFetching && !data ? undefined : rows}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No RBDs match the current filters"
          sort={sort ?? { key: 'code', dir: 'asc' }}
          onSort={(s) => reset(() => setSort(s))}
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          footer={<Pagination page={cp} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />}
        />
      </SplitLayout>

      <ConfirmModal
        show={toggling !== null}
        title="Confirm Status Change"
        confirmLabel="Update Status"
        busy={setStatusMut.isPending}
        onCancel={() => setToggling(null)}
        onConfirm={() =>
          toggling &&
          setStatusMut.mutate(
            { id: toggling.id, status: toggling.status === 'active' ? 'inactive' : 'active' },
            { onSuccess: (r) => { toast.success(`RBD ${r.code} is now ${STATUS[r.status].toLowerCase()}`); setToggling(null) }, onError: (e) => toast.error(e.message) },
          )
        }
      >
        {toggling && (
          <>
            <p>
              Change RBD <strong>{toggling.code} - {toggling.name}</strong> to{' '}
              <StatusBadge status={toggling.status === 'active' ? 'inactive' : 'active'} inactiveLabel="Deactivated" />?
            </p>
            {toggling.status === 'active' && <p className="mb-0 text-muted small">Deactivated RBDs can no longer be assigned in offer templates.</p>}
          </>
        )}
      </ConfirmModal>

      <ConfirmModal
        show={deleting !== null}
        title="Confirm Deletion"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => { setDeleting(null); setDeleteError(null) }}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`RBD ${deleting.code} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => setDeleteError(e.message || 'The RBD could not be deleted'),
          })
        }
      >
        <p className="mb-0">Delete RBD <strong>{deleting?.code}</strong> ({deleting?.name}) and its time limits? This cannot be undone.</p>
        {deleteError && (
          <div className="alert alert-danger py-2 small mt-3 mb-0" role="alert">
            <i className="fa-solid fa-circle-exclamation me-2" />{deleteError}
            {deleting?.status === 'active' && (
              <div className="mt-2">
                <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => { const r = deleting; setDeleting(null); setDeleteError(null); setToggling(r) }}>Deactivate {deleting.code} instead</button>
              </div>
            )}
          </div>
        )}
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="RBD Configuration" entityType={RBD_ENTITY} />
    </>
  )
}
