import { useEffect, useMemo, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { timetableApi } from '@/api/endpoints'
import type { Timetable, TimetableEntry, TimetableRoute, Weekday } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { downloadCsv, DAY2, fmtDMY } from '../flight-schedules/protoUi'
import { DateRangePop } from './DatePop'
import './tt-proto.css'
import './timetable.css'

const ENTITY = 'timetable'
const MONTH3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MAX_ROWS = 10
const PALETTE = { domestic: ['#d5f5e9', '#effbf6', '#0f9f78', '#2dd4a8'], international: ['#e4e0fb', '#f5f3fe', '#6d4fe0', '#9b82f5'] } as const
const DAY_MS = 86400000
const nice = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d} ${MONTH3[+m - 1]} ${y}` }
const long = (iso: string) => { const [y, m, d] = iso.split('-'); return `${MONTH3[+m - 1]} ${d}, ${y}` }

/** Splits a route's flights into tables of 4..max rows; deterministic per route so a re-render looks the same. */
function chunkRows<T>(arr: T[], max: number, seedStr: string) {
  let seed = 0
  for (const ch of seedStr) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  const out: T[][] = []
  for (let i = 0; i < arr.length; ) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const size = 4 + ((seed >>> 16) % (max - 3))
    out.push(arr.slice(i, i + size))
    i += size
  }
  return out
}

const flightNo = (n: string) => `${n.slice(0, 2)} ${n.slice(2)}`
const routeLabel = (r: TimetableRoute) => `${r.originCity} (${r.origin}) → ${r.destinationCity} (${r.destination})`
/** Weekdays the flight departs on: the operating days shifted by a next-day departure. */
const departureDays = (e: TimetableEntry): Weekday[] => e.operatingDays.map((d) => (((d - 1 + (e.departureDayOffset ?? 0)) % 7) + 1) as Weekday)
const arrivalText = (e: TimetableEntry) => `${e.arrivalTime} (${e.arrivalDayOffset > 0 ? `+${e.arrivalDayOffset}` : 'LT'})`

export function FlightTimetablePage() {
  const [range, setRange] = useState({ start: '', end: '' })
  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState({ pct: 0, text: 'Fetching flights', days: 0 })
  const [data, setData] = useState<{ timetable: Timetable; start: string; end: string } | null>(null)
  const [type, setType] = useState<'' | 'domestic' | 'international'>('')
  const [publishState, setPublishState] = useState<'draft' | 'live'>('draft')
  const [confirm, setConfirm] = useState(false)
  const [exportState, setExportState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [note, setNote] = useState<{ msg: string; kind: 'success' | 'warning' | 'info'; show: boolean }>({ msg: '', kind: 'info', show: false })
  const [showHistory, setShowHistory] = useState(false)
  const [showLogs, setShowLogs] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const qc = useQueryClient()

  const notify = (msg: string, kind: 'success' | 'warning' | 'info' = 'info') => {
    setNote({ msg, kind, show: true })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setNote((n) => ({ ...n, show: false })), 3000)
  }

  const create = async () => {
    if (generating) return
    const { start, end } = range
    if (!start || !end) return notify('Please select both start and end dates.', 'warning')
    if (Date.parse(start) > Date.parse(end)) return notify('Start date cannot be after end date!', 'warning')
    const days = Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS) + 1
    if (days > 1100) return notify('Please choose a timeframe of up to 3 years.', 'warning')
    setGenerating(true)
    setData(null)
    setPublishState('draft')
    const steps = ['Connecting to schedule service…', 'Fetching flight schedules…', 'Resolving routes and aircraft…', 'Building timetable…']
    const duration = Math.min(4000, 800 + days * 6)
    const t0 = performance.now()
    const tick = window.setInterval(() => {
      const pct = Math.min(100, ((performance.now() - t0) / duration) * 100)
      setProgress({ pct, text: `${steps[Math.min(steps.length - 1, Math.floor(pct / 26))]} (${days.toLocaleString()} days)`, days })
    }, 60)
    try {
      const [timetable] = await Promise.all([timetableApi.get({ from: start, to: end }), new Promise((r) => setTimeout(r, duration))])
      setData({ timetable, start, end })
      setType('')
      notify('Timetable generated successfully.', 'success')
    } catch (e) {
      notify((e as Error).message, 'warning')
    } finally {
      window.clearInterval(tick)
      setGenerating(false)
    }
  }

  const publish = useMutation({
    mutationFn: () => timetableApi.publish({ from: data!.start, to: data!.end, note: '' }),
    onSuccess: () => {
      setPublishState('live')
      notify('Flight timetable published to all systems!', 'success')
      qc.invalidateQueries({ queryKey: [ENTITY] })
      qc.invalidateQueries({ queryKey: ['activity-logs'] })
    },
    onError: (e) => notify(e.message, 'warning'),
  })

  const routes = useMemo(() => (data?.timetable.routes ?? []).filter((r) => !type || r.domestic === (type === 'domestic')), [data, type])
  const entries = routes.flatMap((r) => r.entries)
  const tables = useMemo(() => {
    const build = (list: TimetableRoute[], badge: 'domestic' | 'international') =>
      list.flatMap((r) => {
        const chunks = chunkRows(r.entries, MAX_ROWS, routeLabel(r))
        return chunks.map((rows, ci) => ({ key: `${r.origin}-${r.destination}-${ci}`, route: r, rows, ci, parts: chunks.length, badge }))
      })
    const dom = build(routes.filter((r) => r.domestic), 'domestic')
    const intl = build(routes.filter((r) => !r.domestic), 'international')
    const mixed: typeof dom = []
    for (let i = 0; i < Math.max(dom.length, intl.length); i++) {
      if (i < dom.length) mixed.push(dom[i])
      if (i < intl.length) mixed.push(intl[i])
    }
    return mixed
  }, [routes])

  const doExport = () => {
    if (!data) return notify('Generate a timetable first.', 'warning')
    if (exportState === 'busy') return
    setExportState('busy')
    window.setTimeout(() => {
      const rows: (string | number)[][] = [['Market', 'Route', 'Start Date', 'End Date', 'Flight Number', 'Operated By', 'Departure Time', 'Arrival Time', 'Terminal', 'Days of Operation']]
      for (const r of routes) for (const e of r.entries) rows.push([r.domestic ? 'Domestic' : 'International', routeLabel(r), fmtDMY(e.startDate), fmtDMY(e.endDate), flightNo(e.flightNumber), e.operatedBy, `${e.departureTime} (LT)`, arrivalText(e), e.departureTerminal, departureDays(e).map((d) => DAY2[d - 1]).join(', ')])
      downloadCsv(`Flight_Timetable_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`, rows)
      notify('Flight timetable exported successfully!', 'success')
      setExportState('done')
      window.setTimeout(() => setExportState('idle'), 1600)
    }, 500)
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])
  const unique = new Set(entries.map((e) => e.flightNumber)).size
  const covered = data ? Math.round((Date.parse(data.end) - Date.parse(data.start)) / DAY_MS) + 1 : 0

  return (
    <div className="tt-proto">
      <section className="gen-panel" id="genPanel">
        <div className="gen-head">
          <div className="gen-icon"><i className="fa-solid fa-calendar-plus" /></div>
          <div><h2>Generate Timetable</h2></div>
        </div>
        <div className="gen-fields">
          <DateRangePop start={range.start} end={range.end} onChange={(start, end) => setRange({ start, end })} />
        </div>
        <div className="gen-actions">
          <button className="gen-btn create" id="createBtn" onClick={create} disabled={generating}><i className="fa-solid fa-plus" />Create</button>
          <button className="gen-btn publish" id="publishBtn" disabled={!data || publish.isPending || publishState === 'live'} onClick={() => data && setConfirm(true)}>
            {publish.isPending ? <><i className="fa-solid fa-spinner fa-spin" />Publishing…</> : publishState === 'live' ? <><i className="fa-solid fa-circle-check" />Published</> : <><i className="fa-solid fa-paper-plane" />Publish</>}
          </button>
          <button className="gen-btn reset" id="clearFilterBtn" title="Reset" onClick={() => { if (!generating) { setRange({ start: '', end: '' }); setData(null); setPublishState('draft') } }}><i className="fa-solid fa-rotate-left" /></button>
          <button className="gen-btn reset" title="Published timetable versions" onClick={() => setShowHistory(true)}><i className="fa-solid fa-code-branch" /></button>
          <button className="gen-btn reset" title="Activity logs" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /></button>
        </div>
      </section>

      {generating && (
        <div className="gen-loading" id="genLoading" style={{ display: 'block' }}>
          <div className="gen-spinner" />
          <h3 id="genLoadingTitle">Generating timetable…</h3>
          <p id="genLoadingText">{progress.text}</p>
          <div className="gen-progress"><i id="genProgressBar" style={{ width: `${progress.pct}%` }} /></div>
        </div>
      )}

      {data && !generating && (
        <div id="timetableResults" style={{ display: 'block' }}>
          <div className="gen-bar">
            <div className="gen-summary" id="genSummary">
              <div className="gb-program">
                <span className="gb-label">Flight Program{publishState === 'live' ? ' · Live' : ''}</span>
                <div className="gb-range"><b>{nice(data.start)}</b><i className="fa-solid fa-arrow-right-long" /><b>{nice(data.end)}</b></div>
              </div>
              <div className="gb-stat"><div><b>{entries.length.toLocaleString()}</b><span>Flight entries</span></div></div>
              <div className="gb-stat"><div><b>{unique}</b><span>Flight numbers</span></div></div>
              <div className="gb-stat"><div><b>{routes.length}</b><span>Routes</span></div></div>
              <div className="gb-stat"><div><b>{covered.toLocaleString()}</b><span>Days covered</span></div></div>
            </div>
            <div className="gen-bar-actions">
              <div className="gen-filter">
                <span>Flight</span>
                <select id="flightTypeFilter" value={type} onChange={(e) => { setType(e.target.value as typeof type); notify(e.target.value ? `Showing ${e.target.value} flights only.` : 'Showing all flights.', 'info') }}>
                  <option value="">All flights</option>
                  <option value="domestic">Domestic</option>
                  <option value="international">International</option>
                </select>
              </div>
              <button className={`gen-export${exportState === 'busy' ? ' busy' : exportState === 'done' ? ' done' : ''}`} id="exportBtn" title="Export the current search result to Excel" onClick={doExport}>
                {exportState === 'busy' ? <><i className="fa-solid fa-spinner fa-spin" /><span>Exporting…</span></> : exportState === 'done' ? <><i className="fa-solid fa-circle-check" /><span>Exported</span></> : <><i className="fa-solid fa-file-arrow-down" /><span>Export Data</span></>}
              </button>
            </div>
          </div>
          {data.timetable.unpublishedSchedules > 0 && <p className="tt-note" style={{ fontSize: 12.5, color: '#64748b', margin: '0 4px 10px' }}>{data.timetable.unpublishedSchedules} active schedule{data.timetable.unpublishedSchedules === 1 ? ' is' : 's are'} still in Draft and left out of the timetable.</p>}
          <div id="domesticTablesContainer" style={{ display: 'block' }}>
            {tables.length === 0 && <div className="gen-empty"><h3>No flights in this period</h3><p>No published flights operate on these routes between the selected dates.</p></div>}
            {tables.map((t) => {
              const pal = PALETTE[t.badge]
              return (
                <div key={t.key} className={`flight-timetable-table ${t.badge}`} style={{ ['--h1' as string]: pal[0], ['--h2' as string]: pal[1], ['--c1' as string]: pal[2], ['--c2' as string]: pal[3] }}>
                  <div className="table-header">
                    <div className="route-title"><i className="fa-solid fa-plane" /><span>{routeLabel(t.route)}</span>{t.parts > 1 && <span className="part-tag">{t.ci + 1} / {t.parts}</span>}</div>
                    <span className={`flight-status-badge ${t.badge}`}><i className={`fa-solid ${t.badge === 'domestic' ? 'fa-house-flag' : 'fa-earth-asia'}`} />{t.badge.toUpperCase()}</span>
                  </div>
                  <table>
                    <thead><tr><th>Start Date</th><th>End Date</th><th>Flight Number</th><th>Operated By</th><th>Departure Time</th><th>Arrival Time</th><th>Terminal</th><th>Days of Operation</th></tr></thead>
                    <tbody>
                      {t.rows.map((e) => {
                        const dd = departureDays(e)
                        return (
                          <tr key={`${e.scheduleId}-${e.startDate}`}>
                            <td>{fmtDMY(e.startDate)}</td><td>{fmtDMY(e.endDate)}</td><td>{flightNo(e.flightNumber)}</td><td>{e.operatedBy}</td>
                            <td>{e.departureTime} (LT)</td><td>{arrivalText(e)}</td><td>{e.departureTerminal}</td>
                            <td><div className="days-operation">{DAY2.map((d, i) => <div key={d} className={`day-box${dd.includes((i + 1) as Weekday) ? ' selected' : ''}`}>{d}</div>)}</div></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )
            })}
          </div>
          <div id="internationalTablesContainer" style={{ display: 'none' }} />
        </div>
      )}

      <div className={`pub-overlay${confirm ? ' open' : ''}`} id="publishModal" onMouseDown={(e) => e.target === e.currentTarget && setConfirm(false)}>
        <div className="pub-card">
          <div className="pub-icon"><i className="fa-solid fa-file-arrow-up" /></div>
          <h3>Publish the Timetable?</h3>
          <p id="publishModalText">{data && <>This will make the timetable for <b>{long(data.start)} – {long(data.end)}</b> public. Do you want to proceed?</>}</p>
          <div className="pub-actions">
            <button type="button" className="pub-btn cancel" id="publishCancel" onClick={() => setConfirm(false)}>Cancel</button>
            <button type="button" className="pub-btn confirm" id="publishConfirm" onClick={() => { setConfirm(false); publish.mutate() }}>Confirm Publish</button>
          </div>
        </div>
      </div>
      <div id="notificationToast" className={`notification-toast ${note.kind}${note.show ? ' show' : ''}`}><i className="fa-solid fa-circle-info" /><span id="notificationMessage">{note.msg}</span></div>

      <VersionsModal show={showHistory} onHide={() => setShowHistory(false)} />
      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Flight Timetable" entityType={ENTITY} />
    </div>
  )
}

const fmtDateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function VersionsModal({ show, onHide }: { show: boolean; onHide: () => void }) {
  const q = useQuery({ queryKey: [ENTITY, 'publications'], queryFn: timetableApi.publications, enabled: show })
  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton><Modal.Title as="h5">Timetable Versions</Modal.Title></Modal.Header>
      <Modal.Body>
        {q.isLoading && <div className="text-muted"><i className="fa-solid fa-spinner fa-spin" /> Loading…</div>}
        {q.data && q.data.length === 0 && <div className="text-muted text-center py-3">No versions published yet.</div>}
        {q.data && q.data.length > 0 && (
          <table className="tl-table">
            <thead><tr><th>Version</th><th>Period</th><th>Content</th><th>Published</th><th>Note</th></tr></thead>
            <tbody>
              {q.data.map((p, i) => (
                <tr key={p.id}>
                  <td><strong>v{p.id}</strong>{i === 0 && <span className="state-tag current">Current</span>}</td>
                  <td className="small text-nowrap">{p.from} → {p.to}</td>
                  <td className="small">{p.routeCount} routes, {p.entryCount} flights</td>
                  <td className="small">{fmtDateTime(p.publishedAt)}<div className="text-muted">{p.publishedBy}</div></td>
                  <td className="small">{p.note || <span className="text-muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Modal.Body>
    </Modal>
  )
}
