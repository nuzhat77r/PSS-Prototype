import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { airportsApi } from '@/api/endpoints'
import type { OperatingAirport, OperatingAirportFilters } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { AirportDetailPanel, formatGmtOffset } from './AirportDetailPanel'
import { useAirport, useAirports, useSetAirportStatus } from './queries'
import './operating-airports.css'

const PAGE_SIZE = 15
const STATUS_LABEL = { active: 'Active', inactive: 'Deactivated' } as const

export function OperatingAirportsPage() {
  // The open airport lives in the URL (?airport=11) so a detail view can be linked to directly.
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('airport') ? Number(params.get('airport')) : null
  const select = (id: number | null) =>
    setParams((p) => {
      if (id === null) p.delete('airport')
      else p.set('airport', String(id))
      return p
    })

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<OperatingAirportFilters['status']>('')
  const [page, setPage] = useState(1)
  const [confirming, setConfirming] = useState<OperatingAirport | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()

  const debouncedSearch = useDebouncedValue(search, 250)
  const query: OperatingAirportFilters = { search: debouncedSearch, status, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = useAirports(query)
  const detail = useAirport(selectedId)
  const setAirportStatus = useSetAirportStatus()

  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const split = selectedId !== null

  const handleExport = async () => {
    try {
      const all = await airportsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'operating_airports.csv',
        [
          { header: 'Airport Name', value: (a: OperatingAirport) => a.name },
          { header: 'IATA', value: (a) => a.iataCode },
          { header: 'ICAO', value: (a) => a.icaoCode ?? '' },
          { header: 'City', value: (a) => a.city },
          { header: 'Country', value: (a) => a.country },
          { header: 'Country Code', value: (a) => a.countryCode },
          { header: 'Currency', value: (a) => a.currency },
          { header: 'Category', value: (a) => a.category },
          { header: 'GMT Offset', value: (a) => formatGmtOffset(a.gmtOffsetHours) },
          { header: 'Summer Time (hr)', value: (a) => a.summerTimeHours },
          { header: 'Summer Start', value: (a) => a.summerStart ?? '' },
          { header: 'Summer End', value: (a) => a.summerEnd ?? '' },
          { header: 'Status', value: (a) => STATUS_LABEL[a.status] },
        ],
        all.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const statusCell = (a: OperatingAirport) => (
    <span onClick={(e) => e.stopPropagation()}>
      <StatusBadge status={a.status} inactiveLabel="Deactivated" onClick={() => setConfirming(a)} />
    </span>
  )

  const columns: Column<OperatingAirport>[] = split
    ? [
        { key: 'name', header: 'Airport Name', render: (a) => <strong>{a.name}</strong> },
        { key: 'iata', header: 'IATA', align: 'center', render: (a) => a.iataCode },
        { key: 'status', header: 'Status', align: 'center', render: statusCell },
      ]
    : [
        { key: 'name', header: 'Airport Name', render: (a) => <strong>{a.name}</strong> },
        { key: 'iata', header: 'IATA', align: 'center', render: (a) => a.iataCode },
        { key: 'icao', header: 'ICAO', align: 'center', render: (a) => a.icaoCode ?? '—' },
        { key: 'city', header: 'City', render: (a) => a.city },
        { key: 'country', header: 'Country', render: (a) => `${a.country} (${a.countryCode})` },
        { key: 'category', header: 'Category', render: (a) => a.category },
        { key: 'tz', header: 'GMT', align: 'center', render: (a) => formatGmtOffset(a.gmtOffsetHours) },
        { key: 'status', header: 'Status', align: 'center', render: statusCell },
        {
          key: 'actions',
          header: 'Actions',
          align: 'center',
          width: '90px',
          render: (a) => (
            <div className="action-cell">
              <button className="action-btn action-btn-view" title="View details" onClick={(e) => { e.stopPropagation(); select(a.id) }}>
                <i className="fa-solid fa-eye" />
              </button>
            </div>
          ),
        },
      ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-building"
        title="Operating Airports"
        actions={
          <>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}>
              <i className="fa-solid fa-clock-rotate-left" /> Activity Logs
            </button>
            <button className="btn-app btn-app-outline" onClick={handleExport}>
              <i className="fa-solid fa-download" /> Export
            </button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="airport-filters">
          <div className="filter-group">
            <label htmlFor="ap-search">Search</label>
            <input
              id="ap-search"
              className="input-app"
              placeholder="Airport name, IATA/ICAO code or city"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            />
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
          onRowClick={(a) => select(a.id)}
          isRowSelected={(a) => a.id === selectedId}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        />
        {split &&
          (detail.error ? (
            <aside className="panel airport-detail">
              <div className="state-box error">
                <i className="fa-solid fa-triangle-exclamation" />
                {detail.error.message}
                <div className="mt-2">
                  <button className="btn-app btn-app-outline" onClick={() => select(null)}>Close</button>
                </div>
              </div>
            </aside>
          ) : (
            <AirportDetailPanel airport={detail.data} loading={detail.isLoading} onClose={() => select(null)} onToggleStatus={setConfirming} />
          ))}
      </div>

      <ConfirmModal
        show={confirming !== null}
        title="Confirm Status Change"
        confirmLabel="Update Status"
        busy={setAirportStatus.isPending}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (!confirming) return
          const next = confirming.status === 'active' ? 'inactive' : 'active'
          setAirportStatus.mutate(
            { id: confirming.id, status: next },
            {
              onSuccess: (a) => {
                toast.success(`${a.name} is now ${STATUS_LABEL[a.status].toLowerCase()}`)
                setConfirming(null)
              },
              onError: (e) => toast.error(e.message),
            },
          )
        }}
      >
        {confirming && (
          <>
            <p>
              Change the status of <strong>{confirming.name} ({confirming.iataCode})</strong>?
            </p>
            <p className="mb-0">
              <StatusBadge status={confirming.status} inactiveLabel="Deactivated" />
              <i className="fa-solid fa-arrow-right mx-2" />
              <StatusBadge status={confirming.status === 'active' ? 'inactive' : 'active'} inactiveLabel="Deactivated" />
            </p>
          </>
        )}
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Operating Airports" entityType="operating-airport" />
    </>
  )
}
