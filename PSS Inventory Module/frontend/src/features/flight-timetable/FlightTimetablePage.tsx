import { useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { timetableApi } from '@/api/endpoints'
import type { Timetable, TimetableEntry, TimetableRoute, Weekday } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DayStrip } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { useToast } from '@/components/Toast'
import { exportCsv } from '@/utils/exportCsv'
import { daysText } from '@/utils/schedule'
import '../flight-schedules/flight-schedules.css'
import './timetable.css'

const ENTITY = 'timetable'
const MONTH3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_MS = 86400000
const nice = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d} ${MONTH3[+m - 1]} ${y}` }
const long = (iso: string) => { const [y, m, d] = iso.split('-'); return `${MONTH3[+m - 1]} ${d}, ${y}` }
const dmy = (iso: string) => iso.split('-').reverse().join('/')
const fmtDateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const flightNo = (n: string) => `${n.slice(0, 2)} ${n.slice(2)}`
const routeLabel = (r: TimetableRoute) => `${r.originCity} (${r.origin}) → ${r.destinationCity} (${r.destination})`
/** Weekdays the flight departs on: the operating days shifted by a next-day departure. */
const departureDays = (e: TimetableEntry): Weekday[] => e.operatingDays.map((d) => (((d - 1 + (e.departureDayOffset ?? 0)) % 7) + 1) as Weekday)
const arrivalText = (e: TimetableEntry) => `${e.arrivalTime} (${e.arrivalDayOffset > 0 ? `+${e.arrivalDayOffset}` : 'LT'})`

export function FlightTimetablePage() {
  const [range, setRange] = useState({ start: '', end: '' })
  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState({ pct: 0, text: 'Fetching flights' })
  const [data, setData] = useState<{ timetable: Timetable; start: string; end: string } | null>(null)
  const [type, setType] = useState<'' | 'domestic' | 'international'>('')
  const [publishState, setPublishState] = useState<'draft' | 'live'>('draft')
  const [confirm, setConfirm] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const qc = useQueryClient()

  const create = async () => {
    if (generating) return
    const { start, end } = range
    if (!start || !end) return toast.warning('Please select both start and end dates.')
    if (Date.parse(start) > Date.parse(end)) return toast.warning('Start date cannot be after end date!')
    const days = Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS) + 1
    if (days > 1100) return toast.warning('Please choose a timeframe of up to 3 years.')
    setGenerating(true)
    setData(null)
    setPublishState('draft')
    const steps = ['Connecting to schedule service…', 'Fetching flight schedules…', 'Resolving routes and aircraft…', 'Building timetable…']
    const duration = Math.min(4000, 800 + days * 6)
    const t0 = performance.now()
    const tick = window.setInterval(() => {
      const pct = Math.min(100, ((performance.now() - t0) / duration) * 100)
      setProgress({ pct, text: `${steps[Math.min(steps.length - 1, Math.floor(pct / 26))]} (${days.toLocaleString()} days)` })
    }, 60)
    try {
      const [timetable] = await Promise.all([timetableApi.get({ from: start, to: end }), new Promise((r) => setTimeout(r, duration))])
      setData({ timetable, start, end })
      setType('')
      toast.success('Timetable generated successfully.')
    } catch (e) {
      toast.warning((e as Error).message)
    } finally {
      window.clearInterval(tick)
      setGenerating(false)
    }
  }

  const publish = useMutation({
    mutationFn: () => timetableApi.publish({ from: data!.start, to: data!.end, note: '' }),
    onSuccess: () => {
      setPublishState('live')
      toast.success('Flight timetable published to all systems!')
      qc.invalidateQueries({ queryKey: [ENTITY] })
      qc.invalidateQueries({ queryKey: ['activity-logs'] })
    },
    onError: (e) => toast.warning(e.message),
  })

  const routes = useMemo(() => (data?.timetable.routes ?? []).filter((r) => !type || r.domestic === (type === 'domestic')), [data, type])
  const domestic = routes.filter((r) => r.domestic)
  const international = routes.filter((r) => !r.domestic)
  const entries = routes.flatMap((r) => r.entries)
  const unique = new Set(entries.map((e) => e.flightNumber)).size
  const covered = data ? Math.round((Date.parse(data.end) - Date.parse(data.start)) / DAY_MS) + 1 : 0

  const doExport = () => {
    if (!data) return toast.warning('Generate a timetable first.')
    const rows = routes.flatMap((r) => r.entries.map((e) => ({ r, e })))
    exportCsv(
      `Flight_Timetable_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`,
      [
        { header: 'Market', value: (x: { r: TimetableRoute; e: TimetableEntry }) => (x.r.domestic ? 'Domestic' : 'International') },
        { header: 'Route', value: (x) => routeLabel(x.r) },
        { header: 'Start Date', value: (x) => dmy(x.e.startDate) },
        { header: 'End Date', value: (x) => dmy(x.e.endDate) },
        { header: 'Flight Number', value: (x) => flightNo(x.e.flightNumber) },
        { header: 'Operated By', value: (x) => x.e.operatedBy },
        { header: 'Departure Time', value: (x) => `${x.e.departureTime} (LT)` },
        { header: 'Arrival Time', value: (x) => arrivalText(x.e) },
        { header: 'Terminal', value: (x) => x.e.departureTerminal },
        { header: 'Days of Operation', value: (x) => daysText(departureDays(x.e)) },
      ],
      rows,
    )
    toast.success('Flight timetable exported successfully!')
  }

  return (
    <>
      <PageHeader
        icon="fa-solid fa-calendar-days"
        title="Flight Timetable"
        subtitle="The commercial timetable, built from active, published flight schedules."
        actions={
          <>
            <button className="btn-app btn-app-primary" disabled={!data || publish.isPending || publishState === 'live'} onClick={() => data && setConfirm(true)}>
              {publish.isPending ? <><i className="fa-solid fa-spinner fa-spin" /> Publishing…</> : publishState === 'live' ? <><i className="fa-solid fa-circle-check" /> Published</> : <><i className="fa-solid fa-bullhorn" /> Publish Timetable</>}
            </button>
            <button className="btn-app btn-app-info" onClick={() => setShowHistory(true)} title="Published timetable versions"><i className="fa-solid fa-code-branch" /> Versions</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={doExport} disabled={!data} title="Export the current result"><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="tt-from">Start date</label>
            <input id="tt-from" type="date" className="input-app" value={range.start} onChange={(e) => setRange((s) => ({ ...s, start: e.target.value, end: s.end && s.end < e.target.value ? '' : s.end }))} />
          </div>
          <div className="filter-group">
            <label htmlFor="tt-to">End date</label>
            <input id="tt-to" type="date" min={range.start} className="input-app" value={range.end} onChange={(e) => setRange((s) => ({ ...s, end: e.target.value }))} />
          </div>
          <div className="filter-group d-flex flex-row align-items-end gap-2">
            <button className="btn-app btn-app-primary" onClick={create} disabled={generating}><i className="fa-solid fa-plus" /> Create</button>
            <button className="btn-app btn-app-outline" title="Reset" disabled={generating} onClick={() => { setRange({ start: '', end: '' }); setData(null); setPublishState('draft') }}><i className="fa-solid fa-rotate-left" /> Reset</button>
          </div>
          {data && !generating && (
            <div className="filter-group">
              <label htmlFor="tt-type">Flight</label>
              <select id="tt-type" className="input-app" value={type} onChange={(e) => { setType(e.target.value as typeof type); toast.success(e.target.value ? `Showing ${e.target.value} flights only.` : 'Showing all flights.') }}>
                <option value="">All flights</option>
                <option value="domestic">Domestic</option>
                <option value="international">International</option>
              </select>
            </div>
          )}
        </div>
      </section>

      {generating && (
        <div className="panel panel-body text-center">
          <h5><i className="fa-solid fa-spinner fa-spin" /> Generating timetable…</h5>
          <p className="text-muted mb-0">{progress.text}</p>
          <div className="tt-progress"><i style={{ width: `${progress.pct}%` }} /></div>
        </div>
      )}

      {data && !generating && (
        <>
          <div className="panel panel-body">
            <div className="tt-stats">
              <div><span>Flight Program{publishState === 'live' ? ' · Live' : ''}</span><div className="tt-program">{nice(data.start)} <i className="fa-solid fa-arrow-right" /> {nice(data.end)}</div></div>
              <div><b>{entries.length.toLocaleString()}</b><span>Flight entries</span></div>
              <div><b>{unique}</b><span>Flight numbers</span></div>
              <div><b>{routes.length}</b><span>Routes</span></div>
              <div><b>{covered.toLocaleString()}</b><span>Days covered</span></div>
            </div>
            {data.timetable.unpublishedSchedules > 0 && <div className="small text-muted mt-2">{data.timetable.unpublishedSchedules} active schedule{data.timetable.unpublishedSchedules === 1 ? ' is' : 's are'} still in Draft and left out of the timetable.</div>}
          </div>
          {routes.length === 0 && <div className="panel panel-body text-center text-muted"><strong>No flights in this period</strong><br />No published flights operate on these routes between the selected dates.</div>}
          {domestic.length > 0 && <RouteSection title="Domestic" routes={domestic} />}
          {international.length > 0 && <RouteSection title="International" routes={international} />}
        </>
      )}

      <ConfirmModal show={confirm} title="Publish the Timetable?" confirmLabel="Confirm Publish" onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); publish.mutate() }}>
        {data && <>This will make the timetable for <b>{long(data.start)} – {long(data.end)}</b> public. Do you want to proceed?</>}
      </ConfirmModal>
      <VersionsModal show={showHistory} onHide={() => setShowHistory(false)} />
      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Flight Timetable" entityType={ENTITY} />
    </>
  )
}

function RouteSection({ title, routes }: { title: string; routes: TimetableRoute[] }) {
  return (
    <section className="tt-section">
      <h2 className="tt-section-title">{title} <span>{routes.length} routes</span></h2>
      <div className="tt-routes">
        {routes.map((r) => (
          <article key={`${r.origin}-${r.destination}`} className="panel tt-route">
            <header>
              <span className="route-cell"><strong>{r.originCity}</strong> <i className="fa-solid fa-arrow-right" /> <strong>{r.destinationCity}</strong></span>
              <span className="text-muted small">{r.origin}–{r.destination}</span>
            </header>
            <div className="table-responsive">
              <table className="tl-table tt-table">
                <thead>
                  <tr><th>Flight</th><th>Operated by</th><th>Departs</th><th>Arrives</th><th>Terminal</th><th>Days</th><th>Valid</th></tr>
                </thead>
                <tbody>
                  {r.entries.map((e) => (
                    <tr key={`${e.scheduleId}-${e.startDate}`}>
                      <td><span className="flight-no">{flightNo(e.flightNumber)}</span></td>
                      <td className="small">{e.operatedBy}</td>
                      <td><strong>{e.departureTime}</strong> <span className="small text-muted">(LT)</span></td>
                      <td><strong>{arrivalText(e)}</strong></td>
                      <td className="small">{e.departureTerminal}</td>
                      <td><DayStrip days={departureDays(e)} /></td>
                      <td className="small text-nowrap">{dmy(e.startDate)}<br />{dmy(e.endDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function VersionsModal({ show, onHide }: { show: boolean; onHide: () => void }) {
  const q = useQuery({ queryKey: [ENTITY, 'publications'], queryFn: timetableApi.publications, enabled: show })
  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton><Modal.Title as="h5">Timetable Versions</Modal.Title></Modal.Header>
      <Modal.Body>
        {q.isLoading && <div className="text-muted"><i className="fa-solid fa-spinner fa-spin" /> Loading…</div>}
        {q.data && q.data.length === 0 && <div className="text-muted text-center py-3">No versions published yet.</div>}
        {q.data && q.data.length > 0 && (
          <table className="tl-table tt-table">
            <thead><tr><th>Version</th><th>Period</th><th>Content</th><th>Published</th><th>Note</th></tr></thead>
            <tbody>
              {q.data.map((p, i) => (
                <tr key={p.id}>
                  <td><strong>v{p.id}</strong>{i === 0 && <span className="state-tag current ms-2">Current</span>}</td>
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
