import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { airportsApi } from '@/api/endpoints'
import type { ActiveStatus, OperatingAirport, OperatingAirportFilters } from '@/api/types'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { AirportActivityLog } from './AirportActivityLog'
import { AirportDetails } from './AirportDetailPanel'
import { airportKeys, useAirport, useAirports, useRecordActivity, useSetAirportStatus } from './queries'
import { UaPagination } from './UaPagination'
import './operating-airports.css'

const PAGE_SIZE = 15
export const AIRPORT_ENTITY = 'operating-airport'
const LABEL: Record<ActiveStatus, string> = { active: 'Active', inactive: 'Deactivated' }
const badgeClass = (s: ActiveStatus) => `status-badge ${s === 'active' ? 'status-active' : 'status-deactivated'}`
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
  const { data } = useAirports(query)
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
    toast.success(`${changed} airport${changed !== 1 ? 's' : ''} ${target === 'active' ? 'activated' : 'deactivated'}`)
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

  const header = (
    <div className="table-header">
      <h2 className="table-title">Airport Lists</h2>
      <div className="search-filter-container">
        <div className="search-box">
          <input type="text" placeholder="Search by IATA code, airport..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          <i className="fas fa-search search-icon" />
        </div>
        <div className="status-filter">
          <label htmlFor="oa-status">Status:</label>
          <select id="oa-status" className="status-select" value={status} onChange={(e) => { setStatus(e.target.value as OperatingAirportFilters['status']); setPage(1) }}>
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
        </div>
        <button className="btn-activity-log" onClick={openLogs}>
          <i className="fas fa-history" />
          Activity Log
        </button>
        <button className="btn-export-data" onClick={handleExport}>
          <i className="fas fa-download" />
          Export Data
        </button>
      </div>
    </div>
  )

  const table = (
    <>
      {header}
      <div className="table-responsive">
        <table className="airport-table">
          <thead>
            <tr>
              <th className="col-check">
                <input
                  type="checkbox"
                  className="ap-check ap-check-all"
                  title="Select all airports on this page"
                  aria-label="Select all airports on this page"
                  checked={rows.length > 0 && checkedOnPage === rows.length}
                  ref={(el) => { if (el) el.indeterminate = checkedOnPage > 0 && checkedOnPage < rows.length }}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
              </th>
              <th>Airport Name</th>
              <th>IATA Code</th>
              <th>Status</th>
              <th>View Details</th>
              <th className="col-action">
                <div className="act-head">
                  <span>Action</span>
                  <span className="act-count" style={{ display: selected.size ? '' : 'none' }}>{selected.size}</span>
                  <button type="button" className="ap-bulk on" disabled={selected.size === 0} title="Activate the selected airports" onClick={() => openBulk('active')}><i className="fas fa-circle-check" /></button>
                  <button type="button" className="ap-bulk off" disabled={selected.size === 0} title="Deactivate the selected airports" onClick={() => openBulk('inactive')}><i className="fas fa-ban" /></button>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} className={selected.has(a.id) ? 'ap-selected' : undefined}>
                <td className="col-check"><input type="checkbox" className="ap-check" checked={selected.has(a.id)} aria-label={`Select ${a.iataCode}`} onChange={(e) => toggleOne(a, e.target.checked)} /></td>
                <td>{a.name}</td>
                <td>{iataText(a)}</td>
                <td><span className={badgeClass(a.status)}>{LABEL[a.status]}</span></td>
                <td>
                  <div className="action-buttons">
                    <button className="table-btn view" onClick={() => openDetails(a)}>
                      <i className="fas fa-eye" /> View
                    </button>
                  </div>
                </td>
                <td className="col-action">
                  <button type="button" className={`ap-act ${a.status === 'active' ? 'off' : 'on'}`} title={`${a.status === 'active' ? 'Deactivate' : 'Activate'} this airport`} onClick={() => openStatus(a)}>
                    <i className={`fas ${a.status === 'active' ? 'fa-ban' : 'fa-circle-check'}`} /> {a.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
            {data && rows.length === 0 && (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>No airports match the current filters</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <UaPagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
    </>
  )

  return (
    <div className="ua-oa">
      {!split ? (
        <div className="full-table-container">{table}</div>
      ) : (
        <div className="split-container active">
          <div className="split-table-container">{table}</div>
          <div className="split-details-container">
            <div className="details-header">
              <div>
                <h2 className="details-title">Airport Configuration Details</h2>
                <p className="details-subtitle">{detail.data ? `Detailed information about ${detail.data.name}` : 'Detailed information about the selected airport'}</p>
              </div>
              <button className="close-details-btn" onClick={() => open(null)}>
                <i className="fas fa-times" />
              </button>
            </div>
            <div className="details-content">{detail.data ? <AirportDetails airport={detail.data} /> : detail.error ? <p style={{ color: '#b91c1c' }}>{detail.error.message}</p> : <div className="skeleton" style={{ height: 320 }} />}</div>
          </div>
        </div>
      )}

      {/* Status Change Modal */}
      <Overlay active={statusModal !== null} onClose={() => setStatusModal(null)}>
        {statusModal && (
          <div className="modal-content sm-modal" data-tone={statusModal.next === 'active' ? 'on' : 'off'}>
            <button className="modal-close sm-close" onClick={() => setStatusModal(null)} aria-label="Close"><i className="fas fa-times" /></button>
            <div className="sm-hero">
              <div className="sm-hero-icon"><i className={`fas ${statusModal.next === 'active' ? 'fa-circle-check' : 'fa-ban'}`} /></div>
              <div>
                <div className="sm-eyebrow">Airport status change</div>
                <h3 className="sm-title">{statusModal.next === 'active' ? 'Activate airport' : 'Deactivate airport'}</h3>
              </div>
            </div>
            <div className="sm-body">
              <div className="sm-airport">
                <div className="sm-code">{statusModal.airport.iataCode}</div>
                <div className="sm-airport-info">
                  <div className="sm-airport-name">{statusModal.airport.name}</div>
                  <div className="sm-airport-meta"><i className="fas fa-location-dot" /> <span>{[statusModal.airport.city, statusModal.airport.country].filter(Boolean).join(', ') || '—'}</span></div>
                </div>
              </div>
              <p className="modal-message sm-message">Please confirm you want to {statusModal.next === 'active' ? 'activate' : 'deactivate'} this airport. This takes effect immediately.</p>
              <div className="sm-flow">
                <div className="sm-flow-item">
                  <div className="sm-flow-label">Current status</div>
                  <span className={badgeClass(statusModal.airport.status)} style={{ cursor: 'default' }}>{LABEL[statusModal.airport.status]}</span>
                </div>
                <div className="sm-flow-arrow"><i className="fas fa-arrow-right" /></div>
                <div className="sm-flow-item">
                  <div className="sm-flow-label">New status</div>
                  <span className={badgeClass(statusModal.next)} style={{ cursor: 'default' }}>{LABEL[statusModal.next]}</span>
                </div>
              </div>
              <div className="sm-note">
                <i className="fas fa-circle-info" />
                <span>
                  {statusModal.next === 'active'
                    ? 'The airport becomes available again for flight schedules, connecting flights and availability tracking.'
                    : 'The airport will no longer be offered for new schedules or connecting flights. Existing records are kept and the change can be reverted at any time.'}
                </span>
              </div>
              <div className="sm-foot">
                <i className="far fa-clock" /> <span>{new Date().toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span> &nbsp;&bull;&nbsp; <i className="far fa-file-lines" /> <span>Recorded in the activity log</span>
              </div>
            </div>
            <div className="modal-actions sm-actions">
              <button className="btn-modal btn-modal-cancel" onClick={() => setStatusModal(null)} disabled={setAirportStatus.isPending}>Cancel</button>
              <button className="btn-modal btn-modal-confirm" onClick={confirmStatus} disabled={setAirportStatus.isPending}>
                <i className={`fas ${setAirportStatus.isPending ? 'fa-spinner fa-spin' : 'fa-check'}`} /> <span>{statusModal.next === 'active' ? 'Activate Airport' : 'Deactivate Airport'}</span>
              </button>
            </div>
          </div>
        )}
      </Overlay>

      {/* Bulk Status Modal */}
      <Overlay active={bulkModal !== null} onClose={() => !bulkBusy && setBulkModal(null)}>
        {bulkModal && (
          <div className="modal-content sm-modal" data-tone={bulkModal.target === 'active' ? 'on' : 'off'}>
            <button className="modal-close sm-close" onClick={() => setBulkModal(null)} aria-label="Close"><i className="fas fa-times" /></button>
            <div className="sm-hero">
              <div className="sm-hero-icon"><i className={`fas ${bulkModal.target === 'active' ? 'fa-circle-check' : 'fa-ban'}`} /></div>
              <div>
                <div className="sm-eyebrow">Bulk status change</div>
                <h3 className="sm-title">{`${bulkModal.target === 'active' ? 'Activate' : 'Deactivate'} ${bulkModal.affected.length} airport${bulkModal.affected.length > 1 ? 's' : ''}`}</h3>
              </div>
            </div>
            <div className="sm-body">
              <div className="bulk-stats">
                <div className="bulk-stat"><b>{bulkModal.list.length}</b><span>Selected</span></div>
                <div className="bulk-stat hl"><b>{bulkModal.affected.length}</b><span>Will change</span></div>
                <div className="bulk-stat"><b>{bulkModal.list.length - bulkModal.affected.length}</b><span>Skipped</span></div>
              </div>
              <p className="modal-message sm-message">
                {`${bulkModal.affected.length} of ${bulkModal.list.length} selected airport${bulkModal.list.length > 1 ? 's' : ''} will be set to ${LABEL[bulkModal.target]}.`}
                {bulkModal.list.length > bulkModal.affected.length ? ` ${bulkModal.list.length - bulkModal.affected.length} already ${bulkModal.target === 'active' ? 'active' : 'deactivated'} will be skipped.` : ''}
              </p>
              <div className="bulk-list">
                {bulkModal.affected.map((a) => (
                  <span key={a.id} className={`bulk-chip ${bulkModal.target === 'active' ? 'on' : 'off'}`}><b>{a.iataCode}</b>{a.name}</span>
                ))}
              </div>
              <div className="sm-note">
                <i className="fas fa-circle-info" />
                <span>
                  {bulkModal.target === 'active'
                    ? 'Activated airports become available again for schedules, connecting flights and availability tracking.'
                    : 'Deactivated airports will no longer be offered for new schedules or connecting flights. Existing records are kept and each change is written to the activity log.'}
                </span>
              </div>
            </div>
            <div className="modal-actions sm-actions">
              <button className="btn-modal btn-modal-cancel" onClick={() => setBulkModal(null)} disabled={bulkBusy}>Cancel</button>
              <button className="btn-modal btn-modal-confirm" onClick={applyBulk} disabled={bulkBusy}>
                <i className={`fas ${bulkBusy ? 'fa-spinner fa-spin' : 'fa-check'}`} /> {`${bulkModal.target === 'active' ? 'Activate' : 'Deactivate'} ${bulkModal.affected.length} airport${bulkModal.affected.length > 1 ? 's' : ''}`}
              </button>
            </div>
          </div>
        )}
      </Overlay>

      <AirportActivityLog
        show={showLogs}
        onHide={() => setShowLogs(false)}
        entityType={AIRPORT_ENTITY}
        subtitle="Track all operating airport configuration changes"
        tabs={['added', 'edited', 'deleted', 'export']}
        badges={{ create: 'ADDED', update: 'EDITED', status: 'EDITED', delete: 'DELETED', export: 'EXPORT', view: 'VIEW' }}
        exportFileName="ActivityLog"
      />
    </div>
  )
}

/** The prototype's .modal-overlay (centred card on a dimmed backdrop). */
function Overlay({ active, onClose, children }: { active: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <div className={`modal-overlay${active ? ' active' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      {children}
    </div>
  )
}
