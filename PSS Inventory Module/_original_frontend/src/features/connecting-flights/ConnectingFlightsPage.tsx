import { useMemo, useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { connectingFlightsApi, flightSchedulesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { ConnectingFlight, ConnectingFlightFilters, ConnectingFlightInput, FlightSchedule, Weekday } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { DayPicker, DayStrip } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SidePanel, SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { CONNECTION_LABEL } from '@/features/dcs-airports/dcsMeta'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'
import { daysText, departureText, formatBlock, routeOf } from '@/utils/schedule'
import '../flight-schedules/flight-schedules.css'

const ENTITY = 'connecting-flight'
const hooks = crudHooks<ConnectingFlight, ConnectingFlightInput, ConnectingFlightFilters>(ENTITY, connectingFlightsApi)
const PAGE_SIZE = 15
type Editing = { mode: 'add' } | { mode: 'edit'; row: ConnectingFlight } | null

const route = (c: Pick<ConnectingFlight, 'origin' | 'hub' | 'destination'>) => `${c.origin} → ${c.hub} → ${c.destination}`

/** Active schedules, one option per flight number (a number can have several schedules after a split). */
function useFlightOptions() {
  const q = useQuery({ queryKey: ['flight-schedule', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => flightSchedulesApi.list({ status: 'active', pageSize: 1000 }) })
  return useMemo(() => {
    const byNumber = new Map<string, FlightSchedule[]>()
    for (const s of q.data?.items ?? []) byNumber.set(s.flightNumber, [...(byNumber.get(s.flightNumber) ?? []), s])
    return { byNumber, schedules: q.data?.items ?? [] }
  }, [q.data])
}

export function ConnectingFlightsPage() {
  const [f, setF] = useState({ search: '', origin: '', hub: '', destination: '', published: '' as '' | 'true' | 'false' })
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<ConnectingFlight | null>(null)
  const [history, setHistory] = useState<ConnectingFlight | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()
  const search = useDebouncedValue(f.search, 250)
  const query: ConnectingFlightFilters = { ...f, search, published: f.published === '' ? '' : f.published === 'true', page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = hooks.useList(query)
  const remove = hooks.useRemove()
  const save = hooks.useSave()
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))
  const set = (k: keyof typeof f, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }
  const airportFilter = [{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]

  const togglePublished = (c: ConnectingFlight) =>
    save.mutate(
      { id: c.id, input: { firstFlightNumber: c.firstFlightNumber, secondFlightNumber: c.secondFlightNumber, validFrom: c.validFrom, validTo: c.validTo, operatingDays: c.operatingDays, firstSegmentFarePct: c.firstSegmentFarePct, published: !c.published } },
      { onSuccess: (x) => toast.success(`${x.firstFlightNumber} → ${x.secondFlightNumber} ${x.published ? 'published' : 'unpublished'}`), onError: (e) => toast.error(Object.values(fieldErrors(e) ?? {})[0] ?? e.message) },
    )

  const handleExport = async () => {
    try {
      const rows = await connectingFlightsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'connecting_flights.csv',
        [
          { header: 'First flight', value: (c: ConnectingFlight) => c.firstFlightNumber },
          { header: 'Second flight', value: (c) => c.secondFlightNumber },
          { header: 'Route', value: (c) => `${c.origin}-${c.hub}-${c.destination}` },
          { header: 'Transit (min)', value: (c) => c.transitMinutes },
          { header: 'MCT (min)', value: (c) => c.minConnectionMinutes },
          { header: 'Overnight', value: (c) => (c.overnight ? 'Yes' : 'No') },
          { header: 'Fare split', value: (c) => `${c.firstSegmentFarePct}/${100 - c.firstSegmentFarePct}` },
          { header: 'Days', value: (c) => daysText(c.operatingDays) },
          { header: 'From', value: (c) => c.validFrom },
          { header: 'To', value: (c) => c.validTo },
          { header: 'Connections', value: (c) => c.connectionCount },
          { header: 'Published', value: (c) => (c.published ? 'Yes' : 'No') },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const compact = editing !== null
  const columns: Column<ConnectingFlight>[] = [
    {
      key: 'conn',
      header: 'Connection',
      render: (c) => (
        <div>
          <span className="flight-no">{c.firstFlightNumber}</span> <i className="fa-solid fa-arrow-right mx-1 small text-muted" /> <span className="flight-no">{c.secondFlightNumber}</span>
          <div className="small text-muted">{route(c)}</div>
          <IssuesBadge issues={c.issues} />
        </div>
      ),
    },
    {
      key: 'transit',
      header: 'Transit',
      render: (c) => (
        <div className="small">
          <strong>{formatBlock(c.transitMinutes)}</strong> at {c.hub}{c.overnight && <span className="state-tag modified ms-1">+1 day</span>}
          <div className="text-muted" title={CONNECTION_LABEL[c.connectionKind]}>MCT {c.minConnectionMinutes} min</div>
        </div>
      ),
    },
    ...(compact
      ? []
      : [
          { key: 'fare', header: 'Fare split', align: 'center' as const, render: (c: ConnectingFlight) => <span className="small">{c.firstSegmentFarePct}% / {100 - c.firstSegmentFarePct}%</span> },
          { key: 'days', header: 'Days', align: 'center' as const, render: (c: ConnectingFlight) => <DayStrip days={c.operatingDays} /> },
          { key: 'valid', header: 'Validity', render: (c: ConnectingFlight) => <div className="small"><div>{c.validFrom} → {c.validTo}</div><div className="text-muted">{c.connectionCount} connections</div></div> },
        ]),
    {
      key: 'pub',
      header: 'Published',
      align: 'center',
      render: (c) => (
        <button type="button" className={`flag-toggle ${c.published ? 'on' : 'off'}`} onClick={() => togglePublished(c)} disabled={save.isPending}>
          <i className={`fa-solid ${c.published ? 'fa-circle-check' : 'fa-circle-xmark'}`} /> {c.published ? 'Yes' : 'No'}
        </button>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '90px',
      render: (c) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing({ mode: 'edit', row: c })}><i className="fa-solid fa-pencil" /></button>
          <Dropdown align="end">
            <Dropdown.Toggle as="button" className="action-btn no-caret" aria-label="More actions"><i className="fa-solid fa-ellipsis-vertical" /></Dropdown.Toggle>
            <Dropdown.Menu className="small">
              <Dropdown.Item onClick={() => setHistory(c)}><i className="fa-solid fa-clock-rotate-left me-2" />History</Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item className="text-danger" onClick={() => setDeleting(c)}><i className="fa-solid fa-trash me-2" />Delete</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-link"
        title="Connecting Flights"
        subtitle="Two scheduled flights sold as one journey through a hub, checked against the hub’s minimum connection time."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add Connection</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />
      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group"><label htmlFor="cf-search">Search</label><input id="cf-search" className="input-app" placeholder="Flight number or airport" value={f.search} onChange={(e) => set('search', e.target.value.toUpperCase())} /></div>
          <div className="filter-group"><label htmlFor="cf-org">Origin</label><SearchableSelect id="cf-org" options={airportFilter} value={f.origin} onChange={(v) => set('origin', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="cf-hub">Hub</label><SearchableSelect id="cf-hub" options={airportFilter} value={f.hub} onChange={(v) => set('hub', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="cf-dst">Destination</label><SearchableSelect id="cf-dst" options={airportFilter} value={f.destination} onChange={(v) => set('destination', v)} placeholder="Any" /></div>
          <div className="filter-group">
            <label htmlFor="cf-pub">Published</label>
            <select id="cf-pub" className="input-app" value={f.published} onChange={(e) => set('published', e.target.value)}>
              <option value="">All</option><option value="true">Published</option><option value="false">Unpublished</option>
            </select>
          </div>
        </div>
      </section>

      <SplitLayout ratio="3fr 2fr" panel={editing && <ConnectionForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} />}>
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(c) => c.id}
          loading={isFetching}
          error={error}
          emptyMessage="No connecting flights match the filters"
          isRowSelected={(c) => editing?.mode === 'edit' && editing.row.id === c.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        />
      </SplitLayout>

      <ConfirmModal
        show={deleting !== null}
        title="Delete Connection"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.firstFlightNumber} → ${deleting.secondFlightNumber} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p className="mb-0">Delete the connection <strong>{deleting?.firstFlightNumber} → {deleting?.secondFlightNumber}</strong> ({deleting && route(deleting)})? The flights themselves aren’t affected.</p>
      </ConfirmModal>
      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Connecting Flights" entityType={ENTITY} />
      <ActivityLogModal show={history !== null} onHide={() => setHistory(null)} title={`History ${history?.firstFlightNumber ?? ''} → ${history?.secondFlightNumber ?? ''}`} entityType={ENTITY} entityId={history?.id} />
    </>
  )
}

function ConnectionForm({ row, onClose }: { row?: ConnectingFlight; onClose: () => void }) {
  const [v, setV] = useState<ConnectingFlightInput>(() =>
    row
      ? { firstFlightNumber: row.firstFlightNumber, secondFlightNumber: row.secondFlightNumber, validFrom: row.validFrom, validTo: row.validTo, operatingDays: [...row.operatingDays], firstSegmentFarePct: row.firstSegmentFarePct, published: row.published }
      : { firstFlightNumber: '', secondFlightNumber: '', validFrom: '', validTo: '', operatingDays: [], firstSegmentFarePct: 50, published: false },
  )
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const save = hooks.useSave()
  const toast = useToast()
  const flights = useFlightOptions()
  const debounced = useDebouncedValue(v, 300)
  const ready = !!(debounced.firstFlightNumber && debounced.secondFlightNumber && debounced.validFrom && debounced.validTo && debounced.operatingDays.length)
  const preview = useQuery({ queryKey: ['connecting-flight', 'preview', debounced, row?.id], queryFn: () => connectingFlightsApi.preview({ ...debounced, id: row?.id }), enabled: ready })
  const errors = { ...(ready ? preview.data?.errors ?? {} : {}), ...serverErrors }
  const d = ready ? preview.data?.derived : null

  const first = flights.byNumber.get(v.firstFlightNumber)?.[0]
  const hub = first?.legs[first.legs.length - 1].destination
  const firstOptions = [...flights.byNumber.entries()].map(([fn, ss]) => ({ value: fn, label: fn, hint: routeOf(ss[0].legs).join('-') + ' ' + departureText(ss[0].legs[0]) }))
  const secondOptions = [...flights.byNumber.entries()]
    .filter(([fn, ss]) => fn !== v.firstFlightNumber && (!hub || (ss[0].legs[0].origin === hub && ss[0].legs[ss[0].legs.length - 1].destination !== first?.legs[0].origin)))
    .map(([fn, ss]) => ({ value: fn, label: fn, hint: routeOf(ss[0].legs).join('-') + ' ' + departureText(ss[0].legs[0]) }))

  const set = <K extends keyof ConnectingFlightInput>(k: K, val: ConnectingFlightInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setServerErrors({})
  }
  /** Default validity/days to where both flights' schedules overlap. */
  const suggest = (fn1: string, fn2: string) => {
    const a = flights.byNumber.get(fn1)?.[0]
    const b = flights.byNumber.get(fn2)?.[0]
    if (!a || !b || v.validFrom) return
    const from = a.startDate > b.startDate ? a.startDate : b.startDate
    const to = a.endDate < b.endDate ? a.endDate : b.endDate
    if (from <= to) setV((s) => ({ ...s, validFrom: from, validTo: to, operatingDays: a.operatingDays.filter((x) => b.operatingDays.includes(x)) as Weekday[] }))
  }

  const submit = () =>
    save.mutate(
      { id: row?.id, input: v },
      {
        onSuccess: (c) => {
          toast.success(`${c.firstFlightNumber} → ${c.secondFlightNumber} ${row ? 'updated' : 'created'}: ${c.connectionCount} connections`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setServerErrors(fe)
          else toast.error(e.message)
        },
      },
    )
  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>

  return (
    <SidePanel
      title={row ? `Edit ${row.firstFlightNumber} → ${row.secondFlightNumber}` : 'Add Connecting Flight'}
      subtitle={d ? route(d) : 'Pick the arriving flight, then one departing from its hub'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending || Object.keys(errors).length > 0}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save</button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="cf-first">Segment 1: arriving flight *</label>
        <SearchableSelect id="cf-first" options={firstOptions} value={v.firstFlightNumber} onChange={(x) => { set('firstFlightNumber', x); if (v.secondFlightNumber) suggest(x, v.secondFlightNumber) }} placeholder="Flight number" invalid={!!errors.firstFlightNumber} />
        {err('firstFlightNumber')}
      </div>
      <div className="field">
        <label htmlFor="cf-second">Segment 2: departing flight {hub && <span className="text-muted">(from {hub})</span>} *</label>
        <SearchableSelect id="cf-second" options={secondOptions} value={v.secondFlightNumber} onChange={(x) => { set('secondFlightNumber', x); suggest(v.firstFlightNumber, x) }} placeholder={hub ? `Flights departing ${hub}` : 'Choose segment 1 first'} disabled={!v.firstFlightNumber} invalid={!!errors.secondFlightNumber} />
        {err('secondFlightNumber')}
      </div>

      {!!row?.issues?.length && (
        <div className="alert alert-warning small" role="alert">
          <strong><i className="fa-solid fa-triangle-exclamation me-1" />This connection no longer checks out against current schedules:</strong>
          <ul className="mb-0">{row.issues.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}
      {d && (
        <div className={`conn-preview${errors.secondFlightNumber ? ' bad' : ''}`}>
          <div><span className="text-muted small">Route</span><strong>{route(d)}</strong></div>
          <div><span className="text-muted small">Transit at {d.hub}</span><strong>{formatBlock(d.transitMinutes)}{d.overnight ? ' (+1 day)' : ''}</strong></div>
          <div><span className="text-muted small">{CONNECTION_LABEL[d.connectionKind]} MCT</span><strong>{d.minConnectionMinutes}–{d.maxConnectionMinutes} min</strong></div>
          <div><span className="text-muted small">Connections</span><strong>{d.connectionCount}</strong></div>
        </div>
      )}

      <div className="field-grid">
        <div className="field">
          <label htmlFor="cf-from">Valid from *</label>
          <input id="cf-from" type="date" className={`input-app${errors.validFrom ? ' is-invalid' : ''}`} value={v.validFrom} onChange={(e) => set('validFrom', e.target.value)} />
          {err('validFrom')}
        </div>
        <div className="field">
          <label htmlFor="cf-to">Valid to *</label>
          <input id="cf-to" type="date" min={v.validFrom} className={`input-app${errors.validTo ? ' is-invalid' : ''}`} value={v.validTo} onChange={(e) => set('validTo', e.target.value)} />
          {err('validTo')}
        </div>
      </div>
      <div className="field">
        <div className="field-label">Days (of segment 1) *</div>
        <DayPicker value={v.operatingDays} onChange={(x) => set('operatingDays', x)} invalid={!!errors.operatingDays} />
        {err('operatingDays')}
      </div>
      <div className="field">
        <label htmlFor="cf-fare">Fare split *</label>
        <div className="d-flex align-items-center gap-3">
          <input id="cf-fare" type="range" min="0" max="100" step="5" className="form-range" value={v.firstSegmentFarePct} onChange={(e) => set('firstSegmentFarePct', Number(e.target.value))} aria-valuetext={`${v.firstSegmentFarePct}% segment 1, ${100 - v.firstSegmentFarePct}% segment 2`} />
          <span className="text-nowrap small"><strong>{v.firstSegmentFarePct}%</strong> / <strong>{100 - v.firstSegmentFarePct}%</strong></span>
        </div>
        {errors.firstSegmentFarePct ? err('firstSegmentFarePct') : <div className="field-hint">Share of the through fare credited to each segment. Always adds up to 100%.</div>}
      </div>
      <label className="check-row"><input type="checkbox" checked={v.published} onChange={(e) => set('published', e.target.checked)} /><span>Published<small>Offered as a connection in booking channels</small></span></label>
    </SidePanel>
  )
}

/** Warning badge for connections that no longer match the schedules; expands to the messages. */
function IssuesBadge({ issues }: { issues?: string[] }) {
  if (!issues?.length) return null
  return (
    <details className="conn-issues small mt-1">
      <summary className="state-tag modified ms-0" title={issues.join('\n')}>
        <i className="fa-solid fa-triangle-exclamation me-1" />
        {issues.length} {issues.length === 1 ? 'issue' : 'issues'}
      </summary>
      <ul className="mb-0 ps-3 text-warning-emphasis">{issues.map((m) => <li key={m}>{m}</li>)}</ul>
    </details>
  )
}
