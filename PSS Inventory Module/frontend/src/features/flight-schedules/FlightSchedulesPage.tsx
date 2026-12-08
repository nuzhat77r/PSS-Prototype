import { useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { aircraftConfigsApi, aircraftTypesApi, flightSchedulesApi } from '@/api/endpoints'
import type { CodeshareType, FlightSchedule, FlightScheduleFilters, ScheduleFlag, SsimStatus, Weekday } from '@/api/types'
import { DataTable, type Column } from '@/components/DataTable'
import { DayPicker, DayStrip } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { Tooltip } from '@/components/Tooltip'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { daysText, routeOf, toMinutes } from '@/utils/schedule'
import { ActivityLogs } from './ActivityLogs'
import { DeleteModal, ExtendModal, HistoryModal, PublishModal, SplitModal, StatusConfirmModal } from './FsModals'
import { fmtDMY, hhmm } from './fsUtils'
import { FLAGS, scheduleHooks, SCHEDULE_ENTITY } from './hooks'
import './flight-schedules.css'

const PAGE_SIZE = 15

const NO_FILTERS = {
  airline: 'BS', number: '', types: [] as string[], reg: '', gmt: false,
  codeshare: '' as CodeshareType, partnerCode: '', partnerNo: '',
  dep: '', conn: '', arr: '', from: '', to: '', ssim: '' as SsimStatus | '',
  openOnly: false, publishable: false, draftOnly: false, multilegs: false,
}

/** Shifts "HH:MM" by the airport's GMT offset when the list is shown in GMT (LT = local time at that airport). */
const shown = (time: string, gmt: boolean, offsetHours: number) => (gmt && time ? hhmm(toMinutes(time) - Math.round(offsetHours * 60)) : time)

export function FlightSchedulesPage() {
  const [f, setF] = useState(NO_FILTERS)
  const [days, setDays] = useState<Weekday[]>([])
  const [page, setPage] = useState(1)
  const [flagTarget, setFlagTarget] = useState<{ schedule: FlightSchedule; flag: ScheduleFlag; current: boolean } | null>(null)
  const [publishing, setPublishing] = useState<FlightSchedule | null>(null)
  const [splitting, setSplitting] = useState<FlightSchedule | null>(null)
  const [extending, setExtending] = useState<FlightSchedule | null>(null)
  const [deleting, setDeleting] = useState<FlightSchedule | null>(null)
  const [history, setHistory] = useState<FlightSchedule | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const types = useQuery({ queryKey: ['aircraft-types', 'list', { pageSize: 1000 }], queryFn: () => aircraftTypesApi.list({ pageSize: 1000 }), staleTime: 60_000 })

  const number = useDebouncedValue(f.number, 250)
  const partnerNo = useDebouncedValue(f.partnerNo, 250)
  const query: FlightScheduleFilters = {
    flightNumber: number ? `${f.airline}${number}` : f.airline,
    aircraftRegistration: f.reg,
    aircraftTypes: f.types.join(','),
    origin: f.dep, destination: f.arr, connecting: f.conn,
    multilegs: f.multilegs || '',
    from: f.from, to: f.to,
    codeshareType: f.codeshare, ssimStatus: f.ssim,
    partnerCode: f.partnerCode, partnerNumber: partnerNo,
    days: days.join(','),
    salesOpen: f.openOnly || '', publishable: f.publishable || '', draft: f.draftOnly || '',
    page, pageSize: PAGE_SIZE,
  }
  const { data, isFetching, error } = scheduleHooks.useList(query)
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const set = <K extends keyof typeof NO_FILTERS>(k: K, v: (typeof NO_FILTERS)[K]) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }
  const airportFilter = [{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]
  const typeOptions = (types.data?.items ?? []).map((t) => ({ code: t.code, name: t.description }))
  const offset = (code: string) => airports.byCode.get(code)?.gmtOffsetHours ?? 6
  const hasFilters = JSON.stringify(f) !== JSON.stringify(NO_FILTERS) || days.length > 0
  const typesLabel = f.types.length === 0 ? 'All aircraft types' : f.types.length === typeOptions.length ? 'All aircraft types' : `${f.types.length} selected`

  const handleExport = async () => {
    try {
      const rows = await flightSchedulesApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'flight_schedules.csv',
        [
          { header: 'Flight', value: (r: FlightSchedule) => r.flightNumber },
          { header: 'Route', value: (r) => routeOf(r.legs).join('-') },
          { header: 'Departure', value: (r) => r.legs[0]?.departureTime ?? '' },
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

  const flagCell = (flag: ScheduleFlag, titleOn: string, titleOff: string) => (s: FlightSchedule) => {
    const on = FLAGS[flag].get(s)
    return (
      <button type="button" className={`flag-toggle ${on ? 'on' : 'off'}`} title={on ? titleOn : titleOff} onClick={() => setFlagTarget({ schedule: s, flag, current: on })}>
        <i className={`fa-solid ${on ? 'fa-circle-check' : 'fa-circle-xmark'}`} />
        {on ? FLAGS[flag].on : FLAGS[flag].off}
      </button>
    )
  }

  const columns: Column<FlightSchedule>[] = [
    {
      key: 'schedule',
      header: 'Schedule',
      render: (s) => {
        const first = s.legs[0]
        const last = s.legs[s.legs.length - 1]
        const dep = first ? shown(first.departureTime, f.gmt, offset(first.origin)) : ''
        const arr = last ? shown(last.arrivalTime, f.gmt, offset(last.destination)) : ''
        return (
          <div>
            <Link to={`/flights/schedules/${s.id}/edit`} className="flight-no d-block">{s.flightNumber}</Link>
            <div className="route-cell small">
              {routeOf(s.legs).map((c, i) => <span key={i}>{i > 0 && <i className="fa-solid fa-arrow-right mx-1" />}{c}</span>)}
              <span className="text-muted ms-2">{dep} → {arr}{last?.arrivalDayOffset ? ` +${last.arrivalDayOffset}` : ''} {f.gmt ? 'GMT' : 'LT'}</span>
            </div>
          </div>
        )
      },
    },
    { key: 'aircraft', header: 'Aircraft', render: (s) => <div><div className="small">{s.aircraftType}</div><code className="reg">{s.aircraftRegistration}</code></div> },
    { key: 'days', header: 'Operating Days', align: 'center', render: (s) => <DayStrip days={s.operatingDays} /> },
    { key: 'period', header: 'Schedule Period', render: (s) => <div className="small" title={`${s.flightCount} flight${s.flightCount === 1 ? '' : 's'}`}><div>{fmtDMY(s.startDate)} → {fmtDMY(s.endDate)}</div><div className="text-muted">{s.flightCount} flight{s.flightCount === 1 ? '' : 's'}</div></div> },
    { key: 'status', header: 'Flight Status', align: 'center', render: flagCell('status', 'Flight is active', 'Flight is inactive') },
    { key: 'sales', header: 'Sales Status', align: 'center', render: flagCell('salesOpen', 'Sales are open', 'Sales are closed') },
    { key: 'wci', header: 'Web Check-in', align: 'center', render: flagCell('webCheckin', 'Web check-in is on', 'Web check-in is off') },
    {
      key: 'pub',
      header: 'Published to GDS/OAG',
      align: 'center',
      render: (s) =>
        s.published ? (
          <Tooltip content="This schedule is published and cannot be unpublished or moved to draft."><span className="status-badge status-active">Published</span></Tooltip>
        ) : (
          <button type="button" className="status-badge status-warning border-0" title="Click to Publish" onClick={() => setPublishing(s)}>Draft</button>
        ),
    },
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
              <Dropdown.Item onClick={() => setSplitting(s)}><i className="fa-solid fa-code-branch me-2" />Split Schedule</Dropdown.Item>
              <Dropdown.Item onClick={() => setExtending(s)}><i className="fa-solid fa-calendar-plus me-2" />Extend Schedule</Dropdown.Item>
              <Dropdown.Item onClick={() => setHistory(s)}><i className="fa-solid fa-clock-rotate-left me-2" />Activity logs</Dropdown.Item>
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
            <Link to="/flights/schedules/new" className="btn-app btn-app-primary text-decoration-none"><i className="fa-solid fa-plus" /> Add Flight Schedule</Link>
            <Link to="/flights/schedules/jobs" className="btn-app btn-app-outline text-decoration-none"><i className="fa-solid fa-gears" /> Background Jobs</Link>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <h2 className="panel-title">
          <i className="fa-solid fa-filter" /> Filters
          {hasFilters && <button className="btn btn-link btn-sm ms-auto p-0" onClick={() => { setF(NO_FILTERS); setDays([]); setPage(1) }}>Reset</button>}
        </h2>
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="fs-fn">Flight number</label>
            <div className="d-flex gap-1">
              <input aria-label="Airline code" className="input-app" style={{ width: 56, textAlign: 'center', flex: 'none' }} value={f.airline} maxLength={2} onChange={(e) => set('airline', e.target.value.toUpperCase().slice(0, 2))} />
              <input id="fs-fn" className="input-app" placeholder="e.g. 101" value={f.number} onChange={(e) => set('number', e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
            </div>
          </div>
          <div className="filter-group">
            <label>Aircraft type</label>
            <Dropdown autoClose="outside">
              <Dropdown.Toggle as="button" type="button" className="input-app text-start w-100 no-caret d-flex justify-content-between align-items-center">
                <span>{typesLabel}</span><i className="fa-solid fa-chevron-down small" />
              </Dropdown.Toggle>
              <Dropdown.Menu className="small px-2" style={{ maxHeight: 280, overflowY: 'auto', minWidth: 260 }}>
                <label className="check-row mb-1"><input type="checkbox" checked={typeOptions.length > 0 && f.types.length === typeOptions.length} onChange={(e) => set('types', e.target.checked ? typeOptions.map((t) => t.code) : [])} /><span>Select All</span></label>
                {typeOptions.map((a) => (
                  <label className="check-row mb-1" key={a.code}><input type="checkbox" checked={f.types.includes(a.code)} onChange={(e) => set('types', e.target.checked ? [...f.types, a.code] : f.types.filter((x) => x !== a.code))} /><span>{a.code} - {a.name}</span></label>
                ))}
              </Dropdown.Menu>
            </Dropdown>
          </div>
          <div className="filter-group">
            <label htmlFor="fs-reg">Aircraft registration</label>
            <select id="fs-reg" className="input-app" value={f.reg} onChange={(e) => set('reg', e.target.value)}>
              <option value="">All registrations</option>
              {(fleet.data?.items ?? []).map((a) => <option key={a.id} value={a.registration}>{a.registration}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label>Display in</label>
            <div className="d-flex gap-3 pt-1">
              <label className="check-row mb-0"><input type="checkbox" checked={f.gmt} onChange={(e) => set('gmt', e.target.checked)} /><span>GMT</span></label>
              <label className="check-row mb-0"><input type="checkbox" checked={!f.gmt} onChange={(e) => set('gmt', !e.target.checked)} /><span>LT</span></label>
            </div>
          </div>
          <div className="filter-group">
            <label htmlFor="fs-cs">Codeshare type</label>
            <select id="fs-cs" className="input-app" value={f.codeshare} onChange={(e) => set('codeshare', e.target.value as CodeshareType)}>
              <option value="">Nothing selected</option>
              <option value="marketing_block">Code share marketing block seat</option>
              <option value="marketing_free">Code share marketing free flow</option>
              <option value="operating_block">Code share operating block seat</option>
              <option value="operating_free">Code share operating free flow</option>
              <option value="wet_lease">Wet lease</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="fs-pn">Partner&apos;s flight number</label>
            <div className="d-flex gap-1">
              <input aria-label="Partner airline code" className="input-app" style={{ width: 56, textAlign: 'center', flex: 'none' }} maxLength={2} placeholder="--" value={f.partnerCode} onChange={(e) => set('partnerCode', e.target.value.toUpperCase().slice(0, 2))} />
              <input id="fs-pn" className="input-app" maxLength={4} placeholder="e.g. 123" value={f.partnerNo} onChange={(e) => set('partnerNo', e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
            </div>
          </div>
          <div className="filter-group"><label htmlFor="fs-org">Departure airport</label><SearchableSelect id="fs-org" options={airportFilter} value={f.dep} onChange={(v) => set('dep', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="fs-conn">Connecting flight</label><SearchableSelect id="fs-conn" options={airportFilter} value={f.conn} onChange={(v) => set('conn', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="fs-dst">Arrival airport</label><SearchableSelect id="fs-dst" options={airportFilter} value={f.arr} onChange={(v) => set('arr', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="fs-from">Flight from</label><input id="fs-from" type="date" className="input-app" value={f.from} onChange={(e) => set('from', e.target.value)} /></div>
          <div className="filter-group"><label htmlFor="fs-to">Flight to</label><input id="fs-to" type="date" className="input-app" value={f.to} onChange={(e) => set('to', e.target.value)} /></div>
          <div className="filter-group">
            <label htmlFor="fs-ssim">Publication status</label>
            <select id="fs-ssim" className="input-app" value={f.ssim} onChange={(e) => set('ssim', e.target.value as SsimStatus | '')}>
              <option value="">SSIM publication status</option>
              <option value="missing">Missing status</option>
              <option value="accepted">Publication accepted</option>
              <option value="pending">Publication pending</option>
              <option value="rejected">Publication rejected</option>
            </select>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-4 align-items-end mt-3">
          <div>
            <div className="form-label-app">Filter on</div>
            <DayPicker value={days} onChange={(d) => { setDays(d); setPage(1) }} label="Filter on" showBulk />
          </div>
          <label className="check-row mb-2"><input type="checkbox" checked={f.openOnly} onChange={(e) => set('openOnly', e.target.checked)} /><span>Only open for sale schedules</span></label>
          <label className="check-row mb-2"><input type="checkbox" checked={f.publishable} onChange={(e) => set('publishable', e.target.checked)} /><span>Only publishable schedules</span></label>
          <label className="check-row mb-2"><input type="checkbox" checked={f.draftOnly} onChange={(e) => set('draftOnly', e.target.checked)} /><span>Only draft schedules</span></label>
          <label className="check-row mb-2"><input type="checkbox" checked={f.multilegs} onChange={(e) => set('multilegs', e.target.checked)} /><span>Search in multilegs</span></label>
        </div>
      </section>

      <div className="fs-table" style={{ minWidth: 0 }}>
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(s) => s.id}
        loading={isFetching}
        error={error}
        emptyMessage="No flight schedules found matching your search criteria."
        footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
      />
      </div>

      <PublishModal key={`pub-${publishing?.id ?? 'none'}`} schedule={publishing} onClose={() => setPublishing(null)} onDone={(t, m) => toast.success(`${t} ${m}`)} />
      <StatusConfirmModal key={flagTarget ? `flag-${flagTarget.schedule.id}-${flagTarget.flag}` : 'flag-none'} target={flagTarget} onClose={() => setFlagTarget(null)} />
      <DeleteModal schedule={deleting} onClose={() => setDeleting(null)} />
      <SplitModal key={splitting?.id ?? 'no-split'} schedule={splitting} onClose={() => setSplitting(null)} />
      <ExtendModal key={extending?.id ?? 'no-extend'} schedule={extending} onClose={() => setExtending(null)} />
      <HistoryModal key={history?.id ?? 'no-history'} schedule={history} onClose={() => setHistory(null)} />
      <ActivityLogs show={showLogs} onHide={() => setShowLogs(false)} entityType={SCHEDULE_ENTITY} subtitle="Track all flight schedule changes" limit={15} csvName="flight_schedule_activity_log.csv" />
    </>
  )
}
