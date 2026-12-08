import { useMemo, useRef, useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import type { AircraftCabin, YesNo } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { PageHeader } from '@/components/PageHeader'
import { useToast } from '@/components/Toast'
import { GoToPager, paginate } from '@/features/aircraft-shared/GoToPager'
import { formatDate } from '@/features/aircraft-shared/format'
import { exportCsv } from '@/utils/exportCsv'
import { CabinFormModal } from './CabinFormModal'
import { useCabins, useDeleteCabin, useSaveCabin, useSetCabinStatus } from './queries'
import './aircraft-cabins.css'

const PAGE_SIZE = 15

interface Filters {
  search: string
  status: '' | 'active' | 'inactive'
  showBO: '' | YesNo
  showFO: '' | YesNo
  showAgency: '' | YesNo
  language: string
}
const NO_FILTERS: Filters = { search: '', status: '', showBO: '', showFO: '', showAgency: '', language: 'en' }

type Dialog =
  | { kind: 'form'; cabin?: AircraftCabin; key: number }
  | { kind: 'view'; cabin: AircraftCabin }
  | { kind: 'delete'; cabin: AircraftCabin }
  | { kind: 'status'; cabin: AircraftCabin }
  | { kind: 'logs' }
  | null

const yn = (v: YesNo) => (v === 'yes' ? 'Yes' : 'No')
const statusLabel = (s: string) => (s === 'active' ? 'Active' : 'Inactive')

/** The "i" next to the Position header, with its explanatory bubble. */
function PositionInfo() {
  const btn = useRef<HTMLButtonElement>(null)
  const [tip, setTip] = useState<{ left: number; top: number; arrow: number } | null>(null)
  const show = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const left = Math.max(8, Math.min(r.left + r.width / 2 - 24, window.innerWidth - 290 - 8))
    setTip({ left, top: r.bottom + 10, arrow: r.left + r.width / 2 - left - 5 })
  }
  const hide = () => setTip(null)
  return (
    <span className="th-with-icon">
      Position
      <button
        type="button"
        ref={btn}
        className="info-tip-btn"
        aria-label="About Position"
        aria-describedby="positionTooltip"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        <i className="fa-solid fa-info" />
      </button>
      <div
        id="positionTooltip"
        role="tooltip"
        className={`pro-tooltip${tip ? ' show' : ''}`}
        style={tip ? ({ left: tip.left, top: tip.top, '--arrow-x': `${tip.arrow}px` } as React.CSSProperties) : undefined}
      >
        <div className="pt-title"><i className="fa-solid fa-circle-info" />Cabin Position</div>
        Display position when adding a cabin in a new offer template. Lower numbers appear first.
      </div>
    </span>
  )
}

export function AircraftCabinsPage() {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<Dialog>(null)
  const toast = useToast()

  // The list is short (one cabin per letter at most), so it is loaded whole and filtered here, like the prototype.
  const { data, isFetching, error } = useCabins({ pageSize: 1000, sort: 'id', dir: 'asc' })
  const all = useMemo(() => data?.items ?? [], [data])

  const setStatus = useSetCabinStatus()
  const remove = useDeleteCabin()
  const save = useSaveCabin()

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    return all.filter(
      (c) =>
        (!filters.status || c.status === filters.status) &&
        (!q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) &&
        (!filters.showBO || c.showBO === filters.showBO) &&
        (!filters.showFO || c.showFO === filters.showFO) &&
        (!filters.showAgency || c.showAgency === filters.showAgency),
    )
  }, [all, filters])
  const { rows, page: current } = paginate(filtered, page, PAGE_SIZE)

  const update = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }))
    setPage(1)
  }
  const close = () => setDialog(null)

  const toggleShow = (c: AircraftCabin, field: 'showBO' | 'showFO' | 'showAgency', on: boolean) =>
    save.mutate(
      { id: c.id, input: { name: c.name, code: c.code, position: c.position ?? null, status: c.status, showBO: c.showBO, showFO: c.showFO, showAgency: c.showAgency, [field]: on ? 'yes' : 'no' } },
      { onError: (e) => toast.error(e.message) },
    )

  const handleExport = () =>
    exportCsv(
      'aircraft_cabins.csv',
      [
        { header: 'Cabin Name', value: (c: AircraftCabin) => c.name },
        { header: 'Cabin Code', value: (c) => c.code },
        { header: 'Position', value: (c) => c.position ?? '' },
        { header: 'Show BO', value: (c) => c.showBO },
        { header: 'Show FO', value: (c) => c.showFO },
        { header: 'Show Agency', value: (c) => c.showAgency },
        { header: 'Status', value: (c) => c.status },
        { header: 'Updated By', value: (c) => c.updatedBy },
        { header: 'Updated At', value: (c) => c.updatedAt },
      ],
      filtered,
    )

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
              <i className="fa-solid fa-history" /> Activity Logs
            </button>
            <button className="btn-app btn-app-outline" onClick={handleExport}>
              <i className="fa-solid fa-download" /> Export
            </button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <h2 className="panel-title">
          <i className="fa-solid fa-search" /> Search &amp; Filter
        </h2>
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="f-search">Name / Cabin Code</label>
            <input id="f-search" className="input-app" placeholder="Search by name or cabin code" value={filters.search} onChange={(e) => update('search', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="f-status">Status</label>
            <select id="f-status" className="input-app" value={filters.status} onChange={(e) => update('status', e.target.value as Filters['status'])}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          {([['showBO', 'Show BO'], ['showFO', 'Show FO'], ['showAgency', 'Show Agency']] as const).map(([key, label]) => (
            <div className="filter-group" key={key}>
              <label htmlFor={`f-${key}`}>{label}</label>
              <select id={`f-${key}`} className="input-app" value={filters[key]} onChange={(e) => update(key, e.target.value as Filters[typeof key])}>
                <option value="">All</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
          ))}
          <div className="filter-group">
            <label htmlFor="f-language">Language</label>
            <select id="f-language" className="input-app" value={filters.language} onChange={(e) => update('language', e.target.value)}>
              <option value="" disabled>Language</option>
              <option disabled>-----------------</option>
              <option value="en">English</option>
              <option value="fr">French</option>
              <option value="pt">Portuguese</option>
              <option value="es">Spanish</option>
            </select>
          </div>
        </div>
      </section>

      <div className="panel data-table-card">
        <div className="table-container" style={{ opacity: isFetching && data ? 0.6 : 1 }}>
          <table className="table-app cabins-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Cabin Code</th>
                <th><PositionInfo /></th>
                <th>Show BO</th>
                <th>Show FO</th>
                <th>Show Agency</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {error ? (
                <tr><td colSpan={8} className="table-empty" style={{ color: '#b91c1c' }}><i className="fa-solid fa-triangle-exclamation" />{error.message}</td></tr>
              ) : !data ? (
                Array.from({ length: 5 }, (_, i) => (
                  <tr key={i}>{Array.from({ length: 8 }, (_, j) => <td key={j}><div className="skeleton" style={{ height: 16 }} /></td>)}</tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="table-empty"><i className="fa-solid fa-inbox" />No cabins match the current filters</td></tr>
              ) : (
                rows.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.code}</td>
                    <td>{c.position || '—'}</td>
                    {([['showBO', 'Show BO'], ['showFO', 'Show FO'], ['showAgency', 'Show Agency']] as const).map(([field, label]) => (
                      <td key={field}>
                        <input type="checkbox" className="show-check" aria-label={label} checked={c[field] === 'yes'} onChange={(e) => toggleShow(c, field, e.target.checked)} />
                      </td>
                    ))}
                    <td><StatusBadge status={c.status} onClick={() => setDialog({ kind: 'status', cabin: c })} /></td>
                    <td className="action-cell">
                      <button className="action-btn action-btn-view" title="View" onClick={() => setDialog({ kind: 'view', cabin: c })}><i className="fa-solid fa-eye" /></button>
                      <button className="action-btn action-btn-edit" title="Edit" onClick={() => setDialog({ kind: 'form', cabin: c, key: Date.now() })}><i className="fa-solid fa-pencil" /></button>
                      <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDialog({ kind: 'delete', cabin: c })}><i className="fa-solid fa-trash" /></button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <GoToPager page={current} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </div>

      {dialog?.kind === 'form' && <CabinFormModal key={dialog.key} cabin={dialog.cabin} usedCodes={all.filter((c) => c.id !== dialog.cabin?.id).map((c) => c.code)} onClose={close} />}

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
                ['Position', dialog.cabin.position || '—'],
                ['Status', statusLabel(dialog.cabin.status)],
                ['Show in Back Office', yn(dialog.cabin.showBO)],
                ['Show in Front Office', yn(dialog.cabin.showFO)],
                ['Show in Agency', yn(dialog.cabin.showAgency)],
                ['Created', formatDate(dialog.cabin.createdAt)],
                ['Last Updated', formatDate(dialog.cabin.updatedAt)],
                ['Updated By', dialog.cabin.updatedBy || 'Admin'],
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
              setPage(1)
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
            <p><strong>Current Status:</strong> {statusLabel(dialog.cabin.status)}</p>
            <p className="mb-0"><strong>New Status:</strong> {statusLabel(dialog.cabin.status === 'active' ? 'inactive' : 'active')}</p>
          </>
        )}
      </ConfirmModal>

      <ActivityLogModal show={dialog?.kind === 'logs'} onHide={close} title="Aircraft Cabins" entityType="aircraft-cabin" />
    </>
  )
}
