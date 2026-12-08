import { useMemo, useState } from 'react'
import type { CityPair } from '@/api/types'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { Tooltip } from '@/components/Tooltip'
import { AirportActivityLog } from '@/features/operating-airports/AirportActivityLog'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { formatNumber } from '@/utils/format'
import { exportCsv } from '@/utils/exportCsv'
import { CityPairForm } from './CityPairForm'
import { APIS_PROFILES, CITY_PAIR_ENTITY, cityPairHooks, routeText } from './cityPairMeta'
import './city-pairs.css'

const ROWS_PER_PAGE = 20
const NO_FILTERS = { departure: '', arrival: '', connecting: '', apis: '', levelMin: '', levelMax: '', market: '' }
type Editing = { mode: 'add' } | { mode: 'edit'; row: CityPair } | null

const LEVEL_RANGES = [
  { badge: 'lvl-1', range: '1–50', text: <>Posted for sale on the <strong>public website</strong></> },
  { badge: 'lvl-2', range: '51–85', text: <>Posted for sale on <strong>back office &amp; extranet</strong> sites</> },
  { badge: 'lvl-3', range: '86–99', text: <>Posted for sale on the <strong>back office</strong> site only</> },
  { badge: 'lvl-4', range: '100–149', text: <><strong>Not posted</strong> for sale</> },
  { badge: 'lvl-5', range: '150+', text: <><strong>Hidden</strong> from Sales, Pricing &amp; Report Center</> },
]

export function CityPairsPage() {
  const [f, setF] = useState(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<CityPair | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()

  // The prototype filters and pages the whole list in the browser.
  const { data } = cityPairHooks.useList({ pageSize: 1000 })
  const remove = cityPairHooks.useRemove()
  const all = useMemo(() => data?.items ?? [], [data])

  /** "DAC - Dhaka", the prototype's airport text (code - city). */
  const airportText = (code: string | null) => (code ? `${code} - ${airports.byCode.get(code)?.city ?? code}` : '')

  const filtered = useMemo(() => {
    const has = (text: string, q: string) => !q || text.toLowerCase().includes(q.toLowerCase())
    const lo = f.levelMin === '' ? null : parseInt(f.levelMin, 10)
    const hi = f.levelMax === '' ? null : parseInt(f.levelMax, 10)
    return all.filter(
      (r) =>
        has(airportText(r.origin), f.departure.trim()) &&
        has(airportText(r.destination), f.arrival.trim()) &&
        (!f.connecting.trim() || (r.connection !== null && has(airportText(r.connection), f.connecting.trim()))) &&
        (!f.apis || r.apis === f.apis) &&
        (lo === null || Number.isNaN(lo) || r.level >= lo) &&
        (hi === null || Number.isNaN(hi) || r.level <= hi) &&
        (!f.market || r.market === f.market),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, f, airports.byCode])

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * ROWS_PER_PAGE, current * ROWS_PER_PAGE)

  const setFilter = (k: keyof typeof NO_FILTERS, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }

  const handleExport = () =>
    exportCsv(
      'city_pairs.csv',
      [
        { header: 'Departure Airport', value: (r: CityPair) => airportText(r.origin) },
        { header: 'Connecting Airport', value: (r) => airportText(r.connection) },
        { header: 'Arrival Airport', value: (r) => airportText(r.destination) },
        { header: 'APIS Activated', value: (r) => r.apis },
        { header: 'Level', value: (r) => r.level },
        { header: 'Distance (Km)', value: (r) => r.distanceKm },
        { header: 'Distance (Miles)', value: (r) => r.distanceMiles },
        { header: 'MPM', value: (r) => r.mpm ?? '' },
        { header: 'TPM', value: (r) => r.tpm ?? '' },
        { header: 'Market', value: (r) => r.market },
        { header: 'FFP Miles', value: (r) => r.ffpMiles },
      ],
      filtered,
    )

  const cell = (code: string | null) => {
    // The prototype prints "-  - Not specified" for an empty airport.
    const text = airportText(code)
    if (!text) return <span className="cp-airport text-muted">Not specified</span>
    const [c, ...rest] = text.split(' - ')
    return (
      <span className="cp-airport">
        <strong>{c}</strong> - {rest.join(' - ')}
      </span>
    )
  }

  const compact = editing !== null
  const levelTip = (
    <div className="cp-level-tip">
      <div className="cp-level-tip-title"><i className="fa-solid fa-layer-group" /> Sales Visibility by Level</div>
      {LEVEL_RANGES.map((l) => (
        <div className="cp-level-row" key={l.badge}>
          <span className={`cp-level-badge ${l.badge}`}>{l.range}</span>
          <span>{l.text}</span>
        </div>
      ))}
    </div>
  )

  const columns: Column<CityPair>[] = [
    { key: 'dep', header: 'Departure Airport', render: (r) => cell(r.origin) },
    { key: 'con', header: 'Connecting Airport', render: (r) => cell(r.connection) },
    { key: 'arr', header: 'Arrival Airport', render: (r) => cell(r.destination) },
    ...(compact ? [] : [{ key: 'apis', header: 'APIS Activated', render: (r: CityPair) => r.apis || 'Not Activated' }]),
    {
      key: 'level',
      header: (
        <span className="cp-level-head">
          Level
          <Tooltip content={levelTip} placement="bottom" maxWidth={380}>
            <span className="cp-info-icon" tabIndex={0} aria-label="Level range information"><i className="fa-solid fa-circle-info" /></span>
          </Tooltip>
        </span>
      ),
      render: (r) => r.level,
    },
    ...(compact
      ? []
      : [
          { key: 'km', header: 'Distance (Km)', align: 'right' as const, render: (r: CityPair) => formatNumber(r.distanceKm) },
          { key: 'mi', header: 'Distance (Miles)', align: 'right' as const, render: (r: CityPair) => formatNumber(r.distanceMiles) },
          { key: 'mpm', header: 'MPM', align: 'right' as const, render: (r: CityPair) => r.mpm ?? '—' },
          { key: 'tpm', header: 'TPM', align: 'right' as const, render: (r: CityPair) => r.tpm ?? '—' },
        ]),
    { key: 'market', header: 'Market', render: (r) => <span className={`market-chip ${r.market === 'Domestic' ? 'dom' : 'intl'}`}>{r.market}</span> },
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

  const hasFilters = Object.values(f).some(Boolean)

  return (
    <>
      <PageHeader
        icon="fa-solid fa-route"
        title="City Pairs"
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> New City Pair</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export Data</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <h2 className="panel-title">
          <i className="fa-solid fa-filter" /> Search &amp; Filter
          {hasFilters && <button className="btn btn-link btn-sm ms-auto p-0" onClick={() => { setF(NO_FILTERS); setPage(1) }}>Clear Filters</button>}
        </h2>
        <div className="filter-grid cp-filters">
          <div className="filter-group">
            <label htmlFor="cpf-departure">Departure Airport</label>
            <input id="cpf-departure" className="input-app" placeholder="Search departure" value={f.departure} onChange={(e) => setFilter('departure', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="cpf-arrival">Arrival Airport</label>
            <input id="cpf-arrival" className="input-app" placeholder="Search arrival" value={f.arrival} onChange={(e) => setFilter('arrival', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="cpf-connecting">Connecting Airport</label>
            <input id="cpf-connecting" className="input-app" placeholder="Search connecting" value={f.connecting} onChange={(e) => setFilter('connecting', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="cpf-apis">APIS Filter</label>
            <select id="cpf-apis" className="input-app" value={f.apis} onChange={(e) => setFilter('apis', e.target.value)}>
              <option value="">Nothing selected</option>
              {APIS_PROFILES.map((a) => <option key={a} value={a}>{a}</option>)}
              <option value="Not Activated">Not Activated</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="cpf-lmin">Level between</label>
            <div className="d-flex gap-2 align-items-center">
              <input id="cpf-lmin" type="number" className="input-app" placeholder="Min" min={1} max={999} value={f.levelMin} onChange={(e) => setFilter('levelMin', e.target.value)} />
              <span className="text-muted">and</span>
              <input aria-label="Level max" type="number" className="input-app" placeholder="Max" min={1} max={999} value={f.levelMax} onChange={(e) => setFilter('levelMax', e.target.value)} />
            </div>
          </div>
          <div className="filter-group">
            <label htmlFor="cpf-market">Market</label>
            <select id="cpf-market" className="input-app" value={f.market} onChange={(e) => setFilter('market', e.target.value)}>
              <option value="">Nothing Selected</option>
              <option value="Domestic">Domestic</option>
              <option value="International">International</option>
            </select>
          </div>
        </div>
        <div className="cp-filter-actions">
          <button className="btn-app btn-app-outline" onClick={() => { setF(NO_FILTERS); setPage(1) }}>Clear Filters</button>
          <button className="btn-app btn-app-primary" onClick={() => setPage(1)}>Apply Filters</button>
        </div>
      </section>

      <SplitLayout ratio="3fr 2fr" panel={editing && <CityPairForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} />}>
        <div className="cp-table" style={{ minWidth: 0 }}>
        <DataTable
          columns={columns}
          rows={data ? pageRows : undefined}
          rowKey={(r) => r.id}
          emptyMessage="No city pairs match the current filters"
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          footer={<Pagination page={current} pageSize={ROWS_PER_PAGE} total={filtered.length} onPageChange={setPage} />}
        />
        </div>
      </SplitLayout>

      <ConfirmModal
        show={deleting !== null}
        title="Confirm Delete"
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
        <p>Are you sure you want to delete this city pair? This action cannot be undone.</p>
        <p className="mb-0"><strong>City Pair:</strong> <span>{deleting && routeText(deleting)}</span></p>
      </ConfirmModal>

      <AirportActivityLog
        show={showLogs}
        onHide={() => setShowLogs(false)}
        entityType={CITY_PAIR_ENTITY}
        title="Activity Logs"
        subtitle="Track all city pair changes"
        tabs={['added', 'edited', 'deleted']}
        badges={{ create: 'CREATE', update: 'UPDATE', status: 'UPDATE', delete: 'DELETE' }}
        limit={10}
        maxWidth={760}
        exportFileName="city-pairs-activity-logs"
      />
    </>
  )
}
