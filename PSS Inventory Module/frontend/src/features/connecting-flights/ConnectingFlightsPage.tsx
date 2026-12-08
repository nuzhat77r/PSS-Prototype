import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi, connectingFlightsApi, flightSchedulesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { ConnectingFlight, ConnectingFlightFilters, ConnectingFlightInput, OperatingAirport, Weekday } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { DayPicker, DayStrip } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SidePanel, SplitLayout } from '@/components/SidePanel'
import { Tooltip } from '@/components/Tooltip'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'
import { daysText } from '@/utils/schedule'
import '../flight-schedules/flight-schedules.css'
import './connecting-flights.css'

const ENTITY = 'connecting-flight'
const hooks = crudHooks<ConnectingFlight, ConnectingFlightInput, ConnectingFlightFilters>(ENTITY, connectingFlightsApi)
const PAGE_SIZE = 15
const DEFAULTS = { minConn: '30', maxConn: '120', genMin: '10', genMax: '300' }
const COLORS = ['#4a90d9', '#3fb27a']

const flightLabel = (n: string) => (n.length > 2 ? `${n.slice(0, 2)} ${n.slice(2)}` : n)
const pct2 = (n: number) => `${String(n).padStart(2, '0')}%`
const dmy = (iso: string) => iso.split('-').reverse().join('/')
const hhmm = (min: number) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** `N 23° 50' 34"` -> decimal degrees. */
function dms(v: string | null | undefined) {
  const m = /([NSEW])\s*(\d+)\D+(\d+)?\D*(\d+(?:\.\d+)?)?/.exec(v ?? '')
  if (!m) return NaN
  const deg = Number(m[2]) + Number(m[3] ?? 0) / 60 + Number(m[4] ?? 0) / 3600
  return m[1] === 'S' || m[1] === 'W' ? -deg : deg
}
function distanceKm(a?: OperatingAirport, b?: OperatingAirport) {
  const la = dms(a?.latitude), lo = dms(a?.longitude), lb = dms(b?.latitude), lp = dms(b?.longitude)
  if ([la, lo, lb, lp].some(Number.isNaN)) return 400
  const rad = (x: number) => (x * Math.PI) / 180
  const h = Math.sin(rad(lb - la) / 2) ** 2 + Math.cos(rad(la)) * Math.cos(rad(lb)) * Math.sin(rad(lp - lo) / 2) ** 2
  return Math.max(1, Math.round(2 * 6371 * Math.asin(Math.sqrt(h))))
}
/** Whole-number shares proportional to distance that always add up to exactly 100. */
function fareShares(km: number[]) {
  const total = km.reduce((a, b) => a + b, 0) || 1
  const raw = km.map((k) => (k / total) * 100)
  const out = raw.map(Math.floor)
  let left = 100 - out.reduce((a, b) => a + b, 0)
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left-- } })
  return out
}

type Range = { from: string; to: string }
function namedRange(filter: string): Range | null {
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const n = new Date()
  const t = new Date(n.getFullYear(), n.getMonth(), n.getDate())
  const add = (d: Date, x: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + x)
  switch (filter) {
    case 'today': return { from: iso(t), to: iso(t) }
    case 'yesterday': return { from: iso(add(t, -1)), to: iso(add(t, -1)) }
    case 'last7days': return { from: iso(add(t, -6)), to: iso(t) }
    case 'thisMonth': return { from: iso(new Date(t.getFullYear(), t.getMonth(), 1)), to: iso(new Date(t.getFullYear(), t.getMonth() + 1, 0)) }
    case 'lastMonth': return { from: iso(new Date(t.getFullYear(), t.getMonth() - 1, 1)), to: iso(new Date(t.getFullYear(), t.getMonth(), 0)) }
    case 'thisYear': return { from: `${t.getFullYear()}-01-01`, to: `${t.getFullYear()}-12-31` }
    case 'lastYear': return { from: `${t.getFullYear() - 1}-01-01`, to: `${t.getFullYear() - 1}-12-31` }
    default: return null
  }
}

const NO_FILTER = { dep: '', arr: '', from: '', to: '', airline: '', flightNo: '', transit: '', days: [] as Weekday[], status: 'all' as 'all' | 'pub' | 'non', mode: 'all' as 'all' | 'manual' | 'auto', minConn: DEFAULTS.minConn, maxConn: DEFAULTS.maxConn, genMin: DEFAULTS.genMin, genMax: DEFAULTS.genMax, q: '' }
type Editing = { mode: 'add' } | { mode: 'edit'; row: ConnectingFlight } | null

const segsOf = (c: ConnectingFlight) =>
  c.segments?.length
    ? c.segments
    : [
        { flightNumber: c.firstFlightNumber, origin: c.origin, destination: c.hub, departureTime: '', arrivalTime: '', arrivalDayOffset: 0 },
        { flightNumber: c.secondFlightNumber, origin: c.hub, destination: c.destination, departureTime: '', arrivalTime: '', arrivalDayOffset: 0 },
      ]
const routeText = (c: ConnectingFlight) => segsOf(c).map((s) => `${s.origin} - ${s.destination}`).join(' → ')

export function ConnectingFlightsPage() {
  const [cf, setCf] = useState(NO_FILTER)
  const [bar, setBar] = useState({ date: '', dFrom: '', dTo: '', showPublished: true })
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<ConnectingFlight | null>(null)
  const [history, setHistory] = useState<ConnectingFlight | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()
  const remove = hooks.useRemove()
  const save = hooks.useSave()

  const q = useDebouncedValue(cf.q.trim(), 250)
  const range: Range | null = bar.date === 'custom' ? { from: bar.dFrom, to: bar.dTo } : bar.date ? namedRange(bar.date) : null
  const from = [cf.from, range?.from].filter(Boolean).sort().pop() ?? ''
  const to = [cf.to, range?.to].filter(Boolean).sort()[0] ?? ''
  const num = (s: string) => (s.trim() === '' ? '' : Number(s))
  const changed = (a: string, b: string, da: string, db: string) => a !== da || b !== db
  const query: ConnectingFlightFilters = {
    search: q,
    departure: cf.dep, arrival: cf.arr, transit: cf.transit,
    from, to,
    airline: cf.airline, flightNo: cf.flightNo,
    days: cf.days.join(','),
    published: cf.status === 'pub' ? true : cf.status === 'non' || !bar.showPublished ? false : '',
    mode: cf.mode === 'all' ? '' : cf.mode,
    ...(changed(cf.minConn, cf.maxConn, DEFAULTS.minConn, DEFAULTS.maxConn) ? { minTransit: num(cf.minConn), maxTransit: num(cf.maxConn) } : {}),
    ...(changed(cf.genMin, cf.genMax, DEFAULTS.genMin, DEFAULTS.genMax) ? { genMin: num(cf.genMin), genMax: num(cf.genMax) } : {}),
    page, pageSize: PAGE_SIZE,
  }
  const { data, isFetching, error } = hooks.useList(query)
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))
  const total = data?.total ?? 0
  const setC = <K extends keyof typeof NO_FILTER>(k: K, v: (typeof NO_FILTER)[K]) => { setCf((s) => ({ ...s, [k]: v })); setPage(1) }
  const bad = (a: string, b: string) => a !== '' && b !== '' && Number(a) > Number(b)
  const airportFilter = [{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]
  const offset = (code: string) => airports.byCode.get(code)?.gmtOffsetHours ?? 6

  const togglePublished = (c: ConnectingFlight) =>
    save.mutate(
      { id: c.id, input: { firstFlightNumber: c.firstFlightNumber, secondFlightNumber: c.secondFlightNumber, validFrom: c.validFrom, validTo: c.validTo, operatingDays: c.operatingDays, firstSegmentFarePct: c.firstSegmentFarePct, published: !c.published, mode: c.mode } },
      { onSuccess: (x) => toast.success(`${x.firstFlightNumber} → ${x.secondFlightNumber} ${x.published ? 'published' : 'unpublished'}`), onError: (e) => toast.error(Object.values(fieldErrors(e) ?? {})[0] ?? e.message) },
    )

  const handleExport = async () => {
    try {
      const all = await connectingFlightsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'connecting_flights.csv',
        [
          { header: 'ID', value: (c: ConnectingFlight) => c.id },
          { header: 'Segment 1', value: (c) => { const s = segsOf(c)[0]; return `${s.flightNumber} ${s.origin} - ${s.destination}` } },
          { header: 'Segment 2', value: (c) => { const s = segsOf(c)[1]; return `${s.flightNumber} ${s.origin} - ${s.destination}` } },
          { header: 'Transit Time', value: (c) => `${c.transitMinutes} mins` },
          { header: 'Fare Assignment', value: (c) => `${c.firstSegmentFarePct}/${100 - c.firstSegmentFarePct}` },
          { header: 'Days of Operation', value: (c) => daysText(c.operatingDays) },
          { header: 'Validity Start', value: (c) => dmy(c.validFrom) },
          { header: 'Validity End', value: (c) => dmy(c.validTo) },
          { header: 'Published', value: (c) => (c.published ? 'Yes' : 'No') },
        ],
        all.items,
      )
      activityLogsApi.record({ entityType: ENTITY, entityLabel: 'Connecting flights', action: 'export', details: `Exported ${all.items.length} connecting flights` }).catch(() => undefined)
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  /** GMT hover tip content for one segment (shown by the anchored Tooltip). */
  const gmtTip = (c: ConnectingFlight, i: number) => {
    const s = c.segments?.[i]
    if (!s) return null
    const [dh, dm] = s.departureTime.split(':').map(Number)
    const [ah, am] = s.arrivalTime.split(':').map(Number)
    const offO = offset(s.origin), offD = offset(s.destination)
    const depG = dh * 60 + dm - Math.round(offO * 60)
    const arrG = ah * 60 + am + s.arrivalDayOffset * 1440 - Math.round(offD * 60)
    const day = (x: number) => Math.floor(x / 1440)
    const offTxt = `GMT${offO >= 0 ? '+' : '−'}${Number.isInteger(offO) ? Math.abs(offO) : Math.abs(offO).toString().replace('.75', ':45').replace('.5', ':30')}`
    const dayTag = (d: number) => (d < 0 ? <em>−1 day</em> : d > 0 ? <em>+1 day</em> : null)
    return (
      <div className="gmt-tip">
        <div className="gt-head"><i className="fa-solid fa-earth-asia" /> Global time <span>GMT</span></div>
        <div className="gt-row"><span className="gt-k"><i className="fa-solid fa-plane-departure" />Departure<b>{s.origin}</b></span><span className="gt-v">{hhmm(depG)}{dayTag(day(depG))}</span></div>
        <div className="gt-row"><span className="gt-k"><i className="fa-solid fa-plane-arrival" />Arrival<b>{s.destination}</b></span><span className="gt-v">{hhmm(arrG)}{dayTag(day(arrG))}</span></div>
        <div className="gt-foot">Local time shown is {offTxt} at {s.origin}</div>
      </div>
    )
  }

  const compact = editing !== null
  const columns: Column<ConnectingFlight>[] = [
    { key: 'id', header: 'ID No', render: (c) => <strong>{c.id}</strong> },
    {
      key: 'flights',
      header: 'Flight Details',
      render: (c) => (
        <div>
          {segsOf(c).map((s, i) => (
            <div className="cf-seg" key={i} title={`SEG ${i + 1}`}>
              <span className="flight-no">{flightLabel(s.flightNumber)}</span>
              <span className="cf-route"><b>{s.origin}</b><i className="fa-solid fa-plane" /><b>{s.destination}</b></span>
            </div>
          ))}
          {!!c.issues?.length && <div className="small text-warning-emphasis" title={c.issues.join('\n')}><i className="fa-solid fa-triangle-exclamation" /> {c.issues.length} issue{c.issues.length === 1 ? '' : 's'}</div>}
        </div>
      ),
    },
    {
      key: 'times',
      header: 'Times of Operation',
      render: (c) => (
        <div>
          {segsOf(c).map((s, i) => (
            s.departureTime ? (
              <Tooltip key={i} content={gmtTip(c, i)} maxWidth={240}>
                <div className="cf-tline" tabIndex={0}>{`${s.departureTime} ${s.arrivalTime}LT${s.arrivalDayOffset ? ` +${s.arrivalDayOffset}` : ''}`}</div>
              </Tooltip>
            ) : <div className="cf-tline" key={i}>—</div>
          ))}
        </div>
      ),
    },
    { key: 'transit', header: 'Transit Time', render: (c) => <span className="state-tag"><i className="fa-solid fa-clock me-1" />{c.transitMinutes} mins</span> },
    ...(compact
      ? []
      : [
          { key: 'fare', header: 'Fare Assignment', align: 'center' as const, render: (c: ConnectingFlight) => <><span className="cf-pct">{pct2(c.firstSegmentFarePct)}</span><span className="cf-pct">{pct2(100 - c.firstSegmentFarePct)}</span></> },
          { key: 'days', header: 'Days of Operation', align: 'center' as const, render: (c: ConnectingFlight) => <DayStrip days={c.operatingDays} /> },
          { key: 'valid', header: 'Validity Dates', render: (c: ConnectingFlight) => <div className="small cf-period"><div><span>From</span><b>{dmy(c.validFrom)}</b></div><div><span>To</span><b>{dmy(c.validTo)}</b></div></div> },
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
      width: '120px',
      render: (c) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing({ mode: 'edit', row: c })}><i className="fa-solid fa-pencil" /></button>
          <button className="action-btn action-btn-view" title="View history" aria-label="View history" onClick={() => setHistory(c)}><i className="fa-solid fa-clock-rotate-left" /></button>
          <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDeleting(c)}><i className="fa-solid fa-trash" /></button>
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
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Generate Connecting Flights</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />
      <section className="panel panel-body search-panel">
        <div className="cf-filters">
          <div className="filter-group"><label htmlFor="cf-search">Search</label><input id="cf-search" className="input-app" placeholder="ID, flight, route, airport, date, status…" value={cf.q} onChange={(e) => setC('q', e.target.value)} /></div>
          <div className="filter-group"><label htmlFor="cf-dep">Departure airport</label><SearchableSelect id="cf-dep" options={airportFilter} value={cf.dep} onChange={(v) => setC('dep', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="cf-arr">Arrival airport</label><SearchableSelect id="cf-arr" options={airportFilter} value={cf.arr} onChange={(v) => setC('arr', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="cf-transit">Transit airport</label><SearchableSelect id="cf-transit" options={airportFilter} value={cf.transit} onChange={(v) => setC('transit', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="cf-from">From (GMT)</label><input id="cf-from" type="date" className="input-app" value={cf.from} max={cf.to || undefined} onChange={(e) => setC('from', e.target.value)} /></div>
          <div className="filter-group"><label htmlFor="cf-to">To (GMT)</label><input id="cf-to" type="date" className="input-app" value={cf.to} min={cf.from || undefined} onChange={(e) => setC('to', e.target.value)} /></div>
          <div className="filter-group">
            <label htmlFor="cf-date">Date</label>
            <select id="cf-date" className="input-app" value={bar.date} onChange={(e) => { setBar({ ...bar, date: e.target.value, dFrom: '', dTo: '' }); setPage(1) }}>
              <option value="">All Dates</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="last7days">Last 7 Days</option><option value="thisMonth">This Month</option><option value="lastMonth">Last Month</option><option value="thisYear">This Year</option><option value="lastYear">Last Year</option><option value="custom">Custom Range…</option>
            </select>
          </div>
          {bar.date === 'custom' && (
            <>
              <div className="filter-group"><label htmlFor="cf-dfrom">Date from</label><input id="cf-dfrom" type="date" className="input-app" value={bar.dFrom} max={bar.dTo || undefined} onChange={(e) => { setBar({ ...bar, dFrom: e.target.value }); setPage(1) }} /></div>
              <div className="filter-group"><label htmlFor="cf-dto">Date to</label><input id="cf-dto" type="date" className="input-app" value={bar.dTo} min={bar.dFrom || undefined} onChange={(e) => { setBar({ ...bar, dTo: e.target.value }); setPage(1) }} /></div>
            </>
          )}
          <div className="cf-break" />
          <div className="filter-group"><label htmlFor="cf-airline">Airline</label><input id="cf-airline" className="input-app" maxLength={3} placeholder="BS" title="Airline designator" value={cf.airline} onChange={(e) => setC('airline', e.target.value.toUpperCase())} /></div>
          <div className="filter-group"><label htmlFor="cf-fno">Flight No.</label><input id="cf-fno" className="input-app" maxLength={5} placeholder="301" title="Flight number" value={cf.flightNo} onChange={(e) => setC('flightNo', e.target.value)} /></div>
          <div className="filter-group">
            <label htmlFor="cf-status">Connecting flights status</label>
            <select id="cf-status" className="input-app" value={cf.status} onChange={(e) => setC('status', e.target.value as typeof cf.status)}><option value="all">All</option><option value="pub">Published</option><option value="non">Non published</option></select>
          </div>
          <div className="filter-group">
            <label htmlFor="cf-mode">Routes generation mode</label>
            <select id="cf-mode" className="input-app" value={cf.mode} onChange={(e) => setC('mode', e.target.value as typeof cf.mode)}><option value="all">All</option><option value="manual">Manual</option><option value="auto">Automatic</option></select>
          </div>
          <div className="filter-group">
            <label>Connection time (mins)</label>
            <div className="cf-range"><input type="number" min={0} className={`input-app${bad(cf.minConn, cf.maxConn) ? ' bad' : ''}`} value={cf.minConn} aria-label="Minimum connection time" onChange={(e) => setC('minConn', e.target.value)} /><span>to</span><input type="number" min={0} className={`input-app${bad(cf.minConn, cf.maxConn) ? ' bad' : ''}`} value={cf.maxConn} aria-label="Maximum connection time" onChange={(e) => setC('maxConn', e.target.value)} /></div>
          </div>
          <div className="filter-group">
            <label>Generation limit (mins)</label>
            <div className="cf-range"><input type="number" min={0} className={`input-app${bad(cf.genMin, cf.genMax) ? ' bad' : ''}`} value={cf.genMin} aria-label="Generation minimum connection time" onChange={(e) => setC('genMin', e.target.value)} /><span>to</span><input type="number" min={0} className={`input-app${bad(cf.genMin, cf.genMax) ? ' bad' : ''}`} value={cf.genMax} aria-label="Generation maximum connection time" onChange={(e) => setC('genMax', e.target.value)} /></div>
          </div>
          <div className="cf-spacer" />
          <div className="filter-group cf-days"><label>Days of operation</label><DayPicker value={cf.days} onChange={(d) => setC('days', d)} label="Days of operation" /></div>
          <label className="check-row cf-pub"><input type="checkbox" checked={bar.showPublished} onChange={(e) => { setBar({ ...bar, showPublished: e.target.checked }); setPage(1) }} /><span>Published</span></label>
          <button className="btn-app btn-app-outline cf-reset" onClick={() => { setCf(NO_FILTER); setBar({ date: '', dFrom: '', dTo: '', showPublished: true }); setPage(1) }}><i className="fa-solid fa-rotate-left" /> Reset</button>
        </div>
      </section>

      <SplitLayout ratio="3fr 2fr" panel={editing && <ConnectionForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} />}>
        <div className="cfl-table" style={{ minWidth: 0 }}>
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(c) => c.id}
          loading={isFetching}
          error={error}
          emptyMessage="No connecting flights match your search. Change the filters or press Reset."
          isRowSelected={(c) => editing?.mode === 'edit' && editing.row.id === c.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />}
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
              toast.success(`${deleting.firstFlightNumber} → ${deleting.secondFlightNumber} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p>Are you sure you want to delete this connecting flight?</p>
        <p className="mb-1"><strong>ID:</strong> {deleting?.id}</p>
        <p><strong>Route:</strong> {deleting && routeText(deleting)}</p>
        <p className="text-danger mb-0"><i className="fa-solid fa-triangle-exclamation" /> This action cannot be undone.</p>
      </ConfirmModal>
      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Connecting Flights" entityType={ENTITY} />
      <ActivityLogModal show={history !== null} onHide={() => setHistory(null)} title={`Change History · ID ${history?.id ?? ''} · ${history ? routeText(history) : ''}`} entityType={ENTITY} entityId={history?.id} />
    </>
  )
}

/** Active schedules, one option per flight number (a number can have several schedules after a split). */
function useFlights() {
  const q = useQuery({ queryKey: ['flight-schedule', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => flightSchedulesApi.list({ status: 'active', pageSize: 1000 }) })
  return useMemo(() => {
    const byNumber = new Map<string, NonNullable<typeof q.data>['items'][number]>()
    for (const s of q.data?.items ?? []) if (!byNumber.has(s.flightNumber)) byNumber.set(s.flightNumber, s)
    return byNumber
  }, [q.data])
}

function ConnectionForm({ row, onClose }: { row?: ConnectingFlight; onClose: () => void }) {
  // The id the database will give the new connection: one above the highest existing.
  const allIds = hooks.useList({ pageSize: 1000 })
  const nextId = Math.max(0, ...(allIds.data?.items.map((c) => c.id) ?? [])) + 1
  const [v, setV] = useState<ConnectingFlightInput>(() =>
    row
      ? { firstFlightNumber: row.firstFlightNumber, secondFlightNumber: row.secondFlightNumber, validFrom: row.validFrom, validTo: row.validTo, operatingDays: [...row.operatingDays], firstSegmentFarePct: row.firstSegmentFarePct, published: row.published, mode: row.mode ?? 'manual' }
      : { firstFlightNumber: '', secondFlightNumber: '', validFrom: '', validTo: '', operatingDays: [], firstSegmentFarePct: 50, published: true, mode: 'manual' },
  )
  const [t1, setT1] = useState(row ? flightLabel(row.firstFlightNumber) : '')
  const [t2, setT2] = useState(row ? flightLabel(row.secondFlightNumber) : '')
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [alertMsg, setAlertMsg] = useState('')
  const save = hooks.useSave()
  const toast = useToast()
  const airports = useAirportOptions()
  const flights = useFlights()
  const norm = (s: string) => s.replace(/\s+/g, '').toUpperCase()
  const first = flights.get(norm(t1))
  const second = flights.get(norm(t2))
  const hub = first?.legs[first.legs.length - 1].destination
  const debounced = useDebouncedValue(v, 300)
  const ready = !!(debounced.firstFlightNumber && debounced.secondFlightNumber && debounced.validFrom && debounced.validTo && debounced.operatingDays.length)
  const preview = useQuery({ queryKey: ['connecting-flight', 'preview', debounced, row?.id], queryFn: () => connectingFlightsApi.preview({ ...debounced, id: row?.id }), enabled: ready })
  const errors = { ...(ready ? preview.data?.errors ?? {} : {}), ...serverErrors }
  const d = ready ? preview.data?.derived : null
  const ap = (c: string) => airports.byCode.get(c)
  const routes = [first && second ? [first.legs[0].origin, hub ?? ''] : null, first && second ? [hub ?? '', second.legs[second.legs.length - 1].destination] : null]
  const done = routes.every((r) => r && r[0] && r[1])
  const km = done ? routes.map((r) => distanceKm(ap(r![0]), ap(r![1]))) : []
  const shares = done ? fareShares(km) : null

  useEffect(() => {
    if (shares && shares[0] !== v.firstSegmentFarePct) setV((s) => ({ ...s, firstSegmentFarePct: shares[0] }))
  }, [shares, v.firstSegmentFarePct])

  const timeOf = (s: typeof first) => (s ? `${s.legs[0].departureTime} ${s.legs[s.legs.length - 1].arrivalTime}LT` : '')
  const pick = (which: 1 | 2, text: string) => {
    const key = norm(text)
    if (which === 1) { setT1(text); setV((s) => ({ ...s, firstFlightNumber: flights.has(key) ? key : '' })) }
    else { setT2(text); setV((s) => ({ ...s, secondFlightNumber: flights.has(key) ? key : '' })) }
    setServerErrors({})
    setAlertMsg('')
  }
  const suggest = () => {
    if (!first || !second || v.validFrom) return
    const from = first.startDate > second.startDate ? first.startDate : second.startDate
    const to = first.endDate < second.endDate ? first.endDate : second.endDate
    if (from <= to) setV((s) => ({ ...s, validFrom: from, validTo: to, operatingDays: first.operatingDays.filter((x) => second.operatingDays.includes(x)) as Weekday[] }))
  }
  useEffect(suggest, [first?.id, second?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof ConnectingFlightInput>(k: K, val: ConnectingFlightInput[K]) => { setV((s) => ({ ...s, [k]: val })); setServerErrors({}); setAlertMsg('') }

  const submit = () => {
    if (!v.firstFlightNumber || !v.secondFlightNumber || !v.validFrom || !v.validTo) { setAlertMsg('Please fill in all required fields.'); return }
    save.mutate(
      { id: row?.id, input: v },
      {
        onSuccess: (c) => { toast.success(`${c.firstFlightNumber} → ${c.secondFlightNumber} ${row ? 'updated' : 'created'}: ${c.connectionCount} connections`); onClose() },
        onError: (e) => { const fe = fieldErrors(e); if (fe) { setServerErrors(fe); setAlertMsg(Object.values(fe)[0]) } else toast.error(e.message) },
      },
    )
  }
  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const seg = (n: 1 | 2, s: typeof first, text: string) => {
    const org = n === 1 ? s?.legs[0].origin ?? '' : hub ?? ''
    const dst = s?.legs[s.legs.length - 1].destination ?? ''
    return (
      <div className={`cf-seg-block s${n}`}>
        <label htmlFor={`cf-seg${n}`}><span className="cf-seg-badge">{n}</span> Flight Segment {n}</label>
        <div className="cf-row3">
          <div>
            <input type="text" id={`cf-seg${n}`} className="input-app" list={`cf-flights-${n}`} placeholder={`Flight Number (e.g., BS ${n === 1 ? '350' : '143'})`} value={text} onChange={(e) => pick(n, e.target.value)} />
            <datalist id={`cf-flights-${n}`}>
              {[...flights.entries()].filter(([fn, sc]) => n === 1 || (fn !== v.firstFlightNumber && (!hub || sc.legs[0].origin === hub))).map(([fn, sc]) => <option key={fn} value={flightLabel(fn)}>{sc.legs[0].origin}-{sc.legs[sc.legs.length - 1].destination} {sc.legs[0].departureTime}</option>)}
            </datalist>
          </div>
          <input className="input-app" readOnly aria-label={`Segment ${n} departure airport`} placeholder="Departure Airport" value={org} />
          <input className="input-app" readOnly aria-label={`Segment ${n} arrival airport`} placeholder="Arrival Airport" value={dst} />
        </div>
        <div className="cf-row2">
          <input className="input-app" readOnly aria-label={`Segment ${n} times`} placeholder={n === 1 ? 'Time (e.g., 22:10 06:45LT)' : 'Time (e.g., 08:30 09:20LT)'} value={timeOf(s)} />
        </div>
        {err(n === 1 ? 'firstFlightNumber' : 'secondFlightNumber')}
      </div>
    )
  }
  const rule = d ? { min: d.minConnectionMinutes, max: d.maxConnectionMinutes } : null

  return (
    <SidePanel
      title={row ? `Edit Connecting Flight #${row.id}` : 'Add New Connecting Flight'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save Changes</button>
        </>
      }
    >
      {alertMsg && <div className="alert alert-danger small py-2">{alertMsg}</div>}
      <div className="field-grid">
        <div className="field"><label htmlFor="cf-id">ID No</label><input id="cf-id" className="input-app" readOnly value={row ? row.id : nextId} /></div>
        <div className="field">
          <label htmlFor="cf-max" title="Maximum number of flight schedules">Max. flight schedules</label>
          <input id="cf-max" type="number" className="input-app" min={2} max={2} value={2} readOnly />
          <div className="cf-hint">2 of 2 flight schedules used</div>
        </div>
      </div>
      {seg(1, first, t1)}
      {seg(2, second, t2)}
      <div className="cf-hint mb-2"><i className="fa-solid fa-lock" /> Maximum of 2 segments reached</div>

      {!!row?.issues?.length && (
        <div className="alert alert-warning small" role="alert">
          <strong><i className="fa-solid fa-triangle-exclamation me-1" />This connection no longer checks out against current schedules:</strong>
          <ul className="mb-0">{row.issues.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}

      <div className="field-grid">
        <div className="field">
          <label htmlFor="cf-transit-time">Transit Time</label>
          <input id="cf-transit-time" className="input-app" placeholder="e.g., 45 mins" readOnly value={d ? `${d.transitMinutes} mins` : ''} />
          <div className={`cf-hint${errors.secondFlightNumber ? ' bad' : ''}`}>{rule ? `Allowed for a connection at ${d?.hub}: ${rule.min}–${rule.max} mins` : 'Select the airports to see the allowed transit time'}</div>
        </div>
        <div className="field"><label>&nbsp;</label><label className="check-row"><input type="checkbox" checked={v.published} onChange={(e) => set('published', e.target.checked)} /><span>Published</span></label></div>
      </div>

      <div className="field">
        <div className="field-label">Fare Assignment <span className="text-muted small">shared by distance · always totals 100%</span></div>
        <div className="cf-fare-bar">{routes.map((_, i) => <span key={i} style={{ width: `${done ? shares![i] : 50}%`, background: COLORS[i] }}>{done ? pct2(shares![i]) : ''}</span>)}</div>
        <div className="cf-fare-items">
          {routes.map((r, i) => (
            <div key={i}>
              <label htmlFor={`cf-fare${i + 1}`}><i style={{ background: COLORS[i] }} />Fare Assignment Line {i + 1}</label>
              <input id={`cf-fare${i + 1}`} className="input-app" readOnly value={done ? pct2(shares![i]) : ''} placeholder="Select airports" />
              <small>{r && r[0] && r[1] ? `${km[i]?.toLocaleString() ?? ''} km · ${r[0]} - ${r[1]}` : `Choose the airports of segment ${i + 1}`}</small>
            </div>
          ))}
        </div>
        <div className="cf-fare-total">Total {done ? '100%' : '—'}</div>
        {err('firstSegmentFarePct')}
      </div>

      <div className="field">
        <div className="field-label">Days of Operation</div>
        <DayPicker value={v.operatingDays} onChange={(x) => set('operatingDays', x)} invalid={!!errors.operatingDays} />
        {err('operatingDays')}
      </div>
      <div className="field-grid">
        <div className="field"><label htmlFor="cf-vfrom">Validity From</label><input id="cf-vfrom" type="date" className={`input-app${errors.validFrom ? ' is-invalid' : ''}`} value={v.validFrom} onChange={(e) => set('validFrom', e.target.value)} />{err('validFrom')}</div>
        <div className="field"><label htmlFor="cf-vto">Validity To</label><input id="cf-vto" type="date" className={`input-app${errors.validTo ? ' is-invalid' : ''}`} min={v.validFrom || undefined} value={v.validTo} onChange={(e) => set('validTo', e.target.value)} />{err('validTo')}</div>
      </div>
    </SidePanel>
  )
}
