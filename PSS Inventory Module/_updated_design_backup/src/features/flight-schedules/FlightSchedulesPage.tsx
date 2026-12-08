import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { aircraftConfigsApi, aircraftTypesApi } from '@/api/endpoints'
import type { CodeshareType, FlightSchedule, FlightScheduleFilters, ScheduleFlag, SsimStatus, Weekday } from '@/api/types'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { routeOf, toMinutes } from '@/utils/schedule'
import { DeleteModal, ExtendModal, HistoryModal, PublishModal, SplitModal, StatusConfirmModal } from './FsModals'
import { FLAGS, scheduleHooks, SCHEDULE_ENTITY } from './hooks'
import { ProtoActivityLogs } from './ProtoActivityLogs'
import { DAY2, fmtDMY, hhmm, ProtoPager, WEEKDAY_LIST } from './protoUi'
import './fs-proto.css'
import './fs-page.css'

const PAGE_SIZE = 15
const FALLBACK_AIRPORTS = ['DAC', 'CXB', 'CGP', 'JSR', 'ZYL', 'BZL', 'RJH', 'SPD']

const NO_FILTERS = {
  airline: 'BS', number: '', types: [] as string[], reg: '', gmt: false,
  codeshare: '' as CodeshareType, partnerCode: '', partnerNo: '',
  dep: '', conn: '', arr: '', from: '', to: '', ssim: '' as SsimStatus | '',
  days: [] as Weekday[], openOnly: false, publishable: false, draftOnly: false, multilegs: false,
}

/** Shifts "HH:MM" by the airport's GMT offset when the list is shown in GMT (LT = local time at that airport). */
const shown = (time: string, gmt: boolean, offsetHours: number) => (gmt && time ? hhmm(toMinutes(time) - Math.round(offsetHours * 60)) : time)

function PeriodCell({ start, end }: { start: string; end: string }) {
  const days = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 864e5) + 1
  return (
    <td className="period-cell" title={`${days} day${days === 1 ? '' : 's'}`}>
      <div className="period">
        <div className="pr"><span className="pl">From</span><b>{fmtDMY(start)}</b></div>
        <div className="pr"><span className="pl">To</span><b>{fmtDMY(end)}</b></div>
      </div>
    </td>
  )
}

export function FlightSchedulesPage() {
  const [f, setF] = useState(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const [typesOpen, setTypesOpen] = useState(false)
  const [flagTarget, setFlagTarget] = useState<{ schedule: FlightSchedule; flag: ScheduleFlag; current: boolean } | null>(null)
  const [publishing, setPublishing] = useState<FlightSchedule | null>(null)
  const [splitting, setSplitting] = useState<FlightSchedule | null>(null)
  const [extending, setExtending] = useState<FlightSchedule | null>(null)
  const [deleting, setDeleting] = useState<FlightSchedule | null>(null)
  const [history, setHistory] = useState<FlightSchedule | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [pubToast, setPubToast] = useState<{ kind: 'published' | 'unpublished'; title: string; message: string } | null>(null)
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const types = useQuery({ queryKey: ['aircraft-types', 'list', { pageSize: 1000 }], queryFn: () => aircraftTypesApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const typesRef = useRef<HTMLDivElement>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const h = (e: MouseEvent) => typesRef.current && !typesRef.current.contains(e.target as Node) && setTypesOpen(false)
    document.addEventListener('click', h)
    return () => document.removeEventListener('click', h)
  }, [])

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
    days: f.days.join(','),
    salesOpen: f.openOnly || '', publishable: f.publishable || '', draft: f.draftOnly || '',
    page, pageSize: PAGE_SIZE,
  }
  const { data, isFetching, error } = scheduleHooks.useList(query)
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))
  const rows = data?.items ?? []

  const set = <K extends keyof typeof NO_FILTERS>(k: K, v: (typeof NO_FILTERS)[K]) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }
  const airportList = airports.options.length ? airports.options.map((o) => ({ code: o.value, name: airports.byCode.get(o.value)?.city ?? '' })) : FALLBACK_AIRPORTS.map((c) => ({ code: c, name: '' }))
  const apLabel = (a: { code: string; name: string }) => (a.name ? `${a.code} - ${a.name}` : a.code)
  const typeOptions = (types.data?.items ?? []).map((t) => ({ code: t.code, name: t.description }))
  const offset = (code: string) => airports.byCode.get(code)?.gmtOffsetHours ?? 6

  const showToast = (kind: 'published' | 'unpublished', title: string, message: string) => {
    setPubToast({ kind, title, message })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setPubToast(null), 4500)
  }

  const flagBox = (s: FlightSchedule, flag: ScheduleFlag, titleOn: string, titleOff: string) => {
    const on = FLAGS[flag].get(s)
    return (
      <td className="status-column-cell">
        <label className="wc-check" title={on ? titleOn : titleOff} onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" className="wc-box" checked={on} onChange={() => undefined} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setFlagTarget({ schedule: s, flag, current: on }) }} />
          <i className="wc-bx" />
        </label>
      </td>
    )
  }

  const aircraftCount = f.types.length
  const typesLabel = aircraftCount === 0 ? 'Select Aircraft Types' : aircraftCount === typeOptions.length ? 'All Aircraft Types' : `${aircraftCount} Selected`

  return (
    <div className="fs-proto">
      <div id="schedulesListView" className="fs-page">
        <div className="search-filter-container" id="searchFilterContainer" style={{ display: filterOpen ? 'block' : 'none' }}>
          <div className="search-filter-header">
            <div className="search-filter-title"><i className="fa-solid fa-calendar-week" />Flight Schedules</div>
            <div className="search-actions-header">
              <button className="reset-btn-header" id="resetBtn" onClick={() => { setF(NO_FILTERS); setPage(1) }}><i className="fa-solid fa-rotate-left" />Reset</button>
              <button className="search-btn-header" id="searchButton" onClick={() => setPage(1)}><i className="fa-solid fa-search" />Search</button>
            </div>
          </div>
          <div className="filter-row">
            <div className="filter-group">
              <label>Flight Number</label>
              <div className="flight-number-split">
                <input type="text" id="airline-code" className="airline-code" value={f.airline} maxLength={2} onChange={(e) => set('airline', e.target.value.toUpperCase().slice(0, 2))} />
                <input type="text" id="flight-number-code" className="flight-number-code" placeholder="e.g., 101" value={f.number} onChange={(e) => set('number', e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
              </div>
            </div>
            <div className="filter-group">
              <label>Aircraft Type</label>
              <div className="multi-select-container" id="aircraft-type-container" ref={typesRef}>
                <div className="multi-select-dropdown" id="aircraft-type-dropdown" onClick={(e) => { e.stopPropagation(); setTypesOpen((o) => !o) }}>
                  <span>{typesLabel}</span><i className={`fas fa-chevron-${typesOpen ? 'up' : 'down'}`} />
                </div>
                <div className={`multi-select-options${typesOpen ? ' show' : ''}`} id="aircraft-type-options">
                  <div className="multi-select-option select-all-option">
                    <div className="multi-select-option-content">
                      <input type="checkbox" id="select-all-aircraft" checked={typeOptions.length > 0 && aircraftCount === typeOptions.length} ref={(el) => { if (el) el.indeterminate = aircraftCount > 0 && aircraftCount < typeOptions.length }} onChange={(e) => set('types', e.target.checked ? typeOptions.map((t) => t.code) : [])} />
                      <label htmlFor="select-all-aircraft">Select All</label>
                    </div>
                  </div>
                  {typeOptions.map((a) => (
                    <div className="multi-select-option" key={a.code}>
                      <div className="multi-select-option-content">
                        <input type="checkbox" id={`aircraft-${a.code}`} value={a.code} checked={f.types.includes(a.code)} onChange={(e) => set('types', e.target.checked ? [...f.types, a.code] : f.types.filter((x) => x !== a.code))} />
                        <label htmlFor={`aircraft-${a.code}`}>{a.code} - {a.name}</label>
                      </div>
                      <i className="fas fa-check check-icon" style={{ display: f.types.includes(a.code) ? 'inline' : 'none' }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="filter-group">
              <label>Aircraft Registration</label>
              <select id="aircraft-registration" className="filter-control" value={f.reg} onChange={(e) => set('reg', e.target.value)}>
                <option value="">All Registrations</option>
                {(fleet.data?.items ?? []).map((a) => <option key={a.id} value={a.registration}>{a.registration}</option>)}
              </select>
            </div>
            <div className="display-options-group">
              <label>Display in</label>
              <div className="display-options-container">
                <div className="display-options-label">Display in</div>
                <div className="display-options-checkboxes">
                  <div className="display-option"><input type="checkbox" id="display-gmt" checked={f.gmt} onChange={(e) => set('gmt', e.target.checked)} /><label htmlFor="display-gmt">GMT</label></div>
                  <div className="display-option"><input type="checkbox" id="display-lt" checked={!f.gmt} onChange={(e) => set('gmt', !e.target.checked)} /><label htmlFor="display-lt">LT</label></div>
                </div>
              </div>
            </div>
            <div className="filter-group">
              <label>Codeshare Type</label>
              <select id="codeshare-type" className="filter-control" value={f.codeshare} onChange={(e) => set('codeshare', e.target.value as CodeshareType)}>
                <option value="">Nothing selected</option>
                <option disabled>-----------------</option>
                <option value="marketing_block">Code share marketing block seat</option>
                <option value="marketing_free">Code share marketing free flow</option>
                <option value="operating_block">Code share operating block seat</option>
                <option value="operating_free">Code share operating free flow</option>
                <option value="wet_lease">Wet lease</option>
              </select>
            </div>
            <div className="filter-group partner-flight-container">
              <label>Partner&apos;s Flight Number</label>
              <div className="flight-number-split">
                <input type="text" id="partner-airline-code" className="airline-code" maxLength={2} placeholder="--" value={f.partnerCode} onChange={(e) => set('partnerCode', e.target.value.toUpperCase().slice(0, 2))} />
                <input type="text" id="partner-flight-number" className="flight-number-code" maxLength={4} placeholder="e.g., 123" value={f.partnerNo} onChange={(e) => set('partnerNo', e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
              </div>
            </div>
          </div>
          <div className="filter-row">
            <div className="filter-group">
              <label>Departure Airport</label>
              <select id="departure-airport" className="filter-control" value={f.dep} onChange={(e) => set('dep', e.target.value)}>
                <option value="">All Airports</option>
                {airportList.map((a) => <option key={a.code} value={a.code}>{apLabel(a)}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label>Connecting Flight</label>
              <select id="connecting-airport" className="filter-control" value={f.conn} onChange={(e) => set('conn', e.target.value)}>
                <option value="">All Airports</option>
                {airportList.map((a) => <option key={a.code} value={a.code}>{apLabel(a)}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label>Arrival Airport</label>
              <select id="arrival-airport" className="filter-control" value={f.arr} onChange={(e) => set('arr', e.target.value)}>
                <option value="">All Airports</option>
                {airportList.map((a) => <option key={a.code} value={a.code}>{apLabel(a)}</option>)}
              </select>
            </div>
            <div className="filter-group"><label>Flight From</label><input type="date" id="flight-from" className="filter-control" value={f.from} onChange={(e) => set('from', e.target.value)} /></div>
            <div className="filter-group"><label>Flight To</label><input type="date" id="flight-to" className="filter-control" value={f.to} onChange={(e) => set('to', e.target.value)} /></div>
            <div className="filter-group">
              <label>Publication Status</label>
              <select id="publication-status" className="filter-control" value={f.ssim} onChange={(e) => set('ssim', e.target.value as SsimStatus | '')}>
                <option value="">SSIM Publication Status</option>
                <option disabled>-----------------</option>
                <option value="missing">Missing status</option>
                <option value="accepted">Publication accepted</option>
                <option value="pending">Publication pending</option>
                <option value="rejected">Publication rejected</option>
              </select>
            </div>
          </div>
          <div className="third-row-container">
            <div className="filter-on-double-container">
              <div className="filter-on-double-box">
                <div className="days-filter-label">Filter on</div>
                <div className="days-filter-buttons">
                  {WEEKDAY_LIST.map((d) => (
                    <button key={d} className={`day-button${f.days.includes(d) ? ' active' : ''}`} onClick={() => set('days', f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d])}>{DAY2[d - 1]}</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="open-sale-single-container"><div className="open-sale-single-box"><div className="checkbox-label-container"><input type="checkbox" id="only-open-schedules" checked={f.openOnly} onChange={(e) => set('openOnly', e.target.checked)} /><label htmlFor="only-open-schedules">Only open for sale schedules</label></div></div></div>
            <div className="publishable-single-container"><div className="publishable-single-box"><div className="checkbox-label-container"><input type="checkbox" id="only-publishable-schedules" checked={f.publishable} onChange={(e) => set('publishable', e.target.checked)} /><label htmlFor="only-publishable-schedules">Only publishable schedules</label></div></div></div>
            <div className="unpublished-single-container"><div className="unpublished-single-box"><div className="checkbox-label-container"><input type="checkbox" id="only-unpublished-schedules" checked={f.draftOnly} onChange={(e) => set('draftOnly', e.target.checked)} /><label htmlFor="only-unpublished-schedules">Only draft schedules</label></div></div></div>
            <div className="multilegs-checkbox-group">
              <div className="multilegs-checkbox-container"><div className="multilegs-checkbox"><input type="checkbox" id="search-multilegs" checked={f.multilegs} onChange={(e) => set('multilegs', e.target.checked)} /><label htmlFor="search-multilegs">Search in Multilegs</label></div></div>
            </div>
          </div>
        </div>

        <div className="table-container-wrapper" id="tableContainerWrapper">
          <div className="table-title-bar">
            <h2 className="table-title">Flight Schedules</h2>
            <div className="action-buttons">
              <button className="add-schedule-btn" id="addScheduleBtn" onClick={() => navigate('/flights/schedules/new')}><i className="fa-solid fa-plus" />Add Flight Schedule</button>
              <button className="activity-log-btn" id="activityLogBtn" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" />Activity Logs</button>
              <button className={`filter-toggle-btn${filterOpen ? ' active' : ''}`} id="toggleFilterBtn" onClick={() => setFilterOpen((o) => !o)}><i className={`fa-solid fa-${filterOpen ? 'minus' : 'plus'}`} /> Search by Filter</button>
            </div>
          </div>
          <div className="data-table-container">
            <table className="flight-schedules-table">
              <thead>
                <tr><th>Schedule</th><th>Aircraft</th><th>Operating Days</th><th>Schedule<br />Period</th><th>Flight<br />Status</th><th>Sales<br />Status</th><th>Web<br />Check-in</th><th>Published to GDS/OAG</th><th>Actions</th></tr>
              </thead>
              <tbody id="tableBody" style={{ opacity: isFetching && data ? 0.6 : 1 }}>
                {rows.map((s) => {
                  const first = s.legs[0]
                  const last = s.legs[s.legs.length - 1]
                  const dep = first ? shown(first.departureTime, f.gmt, offset(first.origin)) : ''
                  const arr = last ? shown(last.arrivalTime, f.gmt, offset(last.destination)) : ''
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="schedule-cell">
                          <div className="flight-number-cell">{s.flightNumber}</div>
                          <div className="flight-details">
                            <button type="button" className="flight-route route-btn" title="City pair">{routeOf(s.legs).join(' → ')}</button>
                            <div className="flight-time">{dep} → {arr}{last && last.arrivalDayOffset ? ` +${last.arrivalDayOffset}` : ''} {f.gmt ? 'GMT' : 'LT'}</div>
                          </div>
                        </div>
                      </td>
                      <td><div className="aircraft-info"><div className="aircraft-name">{s.aircraftType}</div><div className="aircraft-reg">{s.aircraftRegistration}</div></div></td>
                      <td>
                        <div className="operating-days-container">
                          <div className="operating-days">
                            {WEEKDAY_LIST.map((d) => (
                              <span key={d} className="day-pill" style={s.operatingDays.includes(d) ? { backgroundColor: '#00275e', color: 'white' } : { backgroundColor: '#f8f9fa', color: '#6c757d' }}>{DAY2[d - 1]}</span>
                            ))}
                          </div>
                        </div>
                      </td>
                      <PeriodCell start={s.startDate} end={s.endDate} />
                      {flagBox(s, 'status', 'Flight is active', 'Flight is inactive')}
                      {flagBox(s, 'salesOpen', 'Sales are open', 'Sales are closed')}
                      {flagBox(s, 'webCheckin', 'Web check-in is on', 'Web check-in is off')}
                      <td>
                        {s.published ? (
                          <span className="schedule-publish-badge published" style={{ cursor: 'default' }} data-tip="This schedule is published and cannot be unpublished or moved to draft.">Published</span>
                        ) : (
                          <span className="schedule-publish-badge unpublished publish-action-badge" style={{ cursor: 'pointer' }} title="Click to Publish" onClick={() => setPublishing(s)}>Draft</span>
                        )}
                      </td>
                      <td>
                        <div className="action-icons">
                          <div className="action-icon edit-icon" data-tooltip="Edit" onClick={() => navigate(`/flights/schedules/${s.id}/edit`)}><i className="fas fa-edit" /></div>
                          <div className="action-icon delete-icon" data-tooltip="Delete" onClick={() => setDeleting(s)}><i className="fas fa-trash" /></div>
                          <div className="action-icon view-icon" data-tooltip="Activity logs" onClick={() => setHistory(s)}><i className="fas fa-eye" /></div>
                          <div className="action-icon split-icon" data-tooltip="Split Schedule" onClick={() => setSplitting(s)}><i className="fas fa-code-branch" /></div>
                          <div className="action-icon extend-icon" data-tooltip="Extend Schedule" onClick={() => setExtending(s)}><i className="fas fa-calendar-plus" /></div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!isFetching && !error && rows.length === 0 && <div id="noResultsMessage" className="no-results"><i className="fa-solid fa-plane-slash" /><p>No flight schedules found matching your search criteria.</p></div>}
            {error && <div className="no-results"><i className="fa-solid fa-triangle-exclamation" /><p>{error.message}</p></div>}
          </div>
          <ProtoPager page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPage={setPage} />
        </div>

        {pubToast && (
          <div id="publishSuccessToast" className="fs-pub-toast" role="status">
            <div style={{ height: 5, width: '100%', background: pubToast.kind === 'published' ? 'linear-gradient(90deg,#28a745,#20c997)' : 'linear-gradient(90deg,#e65100,#ff7043)' }} />
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: '16px 18px 16px 16px' }}>
              <div style={{ width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, background: pubToast.kind === 'published' ? 'rgba(40,167,69,0.12)' : 'rgba(230,81,0,0.10)' }}>
                <i className={`fa-solid ${pubToast.kind === 'published' ? 'fa-circle-check' : 'fa-circle-xmark'}`} style={{ fontSize: 18, color: pubToast.kind === 'published' ? '#28a745' : '#e65100' }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 3, color: pubToast.kind === 'published' ? '#1a5c2e' : '#7f2200' }}>{pubToast.title}</div>
                <div style={{ fontSize: 12, color: '#666', lineHeight: 1.5 }}>{pubToast.message}</div>
              </div>
              <button onClick={() => setPubToast(null)} style={{ background: 'transparent', border: 'none', color: '#aaa', fontSize: 16, cursor: 'pointer', padding: 0, marginTop: 1 }}><i className="fa-solid fa-times" /></button>
            </div>
          </div>
        )}

        <PublishModal key={`pub-${publishing?.id ?? 'none'}`} schedule={publishing} onClose={() => setPublishing(null)} onDone={(t, m) => showToast('published', t, m)} />
        <StatusConfirmModal key={flagTarget ? `flag-${flagTarget.schedule.id}-${flagTarget.flag}` : 'flag-none'} target={flagTarget} onClose={() => setFlagTarget(null)} />
        <DeleteModal schedule={deleting} onClose={() => setDeleting(null)} />
        <SplitModal key={splitting?.id ?? 'no-split'} schedule={splitting} onClose={() => setSplitting(null)} />
        <ExtendModal key={extending?.id ?? 'no-extend'} schedule={extending} onClose={() => setExtending(null)} />
        <HistoryModal key={history?.id ?? 'no-history'} schedule={history} onClose={() => setHistory(null)} />
        <ProtoActivityLogs open={showLogs} onClose={() => setShowLogs(false)} entityType={SCHEDULE_ENTITY} subtitle="Track all flight schedule changes" limit={15} csvName="flight_schedule_activity_log.csv" />
      </div>
    </div>
  )
}
