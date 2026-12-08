import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi, connectingFlightsApi, flightSchedulesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { ConnectingFlight, ConnectingFlightFilters, ConnectingFlightInput, OperatingAirport, Weekday } from '@/api/types'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { ProtoActivityLogs } from '../flight-schedules/ProtoActivityLogs'
import { clockParts, DAY2, downloadCsv, fmtDMY, hhmm, LOG_ICON, logCategory, ProtoModal, ProtoPager, WEEKDAY_LIST } from '../flight-schedules/protoUi'
import './cf-proto.css'
import './cf-page.css'

const ENTITY = 'connecting-flight'
const hooks = crudHooks<ConnectingFlight, ConnectingFlightInput, ConnectingFlightFilters>(ENTITY, connectingFlightsApi)
const PAGE_SIZE = 30
const DEFAULTS = { minConn: '30', maxConn: '120', genMin: '10', genMax: '300' }
const COLORS = ['#4a90d9', '#3fb27a', '#8b5cf6', '#e0607e', '#2aa5c4', '#6b7686']

const flightLabel = (n: string) => (n.length > 2 ? `${n.slice(0, 2)} ${n.slice(2)}` : n)
const pct2 = (n: number) => `${String(n).padStart(2, '0')}%`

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

export function ConnectingFlightsPage() {
  const [cf, setCf] = useState(NO_FILTER)
  const [bar, setBar] = useState({ search: '', date: '', dFrom: '', dTo: '', showPublished: true })
  const [filterOpen, setFilterOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<ConnectingFlight | null>(null)
  const [history, setHistory] = useState<ConnectingFlight | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [tip, setTip] = useState<{ x: number; y: number; side: 'left' | 'right'; lines: [string, string, string, string, string, string, string] } | null>(null)
  const toast = useToast()
  const airports = useAirportOptions()
  const remove = hooks.useRemove()
  const save = hooks.useSave()

  const q = useDebouncedValue(`${cf.q} ${bar.search}`.trim(), 250)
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
  const { data, error } = hooks.useList(query)
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))
  const rows = data?.items ?? []
  const total = data?.total ?? 0
  const setC = <K extends keyof typeof NO_FILTER>(k: K, v: (typeof NO_FILTER)[K]) => { setCf((s) => ({ ...s, [k]: v })); setPage(1) }

  const active =
    [cf.q.trim(), cf.dep, cf.arr, cf.from, cf.to, cf.airline, cf.flightNo, cf.transit].filter(Boolean).length + (cf.days.length ? 1 : 0) + (cf.status !== 'all' ? 1 : 0) + (cf.mode !== 'all' ? 1 : 0) +
    (changed(cf.minConn, cf.maxConn, DEFAULTS.minConn, DEFAULTS.maxConn) ? 1 : 0) + (changed(cf.genMin, cf.genMax, DEFAULTS.genMin, DEFAULTS.genMax) ? 1 : 0)
  const bad = (a: string, b: string) => a !== '' && b !== '' && Number(a) > Number(b)

  const airportOpts = airports.options.map((o) => ({ code: o.value, name: airports.byCode.get(o.value)?.city ?? '' }))
  const offset = (code: string) => airports.byCode.get(code)?.gmtOffsetHours ?? 6

  const togglePublished = (c: ConnectingFlight) =>
    save.mutate(
      { id: c.id, input: { firstFlightNumber: c.firstFlightNumber, secondFlightNumber: c.secondFlightNumber, validFrom: c.validFrom, validTo: c.validTo, operatingDays: c.operatingDays, firstSegmentFarePct: c.firstSegmentFarePct, published: !c.published, mode: c.mode } },
      { onSuccess: (x) => toast.success(`${x.firstFlightNumber} → ${x.secondFlightNumber} ${x.published ? 'published' : 'unpublished'}`), onError: (e) => toast.error(Object.values(fieldErrors(e) ?? {})[0] ?? e.message) },
    )

  const exportData = async () => {
    try {
      const all = await connectingFlightsApi.list({ ...query, page: 1, pageSize: 1000 })
      const maxSeg = 2
      downloadCsv('connecting_flights.csv', [
        ['ID', ...Array.from({ length: maxSeg }, (_, i) => `Segment ${i + 1}`), 'Transit Time', 'Fare Assignment', 'Days of Operation', 'Validity Start', 'Validity End', 'Published'],
        ...all.items.map((c) => [c.id, ...(c.segments ?? []).map((s) => `${s.flightNumber} ${s.origin} - ${s.destination}`), `${c.transitMinutes} mins`, `${c.firstSegmentFarePct}/${100 - c.firstSegmentFarePct}`, c.operatingDays.map((d) => DAY2[d - 1]).join(', '), fmtDMY(c.validFrom), fmtDMY(c.validTo), c.published ? 'Yes' : 'No']),
      ])
      activityLogsApi.record({ entityType: ENTITY, entityLabel: 'Connecting flights', action: 'export', details: `Exported ${all.items.length} connecting flights` }).catch(() => undefined)
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const showTip = (el: HTMLElement, c: ConnectingFlight, i: number) => {
    const s = c.segments?.[i]
    if (!s) return
    const [dh, dm] = s.departureTime.split(':').map(Number)
    const [ah, am] = s.arrivalTime.split(':').map(Number)
    const offO = offset(s.origin), offD = offset(s.destination)
    const depG = dh * 60 + dm - Math.round(offO * 60)
    const arrG = ah * 60 + am + s.arrivalDayOffset * 1440 - Math.round(offD * 60)
    const day = (x: number) => Math.floor(x / 1440)
    const r = el.getBoundingClientRect()
    let x = r.right + 12
    let side: 'left' | 'right' = 'right'
    if (x + 190 > window.innerWidth - 8) { x = r.left - 190 - 12; side = 'left' }
    const offTxt = `GMT${offO >= 0 ? '+' : '−'}${Number.isInteger(offO) ? Math.abs(offO) : Math.abs(offO).toString().replace('.75', ':45').replace('.5', ':30')}`
    setTip({ x: Math.max(8, x), y: r.top + r.height / 2, side, lines: [hhmm(depG), String(day(depG)), hhmm(arrG), String(day(arrG)), s.origin, s.destination, offTxt] })
  }
  const dayTag = (d: string) => (+d < 0 ? <em>−1 day</em> : +d > 0 ? <em>+1 day</em> : null)

  return (
    <div className="cf-proto">
      <div className="cf-page">
        <div className="page-header">
          <div className="page-title"><i className="fa-solid fa-link" style={{ fontSize: '1rem', color: 'var(--primary)' }} />Connecting Flights</div>
          <div className="action-buttons">
            <button className="btn btn-primary-custom" id="addFlightBtn" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Generate Connecting Flights</button>
            <button className="btn btn-outline-custom" id="activityLogsBtn" onClick={() => setShowLogs(true)}><i className="fa-regular fa-clock" /> Activity Logs</button>
            <button className="btn btn-outline-custom" id="exportDataBtn" onClick={exportData}><i className="fa-solid fa-download" /> Export Data</button>
          </div>
        </div>

        <section className={`cf-filter${filterOpen ? '' : ' collapsed'}`} id="cfFilter">
          <div className="cf-fh">
            <button type="button" className="cf-toggle" id="cfToggle" aria-expanded={filterOpen} title="Show or hide the filter fields" onClick={() => setFilterOpen((o) => !o)}><i className="fa-solid fa-chevron-down" /><span>{filterOpen ? 'Collapse Filters' : 'Expand Filters'}</span></button>
            <div className="cf-ft"><i className="fa-solid fa-filter" /> <span>Search and Filter</span> {active > 0 && <span className="cf-active" id="cfActive">{active} active</span>}</div>
            <div className="cf-search">
              <i className="fa-solid fa-magnifying-glass" />
              <input type="text" id="cfQuery" placeholder="Search anything: ID, flight, route, airport, date, status..." autoComplete="off" aria-label="Search connecting flights" value={cf.q} onChange={(e) => setC('q', e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setC('q', '')} />
              <button type="button" id="cfQueryClear" title="Clear search" aria-label="Clear search" onClick={() => setC('q', '')}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="cf-fbtns">
              <button type="button" className="cf-btn prim" id="cfSearch" onClick={() => setPage(1)}><i className="fa-solid fa-magnifying-glass" /> Search</button>
              <button type="button" className="cf-btn ghost" id="cfReset" onClick={() => { setCf(NO_FILTER); setPage(1) }}><i className="fa-solid fa-rotate-left" /> Reset</button>
            </div>
          </div>
          <div className="cf-fb" id="cfBody">
            <div className="cf-g12">
              <div className="cf-f s2"><label htmlFor="cfDep">Departure Airport</label><select id="cfDep" className="cf-in" value={cf.dep} onChange={(e) => setC('dep', e.target.value)}><option value="">All airports</option>{airportOpts.map((a) => <option key={a.code} value={a.code}>{a.code} - {a.name}</option>)}</select></div>
              <div className="cf-f s2"><label htmlFor="cfArr">Arrival Airport</label><select id="cfArr" className="cf-in" value={cf.arr} onChange={(e) => setC('arr', e.target.value)}><option value="">All airports</option>{airportOpts.map((a) => <option key={a.code} value={a.code}>{a.code} - {a.name}</option>)}</select></div>
              <div className="cf-f s2"><label htmlFor="cfFrom">From <em>(GMT)</em></label><input type="date" id="cfFrom" className="cf-in" value={cf.from} max={cf.to || undefined} onChange={(e) => setC('from', e.target.value)} /></div>
              <div className="cf-f s2"><label htmlFor="cfTo">To <em>(GMT)</em></label><input type="date" id="cfTo" className="cf-in" value={cf.to} min={cf.from || undefined} onChange={(e) => setC('to', e.target.value)} /></div>
              <div className="cf-f s1"><label htmlFor="cfAirline">Airline</label><input type="text" id="cfAirline" className="cf-in" maxLength={3} placeholder="BS" style={{ textTransform: 'uppercase' }} title="Airline designator" value={cf.airline} onChange={(e) => setC('airline', e.target.value.toUpperCase())} /></div>
              <div className="cf-f s1"><label htmlFor="cfFlightNo">Flight No.</label><input type="text" id="cfFlightNo" className="cf-in" maxLength={5} placeholder="301" title="Flight number" value={cf.flightNo} onChange={(e) => setC('flightNo', e.target.value)} /></div>
              <div className="cf-f s2"><label htmlFor="cfTransit">Transit Airport</label><select id="cfTransit" className="cf-in" value={cf.transit} onChange={(e) => setC('transit', e.target.value)}><option value="">Any transit airport</option>{airportOpts.map((a) => <option key={a.code} value={a.code}>{a.code} - {a.name}</option>)}</select></div>
            </div>
            <div className="cf-g12">
              <div className="cf-f s2"><label>Days of operation</label><div className="cf-days" id="cfDays">{WEEKDAY_LIST.map((d) => <button type="button" key={d} data-d={d - 1} className={cf.days.includes(d) ? 'on' : undefined} onClick={() => setC('days', cf.days.includes(d) ? cf.days.filter((x) => x !== d) : [...cf.days, d])}>{DAY2[d - 1]}</button>)}</div></div>
              <div className="cf-f s3"><label>Connecting flights status</label>
                <div className="cf-seg">{([['all', 'All'], ['pub', 'Published'], ['non', 'Non published']] as const).map(([v, t]) => <label key={v}><input type="radio" name="cfStatus" value={v} checked={cf.status === v} onChange={() => setC('status', v)} /><span>{t}</span></label>)}</div></div>
              <div className="cf-f s3"><label>Routes generation mode</label>
                <div className="cf-seg">{([['all', 'All'], ['manual', 'Manual'], ['auto', 'Automatic']] as const).map(([v, t]) => <label key={v}><input type="radio" name="cfMode" value={v} checked={cf.mode === v} onChange={() => setC('mode', v)} /><span>{t}</span></label>)}</div></div>
              <div className="cf-f s2"><label>Connection time <em>(mins)</em></label>
                <div className="cf-range"><input type="number" id="cfMinConn" className={`cf-in${bad(cf.minConn, cf.maxConn) ? ' bad' : ''}`} min={0} value={cf.minConn} aria-label="Minimum connection time" onChange={(e) => setC('minConn', e.target.value)} /><span>to</span><input type="number" id="cfMaxConn" className={`cf-in${bad(cf.minConn, cf.maxConn) ? ' bad' : ''}`} min={0} value={cf.maxConn} aria-label="Maximum connection time" onChange={(e) => setC('maxConn', e.target.value)} /></div></div>
              <div className="cf-f s2"><label>Generation limit <em>(mins)</em></label>
                <div className="cf-range"><input type="number" id="cfGenMin" className={`cf-in${bad(cf.genMin, cf.genMax) ? ' bad' : ''}`} min={0} value={cf.genMin} aria-label="Generation minimum connection time" onChange={(e) => setC('genMin', e.target.value)} /><span>to</span><input type="number" id="cfGenMax" className={`cf-in${bad(cf.genMin, cf.genMax) ? ' bad' : ''}`} min={0} value={cf.genMax} aria-label="Generation maximum connection time" onChange={(e) => setC('genMax', e.target.value)} /></div></div>
            </div>
          </div>
        </section>

        <div className="split-view-container" id="splitViewContainer">
          <div className={`table-section${editing ? ' split-active' : ''}`} id="tableSection">
            <div className="data-table-card">
              <div className="table-toolbar">
                <div className="table-toolbar-left">
                  <span className="table-toolbar-title">Connecting Flights</span>
                  <span className="table-toolbar-count"><strong id="entriesCount">{total}</strong> records</span>
                </div>
                <div className="table-toolbar-right">
                  <div className="toolbar-search-wrap">
                    <i className="fa-solid fa-magnifying-glass toolbar-search-icon" />
                    <input type="text" className="toolbar-search-input" id="generalSearch" placeholder="Search ID, Flight, Route, Transit…" value={bar.search} onChange={(e) => { setBar({ ...bar, search: e.target.value }); setPage(1) }} />
                  </div>
                  <div className="toolbar-divider" />
                  <span className="toolbar-filter-label"><i className="fa-solid fa-calendar-days" style={{ marginRight: 3 }} />Date</span>
                  <select className="toolbar-select" id="dateFilter" value={bar.date} onChange={(e) => { setBar({ ...bar, date: e.target.value, dFrom: '', dTo: '' }); setPage(1) }}>
                    <option value="">All Dates</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="last7days">Last 7 Days</option><option value="thisMonth">This Month</option><option value="lastMonth">Last Month</option><option value="thisYear">This Year</option><option value="lastYear">Last Year</option><option value="custom">Custom Range…</option>
                  </select>
                  {bar.date === 'custom' && (
                    <div id="customDateRange" className="toolbar-date-range" style={{ display: 'flex' }}>
                      <span className="toolbar-date-range-label">From</span>
                      <input type="date" className="toolbar-date-input" id="dateFrom" value={bar.dFrom} max={bar.dTo || undefined} onChange={(e) => { setBar({ ...bar, dFrom: e.target.value }); setPage(1) }} />
                      <span className="toolbar-date-sep">→</span>
                      <span className="toolbar-date-range-label">To</span>
                      <input type="date" className="toolbar-date-input" id="dateTo" value={bar.dTo} min={bar.dFrom || undefined} onChange={(e) => { setBar({ ...bar, dTo: e.target.value }); setPage(1) }} />
                    </div>
                  )}
                  <div className="toolbar-divider" />
                  <label className="toolbar-checkbox-label"><input type="checkbox" id="showPublishedFilter" checked={bar.showPublished} onChange={(e) => { setBar({ ...bar, showPublished: e.target.checked }); setPage(1) }} /><span>Published</span></label>
                  <button className="toolbar-btn toolbar-btn-clear" id="clearFiltersBtn" title="Clear all filters" onClick={() => { setBar({ search: '', date: '', dFrom: '', dTo: '', showPublished: true }); setPage(1) }}><i className="fa-solid fa-rotate-left" /> Reset</button>
                </div>
              </div>
              <div className="table-container">
                <table className="table table-custom" id="flightsTable">
                  <thead><tr><th>ID No</th><th>Flight Details</th><th>Times of Operation</th><th>Transit Time</th><th>Fare Assignment</th><th>Days of Operation</th><th>Validity Dates</th><th>Published</th><th>Action</th><th>History</th></tr></thead>
                  <tbody id="tableBody">
                    {rows.length === 0 && (
                      <tr><td colSpan={10} className="cf-empty">{error ? <><i className="fa-solid fa-triangle-exclamation" /><b>{error.message}</b></> : <><i className="fa-regular fa-folder-open" /><b>No connecting flights match your search</b><span>Change the filters or press Reset to see all flights.</span></>}</td></tr>
                    )}
                    {rows.map((c) => {
                      const segs = c.segments?.length ? c.segments : [{ flightNumber: c.firstFlightNumber, origin: c.origin, destination: c.hub, departureTime: '', arrivalTime: '', arrivalDayOffset: 0 }, { flightNumber: c.secondFlightNumber, origin: c.hub, destination: c.destination, departureTime: '', arrivalTime: '', arrivalDayOffset: 0 }]
                      return (
                        <tr key={c.id}>
                          <td className="id-cell">{c.id}</td>
                          <td className="flight-details-cell">
                            <div className="flight-details">
                              {segs.map((s, i) => (
                                <div className="flight-segment" key={i} title={`SEG ${i + 1}`}><span className="flight-number">{flightLabel(s.flightNumber)}</span><span className="flight-route"><b>{s.origin}</b><i className="fa-solid fa-plane" /><b>{s.destination}</b></span></div>
                              ))}
                            </div>
                            {!!c.issues?.length && <div className="small" style={{ color: '#b45309', fontSize: 11 }} title={c.issues.join('\n')}><i className="fa-solid fa-triangle-exclamation" /> {c.issues.length} issue{c.issues.length === 1 ? '' : 's'}</div>}
                          </td>
                          <td className="time-cell">
                            <div className="time-operation">
                              {segs.map((s, i) => (
                                <div className="t-line" key={i} onMouseEnter={(e) => s.departureTime && showTip(e.currentTarget, c, i)} onMouseLeave={() => setTip(null)}>
                                  {s.departureTime ? `${s.departureTime} ${s.arrivalTime}LT${s.arrivalDayOffset ? ` +${s.arrivalDayOffset}` : ''}` : '—'}
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="transit-cell"><span className="transit-badge"><i className="fa-solid fa-clock" />{c.transitMinutes} mins</span></td>
                          <td className="fare-cell"><span className="fare-percentage">{pct2(c.firstSegmentFarePct)}</span><span className="fare-percentage">{pct2(100 - c.firstSegmentFarePct)}</span></td>
                          <td className="days-cell"><div className="days-of-operation">{WEEKDAY_LIST.map((d) => <div key={d} className={`day-box${c.operatingDays.includes(d) ? ' selected' : ''}`}>{DAY2[d - 1]}</div>)}</div></td>
                          <td className="period-cell"><div className="period"><div className="pr"><span className="pl">From</span><b>{fmtDMY(c.validFrom)}</b></div><div className="pr"><span className="pl">To</span><b>{fmtDMY(c.validTo)}</b></div></div></td>
                          <td className="published-cell"><input type="checkbox" className="published-checkbox" checked={c.published} disabled={save.isPending} onChange={() => togglePublished(c)} /></td>
                          <td className="action-cell"><div className="action-buttons-container"><button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing({ mode: 'edit', row: c })}><i className="fa-solid fa-pencil" /></button><button className="action-btn action-btn-delete" title="Delete" onClick={() => setDeleting(c)}><i className="fa-solid fa-trash" /></button></div></td>
                          <td className="history-cell"><button className="history-btn" title="View history" aria-label="View history" onClick={() => setHistory(c)}><i className="fa-solid fa-eye" /></button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <ProtoPager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
            </div>
          </div>

          <div className={`form-section${editing ? ' active' : ''}`} id="formSection">
            {editing && <ConnectionForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} nextId={Math.max(150050, ...(data?.items.map((c) => c.id) ?? [])) + 1} onClose={() => setEditing(null)} />}
          </div>
        </div>
      </div>

      {tip && (
        <div className="gmt-tip show" id="gmtTip" data-side={tip.side} style={{ left: tip.x, top: tip.y, transform: 'translateY(-50%)' }}>
          <div className="gt-head"><i className="fa-solid fa-earth-asia" /> Global time <span>GMT</span></div>
          <div className="gt-row"><span className="gt-k"><i className="fa-solid fa-plane-departure" />Departure<b>{tip.lines[4]}</b></span><span className="gt-v">{tip.lines[0]}{dayTag(tip.lines[1])}</span></div>
          <div className="gt-row"><span className="gt-k"><i className="fa-solid fa-plane-arrival" />Arrival<b>{tip.lines[5]}</b></span><span className="gt-v">{tip.lines[2]}{dayTag(tip.lines[3])}</span></div>
          <div className="gt-foot">Local time shown is {tip.lines[6]} at {tip.lines[4]}</div>
        </div>
      )}

      <ProtoModal bare open={!!deleting} onClose={() => setDeleting(null)} id="deleteModal" contentClass="cf-bs-modal">
        {deleting && (
          <>
            <div className="modal-header"><h5 className="modal-title">Confirm Delete</h5><button type="button" className="btn-close" onClick={() => setDeleting(null)} /></div>
            <div className="modal-body">
              <p>Are you sure you want to delete this connecting flight?</p>
              <p><strong>ID:</strong> {deleting.id}</p>
              <p><strong>Route:</strong> {(deleting.segments?.length ? deleting.segments.map((s) => `${s.origin} - ${s.destination}`) : [`${deleting.origin} - ${deleting.hub}`, `${deleting.hub} - ${deleting.destination}`]).join(' → ')}</p>
              <p className="text-danger"><i className="fas fa-exclamation-triangle" /> This action cannot be undone.</p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setDeleting(null)}>Cancel</button>
              <button type="button" className="btn btn-danger" id="confirmDeleteBtn" disabled={remove.isPending} onClick={() => remove.mutate(deleting.id, { onSuccess: () => { toast.success(`${deleting.firstFlightNumber} → ${deleting.secondFlightNumber} deleted`); if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null); setDeleting(null) }, onError: (e) => toast.error(e.message) })}>Delete</button>
            </div>
          </>
        )}
      </ProtoModal>

      <HistoryModal row={history} onClose={() => setHistory(null)} />
      <ProtoActivityLogs open={showLogs} onClose={() => setShowLogs(false)} entityType={ENTITY} subtitle="Track all connecting flight changes" limit={10} bare csvName="connecting-flights-activity-logs.csv" />
    </div>
  )
}

function HistoryModal({ row, onClose }: { row: ConnectingFlight | null; onClose: () => void }) {
  const logs = useQuery({ queryKey: ['activity-logs', ENTITY, 'history', row?.id], queryFn: () => activityLogsApi.list(ENTITY, '', String(row!.id)), enabled: !!row })
  const items = logs.data ?? []
  const route = row ? (row.segments?.length ? row.segments.map((s) => `${s.origin} - ${s.destination}`) : [`${row.origin} - ${row.hub}`, `${row.hub} - ${row.destination}`]).join(' → ') : ''
  return (
    <ProtoModal bare open={!!row} onClose={onClose} id="historyModal">
      <div className="al-header">
        <div className="al-header-top">
          <div className="al-header-left"><div className="al-header-icon"><i className="fas fa-history" /></div><div className="al-header-text"><h2>Change History</h2><p>ID: {row?.id}  •  {route}</p></div></div>
          <button type="button" className="al-close-btn" onClick={onClose}><i className="fas fa-times" style={{ pointerEvents: 'none' }} /></button>
        </div>
      </div>
      <div className="al-body">
        <div className="al-timeline">
          {logs.isLoading && <div className="al-empty"><i className="fas fa-spinner fa-spin" /><p>Loading…</p></div>}
          {!logs.isLoading && items.length === 0 && <div className="al-empty"><i className="fas fa-inbox" /><p>No history available.</p></div>}
          {items.map((h, i) => {
            const cat = logCategory(h.action)
            const c = clockParts(h.timestamp)
            return (
              <div className="al-entry" key={h.id} style={{ animationDelay: `${i * 0.04}s` }}>
                <div className={`al-entry-icon ${cat}`}><i className={`fas ${LOG_ICON[cat]}`} /></div>
                <div className="al-entry-body">
                  <div className="al-entry-top"><span className={`al-badge ${cat}`}>{(h.action === 'create' ? 'Created' : h.action === 'update' ? 'Updated' : h.action).toUpperCase()}</span><span style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{h.action === 'create' ? 'Created' : h.action === 'update' ? 'Updated' : h.action}</span></div>
                  <div className="al-entry-detail">{h.details}</div>
                  <div className="al-entry-meta"><span className="al-meta-item"><i className="fas fa-user" />{h.user}</span><span className="al-meta-item"><i className="fas fa-clock" />{c.dateStr} {c.lt}</span></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="al-footer"><span className="al-count-text">{items.length} entr{items.length === 1 ? 'y' : 'ies'}</span><button type="button" className="al-export-btn" onClick={onClose} style={{ background: '#64748b' }}><i className="fas fa-times" /> Close</button></div>
    </ProtoModal>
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

function ConnectionForm({ row, nextId, onClose }: { row?: ConnectingFlight; nextId: number; onClose: () => void }) {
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
  const err = (k: string) => errors[k] && <div className="seg-hint bad">{errors[k]}</div>
  const apOptions = (sel: string) => (
    <><option value="">Departure Airport</option>{airports.options.map((o) => <option key={o.value} value={o.value}>{o.value}</option>)}{sel && !airports.options.some((o) => o.value === sel) && <option value={sel}>{sel}</option>}</>
  )
  const seg = (n: 1 | 2, s: typeof first, text: string) => {
    const org = n === 1 ? s?.legs[0].origin ?? '' : hub ?? ''
    const dst = s?.legs[s.legs.length - 1].destination ?? ''
    return (
      <div className={`form-group seg-block seg-${n}`}>
        <label><span className="seg-badge">{n}</span> Flight Segment {n}</label>
        <div className="form-row">
          <div className="form-col">
            <input type="text" id={`segment${n}Flight`} className="form-input" list={`cf-flights-${n}`} placeholder={`Flight Number (e.g., BS ${n === 1 ? '350' : '143'})`} value={text} onChange={(e) => pick(n, e.target.value)} />
            <datalist id={`cf-flights-${n}`}>
              {[...flights.entries()].filter(([fn, sc]) => n === 1 || (fn !== v.firstFlightNumber && (!hub || sc.legs[0].origin === hub))).map(([fn, sc]) => <option key={fn} value={flightLabel(fn)}>{sc.legs[0].origin}-{sc.legs[sc.legs.length - 1].destination} {sc.legs[0].departureTime}</option>)}
            </datalist>
            {err(n === 1 ? 'firstFlightNumber' : 'secondFlightNumber')}
          </div>
          <div className="form-col"><select id={`segment${n}Origin`} className="form-select" value={org} disabled onChange={() => undefined}>{apOptions(org)}</select></div>
          <div className="form-col"><select id={`segment${n}Destination`} className="form-select" value={dst} disabled onChange={() => undefined}><option value="">Arrival Airport</option>{airports.options.map((o) => <option key={o.value} value={o.value}>{o.value}</option>)}</select></div>
        </div>
        <div className="form-row">
          <div className="form-col"><input type="text" id={`segment${n}Time1`} className="form-input" placeholder={`Time 1 (e.g., ${n === 1 ? '22:10 06:45LT' : '08:30 09:20LT'})`} value={timeOf(s)} readOnly /></div>
          <div className="form-col"><input type="text" id={`segment${n}Time2`} className="form-input" placeholder={`Time 2 (e.g., ${n === 1 ? '15:10 2025' : '12:45 13:50LT'})`} readOnly /></div>
        </div>
      </div>
    )
  }
  const rule = d ? { min: d.minConnectionMinutes, max: d.maxConnectionMinutes } : null

  return (
    <div className="form-card">
      <div className="form-header">
        <h6><i className="fa-solid fa-pen-to-square" /> <span id="formTitle">{row ? `Edit Connecting Flight #${row.id}` : 'Add New Connecting Flight'}</span></h6>
        <div className="form-header-actions">
          <button type="button" className="form-header-btn cancel" id="cancelFormBtn" onClick={onClose}>Cancel</button>
          <button type="button" className="form-header-btn save" id="saveFormBtn" disabled={save.isPending} onClick={submit}>Save Changes</button>
        </div>
      </div>
      <div className="form-content">
        <form id="connectingFlightForm" onSubmit={(e) => { e.preventDefault(); submit() }}>
          {alertMsg && <div className="seg-hint bad" style={{ marginBottom: 8 }}>{alertMsg}</div>}
          <div className="form-row">
            <div className="form-col"><div className="form-group"><label htmlFor="flightId">ID No</label><input type="text" id="flightId" className="form-input" readOnly value={row ? row.id : nextId} /></div></div>
            <div className="form-col">
              <div className="form-group">
                <label htmlFor="maxSegments">Maximum number of flight schedules</label>
                <input type="number" id="maxSegments" className="form-input" min={2} max={2} step={1} value={2} readOnly inputMode="numeric" />
                <div className="seg-hint" id="segHint">2 of 2 flight schedules used</div>
              </div>
            </div>
          </div>
          {seg(1, first, t1)}
          {seg(2, second, t2)}
          <div id="extraSegments" />
          <div className="seg-actions"><button type="button" className="seg-add-btn" id="addSegmentBtn" disabled><i className="fa-solid fa-lock" /> Maximum of 2 segments reached</button></div>
          <div className="form-row">
            <div className="form-col">
              <div className="form-group">
                <label htmlFor="transitTime">Transit Time</label>
                <input type="text" id="transitTime" className="form-input" placeholder="e.g., 45 mins" readOnly value={d ? `${d.transitMinutes} mins` : ''} />
                <div className={`seg-hint${errors.secondFlightNumber ? ' bad' : ''}`} id="transitHint">{rule ? `Allowed for a connection at ${d?.hub}: ${rule.min}–${rule.max} mins` : 'Select the airports to see the allowed transit time'}</div>
              </div>
            </div>
            <div className="form-col"><div className="form-group"><label className="published-checkbox-container" htmlFor="published"><input type="checkbox" id="published" checked={v.published} onChange={(e) => set('published', e.target.checked)} /><span className="pub-yn">Published</span><i className="pub-bx" /></label></div></div>
          </div>
          <div className="form-group fare-group">
            <label>Fare Assignment <span className="fare-note">shared by distance &middot; always totals 100%</span></label>
            <div id="fareBox">
              <div className="fare-bar">{routes.map((_, i) => <span key={i} style={{ width: `${done ? shares![i] : 50}%`, background: COLORS[i] }}>{done ? pct2(shares![i]) : ''}</span>)}</div>
              <div className="fare-items">
                {routes.map((r, i) => (
                  <div className="fare-item" key={i}>
                    <label htmlFor={`fareAssignment${i + 1}`}><i style={{ background: COLORS[i] }} />Fare Assignment Line {i + 1}</label>
                    <input type="text" id={`fareAssignment${i + 1}`} className="form-input" readOnly value={done ? pct2(shares![i]) : ''} placeholder="Select airports" />
                    <small>{r && r[0] && r[1] ? `${km[i]?.toLocaleString() ?? ''} km · ${r[0]} - ${r[1]}` : `Choose the airports of segment ${i + 1}`}</small>
                  </div>
                ))}
              </div>
              <div className="fare-total">Total {done ? '100%' : '—'}</div>
            </div>
            {err('firstSegmentFarePct')}
          </div>
          <div className="form-group">
            <label>Days of Operation</label>
            <div className="days-container">
              {WEEKDAY_LIST.map((day) => (
                <span key={day} style={{ display: 'contents' }}>
                  <input type="checkbox" id={`day${DAY2[day - 1]}`} className="day-checkbox" value={DAY2[day - 1]} checked={v.operatingDays.includes(day)} onChange={() => set('operatingDays', v.operatingDays.includes(day) ? v.operatingDays.filter((x) => x !== day) : ([...v.operatingDays, day].sort() as Weekday[]))} />
                  <label htmlFor={`day${DAY2[day - 1]}`} className="day-checkbox-label">{DAY2[day - 1]}</label>
                </span>
              ))}
            </div>
            {err('operatingDays')}
          </div>
          <div className="form-row">
            <div className="form-col"><div className="form-group"><label htmlFor="validityFrom">Validity From</label><input type="date" id="validityFrom" className="form-input" value={v.validFrom} onChange={(e) => set('validFrom', e.target.value)} />{err('validFrom')}</div></div>
            <div className="form-col"><div className="form-group"><label htmlFor="validityTo">Validity To</label><input type="date" id="validityTo" className="form-input" min={v.validFrom || undefined} value={v.validTo} onChange={(e) => set('validTo', e.target.value)} />{err('validTo')}</div></div>
          </div>
        </form>
      </div>
    </div>
  )
}

