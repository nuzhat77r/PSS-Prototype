import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { activityLogsApi, flightSchedulesApi } from '@/api/endpoints'
import type { FlightSchedule, ScheduleFlag, ScheduleSplit, SplitLegTime, Weekday } from '@/api/types'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { addDays, blockError, countFlights, daysText, departureText, formatBlock, routeOf, TIME_RE, toMinutes, utcBlockMinutes, utcOffsetHours } from '@/utils/schedule'
import { jobsPath, notifySaved, scheduleHooks, useExtendSchedule, useSetScheduleFlag, useSplitSchedule } from './hooks'
import { clockParts, DAY_NAMES, dayCode, downloadCsv, fmtDMY, ProtoModal, WEEKDAY_LIST } from './protoUi'

const routeText = (s: FlightSchedule) => routeOf(s.legs).join(' → ')
export const timeText = (s: FlightSchedule) => {
  const first = s.legs[0]
  const last = s.legs[s.legs.length - 1]
  return first && last ? `${first.departureTime} → ${last.arrivalTime} LT` : ''
}

function Details({ s, extra }: { s: FlightSchedule; extra?: boolean }) {
  return (
    <>
      <div><strong>Flight:</strong> {s.flightNumber}</div>
      <div><strong>Route:</strong> {routeText(s)}</div>
      <div><strong>Time:</strong> {timeText(s)}</div>
      <div><strong>Aircraft:</strong> {s.aircraftType} ({s.aircraftRegistration})</div>
      {extra && (
        <>
          <div><strong>Operating Days:</strong> {s.operatingDays.map(dayCode).join(', ')}</div>
          <div><strong>Schedule:</strong> {fmtDMY(s.startDate)} to {fmtDMY(s.endDate)}</div>
        </>
      )}
    </>
  )
}

const FLAG_TEXT: Record<ScheduleFlag, (on: boolean) => string> = {
  status: (on) => (on ? 'Active' : 'Inactive'),
  salesOpen: (on) => (on ? 'Open' : 'Close'),
  webCheckin: (on) => (on ? 'ON' : 'OFF'),
  published: (on) => (on ? 'Published' : 'Draft'),
}
const FLAG_LABEL: Record<ScheduleFlag, string> = { status: 'Flight Status', salesOpen: 'Sales Status', webCheckin: 'Web Check-in Status', published: 'Publication' }

/** "Confirm Status Change" with optional remarks (the server needs some, so a default is sent when left empty). */
export function StatusConfirmModal({ target, onClose }: { target: { schedule: FlightSchedule; flag: ScheduleFlag; current: boolean } | null; onClose: () => void }) {
  const [remarks, setRemarks] = useState('')
  const mut = useSetScheduleFlag()
  const toast = useToast()
  const close = () => {
    setRemarks('')
    onClose()
  }
  const confirm = () => {
    if (!target) return
    mut.mutate(
      { id: target.schedule.id, change: { flag: target.flag, value: !target.current, remarks: remarks.trim() || 'Status updated via schedule management' } },
      {
        onSuccess: (s) => {
          notifySaved(toast, `${s.flightNumber}: ${FLAG_LABEL[target.flag].toLowerCase()} ${FLAG_TEXT[target.flag](!target.current).toLowerCase()}`, s.warnings)
          close()
        },
        onError: (e) => toast.error(fieldErrors(e)?.remarks ?? e.message),
      },
    )
  }
  return (
    <ProtoModal open={!!target} onClose={close} id="confirmationModal">
      {target && (
        <>
          <div className="modal-header">
            <h3 className="modal-title"><i className="fa-solid fa-exclamation-circle" />Confirm Status Change</h3>
            <button className="modal-close" onClick={close}><i className="fa-solid fa-times" /></button>
          </div>
          <div className="modal-body">
            <div className="status-info">
              Change {FLAG_LABEL[target.flag]} from <strong>{FLAG_TEXT[target.flag](target.current)}</strong> to <strong>{FLAG_TEXT[target.flag](!target.current)}</strong>
            </div>
            <div className="flight-details-modal"><Details s={target.schedule} /></div>
            <div style={{ marginTop: 16 }}>
              <label style={{ fontWeight: 600, color: '#00275e', display: 'block', marginBottom: 8 }}><i className="fa-solid fa-pen" /> Remarks:</label>
              <textarea className="remarks-textarea" rows={3} placeholder="Please provide a reason for changing the status..." value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </div>
            <p style={{ marginTop: 16 }}>Are you sure you want to change this status?</p>
          </div>
          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={close}>Cancel</button>
            <button className="modal-btn confirm" onClick={confirm} disabled={mut.isPending}>Confirm Change</button>
          </div>
        </>
      )}
    </ProtoModal>
  )
}

/** Publish (Draft -> Published) with the schedule's details, as in the prototype. Published schedules can't be unpublished here. */
export function PublishModal({ schedule, onClose, onDone }: { schedule: FlightSchedule | null; onClose: () => void; onDone: (title: string, message: string) => void }) {
  const mut = useSetScheduleFlag()
  const toast = useToast()
  if (!schedule) return null
  const f = schedule
  const first = f.legs[0]
  const last = f.legs[f.legs.length - 1]
  const dep = first?.departureTime ?? ''
  const arr = last?.arrivalTime ?? ''
  const diff = first && last ? toMinutes(last.arrivalTime) + last.arrivalDayOffset * 1440 - toMinutes(first.departureTime) : 0
  const block = diff > 0 ? formatBlock(diff).replace(/ 0(\d)m/, ' $1m') : '—'
  const pill = (on: boolean, text: string) => (
    <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: on ? 'rgba(40,167,69,0.1)' : 'rgba(220,53,69,0.1)', color: on ? '#28a745' : '#dc3545', border: `1px solid ${on ? '#28a745' : '#dc3545'}` }}>{text}</span>
  )
  const confirm = () =>
    mut.mutate(
      { id: f.id, change: { flag: 'published', value: true, remarks: 'Status changed from Draft to Published' } },
      {
        onSuccess: () => {
          onClose()
          onDone(`${f.flightNumber} Published Successfully!`, `Flight schedule ${f.flightNumber} (${routeText(f)}) has been published to OAG/GDS and is now visible on distribution channels.`)
        },
        onError: (e) => toast.error(e.message),
      },
    )
  const lbl = { fontSize: 10, color: '#888', fontWeight: 600, textTransform: 'uppercase' as const, marginBottom: 3 }
  const val = { fontSize: 13, fontWeight: 600, color: '#333' }
  return (
    <ProtoModal open onClose={onClose} id="publishDetailModal">
      <div style={{ maxWidth: 680, width: 680, borderRadius: 14, overflow: 'hidden', padding: 0 }}>
        <div style={{ padding: '18px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'linear-gradient(135deg, #1a3a6b 0%, #00275e 100%)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <i className="fa-solid fa-globe" style={{ fontSize: 20, color: '#fff' }} />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#fff' }}>Publish Flight Schedule {f.flightNumber}?</h3>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer', opacity: 0.8 }}><i className="fa-solid fa-times" /></button>
        </div>
        <div style={{ padding: 24 }}>
          <div style={{ borderRadius: 10, padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12, background: '#e3f2fd', border: '1px solid #bbdefb' }}>
            <i className="fa-solid fa-check-circle" style={{ fontSize: 22, color: '#0b5e8a' }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2, color: '#0b5e8a' }}>Flight schedule {f.flightNumber} will be published on OAG/GDS.</div>
              <div style={{ fontSize: 12, opacity: 0.8, color: '#1565c0' }}>This schedule will be visible to distribution channels and booking systems.</div>
            </div>
          </div>
          <div style={{ background: '#f0f5ff', borderRadius: 10, padding: '16px 20px', marginBottom: 16, border: '1px solid #dce8ff' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#00275e' }}>{first?.origin}</div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ fontSize: 11, color: '#666' }}>{block}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><div style={{ width: 40, height: 2, background: '#00275e' }} /><i className="fa-solid fa-plane" style={{ color: '#00275e', fontSize: 13 }} /><div style={{ width: 40, height: 2, background: '#00275e' }} /></div>
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#00275e' }}>{last?.destination}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                <span style={{ background: '#00275e', color: '#fff', borderRadius: 20, padding: '4px 14px', fontSize: 12, fontWeight: 700 }}>✈ {f.flightNumber}</span>
                <span style={{ background: '#e3f2fd', color: '#0b5e8a', borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 600 }}>Basic Economy</span>
                <span style={{ background: '#e8f5e9', color: '#2e7d32', borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 600 }}>Domestic</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 20 }}>
              <div style={{ fontSize: 11, color: '#555' }}><strong>{first?.origin}</strong></div>
              <div style={{ fontSize: 11, color: '#555' }}><strong>{last?.destination}</strong></div>
            </div>
          </div>
          <div style={{ background: '#f8fafc', borderRadius: 10, padding: 16, border: '1px solid #e2e8f0', marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#00275e', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}><i className="fa-solid fa-calendar-days" style={{ marginRight: 6 }} />Flight Schedule Details</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 12 }}>
              <div><div style={lbl}>Departure</div><div style={val}>{dep} LT</div></div>
              <div><div style={lbl}>Arrival</div><div style={val}>{arr} LT</div></div>
              <div><div style={lbl}>Block Time</div><div style={val}>{block}</div></div>
              <div><div style={lbl}>Aircraft</div><div style={{ ...val, fontSize: 12 }}>{f.aircraftType} {f.aircraftRegistration}</div></div>
              <div><div style={lbl}>From Date</div><div style={val}>{fmtDMY(f.startDate)}</div></div>
              <div><div style={lbl}>To Date</div><div style={val}>{fmtDMY(f.endDate)}</div></div>
              <div style={{ gridColumn: 'span 2' }}>
                <div style={{ ...lbl, marginBottom: 5 }}>Operating Days</div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {WEEKDAY_LIST.map((d) => {
                    const active = f.operatingDays.includes(d)
                    return <span key={d} className="day-pill" style={active ? { background: '#00275e', color: 'white', padding: '3px 7px', borderRadius: 4, fontSize: 10, fontWeight: 700 } : { background: '#f8f9fa', color: '#aaa', padding: '3px 7px', borderRadius: 4, fontSize: 10, fontWeight: 700, border: '1px solid #ddd' }}>{dayCode(d)}</span>
                  })}
                </div>
              </div>
            </div>
          </div>
          <div style={{ background: '#f8fafc', borderRadius: 10, padding: '12px 16px', border: '1px solid #e2e8f0', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {pill(f.status === 'active', f.status === 'active' ? '● Active' : '● Inactive')}
            {pill(f.salesOpen, f.salesOpen ? '● Open for Sales' : '● Closed for Sales')}
            {pill(f.webCheckin, f.webCheckin ? '● Web Check-in ON' : '● Web Check-in OFF')}
          </div>
        </div>
        <div style={{ padding: '16px 24px 20px', display: 'flex', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid #e2e8f0' }}>
          <button onClick={onClose} style={{ padding: '9px 22px', background: '#f1f3f5', border: '1px solid #dee2e6', borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: 'pointer', color: '#555' }}>Cancel</button>
          <button onClick={confirm} disabled={mut.isPending} style={{ padding: '9px 22px', border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 700, cursor: 'pointer', color: '#fff', background: '#00275e' }}>Confirm Publish</button>
        </div>
      </div>
    </ProtoModal>
  )
}

export function DeleteModal({ schedule, onClose }: { schedule: FlightSchedule | null; onClose: () => void }) {
  const remove = scheduleHooks.useRemove()
  const toast = useToast()
  return (
    <ProtoModal open={!!schedule} onClose={onClose} id="deleteModal">
      {schedule && (
        <>
          <div className="modal-header">
            <h3 className="modal-title"><i className="fa-solid fa-trash" />Delete Flight Schedule</h3>
            <button className="modal-close" onClick={onClose}><i className="fa-solid fa-times" /></button>
          </div>
          <div className="modal-body">
            <div className="status-info">Delete Flight Schedule: <strong>{schedule.flightNumber}</strong></div>
            <div className="flight-details-modal"><Details s={schedule} extra /></div>
            <p>Are you sure you want to delete this flight schedule? This action cannot be undone.</p>
          </div>
          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={onClose}>Cancel</button>
            <button
              className="modal-btn confirm delete-confirm"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(schedule.id, {
                  onSuccess: () => {
                    toast.success(`${schedule.flightNumber} schedule deleted`)
                    onClose()
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              Delete Schedule
            </button>
          </div>
        </>
      )}
    </ProtoModal>
  )
}

const LOG_TYPE_LABEL = { flight: 'Flight Schedule Modification', nesting: 'Nesting template modification' } as const

/** "Flight Schedule History": the schedule's activity log with an event type filter and an Excel (CSV) export. */
export function HistoryModal({ schedule, onClose }: { schedule: FlightSchedule | null; onClose: () => void }) {
  const [type, setType] = useState<'' | 'flight' | 'nesting'>('')
  const [text, setText] = useState('')
  const logs = useQuery({ queryKey: ['activity-logs', 'flight-schedule', 'history', schedule?.id], queryFn: () => activityLogsApi.list('flight-schedule', '', String(schedule!.id)), enabled: !!schedule })
  const events = useMemo(
    () => (logs.data ?? []).map((l) => ({ ...l, kind: (/offer template|nesting/i.test(l.details) ? 'nesting' : 'flight') as 'flight' | 'nesting', ...clockParts(l.timestamp) })),
    [logs.data],
  )
  const close = () => {
    setType('')
    setText('')
    onClose()
  }
  if (!schedule) return null
  const s = schedule
  const q = text.trim().toLowerCase()
  const shown = events.filter((e) => (!type || e.kind === type) && (!q || `${e.details} ${e.user}`.toLowerCase().includes(q)))
  const exportXls = () =>
    downloadCsv(`flight_schedule_history_${s.flightNumber}.csv`, [['Date (LT)', 'Time (LT)', 'Time (GMT)', 'Created by', 'Description', 'Type'], ...shown.map((e) => [e.dateStr, e.lt, e.gmt, e.user, e.details.replace(/\n/g, ' '), LOG_TYPE_LABEL[e.kind]])])
  return (
    <ProtoModal open onClose={close} id="historyModal" contentClass="hm-modal">
      <div className="al-header">
        <div className="al-header-top">
          <div className="al-header-left">
            <div className="al-header-icon"><i className="fa-solid fa-history" /></div>
            <div className="al-header-text"><h2>Flight Schedule History</h2><p>{s.flightNumber}  ·  {routeText(s)}</p></div>
          </div>
          <button className="al-close-btn" onClick={close}><i className="fa-solid fa-times" style={{ pointerEvents: 'none' }} /></button>
        </div>
      </div>
      <div className="hm-toolbar">
        <div className="hm-filters">
          <div className="hm-field">
            <label htmlFor="historyEventType">Event type</label>
            <select id="historyEventType" className="hm-select" value={type} onChange={(e) => setType(e.target.value as '' | 'flight' | 'nesting')}>
              <option value="">Event type</option>
              <option disabled>-----------</option>
              <option value="flight">Flight Schedule Modification</option>
              <option value="nesting">Nesting template modification</option>
            </select>
          </div>
          <div className="hm-field hm-field-grow">
            <label htmlFor="historyTextSearch">Search description</label>
            <div className="hm-search-input"><i className="fa-solid fa-magnifying-glass" /><input type="text" id="historyTextSearch" placeholder="Search by text, user or template..." value={text} onChange={(e) => setText(e.target.value)} /></div>
          </div>
          <button className="hm-btn hm-btn-search"><i className="fa-solid fa-search" /> Search</button>
          <button className="hm-btn hm-btn-reset" title="Clear filters" onClick={() => { setType(''); setText('') }}><i className="fa-solid fa-rotate-left" /></button>
        </div>
        <button className="hm-btn hm-btn-excel" onClick={exportXls}><i className="fa-solid fa-file-excel" /> Excel</button>
      </div>
      <div className="hm-summary">
        <div className="hm-results">Number of results: <strong>{shown.length}</strong></div>
        <div className="hm-flightbar">
          <span><b>Aircraft:</b> {s.aircraftType} ({s.aircraftRegistration})</span>
          <span><b>Flight:</b> {s.status === 'active' ? 'Active' : 'Inactive'}</span>
          <span><b>Sales:</b> {s.salesOpen ? 'Open' : 'Close'}</span>
          <span><b>Web Check-in:</b> {s.webCheckin ? 'ON' : 'OFF'}</span>
        </div>
      </div>
      <div className="hm-table-head"><div>Date</div><div>Description</div><div>Type</div></div>
      <div className="al-body hm-body">
        {logs.isLoading && <div className="al-empty"><i className="fa-solid fa-spinner fa-spin" /><p>Loading…</p></div>}
        {!logs.isLoading && shown.length === 0 && <div className="al-empty"><i className="fa-regular fa-clock" /><p>No history records match your search.</p></div>}
        {shown.map((e, n) => (
          <div className="hm-entry" key={e.id} style={{ animationDelay: `${Math.min(n, 8) * 0.03}s` }}>
            <div className="hm-created"><span className="hm-created-label">Created by</span><span>{e.user}</span></div>
            <div className="hm-row">
              <div className="hm-date">
                <div className="hm-date-main">{e.dateStr}</div>
                <div>{e.lt} LT <span className="hm-tz">Your local time</span></div>
                <div>{e.lt} LT <span className="hm-tz">User local time</span></div>
                <div>{e.gmt} GMT</div>
              </div>
              <div className="hm-desc"><div style={{ whiteSpace: 'pre-line' }}>{e.details}</div></div>
              <div className="hm-type"><span className={`hm-chip ${e.kind}`}>{LOG_TYPE_LABEL[e.kind]}</span></div>
            </div>
          </div>
        ))}
      </div>
      <div className="al-footer">
        <span className="al-count-text">{shown.length} of {events.length} entr{events.length === 1 ? 'y' : 'ies'}</span>
        <button className="al-export-btn" onClick={close}><i className="fa-solid fa-check" /> Close</button>
      </div>
    </ProtoModal>
  )
}

/** Split by period (a new schedule from a date) or by departure day, optionally with new times for the new schedule. */
export function SplitModal({ schedule, onClose }: { schedule: FlightSchedule | null; onClose: () => void }) {
  const [byDate, setByDate] = useState(false)
  const [byDay, setByDay] = useState(true)
  const [splitDate, setSplitDate] = useState('')
  const [days, setDays] = useState<Weekday[]>([])
  const [retime, setRetime] = useState(false)
  const [times, setTimes] = useState<SplitLegTime[]>([])
  const [keepDateRetimes, setKeepDateRetimes] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const mut = useSplitSchedule()
  const toast = useToast()
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const mode: 'date' | 'days' | null = byDate ? 'date' : byDay ? 'days' : null

  const s = schedule
  const legTimes = retime && s
    ? (times.length === s.legs.length ? times : s.legs.map((l, i) => ({ departureTime: l.departureTime, arrivalTime: l.arrivalTime, arrivalDayOffset: l.arrivalDayOffset, ...(i === 0 ? { departureDayOffset: l.departureDayOffset || 0 } : {}) })))
    : null
  const blocks = useMemo(
    () => (s && legTimes && legTimes.every((t) => TIME_RE.test(t.departureTime) && TIME_RE.test(t.arrivalTime)) ? utcBlockMinutes(s.legs.map((l, i) => ({ ...l, ...legTimes[i] })), s.startDate, (c) => airports.byCode.get(c)) : null),
    [s, legTimes, airports.byCode],
  )
  const partsOk = !!s && (mode === 'date' ? !!splitDate && splitDate > s.startDate && splitDate <= s.endDate : mode === 'days' ? days.length > 0 && days.length < s.operatingDays.length : false)
  const timesOk = !legTimes || (!!blocks && blocks.every((b) => !blockError(b)))
  const body: ScheduleSplit | null = s && partsOk && mode ? { ...(mode === 'date' ? { mode, splitDate } : { mode, days }), ...(legTimes ? { legs: legTimes, keepDateRetimes } : {}) } : null
  const debounced = useDebouncedValue(body && timesOk ? JSON.stringify(body) : null, 350)
  const preview = useQuery({
    queryKey: ['flight-schedule', 'split-preview', s?.id, debounced],
    queryFn: () => flightSchedulesApi.splitPreview(s!.id, JSON.parse(debounced!) as ScheduleSplit),
    enabled: !!s && !!debounced,
    staleTime: 0,
  })
  if (!s) return null
  const close = () => {
    setByDate(false)
    setByDay(true)
    setSplitDate('')
    setDays([])
    setRetime(false)
    setTimes([])
    setKeepDateRetimes(false)
    setErrors({})
    onClose()
  }
  const setTime = (i: number, patch: Partial<SplitLegTime>) => {
    setTimes((legTimes ?? []).map((t, n) => (n === i ? { ...t, ...patch } : t)))
    setErrors({})
  }
  const p = preview.data
  const confirm = () => {
    if (!body) return toast.error(mode === 'date' ? 'Choose a date after the start of the schedule' : 'Select at least one day for the new schedule and leave at least one day for the original.')
    mut.mutate(
      { id: s.id, split: body },
      {
        onSuccess: ([, created]) => {
          const what = `${s.flightNumber} split; new schedule #${created.id}${legTimes && created.legs[0] ? ` at ${departureText(created.legs[0])}` : ''}`
          if (created.offerTemplateId) notifySaved(toast, `${what}; offer template job queued`, created.warnings, { label: 'View job', onClick: () => navigate(jobsPath(created.id)) })
          else notifySaved(toast, what, created.warnings)
          close()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setErrors(fe)
          else toast.error(e.message)
        },
      },
    )
  }
  const serverErrors = { ...(p && !p.ok ? p.errors : {}), ...errors }
  const shown = new Set(['splitDate', 'days', ...(legTimes ?? []).flatMap((_, i) => [`legs.${i}.departureTime`, `legs.${i}.arrivalTime`, `legs.${i}.departureDayOffset`])])
  const warnings = p?.warnings ?? []
  const aircraftWarnings = warnings.filter((w) => w.startsWith('Aircraft '))
  const sameDayWarnings = warnings.filter((w) => !w.startsWith('Aircraft '))
  const localTime = (iso: string, minutesBefore = 0, code = s.legs[0].origin) => {
    const a = airports.byCode.get(code)
    const t = new Date(new Date(iso).getTime() - minutesBefore * 60000)
    if (!a) return t.toISOString().slice(11, 16) + 'Z'
    return new Date(t.getTime() + utcOffsetHours(a, iso.slice(0, 10)) * 3600000).toISOString().slice(11, 16)
  }
  const small = { fontSize: 13 }
  return (
    <ProtoModal open onClose={close} id="splitModal">
      <div className="modal-header">
        <h3 className="modal-title"><i className="fa-solid fa-code-branch" /> Split Flight Schedule</h3>
        <button className="modal-close" onClick={close}><i className="fa-solid fa-times" /></button>
      </div>
      <div className="modal-body">
        <div className="flight-info-card">
          <strong>{s.flightNumber}</strong> {routeText(s)} | {s.aircraftType} ({s.aircraftRegistration})<br />Validity: {fmtDMY(s.startDate)} to {fmtDMY(s.endDate)}
        </div>
        <div className="section">
          <div className="section-title"><i className="fa-regular fa-calendar" /> Split by Period</div>
          <div className="action-row">
            <span className="action-label"><i className="fa-regular fa-pen-to-square" /> Enable date editing</span>
            <input type="checkbox" checked={byDate} onChange={(e) => { setByDate(e.target.checked); if (e.target.checked) setByDay(false); setErrors({}) }} style={{ width: 18, height: 18, accentColor: '#00275e' }} />
          </div>
          <div className="date-pair">
            <div className="date-field"><label>New schedule starts on</label><input type="date" min={addDays(s.startDate, 1)} max={s.endDate} disabled={!byDate} value={splitDate} onChange={(e) => { setSplitDate(e.target.value); setErrors({}) }} /></div>
            <div className="date-field"><label>To</label><input type="date" value={s.endDate} disabled readOnly /></div>
          </div>
          {serverErrors.splitDate && <div className="field-error" style={{ color: '#dc2626', ...small }}>{serverErrors.splitDate}</div>}
        </div>
        <div className="section">
          <div className="section-title"><i className="fa-regular fa-calendar-check" /> Split by Departure Day</div>
          <div className="action-row">
            <span className="action-label"><i className="fa-regular fa-hand-pointer" /> Enable day selection</span>
            <input type="checkbox" checked={byDay} onChange={(e) => { setByDay(e.target.checked); if (e.target.checked) setByDate(false); setErrors({}) }} style={{ width: 18, height: 18, accentColor: '#00275e' }} />
          </div>
          <div className="days-grid">
            {s.operatingDays.map((d) => (
              <div className="day-checkbox" key={d}>
                <input type="checkbox" className="split-day-cb" disabled={!byDay} checked={days.includes(d)} onChange={(e) => { setDays(e.target.checked ? [...days, d] : days.filter((x) => x !== d)); setErrors({}) }} /> <label>{DAY_NAMES[d - 1]}</label>
              </div>
            ))}
          </div>
          <div style={{ ...small, color: '#64748b', marginTop: 6 }}>Tick the days that move to the new schedule; the unticked days stay on this one.</div>
          {serverErrors.days && <div style={{ color: '#dc2626', ...small }}>{serverErrors.days}</div>}
        </div>
        <div className="section">
          <div className="action-row">
            <span className="action-label"><i className="fa-regular fa-clock" /> Different times for the new schedule (everything else stays the same)</span>
            <input type="checkbox" checked={retime} onChange={(e) => { setRetime(e.target.checked); setTimes([]); setErrors({}) }} style={{ width: 18, height: 18, accentColor: '#00275e' }} />
          </div>
          {legTimes && (
            <div className="split-times mt-2">
              {s.legs.map((l, i) => {
                const t = legTimes[i]
                const problem = blocks ? blockError(blocks[i]) : null
                const err = serverErrors[`legs.${i}.departureTime`] || serverErrors[`legs.${i}.departureDayOffset`] || serverErrors[`legs.${i}.arrivalTime`]
                const earlier = i === 0 && !t.departureDayOffset && !l.departureDayOffset && TIME_RE.test(t.departureTime) && toMinutes(t.departureTime) < toMinutes(l.departureTime)
                return (
                  <div key={i} className="leg-times">
                    <strong>{l.origin} → {l.destination}</strong>
                    <span className="text-muted small">was {departureText(l)}–{l.arrivalTime}{l.arrivalDayOffset ? ` +${l.arrivalDayOffset}` : ''}</span>
                    <input aria-label={`Leg ${i + 1} new departure`} type="time" className="input-app" value={t.departureTime} onChange={(e) => setTime(i, { departureTime: e.target.value })} />
                    {i === 0 ? (
                      <select aria-label="Leg 1 departure day" className="input-app" value={t.departureDayOffset || 0} onChange={(e) => setTime(i, { departureDayOffset: Number(e.target.value) })}>
                        <option value={0}>Same day</option><option value={1}>Next day (+1)</option>
                      </select>
                    ) : <span className="text-muted small">—</span>}
                    <input aria-label={`Leg ${i + 1} new arrival`} type="time" className="input-app" value={t.arrivalTime} onChange={(e) => setTime(i, { arrivalTime: e.target.value })} />
                    <select aria-label={`Leg ${i + 1} arrival day`} className="input-app" value={t.arrivalDayOffset} onChange={(e) => setTime(i, { arrivalDayOffset: Number(e.target.value) })}>
                      <option value={0}>+0</option><option value={1}>+1</option><option value={2}>+2</option>
                    </select>
                    <span className={`small ${problem || err ? 'text-danger' : 'text-muted'}`} title="Block time (UTC)">{err || problem || (blocks?.[i] != null ? formatBlock(blocks[i] as number) : '—')}</span>
                    {earlier && <div className="leg-hint small text-warning-emphasis"><i className="fa-solid fa-circle-info me-1" />Earlier than the current {l.departureTime}: choose Next day (+1) if it departs after midnight</div>}
                  </div>
                )
              })}
              <label className="mt-2 d-flex align-items-center gap-2" style={small}>
                <input type="checkbox" checked={keepDateRetimes} onChange={(e) => setKeepDateRetimes(e.target.checked)} /> Keep dates that already have their own times (otherwise they take the new times)
              </label>
            </div>
          )}
        </div>
        {Object.entries(serverErrors).filter(([k, m]) => m && !shown.has(k)).map(([k, m]) => <div key={k} style={{ color: '#dc2626', ...small }}>{m}</div>)}
        {p && !p.ok && !Object.keys(p.errors).length && <div style={{ color: '#dc2626', ...small }}>{p.message}</div>}
        {partsOk && timesOk && (
          <div className="split-impact mt-3">
            {preview.isFetching && !p && <div className="text-muted small">Checking with the server…</div>}
            {p?.ok && p.kept && p.moved && (
              <>
                <ul className="split-preview">
                  <li><strong>This schedule:</strong> {p.kept.startDate} → {p.kept.endDate} · {daysText(p.kept.days)} · {p.kept.legs[0] ? departureText(p.kept.legs[0]) : ''} · {p.kept.flights} flights</li>
                  <li><strong>New schedule:</strong> {p.moved.startDate} → {p.moved.endDate} · {daysText(p.moved.days)} · {p.moved.legs.map((l) => `${l.origin}–${l.destination} ${departureText(l)}–${l.arrivalTime}`).join(', ')} · {p.moved.flights} flights</li>
                  {p.moved.bookedFlights > 0 && <li className="text-warning-emphasis">{p.moved.bookedFlights} booked flight{p.moved.bookedFlights === 1 ? '' : 's'} ({p.moved.passengers} passengers) move{legTimes ? ' and get the new times' : ''}</li>}
                  {p.moved.departedKeptTimes > 0 && <li className="text-muted">{p.moved.departedKeptTimes} flight{p.moved.departedKeptTimes === 1 ? '' : 's'} already flown keep the times they flew</li>}
                  {p.moved.dateRetimesCleared > 0 && <li className="text-muted">{p.moved.dateRetimesCleared} date{p.moved.dateRetimesCleared === 1 ? '' : 's'} with their own times take the new times</li>}
                  {p.moved.dateRetimesKept > 0 && <li className="text-muted">{p.moved.dateRetimesKept} date{p.moved.dateRetimesKept === 1 ? '' : 's'} keep their own times</li>}
                  {p.moved.firstUpcoming && (
                    <li>
                      First new flight {p.moved.firstUpcoming.code}: departs {localTime(p.moved.firstUpcoming.stdUtc)} local
                      {p.moved.firstUpcoming.departureDate && p.moved.firstUpcoming.departureDate !== p.moved.firstUpcoming.date ? ` on ${p.moved.firstUpcoming.departureDate} (+1)` : ''} ·
                      check-in {localTime(p.moved.firstUpcoming.stdUtc, p.moved.firstUpcoming.checkInOpensMin)}–{localTime(p.moved.firstUpcoming.stdUtc, p.moved.firstUpcoming.checkInClosesMin)} ·
                      boarding from {localTime(p.moved.firstUpcoming.stdUtc, p.moved.firstUpcoming.boardingStartsMin)} · sales close with check-in
                    </li>
                  )}
                </ul>
                {aircraftWarnings.length > 0 && (
                  <div className="alert alert-warning py-2 small mt-2 mb-0" role="alert">
                    <strong><i className="fa-solid fa-triangle-exclamation me-1" />Aircraft already in use</strong> <span className="text-muted">(you can still split; swap the aircraft on those dates later if needed)</span>
                    {aircraftWarnings.map((w) => <div key={w}>{w}</div>)}
                  </div>
                )}
                {sameDayWarnings.length > 0 && (
                  <div className="alert alert-warning py-2 small mt-2 mb-0" role="alert">
                    <strong><i className="fa-solid fa-triangle-exclamation me-1" />Same flight twice on one day</strong> <span className="text-muted">(you can still split; each flight keeps its own date and code)</span>
                    {sameDayWarnings.map((w) => <div key={w}>{w}</div>)}
                  </div>
                )}
                {(p.connections ?? []).length > 0 && (
                  <div className="alert alert-warning py-2 small mt-2 mb-0">
                    <strong>Connections affected</strong>
                    {(p.connections ?? []).map((c) => <div key={c.id}>{c.first} → {c.second} at {c.hub}{c.published ? '' : ' (unpublished)'}: {c.issuesAfter.length ? c.issuesAfter.join('; ') : 'fixed by this change'}</div>)}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
      <div className="modal-actions">
        <button className="modal-btn cancel" onClick={close} disabled={mut.isPending}>Close</button>
        <button className="modal-btn confirm" onClick={confirm} disabled={mut.isPending || !timesOk || (!!p && !p.ok)}>Split Schedule</button>
      </div>
    </ProtoModal>
  )
}

/** Push the end date out on the schedule's own days; the days themselves can't change (extend first, then split by weekday). */
export function ExtendModal({ schedule, onClose }: { schedule: FlightSchedule | null; onClose: () => void }) {
  const [endDate, setEndDate] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const mut = useExtendSchedule()
  const toast = useToast()
  const navigate = useNavigate()
  if (!schedule) return null
  const s = schedule
  const opDays = s.operatingDays
  const added = endDate > s.endDate ? countFlights(addDays(s.endDate, 1), endDate, opDays) : 0
  const close = () => {
    setEndDate('')
    setErrors({})
    onClose()
  }
  const confirm = () => {
    if (!endDate) return toast.error('Please select a new end date.')
    mut.mutate(
      { id: s.id, extend: { endDate, operatingDays: opDays } },
      {
        onSuccess: (x) => {
          if (x.offerTemplateId) notifySaved(toast, `${x.flightNumber} extended to ${x.endDate}; offer template job queued`, x.warnings, { label: 'View job', onClick: () => navigate(jobsPath(x.id)) })
          else notifySaved(toast, `${x.flightNumber} extended to ${x.endDate}`, x.warnings)
          close()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setErrors(fe)
          else toast.error(e.message)
        },
      },
    )
  }
  const otherErrors = Object.entries(errors).filter(([k]) => k !== 'endDate' && k !== 'operatingDays')
  return (
    <ProtoModal open onClose={close} id="extendModal">
      <div className="modal-header">
        <h3 className="modal-title"><i className="fa-solid fa-calendar-plus" /> Extend Flight Schedule</h3>
        <button className="modal-close" onClick={close}><i className="fa-solid fa-times" /></button>
      </div>
      <div className="modal-body">
        <div className="flight-info-card">
          <strong>{s.flightNumber}</strong> {routeText(s)} | {s.aircraftType} ({s.aircraftRegistration})<br />
          <div className="info-row"><span className="info-badge">Valid: {fmtDMY(s.startDate)} to {fmtDMY(s.endDate)}</span><span className="info-badge">Days: {opDays.map(dayCode).join(', ')}</span></div>
        </div>
        <div className="section">
          <div className="section-title"><i className="fa-regular fa-calendar-plus" /> Increase validity period</div>
          <div className="date-pair">
            <div className="date-field"><label>Start Date</label><input type="date" className="form-control" value={s.startDate} disabled readOnly /></div>
            <div className="date-field"><label>End Date</label><input type="date" className="form-control" min={addDays(s.endDate, 1)} value={endDate} onChange={(e) => { setEndDate(e.target.value); setErrors({}) }} /></div>
          </div>
          {errors.endDate && <div style={{ color: '#dc2626', fontSize: 13 }}>{errors.endDate}</div>}
        </div>
        <div className="section">
          <div className="section-title"><i className="fa-regular fa-calendar-check" /> Operating days</div>
          <div className="days-grid">
            {WEEKDAY_LIST.map((d) => (
              <div className="day-checkbox" key={d}><input type="checkbox" className="extend-day-cb" checked={opDays.includes(d)} disabled readOnly /> <label>{DAY_NAMES[d - 1]}</label></div>
            ))}
          </div>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 6 }}>The schedule keeps its days. To fly different days from a date, extend first, then use <strong>Split</strong> by departure day.</div>
          {errors.operatingDays && <div style={{ color: '#dc2626', fontSize: 13 }}>{errors.operatingDays}</div>}
        </div>
        <div className="section" style={{ background: '#f0f5ff' }}>
          <div className="section-title"><i className="fa-solid fa-plane-up" /> New flights to be generated</div>
          <div style={{ fontSize: 14, color: '#1e293b' }}>
            {added > 0 ? <>Adds <strong>{added}</strong> flights ({s.flightCount} → {countFlights(s.startDate, endDate, opDays)} in total).</> : 'Based on the extended validity and new operating days, additional flight instances will be created.'}
          </div>
        </div>
        {otherErrors.map(([k, m]) => <div key={k} style={{ color: '#dc2626', fontSize: 13 }}>{m}</div>)}
      </div>
      <div className="modal-actions">
        <button className="modal-btn cancel" onClick={close} disabled={mut.isPending}>Close this window</button>
        <button className="modal-btn confirm" onClick={confirm} disabled={mut.isPending} style={{ background: '#00275e' }}>Apply Extension</button>
      </div>
    </ProtoModal>
  )
}
