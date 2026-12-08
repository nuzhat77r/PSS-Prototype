import { useState } from 'react'
import { rbdsApi } from '@/api/endpoints'
import type { Rbd, RbdFilters } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column, type SortState } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { formatDuration } from '@/utils/duration'
import { exportCsv } from '@/utils/exportCsv'
import { RbdForm } from './RbdForm'
import { RBD_ENTITY, rbdHooks } from './hooks'
import { CHANNELS, COMBINABILITY_LABEL, FFP_LABEL, levelTier } from './rbdMeta'
import './rbds.css'

const PAGE_SIZE = 20
const STATUS = { active: 'Active', inactive: 'Deactivated' } as const
type Editing = { mode: 'add' } | { mode: 'edit'; row: Rbd } | null

export function RbdsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<RbdFilters['status']>('')
  const [sort, setSort] = useState<SortState>({ key: 'code', dir: 'asc' })
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<Rbd | null>(null)
  /** Why the backend refused the delete (409, e.g. "T is used by templates …; deactivate it instead"). */
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [toggling, setToggling] = useState<Rbd | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()

  const debounced = useDebouncedValue(search, 250)
  const query: RbdFilters = { search: debounced, status, sort: sort.key as RbdFilters['sort'], dir: sort.dir, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = rbdHooks.useList(query)
  const { data: all } = rbdHooks.useList({ pageSize: 1000 })
  const remove = rbdHooks.useRemove()
  const setStatusMut = rbdHooks.useSetStatus()

  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const handleExport = async () => {
    try {
      const rows = await rbdsApi.list({ ...query, page: 1, pageSize: 1000 })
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
          { header: 'Time Limits', value: (r) => (r.timeLimits.enabled ? 'Enabled' : 'Disabled') },
          ...CHANNELS.map((c) => ({
            header: `${c.label} bands`,
            value: (r: Rbd) => r.timeLimits.channels[c.key].map((b) => `${formatDuration(b.fromMinutes)}→${formatDuration(b.toMinutes)}: +${formatDuration(b.afterBookingMinutes)} / -${formatDuration(b.beforeFlightMinutes)}`).join(' | '),
          })),
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const compact = editing !== null
  const columns: Column<Rbd>[] = [
    { key: 'code', header: 'Code', align: 'center', width: '80px', sortKey: 'code', render: (r) => <span className="rbd-letter">{r.code}</span> },
    { key: 'name', header: 'Name', sortKey: 'name', render: (r) => <strong>{r.name}</strong> },
    {
      key: 'level',
      header: 'Level',
      sortKey: 'level',
      render: (r) => {
        const t = levelTier(r.level)
        return <span className="level-cell">{r.level} {!compact && <span className={`tier-chip ${t.className}`}>{t.label}</span>}</span>
      },
    },
    ...(compact
      ? []
      : [
          { key: 'gds', header: 'GDS', align: 'center' as const, render: (r: Rbd) => <span className={`indicator ${r.broadcastToGds ? 'indicator-yes' : 'indicator-no'}`}>{r.broadcastToGds ? 'Yes' : 'No'}</span> },
          { key: 'ffp', header: 'FFP', render: (r: Rbd) => FFP_LABEL[r.ffpClass] },
          { key: 'comb', header: 'Combinability', render: (r: Rbd) => COMBINABILITY_LABEL[r.combinability] },
          {
            key: 'tl',
            header: 'Time Limits',
            align: 'center' as const,
            render: (r: Rbd) =>
              r.timeLimits.enabled ? (
                <span className="text-muted" title={CHANNELS.map((c) => `${c.label}: ${r.timeLimits.channels[c.key].length} bands`).join('\n')}>
                  <i className="fa-regular fa-clock" /> {CHANNELS.reduce((s, c) => s + r.timeLimits.channels[c.key].length, 0)} bands
                </span>
              ) : (
                <span className="text-muted">Off</span>
              ),
          },
        ]),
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
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add RBD</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="rbd-search">Search</label>
            <input id="rbd-search" className="input-app" placeholder="Name, code or level" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group">
            <label htmlFor="rbd-fstatus">Status</label>
            <select id="rbd-fstatus" className="input-app" value={status} onChange={(e) => { setStatus(e.target.value as RbdFilters['status']); setPage(1) }}>
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
        </div>
      </section>

      <SplitLayout
        ratio="2fr 3fr"
        panel={
          editing && (
            <RbdForm
              key={editing.mode === 'edit' ? editing.row.id : 'add'}
              row={editing.mode === 'edit' ? editing.row : undefined}
              takenCodes={(all?.items ?? []).filter((r) => editing.mode !== 'edit' || r.id !== editing.row.id).map((r) => r.code)}
              onClose={() => setEditing(null)}
            />
          )
        }
      >
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No RBDs match the current filters"
          sort={sort}
          onSort={(s) => { setSort(s); setPage(1) }}
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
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
        title="Delete RBD"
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
            // Keep the dialog open and show the backend's reason (e.message is the response's message).
            onError: (e) => setDeleteError(e.message || 'The RBD could not be deleted'),
          })
        }
      >
        <p className="mb-0">Delete RBD <strong>{deleting?.code} - {deleting?.name}</strong> and its time limits? This cannot be undone.</p>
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

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="RBDs Setup" entityType={RBD_ENTITY} />
    </>
  )
}
