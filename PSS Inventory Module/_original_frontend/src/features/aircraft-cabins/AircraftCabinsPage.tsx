import { useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import { cabinsApi } from '@/api/endpoints'
import type { AircraftCabin, AircraftCabinFilters } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge, YesNoIndicator } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { formatDateTime } from '@/utils/format'
import { CabinFormModal } from './CabinFormModal'
import { useCabins, useDeleteCabin, useSetCabinStatus } from './queries'

const PAGE_SIZE = 15
type TextFilters = Pick<AircraftCabinFilters, 'status' | 'name' | 'code' | 'showBO' | 'showFO' | 'showAgency'>
const NO_FILTERS: TextFilters = { status: '', name: '', code: '', showBO: '', showFO: '', showAgency: '' }

type Dialog =
  | { kind: 'form'; cabin?: AircraftCabin; key: number }
  | { kind: 'view'; cabin: AircraftCabin }
  | { kind: 'delete'; cabin: AircraftCabin }
  | { kind: 'status'; cabin: AircraftCabin }
  | { kind: 'logs' }
  | null

export function AircraftCabinsPage() {
  const [filters, setFilters] = useState<TextFilters>(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<Dialog>(null)
  const toast = useToast()

  // Debounce only the free-text filters; dropdowns apply immediately.
  const debouncedName = useDebouncedValue(filters.name, 250)
  const debouncedCode = useDebouncedValue(filters.code, 250)
  const query: AircraftCabinFilters = { ...filters, name: debouncedName, code: debouncedCode, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = useCabins(query)
  // All codes (unfiltered) so the form can prevent duplicates before hitting the API.
  const { data: allCabins } = useCabins({ pageSize: 1000 })

  // After a delete empties the last page, step back to the new last page.
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const setStatus = useSetCabinStatus()
  const remove = useDeleteCabin()

  const updateFilter = <K extends keyof TextFilters>(key: K, value: TextFilters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }))
    setPage(1)
  }

  const close = () => setDialog(null)

  const handleExport = async () => {
    try {
      const all = await cabinsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'aircraft_cabins.csv',
        [
          { header: 'Cabin Name', value: (c: AircraftCabin) => c.name },
          { header: 'Cabin Code', value: (c) => c.code },
          { header: 'Show BO', value: (c) => c.showBO },
          { header: 'Show FO', value: (c) => c.showFO },
          { header: 'Show Agency', value: (c) => c.showAgency },
          { header: 'Status', value: (c) => c.status },
          { header: 'Updated By', value: (c) => c.updatedBy },
          { header: 'Updated At', value: (c) => c.updatedAt },
        ],
        all.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const columns: Column<AircraftCabin>[] = [
    { key: 'name', header: 'Name', render: (c) => <strong>{c.name}</strong> },
    { key: 'code', header: 'Cabin Code', align: 'center', render: (c) => c.code },
    { key: 'bo', header: 'Show BO', align: 'center', render: (c) => <YesNoIndicator value={c.showBO} /> },
    { key: 'fo', header: 'Show FO', align: 'center', render: (c) => <YesNoIndicator value={c.showFO} /> },
    { key: 'agency', header: 'Show Agency', align: 'center', render: (c) => <YesNoIndicator value={c.showAgency} /> },
    { key: 'status', header: 'Status', align: 'center', render: (c) => <StatusBadge status={c.status} onClick={() => setDialog({ kind: 'status', cabin: c })} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '130px',
      render: (c) => (
        <div className="action-cell">
          <button className="action-btn action-btn-view" title="View" onClick={() => setDialog({ kind: 'view', cabin: c })}>
            <i className="fa-solid fa-eye" />
          </button>
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setDialog({ kind: 'form', cabin: c, key: Date.now() })}>
            <i className="fa-solid fa-pencil" />
          </button>
          <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDialog({ kind: 'delete', cabin: c })}>
            <i className="fa-solid fa-trash" />
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-chair"
        title="Aircraft Cabins"
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setDialog({ kind: 'form', key: Date.now() })}>
              <i className="fa-solid fa-plus" /> Add New Cabin
            </button>
            <button className="btn-app btn-app-info" onClick={() => setDialog({ kind: 'logs' })}>
              <i className="fa-solid fa-clock-rotate-left" /> Activity Logs
            </button>
            <button className="btn-app btn-app-outline" onClick={handleExport}>
              <i className="fa-solid fa-download" /> Export
            </button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <h2 className="panel-title">
          <i className="fa-solid fa-magnifying-glass" /> Search &amp; Filter
          {(Object.keys(filters) as (keyof TextFilters)[]).some((k) => filters[k]) && (
            <button className="btn btn-link btn-sm ms-auto p-0" onClick={() => { setFilters(NO_FILTERS); setPage(1) }}>
              Clear filters
            </button>
          )}
        </h2>
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="f-status">Status</label>
            <select id="f-status" className="input-app" value={filters.status} onChange={(e) => updateFilter('status', e.target.value as TextFilters['status'])}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="f-name">Name</label>
            <input id="f-name" className="input-app" placeholder="Enter cabin name" value={filters.name} onChange={(e) => updateFilter('name', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="f-code">Cabin Code</label>
            <input id="f-code" className="input-app" placeholder="Enter cabin code" maxLength={1} value={filters.code} onChange={(e) => updateFilter('code', e.target.value.toUpperCase())} />
          </div>
          {([['showBO', 'Show BO'], ['showFO', 'Show FO'], ['showAgency', 'Show Agency']] as const).map(([key, label]) => (
            <div className="filter-group" key={key}>
              <label htmlFor={`f-${key}`}>{label}</label>
              <select id={`f-${key}`} className="input-app" value={filters[key]} onChange={(e) => updateFilter(key, e.target.value as TextFilters[typeof key])}>
                <option value="">All</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
          ))}
        </div>
      </section>

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(c) => c.id}
        loading={isFetching}
        error={error}
        emptyMessage="No cabins match the current filters"
        footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
      />

      {dialog?.kind === 'form' && (
        <CabinFormModal
          key={dialog.key}
          cabin={dialog.cabin}
          usedCodes={(allCabins?.items ?? []).filter((c) => c.id !== dialog.cabin?.id).map((c) => c.code)}
          onClose={close}
        />
      )}

      <Modal show={dialog?.kind === 'view'} onHide={close} centered className="modal-app">
        <Modal.Header closeButton>
          <Modal.Title>Cabin Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {dialog?.kind === 'view' && (
            <dl className="detail-list">
              {[
                ['Cabin Name', dialog.cabin.name],
                ['Cabin Code', dialog.cabin.code],
                ['Status', <StatusBadge key="s" status={dialog.cabin.status} />],
                ['Show in Back Office', <YesNoIndicator key="bo" value={dialog.cabin.showBO} />],
                ['Show in Front Office', <YesNoIndicator key="fo" value={dialog.cabin.showFO} />],
                ['Show in Agency', <YesNoIndicator key="ag" value={dialog.cabin.showAgency} />],
                ['Created', formatDateTime(dialog.cabin.createdAt)],
                ['Last Updated', formatDateTime(dialog.cabin.updatedAt)],
                ['Updated By', dialog.cabin.updatedBy],
              ].map(([label, value]) => (
                <div className="detail-item" key={String(label)}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={close}>Close</Button>
        </Modal.Footer>
      </Modal>

      <ConfirmModal
        show={dialog?.kind === 'delete'}
        title="Confirm Delete"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={close}
        onConfirm={() => {
          if (dialog?.kind !== 'delete') return
          const { cabin } = dialog
          remove.mutate(cabin.id, {
            onSuccess: () => {
              toast.success(`Cabin ${cabin.name} deleted`)
              close()
            },
            onError: (e) => toast.error(e.message),
          })
        }}
      >
        <p>Are you sure you want to delete this cabin? This action cannot be undone.</p>
        {dialog?.kind === 'delete' && (
          <p className="mb-0">
            <strong>Cabin:</strong> {dialog.cabin.name} ({dialog.cabin.code})
          </p>
        )}
      </ConfirmModal>

      <ConfirmModal
        show={dialog?.kind === 'status'}
        title="Confirm Status Change"
        confirmLabel="Update Status"
        busy={setStatus.isPending}
        onCancel={close}
        onConfirm={() => {
          if (dialog?.kind !== 'status') return
          const { cabin } = dialog
          const next = cabin.status === 'active' ? 'inactive' : 'active'
          setStatus.mutate(
            { id: cabin.id, status: next },
            {
              onSuccess: () => {
                toast.success(`${cabin.name} is now ${next}`)
                close()
              },
              onError: (e) => toast.error(e.message),
            },
          )
        }}
      >
        {dialog?.kind === 'status' && (
          <>
            <p>Are you sure you want to change the status of this cabin?</p>
            <p><strong>Cabin:</strong> {dialog.cabin.name} ({dialog.cabin.code})</p>
            <p className="mb-0">
              <StatusBadge status={dialog.cabin.status} /> <i className="fa-solid fa-arrow-right mx-2" />
              <StatusBadge status={dialog.cabin.status === 'active' ? 'inactive' : 'active'} />
            </p>
          </>
        )}
      </ConfirmModal>

      <ActivityLogModal show={dialog?.kind === 'logs'} onHide={close} title="Aircraft Cabins" entityType="aircraft-cabin" />
    </>
  )
}
