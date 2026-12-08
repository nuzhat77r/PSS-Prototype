import { useState } from 'react'
import { Modal } from 'react-bootstrap'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { timetableApi } from '@/api/endpoints'
import type { TimetableEntry, TimetableFilters, TimetableRoute } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DayStrip } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'
import { addDays, daysText, departureText, isoDate } from '@/utils/schedule'
import '../flight-schedules/flight-schedules.css'
import './timetable.css'

const ENTITY = 'timetable'
const today = isoDate(new Date())
const fmtDateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function FlightTimetablePage() {
  const [f, setF] = useState<Required<TimetableFilters>>({ from: today, to: addDays(today, 90), type: '', origin: '', destination: '' })
  const [publishing, setPublishing] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()
  const rangeError = f.from && f.to && f.to < f.from ? 'End date must be on or after the start date' : ''
  const q = useQuery({ queryKey: [ENTITY, f], queryFn: () => timetableApi.get(f), enabled: !rangeError && !!f.from && !!f.to, placeholderData: (p) => p })
  const set = <K extends keyof TimetableFilters>(k: K, v: TimetableFilters[K]) => setF((s) => ({ ...s, [k]: v }))
  const airportFilter = [{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]

  const data = q.data
  const routes = data?.routes ?? []
  const domestic = routes.filter((r) => r.domestic)
  const international = routes.filter((r) => !r.domestic)
  const entryCount = routes.reduce((n, r) => n + r.entries.length, 0)
  const pub = data?.latestPublication

  const handleExport = () => {
    const rows = routes.flatMap((r) => r.entries.map((e) => ({ r, e })))
    if (!rows.length) return toast.error('Nothing to export for these filters')
    exportCsv(
      `flight_timetable_${f.from}_${f.to}.csv`,
      [
        { header: 'Market', value: (x: { r: TimetableRoute; e: TimetableEntry }) => (x.r.domestic ? 'Domestic' : 'International') },
        { header: 'Origin', value: (x) => x.r.origin },
        { header: 'Destination', value: (x) => x.r.destination },
        { header: 'Flight', value: (x) => x.e.flightNumber },
        { header: 'Operated by', value: (x) => x.e.operatedBy },
        { header: 'Via', value: (x) => x.e.via.join(' ') },
        { header: 'Departure', value: (x) => departureText(x.e) },
        { header: 'Arrival', value: (x) => x.e.arrivalTime + (x.e.arrivalDayOffset ? ` +${x.e.arrivalDayOffset}` : '') },
        { header: 'Dep. terminal', value: (x) => x.e.departureTerminal },
        { header: 'Arr. terminal', value: (x) => x.e.arrivalTerminal },
        { header: 'Aircraft', value: (x) => x.e.aircraftType },
        { header: 'Days', value: (x) => daysText(x.e.operatingDays) },
        { header: 'From', value: (x) => x.e.startDate },
        { header: 'To', value: (x) => x.e.endDate },
      ],
      rows,
    )
  }

  return (
    <>
      <PageHeader
        icon="fa-solid fa-calendar-days"
        title="Flight Timetable"
        subtitle="The commercial timetable, built from active, published flight schedules."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setPublishing(true)} disabled={!!rangeError}><i className="fa-solid fa-bullhorn" /> Publish Timetable</button>
            <button className="btn-app btn-app-info" onClick={() => setShowHistory(true)}><i className="fa-solid fa-code-branch" /> Versions</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      {data && (
        <div className={`tt-status${!pub ? ' none' : data.changedSincePublication ? ' stale' : ' ok'}`} role="status">
          <i className={`fa-solid ${!pub ? 'fa-circle-info' : data.changedSincePublication ? 'fa-triangle-exclamation' : 'fa-circle-check'}`} />
          <div>
            {!pub ? (
              <strong>The timetable hasn’t been published yet.</strong>
            ) : (
              <>
                <strong>Version {pub.id}</strong> published {fmtDateTime(pub.publishedAt)} by {pub.publishedBy}, covering {pub.from} → {pub.to} ({pub.routeCount} routes, {pub.entryCount} flights).{' '}
                {data.changedSincePublication ? <strong>Schedules have changed since; republish to update channels.</strong> : 'Up to date with the schedules.'}
              </>
            )}
            {data.unpublishedSchedules > 0 && (
              <div className="small mt-1">
                {data.unpublishedSchedules} active schedule{data.unpublishedSchedules === 1 ? ' is' : 's are'} unpublished and left out. Publish them in <Link to="/flights/schedules">Flight Schedules</Link>.
              </div>
            )}
          </div>
        </div>
      )}

      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="tt-from">From</label>
            <input id="tt-from" type="date" className="input-app" value={f.from} onChange={(e) => set('from', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="tt-to">To</label>
            <input id="tt-to" type="date" min={f.from} className={`input-app${rangeError ? ' is-invalid' : ''}`} value={f.to} onChange={(e) => set('to', e.target.value)} />
            {rangeError && <div className="field-error">{rangeError}</div>}
          </div>
          <div className="filter-group">
            <label htmlFor="tt-type">Market</label>
            <select id="tt-type" className="input-app" value={f.type} onChange={(e) => set('type', e.target.value as TimetableFilters['type'])}>
              <option value="">All</option>
              <option value="domestic">Domestic</option>
              <option value="international">International</option>
            </select>
          </div>
          <div className="filter-group"><label htmlFor="tt-org">Origin</label><SearchableSelect id="tt-org" options={airportFilter} value={f.origin} onChange={(v) => set('origin', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="tt-dst">Destination</label><SearchableSelect id="tt-dst" options={airportFilter} value={f.destination} onChange={(v) => set('destination', v)} placeholder="Any" /></div>
        </div>
      </section>

      {q.error && <div className="alert alert-danger">{q.error.message}</div>}
      {q.isLoading && <div className="text-muted p-3"><i className="fa-solid fa-spinner fa-spin" /> Loading…</div>}
      {data && (
        <p className="entries-info mb-2">
          {routes.length} routes, {entryCount} flights between {f.from} and {f.to}
          {q.isFetching && <i className="fa-solid fa-spinner fa-spin ms-2" />}
        </p>
      )}
      {data && routes.length === 0 && <div className="panel panel-body text-center text-muted">No published flights operate on these routes in this period.</div>}
      {domestic.length > 0 && <RouteSection title="Domestic" routes={domestic} />}
      {international.length > 0 && <RouteSection title="International" routes={international} />}

      {publishing && <PublishModal from={f.from} to={f.to} onClose={() => setPublishing(false)} />}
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
                  <tr><th>Flight</th><th>Departs</th><th>Arrives</th><th>Aircraft</th><th>Days</th><th>Valid</th></tr>
                </thead>
                <tbody>
                  {r.entries.map((e) => (
                    <tr key={`${e.scheduleId}`}>
                      <td>
                        <Link className="flight-no" to={`/flights/schedules/${e.scheduleId}/edit`}>{e.flightNumber}</Link>
                        {e.via.length > 0 ? <div className="small text-muted">via {e.via.join(', ')}</div> : <div className="small text-muted">Non-stop</div>}
                      </td>
                      <td><strong>{e.departureTime}</strong>{!!e.departureDayOffset && <sup className="tt-plus" title={`Departs ${e.departureDayOffset} day${e.departureDayOffset > 1 ? 's' : ''} after the operating day`}>+{e.departureDayOffset}</sup>}{e.departureTerminal && <div className="small text-muted">Terminal {e.departureTerminal}</div>}</td>
                      <td>
                        <strong>{e.arrivalTime}</strong>
                        {e.arrivalDayOffset > 0 && <sup className="tt-plus" title={`Arrives ${e.arrivalDayOffset} day${e.arrivalDayOffset > 1 ? 's' : ''} later`}>+{e.arrivalDayOffset}</sup>}
                        {e.arrivalTerminal && <div className="small text-muted">Terminal {e.arrivalTerminal}</div>}
                      </td>
                      <td className="small">{e.aircraftType}</td>
                      <td><DayStrip days={e.operatingDays} /></td>
                      <td className="small text-nowrap">{e.startDate}<br />{e.endDate}</td>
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

function PublishModal({ from: initialFrom, to: initialTo, onClose }: { from: string; to: string; onClose: () => void }) {
  const [v, setV] = useState({ from: initialFrom, to: initialTo, note: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const toast = useToast()
  const qc = useQueryClient()
  const publish = useMutation({
    mutationFn: () => timetableApi.publish(v),
    onSuccess: (p) => {
      toast.success(`Timetable version ${p.id} published: ${p.routeCount} routes, ${p.entryCount} flights`)
      qc.invalidateQueries({ queryKey: [ENTITY] })
      qc.invalidateQueries({ queryKey: ['activity-logs'] })
      onClose()
    },
    onError: (e) => {
      const fe = fieldErrors(e)
      if (fe) setErrors(fe)
      else toast.error(e.message)
    },
  })
  const set = (k: keyof typeof v, val: string) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors({})
  }
  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  return (
    <ConfirmModal show title="Publish Timetable" confirmLabel="Publish" busy={publish.isPending} onCancel={onClose} onConfirm={() => publish.mutate()}>
      <p className="small text-muted">Publishing snapshots every published schedule operating in this period as a new timetable version for distribution. Market and airport filters don’t apply.</p>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="pub-from">From *</label>
          <input id="pub-from" type="date" className={`input-app${errors.from ? ' is-invalid' : ''}`} value={v.from} onChange={(e) => set('from', e.target.value)} />
          {err('from')}
        </div>
        <div className="field">
          <label htmlFor="pub-to">To *</label>
          <input id="pub-to" type="date" min={v.from} className={`input-app${errors.to ? ' is-invalid' : ''}`} value={v.to} onChange={(e) => set('to', e.target.value)} />
          {err('to')}
        </div>
      </div>
      <div className="field mb-0">
        <label htmlFor="pub-note">Note</label>
        <input id="pub-note" className={`input-app${errors.note ? ' is-invalid' : ''}`} maxLength={200} placeholder="e.g. Winter schedule update" value={v.note} onChange={(e) => set('note', e.target.value)} />
        {err('note')}
      </div>
    </ConfirmModal>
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
