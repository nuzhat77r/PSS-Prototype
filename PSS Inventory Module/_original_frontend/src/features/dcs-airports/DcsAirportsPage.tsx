import { useState } from 'react'
import { dcsAirportsApi } from '@/api/endpoints'
import type { DcsAirport, DcsAirportFilters } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { DcsAirportForm } from './DcsAirportForm'
import { CONNECTION_LABEL, DCS_ENTITY, dcsHooks, EXTERNAL_DCS_LABEL } from './dcsMeta'
import './dcs-airports.css'

const PAGE_SIZE = 15
const STATUS = { active: 'Active', inactive: 'Deactivated' } as const
type Editing = { mode: 'add' } | { mode: 'edit'; row: DcsAirport } | null

export function DcsAirportsPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<DcsAirportFilters['status']>('')
  const [externalDcs, setExternalDcs] = useState<DcsAirportFilters['externalDcs']>('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<DcsAirport | null>(null)
  const [toggling, setToggling] = useState<DcsAirport | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()

  const debounced = useDebouncedValue(search, 250)
  const query: DcsAirportFilters = { search: debounced, status, externalDcs, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = dcsHooks.useList(query)
  const { data: all } = dcsHooks.useList({ pageSize: 1000 })
  const remove = dcsHooks.useRemove()
  const setStatusMut = dcsHooks.useSetStatus()
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const name = (code: string) => airports.byCode.get(code)?.name ?? code

  const handleExport = async () => {
    try {
      const rows = await dcsAirportsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'dcs_airports.csv',
        [
          { header: 'Airport', value: (r: DcsAirport) => r.airportCode },
          { header: 'Airport Name', value: (r) => name(r.airportCode) },
          { header: 'Status', value: (r) => STATUS[r.status] },
          { header: 'External DCS', value: (r) => EXTERNAL_DCS_LABEL[r.externalDcs] },
          { header: 'Type B 1', value: (r) => r.typeBAddress1 },
          { header: 'Email', value: (r) => r.email },
          { header: 'PNL (min)', value: (r) => r.pnlTimeLimitMin },
          { header: 'ADL (min)', value: (r) => r.adlTimeLimitMin },
          { header: 'Check-in opens', value: (r) => r.startCheckinMin },
          { header: 'Check-in closes', value: (r) => r.endCheckinMin },
          { header: 'Boarding starts', value: (r) => r.startBoardingMin },
          { header: 'Boarding ends', value: (r) => r.endBoardingMin },
          ...(Object.keys(CONNECTION_LABEL) as (keyof typeof CONNECTION_LABEL)[]).map((k) => ({ header: `MCT ${CONNECTION_LABEL[k]}`, value: (r: DcsAirport) => `${r.connectionTimes[k].min}-${r.connectionTimes[k].max}` })),
          { header: 'Bag Tag', value: (r) => r.bagTag },
          { header: 'Send SSR DOCS', value: (r) => (r.sendSsrDoc ? 'Yes' : 'No') },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const compact = editing !== null
  const columns: Column<DcsAirport>[] = [
    { key: 'ap', header: 'Airport', render: (r) => <span><span className="rbd-letter dcs-code">{r.airportCode}</span> {!compact && <span className="ms-2">{name(r.airportCode)}</span>}</span> },
    ...(compact
      ? []
      : [
          { key: 'typeb', header: 'Type B', render: (r: DcsAirport) => <code className="reg">{r.typeBAddress1}</code> },
          { key: 'ci', header: 'Check-in', align: 'center' as const, render: (r: DcsAirport) => <span className="window">{r.startCheckinMin}→{r.endCheckinMin}</span> },
          { key: 'bd', header: 'Boarding', align: 'center' as const, render: (r: DcsAirport) => <span className="window">{r.startBoardingMin}→{r.endBoardingMin}</span> },
          { key: 'term', header: 'Terminals', align: 'center' as const, render: (r: DcsAirport) => (r.departureTerminal || r.arrivalTerminal ? `${r.departureTerminal || '—'} / ${r.arrivalTerminal || '—'}` : '—') },
          { key: 'ext', header: 'External DCS', render: (r: DcsAirport) => EXTERNAL_DCS_LABEL[r.externalDcs] },
          { key: 'ssr', header: 'SSR DOCS', align: 'center' as const, render: (r: DcsAirport) => <span className={`indicator ${r.sendSsrDoc ? 'indicator-yes' : 'indicator-no'}`}>{r.sendSsrDoc ? 'Yes' : 'No'}</span> },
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
        icon="fa-solid fa-terminal"
        title="DCS Airports"
        subtitle="Departure control per airport: messaging, check-in and boarding windows, connection times, baggage."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add DCS Airport</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="dcs-search">Search</label>
            <input id="dcs-search" className="input-app" placeholder="Airport code, name, Type B address or email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group">
            <label htmlFor="dcs-fext">External DCS</label>
            <select id="dcs-fext" className="input-app" value={externalDcs} onChange={(e) => { setExternalDcs(e.target.value as DcsAirportFilters['externalDcs']); setPage(1) }}>
              <option value="">All</option>
              {Object.entries(EXTERNAL_DCS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="dcs-fstatus">Status</label>
            <select id="dcs-fstatus" className="input-app" value={status} onChange={(e) => { setStatus(e.target.value as DcsAirportFilters['status']); setPage(1) }}>
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
        </div>
      </section>

      <SplitLayout
        ratio="1fr 2fr"
        panel={
          editing && (
            <DcsAirportForm
              key={editing.mode === 'edit' ? editing.row.id : 'add'}
              row={editing.mode === 'edit' ? editing.row : undefined}
              takenAirports={(all?.items ?? []).map((r) => r.airportCode)}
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
          emptyMessage="No DCS airports match the current filters"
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
            { onSuccess: (r) => { toast.success(`${r.airportCode} DCS is now ${STATUS[r.status].toLowerCase()}`); setToggling(null) }, onError: (e) => toast.error(e.message) },
          )
        }
      >
        {toggling && (
          <p className="mb-0">
            Change the DCS configuration for <strong>{toggling.airportCode}</strong> to{' '}
            <StatusBadge status={toggling.status === 'active' ? 'inactive' : 'active'} inactiveLabel="Deactivated" />?
          </p>
        )}
      </ConfirmModal>

      <ConfirmModal
        show={deleting !== null}
        title="Delete DCS Configuration"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.airportCode} DCS configuration deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p className="mb-0">Delete the DCS configuration for <strong>{deleting?.airportCode}</strong>? The airport itself stays in Operating Airports.</p>
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="DCS Airports" entityType={DCS_ENTITY} />
    </>
  )
}
