import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { cityPairsApi, referenceApi } from '@/api/endpoints'
import type { CityPair, CityPairFilters } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { exportCsv } from '@/utils/exportCsv'
import { formatNumber } from '@/utils/format'
import { CityPairForm } from './CityPairForm'
import { CITY_PAIR_ENTITY, cityPairHooks, routeText, visibility } from './cityPairMeta'

const PAGE_SIZE = 15
const NO_FILTERS = { origin: '', destination: '', connection: '', market: '' as CityPairFilters['market'], apis: '', levelMin: '', levelMax: '' }
type Editing = { mode: 'add' } | { mode: 'edit'; row: CityPair } | null

export function CityPairsPage() {
  const [f, setF] = useState(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<CityPair | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()
  const apis = useQuery({ queryKey: ['reference', 'apis-profiles'], queryFn: referenceApi.apisProfiles, staleTime: Infinity })

  const query: CityPairFilters = {
    ...f,
    levelMin: f.levelMin === '' ? '' : Number(f.levelMin),
    levelMax: f.levelMax === '' ? '' : Number(f.levelMax),
    page,
    pageSize: PAGE_SIZE,
  }
  const { data, isFetching, error } = cityPairHooks.useList(query)
  const remove = cityPairHooks.useRemove()
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const setFilter = (k: keyof typeof NO_FILTERS, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }
  const hasFilters = Object.values(f).some(Boolean)
  const airportName = (code: string | null) => (code ? airports.byCode.get(code)?.city ?? code : '')

  const handleExport = async () => {
    try {
      const rows = await cityPairsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'city_pairs.csv',
        [
          { header: 'Departure', value: (r: CityPair) => r.origin },
          { header: 'Connection', value: (r) => r.connection ?? '' },
          { header: 'Arrival', value: (r) => r.destination },
          { header: 'Market', value: (r) => r.market },
          { header: 'Level', value: (r) => r.level },
          { header: 'Visibility', value: (r) => visibility(r.level).label },
          { header: 'Distance (km)', value: (r) => r.distanceKm },
          { header: 'Distance (mi)', value: (r) => r.distanceMiles },
          { header: 'MPM', value: (r) => r.mpm ?? '' },
          { header: 'TPM', value: (r) => r.tpm ?? '' },
          { header: 'FFP Miles', value: (r) => r.ffpMiles },
          { header: 'APIS', value: (r) => r.apis },
          { header: 'Message', value: (r) => r.message },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const compact = editing !== null
  const columns: Column<CityPair>[] = [
    {
      key: 'route',
      header: 'Route',
      render: (r) => (
        <span className="route-cell" title={[r.origin, r.connection, r.destination].filter(Boolean).map((c) => `${c}: ${airportName(c)}`).join('\n')}>
          <strong>{r.origin}</strong>
          {r.connection && <><i className="fa-solid fa-arrow-right" /><span className="route-via">{r.connection}</span></>}
          <i className="fa-solid fa-arrow-right" />
          <strong>{r.destination}</strong>
        </span>
      ),
    },
    { key: 'market', header: 'Market', render: (r) => <span className={`market-chip ${r.market === 'Domestic' ? 'dom' : 'intl'}`}>{r.market}</span> },
    {
      key: 'level',
      header: 'Level',
      render: (r) => <span className="level-cell">{r.level}{!compact && <span className={`tier-chip ${visibility(r.level).className}`}>{visibility(r.level).label}</span>}</span>,
    },
    ...(compact
      ? []
      : [
          { key: 'km', header: 'Distance', align: 'right' as const, render: (r: CityPair) => <span title={`${formatNumber(r.distanceMiles)} mi`}>{formatNumber(r.distanceKm)} km</span> },
          { key: 'mpm', header: 'MPM / TPM', align: 'right' as const, render: (r: CityPair) => `${r.mpm ?? '—'} / ${r.tpm ?? '—'}` },
          { key: 'apis', header: 'APIS', render: (r: CityPair) => (r.apis === 'Not Activated' ? <span className="text-muted">Not activated</span> : r.apis.replace(/^APIS /, '')) },
        ]),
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
        icon="fa-solid fa-route"
        title="City Pairs (Route)"
        subtitle="Origin–destination routes with mileage, sales visibility and passenger-data rules."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add City Pair</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <h2 className="panel-title">
          <i className="fa-solid fa-filter" /> Filters
          {hasFilters && <button className="btn btn-link btn-sm ms-auto p-0" onClick={() => { setF(NO_FILTERS); setPage(1) }}>Clear filters</button>}
        </h2>
        <div className="filter-grid cp-filters">
          {([['origin', 'Departure'], ['connection', 'Connection'], ['destination', 'Arrival']] as const).map(([k, l]) => (
            <div className="filter-group" key={k}>
              <label htmlFor={`cpf-${k}`}>{l}</label>
              <SearchableSelect id={`cpf-${k}`} options={[{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]} value={f[k]} onChange={(x) => setFilter(k, x)} placeholder="Any" />
            </div>
          ))}
          <div className="filter-group">
            <label htmlFor="cpf-market">Market</label>
            <select id="cpf-market" className="input-app" value={f.market} onChange={(e) => setFilter('market', e.target.value)}>
              <option value="">All</option>
              <option>Domestic</option>
              <option>International</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="cpf-apis">APIS</label>
            <select id="cpf-apis" className="input-app" value={f.apis} onChange={(e) => setFilter('apis', e.target.value)}>
              <option value="">All</option>
              {(apis.data ?? []).map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="cpf-lmin">Level between</label>
            <div className="d-flex gap-2">
              <input id="cpf-lmin" type="number" className="input-app" placeholder="Min" value={f.levelMin} onChange={(e) => setFilter('levelMin', e.target.value)} />
              <input aria-label="Level max" type="number" className="input-app" placeholder="Max" value={f.levelMax} onChange={(e) => setFilter('levelMax', e.target.value)} />
            </div>
          </div>
        </div>
      </section>

      <SplitLayout ratio="2fr 3fr" panel={editing && <CityPairForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} />}>
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No city pairs match the current filters"
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        />
      </SplitLayout>

      <ConfirmModal
        show={deleting !== null}
        title="Delete City Pair"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${routeText(deleting)} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p className="mb-0">Delete the route <strong>{deleting && routeText(deleting)}</strong>? This cannot be undone.</p>
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="City Pairs" entityType={CITY_PAIR_ENTITY} />
    </>
  )
}
