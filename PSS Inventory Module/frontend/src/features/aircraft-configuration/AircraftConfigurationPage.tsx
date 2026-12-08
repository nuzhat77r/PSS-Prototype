import { useMemo, useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import type { AircraftConfig, AircraftOpsStatus } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { exportCsv } from '@/utils/exportCsv'
import { AircraftConfigForm } from './AircraftConfigForm'
import { OPS_STATUSES, OPS_STATUS_LABELS } from './constants'
import { CONFIG_ENTITY, configHooks, useDuplicateAircraft, useSetOpsStatus } from './hooks'


const PAGE_SIZE = 15
type SortKey = 'type' | 'code' | 'registration' | 'airline'
type Editing = { mode: 'add' } | { mode: 'edit'; row: AircraftConfig } | null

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

  // The fleet is small, so it is loaded whole and searched, sorted and paged here.
  const { data, isFetching, error } = configHooks.useList({ pageSize: 1000 })
  // Newest first; the seeded fleet (all created together) keeps its original order.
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

  // Click cycles ascending, descending, unsorted.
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

  const compact = editing !== null
  const columns: Column<AircraftConfig>[] = [
    { key: 'type', header: 'Aircraft Type', sortKey: 'type', render: (a) => <strong>{a.aircraftType}</strong> },
    ...(compact ? [] : [{ key: 'code', header: 'Aircraft Code', sortKey: 'code', align: 'center' as const, render: (a: AircraftConfig) => a.aircraftCode }]),
    { key: 'registration', header: 'Registration', sortKey: 'registration', align: 'center', render: (a) => <code className="reg">{a.registration}</code> },
    ...(compact
      ? []
      : [
          { key: 'airline', header: 'Airline', sortKey: 'airline', align: 'center' as const, render: (a: AircraftConfig) => a.airline },
          { key: 'seats', header: 'Total Seats', align: 'right' as const, render: (a: AircraftConfig) => a.totalSeats },
          { key: 'jump', header: 'Jump Seats', align: 'right' as const, render: (a: AircraftConfig) => a.jumpSeats },
        ]),
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (a) => (
        <select
          className="input-app acfg-status-select"
          aria-label="Aircraft status"
          value={a.operationalStatus}
          onChange={(e) => setOps.mutate({ id: a.id, status: e.target.value as AircraftOpsStatus }, { onError: (err) => toast.error(err.message) })}
        >
          {OPS_STATUSES.map((s) => <option key={s} value={s}>{OPS_STATUS_LABELS[s]}</option>)}
        </select>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '130px',
      render: (a) => (
        <div className="action-cell">
          <button type="button" className="action-btn action-btn-edit" title="Edit aircraft" aria-label="Edit aircraft" onClick={() => setEditing({ mode: 'edit', row: a })}><i className="fa-solid fa-pencil" /></button>
          <button type="button" className="action-btn action-btn-view" title="Duplicate aircraft" aria-label="Duplicate aircraft" onClick={() => setDuplicating(a)}><i className="fa-solid fa-copy" /></button>
          <button type="button" className="action-btn action-btn-delete" title="Delete aircraft" aria-label="Delete aircraft" onClick={() => setDeleting(a)}><i className="fa-solid fa-trash" /></button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-jet-fighter-up"
        title="Aircraft Configuration"
        subtitle="Fleet register: each tail number with its type, capacity and cabin layout."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add New Aircraft</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="ac-search">Search</label>
            <input id="ac-search" className="input-app" placeholder="Search aircraft, code, registration, airline..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group">
            <label htmlFor="acStatusFilter">Status</label>
            <select id="acStatusFilter" className="input-app" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as 'all' | AircraftOpsStatus); setPage(1) }}>
              <option value="all">All Status</option>
              {OPS_STATUSES.map((s) => <option key={s} value={s}>{OPS_STATUS_LABELS[s]}</option>)}
            </select>
          </div>
        </div>
      </section>

      <SplitLayout
        ratio="5fr 4fr"
        panel={editing && <AircraftConfigForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} onSaved={() => setPage(1)} />}
      >
        <DataTable
          columns={columns}
          rows={data ? rows : undefined}
          rowKey={(a) => a.id}
          loading={isFetching}
          error={error}
          emptyMessage="No aircraft match the current filters"
          isRowSelected={(a) => editing?.mode === 'edit' && editing.row.id === a.id}
          sort={sort ?? undefined}
          onSort={(s) => clickSort(s.key as SortKey)}
          footer={<Pagination page={current} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />}
        />
      </SplitLayout>

      <Modal show={duplicating !== null} onHide={() => setDuplicating(null)} centered className="modal-app">
        <Modal.Header closeButton>
          <Modal.Title>Duplicate Aircraft</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {duplicating && (
            <>
              <p>{`Create a copy of ${duplicating.aircraftType} (${duplicating.registration})? The copy keeps the same configuration and gets a new registration number.`}</p>
              <div className="field-grid">
                <div className="field">
                  <div className="field-label">Original</div>
                  <code className="reg">{duplicating.registration}</code>
                  <div className="field-hint">{duplicating.aircraftType} · {duplicating.totalSeats} seats</div>
                </div>
                <div className="field">
                  <div className="field-label">New copy</div>
                  <code className="reg">{nextCopyReg(duplicating)}</code>
                  <div className="field-hint">{duplicating.aircraftType} · {duplicating.totalSeats} seats</div>
                </div>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setDuplicating(null)}>Cancel</Button>
          <Button
            variant="primary"
            disabled={duplicate.isPending}
            onClick={() =>
              duplicating &&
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
            <i className="fa-solid fa-copy" /> Duplicate
          </Button>
        </Modal.Footer>
      </Modal>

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
        {deleting && <p className="mb-0">{`Are you sure you want to delete aircraft ${deleting.aircraftType} (${deleting.registration})? This action cannot be undone.`}</p>}
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Aircraft Configuration" entityType={CONFIG_ENTITY} />
    </>
  )
}
