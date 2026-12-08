import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { airportsApi } from '@/api/endpoints'
import type { ActiveStatus, OperatingAirport, OperatingAirportFilters } from '@/api/types'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { AirportActivityLog } from './AirportActivityLog'
import { AirportDetailPanel } from './AirportDetailPanel'
import { airportKeys, useAirport, useAirports, useRecordActivity, useSetAirportStatus } from './queries'
import './operating-airports.css'

const PAGE_SIZE = 15
export const AIRPORT_ENTITY = 'operating-airport'
const LABEL: Record<ActiveStatus, string> = { active: 'Active', inactive: 'Deactivated' }
const iataText = (a: OperatingAirport) => `${a.iataCode}(${a.countryCode})`

type StatusModal = { airport: OperatingAirport; next: ActiveStatus } | null
type BulkModal = { target: ActiveStatus; list: OperatingAirport[]; affected: OperatingAirport[] } | null

export function OperatingAirportsPage() {
  // The open airport lives in the URL (?airport=11) so a detail view can be linked to directly.
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('airport') ? Number(params.get('airport')) : null
  const open = (id: number | null) =>
    setParams((p) => {
      if (id === null) p.delete('airport')
      else p.set('airport', String(id))
      return p
    })

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<OperatingAirportFilters['status']>('')
  const [page, setPage] = useState(1)
  const [statusModal, setStatusModal] = useState<StatusModal>(null)
  const [bulkModal, setBulkModal] = useState<BulkModal>(null)
  const [bulkBusy, setBulkBusy] = useState(false)
  // Airports ticked for a bulk change; kept across pages and filters (id -> the row, for the confirmation list).
  const [selected, setSelected] = useState<Map<number, OperatingAirport>>(new Map())
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const qc = useQueryClient()
  const record = useRecordActivity(AIRPORT_ENTITY)

  const debouncedSearch = useDebouncedValue(search, 250)
  const query: OperatingAirportFilters = { search: debouncedSearch, status, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = useAirports(query)
  const detail = useAirport(selectedId)
  const setAirportStatus = useSetAirportStatus()

  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const rows = data?.items ?? []
  const total = data?.total ?? 0
  const split = selectedId !== null
  const checkedOnPage = rows.filter((r) => selected.has(r.id)).length

  const toggleOne = (a: OperatingAirport, on: boolean) =>
    setSelected((m) => {
      const n = new Map(m)
      if (on) n.set(a.id, a)
      else n.delete(a.id)
      return n
    })
  const toggleAll = (on: boolean) =>
    setSelected((m) => {
      const n = new Map(m)
      for (const r of rows) {
        if (on) n.set(r.id, r)
        else n.delete(r.id)
      }
      return n
    })

  const openDetails = (a: OperatingAirport) => {
    open(a.id)
    void record('view', a.name, 'Viewed detailed airport configuration', String(a.id))
  }

  const openStatus = (a: OperatingAirport) => setStatusModal({ airport: a, next: a.status === 'active' ? 'inactive' : 'active' })

  const confirmStatus = () => {
    if (!statusModal) return
    const { airport, next } = statusModal
    setAirportStatus.mutate(
      { id: airport.id, status: next },
      {
        onSuccess: () => {
          toast.success(`Airport status changed to ${LABEL[next]}`)
          setStatusModal(null)
        },
        onError: (e) => toast.error(e.message),
      },
    )
  }

  const openBulk = (target: ActiveStatus) => {
    const list = [...selected.values()]
    const affected = list.filter((a) => a.status !== target)
    if (!list.length) return
    if (!affected.length) return toast.warning(`All selected airports are already ${target === 'active' ? 'active' : 'deactivated'}`)
    setBulkModal({ target, list, affected })
  }

  const applyBulk = async () => {
    if (!bulkModal) return
    setBulkBusy(true)
    const { target, affected } = bulkModal
    const results = await Promise.allSettled(affected.map((a) => airportsApi.setStatus(a.id, target)))
    const changed = results.filter((r) => r.status === 'fulfilled').length
    setBulkBusy(false)
    setBulkModal(null)
    setSelected(new Map())
    qc.invalidateQueries({ queryKey: airportKeys.all })
    qc.invalidateQueries({ queryKey: ['activity-logs', AIRPORT_ENTITY] })
    if (changed < affected.length) toast.error(`${affected.length - changed} airport${affected.length - changed !== 1 ? 's' : ''} could not be changed`)
    if (changed > 0) toast.success(`${changed} airport${changed !== 1 ? 's' : ''} ${target === 'active' ? 'activated' : 'deactivated'}`)
  }

  const handleExport = async () => {
    try {
      const items: OperatingAirport[] = []
      for (let p = 1; ; p++) {
        const r = await airportsApi.list({ search: debouncedSearch, status, page: p, pageSize: 1000 })
        items.push(...r.items)
        if (items.length >= r.total || r.items.length === 0) break
      }
      const m = (v: number | null, unit: string) => (v === null ? '' : `${v} ${unit}`)
      exportCsv(
        `Airport_List_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`,
        [
          { header: 'Airport Name', value: (a: OperatingAirport) => a.name },
          { header: 'IATA Code', value: (a) => a.iataCode },
          { header: 'City', value: (a) => a.city },
          { header: 'Country', value: (a) => a.country },
          { header: 'Status', value: (a) => LABEL[a.status] },
          { header: 'Latitude', value: (a) => a.latitude ?? '' },
          { header: 'Longitude', value: (a) => a.longitude ?? '' },
          { header: 'Altitude', value: (a) => m(a.altitudeM, 'Meters') },
          { header: 'Runway Length', value: (a) => m(a.runwayLengthM, 'meters') },
          { header: 'Terminal Area', value: (a) => m(a.terminalAreaSqm, 'sqm') },
        ],
        items,
      )
      toast.success('Data exported successfully!')
      void record('export', 'All airports', 'Exported data to Excel file')
    } catch {
      toast.error('Error exporting data. Please try again.')
    }
  }

  const openLogs = () => {
    void record('view', 'N/A', 'Viewed system activity log')
    setShowLogs(true)
  }

  const columns: Column<OperatingAirport>[] = [
    {
      key: 'check',
      width: '40px',
      align: 'center',
      header: (
        <input
          type="checkbox"
          className="ap-check"
          title="Select all airports on this page"
          aria-label="Select all airports on this page"
          checked={rows.length > 0 && checkedOnPage === rows.length}
          ref={(el) => { if (el) el.indeterminate = checkedOnPage > 0 && checkedOnPage < rows.length }}
          onChange={(e) => toggleAll(e.target.checked)}
        />
      ),
      render: (a) => <input type="checkbox" className="ap-check" checked={selected.has(a.id)} aria-label={`Select ${a.iataCode}`} onChange={(e) => toggleOne(a, e.target.checked)} />,
    },
    { key: 'name', header: 'Airport Name', render: (a) => <strong>{a.name}</strong> },
    { key: 'iata', header: 'IATA Code', align: 'center', render: (a) => iataText(a) },
    { key: 'status', header: 'Status', align: 'center', render: (a) => <StatusBadge status={a.status} inactiveLabel="Deactivated" /> },
    {
      key: 'view',
      header: 'View Details',
      align: 'center',
      render: (a) => (
        <div className="action-cell">
          <button className="action-btn action-btn-view" title="View details" onClick={() => openDetails(a)}>
            <i className="fa-solid fa-eye" />
          </button>
        </div>
      ),
    },
    {
      key: 'action',
      align: 'center',
      header: (
        <span className="ap-actions-head">
          <span>Action</span>
          {selected.size > 0 && <span className="ap-count">{selected.size}</span>}
          <button type="button" className="action-btn on" disabled={selected.size === 0} title="Activate the selected airports" onClick={() => openBulk('active')}><i className="fa-solid fa-circle-check" /></button>
          <button type="button" className="action-btn off" disabled={selected.size === 0} title="Deactivate the selected airports" onClick={() => openBulk('inactive')}><i className="fa-solid fa-ban" /></button>
        </span>
      ),
      render: (a) => (
        <button type="button" className={`btn-app btn-sm-app ${a.status === 'active' ? 'btn-app-danger' : 'btn-app-primary'}`} title={`${a.status === 'active' ? 'Deactivate' : 'Activate'} this airport`} onClick={() => openStatus(a)}>
          <i className={`fa-solid ${a.status === 'active' ? 'fa-ban' : 'fa-circle-check'}`} /> {a.status === 'active' ? 'Deactivate' : 'Activate'}
        </button>
      ),
    },
  ]

  const bulkWord = bulkModal?.target === 'active' ? 'Activate' : 'Deactivate'

  return (
    <>
      <PageHeader
        icon="fa-solid fa-building"
        title="Operating Airports"
        actions={
          <>
            <button className="btn-app btn-app-info" onClick={openLogs}>
              <i className="fa-solid fa-clock-rotate-left" /> Activity Log
            </button>
            <button className="btn-app btn-app-outline" onClick={handleExport}>
              <i className="fa-solid fa-download" /> Export Data
            </button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="airport-filters">
          <div className="filter-group">
            <label htmlFor="ap-search">Search</label>
            <input id="ap-search" className="input-app" placeholder="Search by IATA code, airport..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group">
            <label htmlFor="ap-status">Status</label>
            <select id="ap-status" className="input-app" value={status} onChange={(e) => { setStatus(e.target.value as OperatingAirportFilters['status']); setPage(1) }}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
        </div>
      </section>

      <div className={`airport-layout${split ? ' split' : ''}`}>
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(a) => a.id}
          loading={isFetching}
          error={error}
          emptyMessage="No airports match the current filters"
          isRowSelected={(a) => a.id === selectedId}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />}
        />
        {split && <AirportDetailPanel airport={detail.data} loading={detail.isLoading} error={detail.error} onClose={() => open(null)} />}
      </div>

      <ConfirmModal
        show={statusModal !== null}
        title={statusModal?.next === 'active' ? 'Activate Airport' : 'Deactivate Airport'}
        confirmLabel={statusModal?.next === 'active' ? 'Activate Airport' : 'Deactivate Airport'}
        variant={statusModal?.next === 'active' ? 'primary' : 'danger'}
        busy={setAirportStatus.isPending}
        onCancel={() => setStatusModal(null)}
        onConfirm={confirmStatus}
      >
        {statusModal && (
          <>
            <div className="ap-confirm-airport">
              <div className="ap-confirm-code">{statusModal.airport.iataCode}</div>
              <div>
                <div className="ap-confirm-name">{statusModal.airport.name}</div>
                <div className="ap-confirm-meta"><i className="fa-solid fa-location-dot" /> {[statusModal.airport.city, statusModal.airport.country].filter(Boolean).join(', ') || '—'}</div>
              </div>
            </div>
            <p>Please confirm you want to {statusModal.next === 'active' ? 'activate' : 'deactivate'} this airport. This takes effect immediately.</p>
            <div className="ap-flow">
              <div>
                <div className="ap-flow-label">Current status</div>
                <StatusBadge status={statusModal.airport.status} inactiveLabel="Deactivated" />
              </div>
              <i className="fa-solid fa-arrow-right" />
              <div>
                <div className="ap-flow-label">New status</div>
                <StatusBadge status={statusModal.next} inactiveLabel="Deactivated" />
              </div>
            </div>
            <div className="ap-note">
              <i className="fa-solid fa-circle-info" />
              <span>
                {statusModal.next === 'active'
                  ? 'The airport becomes available again for flight schedules, connecting flights and availability tracking.'
                  : 'The airport will no longer be offered for new schedules or connecting flights. Existing records are kept and the change can be reverted at any time.'}
              </span>
            </div>
            <div className="ap-foot">
              <i className="fa-regular fa-clock" /> {new Date().toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} &nbsp;&bull;&nbsp; <i className="fa-regular fa-file-lines" /> Recorded in the activity log
            </div>
          </>
        )}
      </ConfirmModal>

      <ConfirmModal
        show={bulkModal !== null}
        title="Bulk status change"
        confirmLabel={bulkModal ? `${bulkWord} ${bulkModal.affected.length} airport${bulkModal.affected.length > 1 ? 's' : ''}` : 'Confirm'}
        variant={bulkModal?.target === 'active' ? 'primary' : 'danger'}
        busy={bulkBusy}
        onCancel={() => setBulkModal(null)}
        onConfirm={applyBulk}
      >
        {bulkModal && (
          <>
            <div className="ap-bulk-stats">
              <div className="ap-bulk-stat"><b>{bulkModal.list.length}</b><span>Selected</span></div>
              <div className="ap-bulk-stat hl"><b>{bulkModal.affected.length}</b><span>Will change</span></div>
              <div className="ap-bulk-stat"><b>{bulkModal.list.length - bulkModal.affected.length}</b><span>Skipped</span></div>
            </div>
            <p>
              {`${bulkModal.affected.length} of ${bulkModal.list.length} selected airport${bulkModal.list.length > 1 ? 's' : ''} will be set to ${LABEL[bulkModal.target]}.`}
              {bulkModal.list.length > bulkModal.affected.length ? ` ${bulkModal.list.length - bulkModal.affected.length} already ${bulkModal.target === 'active' ? 'active' : 'deactivated'} will be skipped.` : ''}
            </p>
            <div className="ap-bulk-list">
              {bulkModal.affected.map((a) => (
                <span key={a.id} className={`ap-chip ${bulkModal.target === 'active' ? 'on' : 'off'}`}><b>{a.iataCode}</b>{a.name}</span>
              ))}
            </div>
            <div className="ap-note">
              <i className="fa-solid fa-circle-info" />
              <span>
                {bulkModal.target === 'active'
                  ? 'Activated airports become available again for schedules, connecting flights and availability tracking.'
                  : 'Deactivated airports will no longer be offered for new schedules or connecting flights. Existing records are kept and each change is written to the activity log.'}
              </span>
            </div>
          </>
        )}
      </ConfirmModal>

      <AirportActivityLog
        show={showLogs}
        onHide={() => setShowLogs(false)}
        entityType={AIRPORT_ENTITY}
        subtitle="Track all operating airport configuration changes"
        tabs={['added', 'edited', 'deleted', 'export']}
        badges={{ create: 'ADDED', update: 'EDITED', status: 'EDITED', delete: 'DELETED', export: 'EXPORT', view: 'VIEW' }}
        exportFileName="ActivityLog"
      />
    </>
  )
}
