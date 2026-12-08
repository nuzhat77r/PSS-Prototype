import { useState } from 'react'
import { aircraftConfigsApi } from '@/api/endpoints'
import type { AircraftConfig, AircraftConfigFilters } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { AircraftConfigForm } from './AircraftConfigForm'
import { CONFIG_ENTITY, configHooks } from './hooks'

const PAGE_SIZE = 15
const STATUS = { active: 'Active', inactive: 'Deactivated' } as const
type Editing = { mode: 'add' } | { mode: 'edit'; row: AircraftConfig } | null

export function AircraftConfigurationPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<AircraftConfigFilters['status']>('')
  const [aircraftCode, setAircraftCode] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<AircraftConfig | null>(null)
  const [toggling, setToggling] = useState<AircraftConfig | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()

  const debounced = useDebouncedValue(search, 250)
  const query: AircraftConfigFilters = { search: debounced, status, aircraftCode, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = configHooks.useList(query)
  // Types present in the fleet, for the filter dropdown.
  const { data: fleet } = configHooks.useList({ pageSize: 1000 })
  const fleetTypes = [...new Map((fleet?.items ?? []).map((a) => [a.aircraftCode, a.aircraftType])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const remove = configHooks.useRemove()
  const setStatusMut = configHooks.useSetStatus()

  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))
  const resetPage = () => setPage(1)

  const handleExport = async () => {
    try {
      const rows = await aircraftConfigsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'aircraft_configuration.csv',
        [
          { header: 'Aircraft Type', value: (r: AircraftConfig) => r.aircraftType },
          { header: 'Aircraft Code', value: (r) => r.aircraftCode },
          { header: 'Registration', value: (r) => r.registration },
          { header: 'Airline', value: (r) => r.airline },
          { header: 'Total Seats', value: (r) => r.totalSeats },
          { header: 'Jump Seats', value: (r) => r.jumpSeats },
          { header: 'Cabins', value: (r) => r.cabins.map((c) => `${c.cabinCode}${c.seats}`).join(' ') },
          { header: 'Status', value: (r) => STATUS[r.status] },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const compact = editing !== null
  const columns: Column<AircraftConfig>[] = [
    { key: 'type', header: 'Aircraft Type', render: (r) => <><strong>{r.aircraftType}</strong> <span className="text-muted">({r.aircraftCode})</span></> },
    { key: 'reg', header: 'Registration', align: 'center', render: (r) => <code className="reg">{r.registration}</code> },
    ...(compact
      ? []
      : [
          { key: 'airline', header: 'Airline', align: 'center' as const, render: (r: AircraftConfig) => r.airline },
          { key: 'seats', header: 'Seats', align: 'right' as const, render: (r: AircraftConfig) => r.totalSeats },
          { key: 'jump', header: 'Jump', align: 'right' as const, render: (r: AircraftConfig) => r.jumpSeats },
          {
            key: 'cabins',
            header: 'Cabin Layout',
            render: (r: AircraftConfig) =>
              r.cabins.length ? (
                <span className="cabin-chips">{r.cabins.map((c) => <span key={c.cabinCode} className="cabin-chip">{c.cabinCode}<b>{c.seats}</b></span>)}</span>
              ) : (
                <span className="text-muted">Not set</span>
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
          <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDeleting(r)}><i className="fa-solid fa-trash" /></button>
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
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add Aircraft</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="ac-search">Search</label>
            <input id="ac-search" className="input-app" placeholder="Registration, type or airline" value={search} onChange={(e) => { setSearch(e.target.value); resetPage() }} />
          </div>
          <div className="filter-group">
            <label htmlFor="ac-ftype">Aircraft type</label>
            <select id="ac-ftype" className="input-app" value={aircraftCode} onChange={(e) => { setAircraftCode(e.target.value); resetPage() }}>
              <option value="">All types</option>
              {fleetTypes.map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="ac-fstatus">Status</label>
            <select id="ac-fstatus" className="input-app" value={status} onChange={(e) => { setStatus(e.target.value as AircraftConfigFilters['status']); resetPage() }}>
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
        </div>
      </section>

      <SplitLayout ratio="1fr 1fr" panel={editing && <AircraftConfigForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} />}>
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No aircraft match the current filters"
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
            {
              onSuccess: (a) => { toast.success(`${a.registration} is now ${STATUS[a.status].toLowerCase()}`); setToggling(null) },
              onError: (e) => toast.error(e.message),
            },
          )
        }
      >
        {toggling && (
          <p className="mb-0">
            Change <strong>{toggling.registration}</strong> from <StatusBadge status={toggling.status} inactiveLabel="Deactivated" /> to{' '}
            <StatusBadge status={toggling.status === 'active' ? 'inactive' : 'active'} inactiveLabel="Deactivated" />?
          </p>
        )}
      </ConfirmModal>

      <ConfirmModal
        show={deleting !== null}
        title="Delete Aircraft"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.registration} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p className="mb-0">Remove <strong>{deleting?.registration}</strong> ({deleting?.aircraftType}) from the fleet? This cannot be undone.</p>
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Aircraft Configuration" entityType={CONFIG_ENTITY} />
    </>
  )
}
