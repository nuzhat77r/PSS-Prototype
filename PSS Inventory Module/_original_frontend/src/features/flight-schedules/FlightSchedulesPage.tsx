import { useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { aircraftConfigsApi, flightSchedulesApi } from '@/api/endpoints'
import type { FlightSchedule, FlightScheduleFilters, ScheduleFlag, Weekday } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { DayPicker, DayStrip } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { daysText, departureText, routeOf } from '@/utils/schedule'
import { FLAGS, SCHEDULE_ENTITY, scheduleHooks } from './hooks'
import { ExtendModal, FlagModal, SplitModal } from './ScheduleModals'
import './flight-schedules.css'

const PAGE_SIZE = 15
const NO_FILTERS = { flightNumber: '', aircraftRegistration: '', origin: '', destination: '', from: '', to: '', salesOpen: '' as '' | 'true', published: '' as '' | 'true' | 'false', status: '' as FlightScheduleFilters['status'] }

export function FlightSchedulesPage() {
  const [f, setF] = useState(NO_FILTERS)
  const [days, setDays] = useState<Weekday[]>([])
  const [page, setPage] = useState(1)
  const [flagTarget, setFlagTarget] = useState<{ schedule: FlightSchedule; flag: ScheduleFlag } | null>(null)
  const [splitting, setSplitting] = useState<FlightSchedule | null>(null)
  const [extending, setExtending] = useState<FlightSchedule | null>(null)
  const [deleting, setDeleting] = useState<FlightSchedule | null>(null)
  const [history, setHistory] = useState<FlightSchedule | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }) })

  const fn = useDebouncedValue(f.flightNumber, 250)
  const query: FlightScheduleFilters = {
    ...f,
    flightNumber: fn,
    salesOpen: f.salesOpen === 'true' ? true : '',
    published: f.published === '' ? '' : f.published === 'true',
    days: days.join(','),
    page,
    pageSize: PAGE_SIZE,
  }
  const { data, isFetching, error } = scheduleHooks.useList(query)
  const remove = scheduleHooks.useRemove()
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const set = (k: keyof typeof NO_FILTERS, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }
  const hasFilters = Object.values(f).some(Boolean) || days.length > 0
  const airportFilter = [{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]

  const handleExport = async () => {
    try {
      const rows = await flightSchedulesApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'flight_schedules.csv',
        [
          { header: 'Flight', value: (r: FlightSchedule) => r.flightNumber },
          { header: 'Route', value: (r) => routeOf(r.legs).join('-') },
          { header: 'Departure', value: (r) => (r.legs[0] ? departureText(r.legs[0]) : '') },
          { header: 'Arrival', value: (r) => r.legs[r.legs.length - 1]?.arrivalTime ?? '' },
          { header: 'Aircraft', value: (r) => `${r.aircraftType} (${r.aircraftRegistration})` },
          { header: 'Days', value: (r) => daysText(r.operatingDays) },
          { header: 'Start', value: (r) => r.startDate },
          { header: 'End', value: (r) => r.endDate },
          { header: 'Flights', value: (r) => r.flightCount },
          ...(Object.keys(FLAGS) as ScheduleFlag[]).map((k) => ({ header: FLAGS[k].label, value: (r: FlightSchedule) => (FLAGS[k].get(r) ? FLAGS[k].on : FLAGS[k].off) })),
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const flagCell = (flag: ScheduleFlag) => (s: FlightSchedule) => {
    const on = FLAGS[flag].get(s)
    return (
      <button type="button" className={`flag-toggle ${on ? 'on' : 'off'}`} onClick={() => setFlagTarget({ schedule: s, flag })} title={`Change ${FLAGS[flag].label.toLowerCase()}`}>
        <i className={`fa-solid ${on ? 'fa-circle-check' : 'fa-circle-xmark'}`} />
        {on ? FLAGS[flag].on : FLAGS[flag].off}
      </button>
    )
  }

  const columns: Column<FlightSchedule>[] = [
    {
      key: 'schedule',
      header: 'Schedule',
      render: (s) => (
        <div>
          <Link to={`/flights/schedules/${s.id}/edit`} className="flight-no">{s.flightNumber}</Link>
          <div className="route-cell small">
            {routeOf(s.legs).map((c, i) => <span key={i}>{i > 0 && <i className="fa-solid fa-arrow-right mx-1" />}{c}</span>)}
            <span className="text-muted ms-2">{s.legs[0] ? departureText(s.legs[0]) : ''}–{s.legs[s.legs.length - 1]?.arrivalTime}{s.legs[s.legs.length - 1]?.arrivalDayOffset ? ` +${s.legs[s.legs.length - 1].arrivalDayOffset}` : ''}</span>
          </div>
        </div>
      ),
    },
    { key: 'aircraft', header: 'Aircraft', render: (s) => <div><div className="small">{s.aircraftType}</div><code className="reg">{s.aircraftRegistration}</code></div> },
    { key: 'days', header: 'Days', align: 'center', render: (s) => <DayStrip days={s.operatingDays} /> },
    { key: 'period', header: 'Validity', render: (s) => <div className="small"><div>{s.startDate} → {s.endDate}</div><div className="text-muted">{s.flightCount} flights</div></div> },
    { key: 'status', header: 'Flight', align: 'center', render: flagCell('status') },
    { key: 'sales', header: 'Sales', align: 'center', render: flagCell('salesOpen') },
    { key: 'wci', header: 'Web CI', align: 'center', render: flagCell('webCheckin') },
    { key: 'pub', header: 'Publish', align: 'center', render: flagCell('published') },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '90px',
      render: (s) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => navigate(`/flights/schedules/${s.id}/edit`)}><i className="fa-solid fa-pencil" /></button>
          <Dropdown align="end">
            <Dropdown.Toggle as="button" className="action-btn no-caret" title="More actions" aria-label={`More actions for ${s.flightNumber}`}>
              <i className="fa-solid fa-ellipsis-vertical" />
            </Dropdown.Toggle>
            <Dropdown.Menu className="small">
              <Dropdown.Item onClick={() => setSplitting(s)}><i className="fa-solid fa-code-branch me-2" />Split</Dropdown.Item>
              <Dropdown.Item onClick={() => setExtending(s)}><i className="fa-solid fa-arrows-left-right-to-line me-2" />Extend</Dropdown.Item>
              <Dropdown.Item onClick={() => setHistory(s)}><i className="fa-solid fa-clock-rotate-left me-2" />History</Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item className="text-danger" onClick={() => setDeleting(s)}><i className="fa-solid fa-trash me-2" />Delete</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-calendar-week"
        title="Flight Schedules"
        subtitle="Recurring schedules: validity, days of operation, aircraft and legs. Each generates dated flights."
        actions={
          <>
            <Link to="/flights/schedules/new" className="btn-app btn-app-primary text-decoration-none"><i className="fa-solid fa-plus" /> Add Schedule</Link>
            <Link to="/flights/schedules/jobs" className="btn-app btn-app-outline text-decoration-none"><i className="fa-solid fa-gears" /> Background Jobs</Link>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <h2 className="panel-title">
          <i className="fa-solid fa-filter" /> Filters
          {hasFilters && <button className="btn btn-link btn-sm ms-auto p-0" onClick={() => { setF(NO_FILTERS); setDays([]); setPage(1) }}>Clear filters</button>}
        </h2>
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="fs-fn">Flight number</label>
            <input id="fs-fn" className="input-app" placeholder="e.g. BS101" value={f.flightNumber} onChange={(e) => set('flightNumber', e.target.value.toUpperCase())} />
          </div>
          <div className="filter-group">
            <label htmlFor="fs-reg">Aircraft</label>
            <select id="fs-reg" className="input-app" value={f.aircraftRegistration} onChange={(e) => set('aircraftRegistration', e.target.value)}>
              <option value="">All aircraft</option>
              {(fleet.data?.items ?? []).map((a) => <option key={a.id} value={a.registration}>{a.registration} · {a.aircraftType}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="fs-org">From airport</label>
            <SearchableSelect id="fs-org" options={airportFilter} value={f.origin} onChange={(v) => set('origin', v)} placeholder="Any" />
          </div>
          <div className="filter-group">
            <label htmlFor="fs-dst">To airport</label>
            <SearchableSelect id="fs-dst" options={airportFilter} value={f.destination} onChange={(v) => set('destination', v)} placeholder="Any" />
          </div>
          <div className="filter-group">
            <label htmlFor="fs-from">Operating between</label>
            <input id="fs-from" type="date" className="input-app" value={f.from} onChange={(e) => set('from', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="fs-to">and</label>
            <input id="fs-to" type="date" className="input-app" value={f.to} onChange={(e) => set('to', e.target.value)} />
          </div>
        </div>
        <div className="d-flex flex-wrap gap-4 align-items-end mt-3">
          <div>
            <div className="form-label-app">Operates on</div>
            <DayPicker value={days} onChange={(d) => { setDays(d); setPage(1) }} label="Operates on" />
          </div>
          <div className="filter-group">
            <label htmlFor="fs-status">Flight status</label>
            <select id="fs-status" className="input-app" value={f.status} onChange={(e) => set('status', e.target.value)}>
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="fs-pub">Publication</label>
            <select id="fs-pub" className="input-app" value={f.published} onChange={(e) => set('published', e.target.value)}>
              <option value="">All</option>
              <option value="true">Published</option>
              <option value="false">Unpublished</option>
            </select>
          </div>
          <label className="check-row mb-2">
            <input type="checkbox" checked={f.salesOpen === 'true'} onChange={(e) => set('salesOpen', e.target.checked ? 'true' : '')} />
            <span>Only open for sale</span>
          </label>
        </div>
      </section>

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(s) => s.id}
        loading={isFetching}
        error={error}
        emptyMessage="No schedules match the current filters"
        footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
      />

      <FlagModal key={flagTarget ? `${flagTarget.schedule.id}-${flagTarget.flag}` : 'none'} target={flagTarget} onClose={() => setFlagTarget(null)} />
      <SplitModal key={splitting?.id ?? 'no-split'} schedule={splitting} onClose={() => setSplitting(null)} />
      <ExtendModal key={extending?.id ?? 'no-extend'} schedule={extending} onClose={() => setExtending(null)} />

      <ConfirmModal
        show={deleting !== null}
        title="Delete Schedule"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.flightNumber} schedule deleted`)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        {deleting && (
          <p className="mb-0">
            Delete <strong>{deleting.flightNumber}</strong> {routeOf(deleting.legs).join(' → ')} ({deleting.startDate} → {deleting.endDate}, {deleting.flightCount} flights)? This cannot be undone.
          </p>
        )}
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Flight Schedules" entityType={SCHEDULE_ENTITY} />
      <ActivityLogModal show={history !== null} onHide={() => setHistory(null)} title={`History ${history?.flightNumber ?? ''}`} entityType={SCHEDULE_ENTITY} entityId={history?.id} />
    </>
  )
}
