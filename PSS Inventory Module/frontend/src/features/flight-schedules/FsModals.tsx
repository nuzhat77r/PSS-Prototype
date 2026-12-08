import { useMemo, useState, type ReactNode } from 'react'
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
import { clockParts, DAY_NAMES, dayCode, downloadCsv, fmtDMY, WEEKDAY_LIST } from './fsUtils'

import { Button, Modal } from 'react-bootstrap'
import { DayStrip } from '@/components/DayPicker'

/** Standard modal of the app (header with icon + title, body, footer buttons). */
function FsModal({ show, onHide, title, icon, size, footer, children }: { show: boolean; onHide: () => void; title: ReactNode; icon: string; size?: 'lg' | 'xl'; footer?: ReactNode; children: ReactNode }) {
  return (
    <Modal show={show} onHide={onHide} size={size} centered className="modal-app">
      <Modal.Header closeButton><Modal.Title><i className={`${icon} me-2`} />{title}</Modal.Title></Modal.Header>
      <Modal.Body>{children}</Modal.Body>
      {footer && <Modal.Footer>{footer}</Modal.Footer>}
    </Modal>
  )
}

const routeText = (s: FlightSchedule) => routeOf(s.legs).join(' → ')
export const timeText = (s: FlightSchedule) => {
  const first = s.legs[0]
  const last = s.legs[s.legs.length - 1]
  return first && last ? `${first.departureTime} → ${last.arrivalTime} LT` : ''
}

function Details({ s, extra }: { s: FlightSchedule; extra?: boolean }) {
  return (
    <div className="sched-summary small">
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
    </div>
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
    <FsModal
      show={!!target}
      onHide={close}
      icon="fa-solid fa-circle-exclamation"
      title="Confirm Status Change"
      footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button variant="primary" onClick={confirm} disabled={mut.isPending}>Confirm Change</Button></>}
    >
      {target && (
        <>
          <p>Change {FLAG_LABEL[target.flag]} from <strong>{FLAG_TEXT[target.flag](target.current)}</strong> to <strong>{FLAG_TEXT[target.flag](!target.current)}</strong></p>
          <Details s={target.schedule} />
          <div className="field mt-3">
            <label htmlFor="fs-remarks"><i className="fa-solid fa-pen me-1" /> Remarks</label>
            <textarea id="fs-remarks" className="input-app textarea-app" rows={3} placeholder="Please provide a reason for changing the status..." value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
          <p className="mb-0">Are you sure you want to change this status?</p>
        </>
      )}
    </FsModal>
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
  const pill = (on: boolean, text: string) => <span className={`status-badge ${on ? 'status-active' : 'status-inactive'}`}>{text}</span>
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
  return (
    <FsModal
      show
      onHide={onClose}
      size="lg"
      icon="fa-solid fa-globe"
      title={`Publish Flight Schedule ${f.flightNumber}?`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={confirm} disabled={mut.isPending}>Confirm Publish</Button></>}
    >
      <div className="alert alert-info small">
        <strong><i className="fa-solid fa-circle-check me-1" />Flight schedule {f.flightNumber} will be published on OAG/GDS.</strong>
        <div>This schedule will be visible to distribution channels and booking systems.</div>
      </div>
      <div className="sched-summary d-flex align-items-center justify-content-between mb-3">
        <div className="d-flex align-items-center gap-3">
          <span className="fs-3 fw-bold text-primary">{first?.origin}</span>
          <div className="text-center small text-muted">{block}<div><i className="fa-solid fa-plane" /></div></div>
          <span className="fs-3 fw-bold text-primary">{last?.destination}</span>
        </div>
        <div className="d-flex flex-column align-items-end gap-1">
          <span className="state-tag">✈ {f.flightNumber}</span>
          <span className="state-tag">Basic Economy</span>
          <span className="state-tag">Domestic</span>
        </div>
      </div>
      <h3 className="form-section-title"><i className="fa-solid fa-calendar-days me-1" /> Flight Schedule Details</h3>
      <dl className="review-grid">
        <div className="review-item"><dt>Departure</dt><dd>{dep} LT</dd></div>
        <div className="review-item"><dt>Arrival</dt><dd>{arr} LT</dd></div>
        <div className="review-item"><dt>Block Time</dt><dd>{block}</dd></div>
        <div className="review-item"><dt>Aircraft</dt><dd>{f.aircraftType} {f.aircraftRegistration}</dd></div>
        <div className="review-item"><dt>From Date</dt><dd>{fmtDMY(f.startDate)}</dd></div>
        <div className="review-item"><dt>To Date</dt><dd>{fmtDMY(f.endDate)}</dd></div>
        <div className="review-item"><dt>Operating Days</dt><dd><DayStrip days={f.operatingDays} /></dd></div>
      </dl>
      <div className="d-flex flex-wrap gap-2 mt-3">
        {pill(f.status === 'active', f.status === 'active' ? '● Active' : '● Inactive')}
        {pill(f.salesOpen, f.salesOpen ? '● Open for Sales' : '● Closed for Sales')}
        {pill(f.webCheckin, f.webCheckin ? '● Web Check-in ON' : '● Web Check-in OFF')}
      </div>
    </FsModal>
  )
}

export function DeleteModal({ schedule, onClose }: { schedule: FlightSchedule | null; onClose: () => void }) {
  const remove = scheduleHooks.useRemove()
  const toast = useToast()
  return (
    <FsModal
      show={!!schedule}
      onHide={onClose}
      icon="fa-solid fa-trash"
      title="Delete Flight Schedule"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() =>
              schedule &&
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
          </Button>
        </>
      }
    >
      {schedule && (
        <>
          <p>Delete Flight Schedule: <strong>{schedule.flightNumber}</strong></p>
          <Details s={schedule} extra />
          <p className="mb-0 mt-3">Are you sure you want to delete this flight schedule? This action cannot be undone.</p>
        </>
      )}
    </FsModal>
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
    <FsModal
      show
      onHide={close}
      size="xl"
      icon="fa-solid fa-clock-rotate-left"
      title={<>Flight Schedule History <small className="text-muted fw-normal ms-2">{s.flightNumber} · {routeText(s)}</small></>}
      footer={<><span className="text-muted small me-auto">{shown.length} of {events.length} entr{events.length === 1 ? 'y' : 'ies'}</span><Button variant="outline-secondary" onClick={exportXls}><i className="fa-solid fa-file-excel me-1" /> Excel</Button><Button variant="secondary" onClick={close}>Close</Button></>}
    >
      <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
        <div className="filter-group">
          <label htmlFor="historyEventType">Event type</label>
          <select id="historyEventType" className="input-app" value={type} onChange={(e) => setType(e.target.value as '' | 'flight' | 'nesting')}>
            <option value="">All events</option>
            <option value="flight">Flight Schedule Modification</option>
            <option value="nesting">Nesting template modification</option>
          </select>
        </div>
        <div className="filter-group flex-grow-1">
          <label htmlFor="historyTextSearch">Search description</label>
          <input id="historyTextSearch" className="input-app" placeholder="Search by text, user or template..." value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <button type="button" className="btn-app btn-app-outline" title="Clear filters" onClick={() => { setType(''); setText('') }}><i className="fa-solid fa-rotate-left" /></button>
      </div>
      <div className="d-flex flex-wrap gap-3 small mb-2">
        <span>Number of results: <strong>{shown.length}</strong></span>
        <span><b>Aircraft:</b> {s.aircraftType} ({s.aircraftRegistration})</span>
        <span><b>Flight:</b> {s.status === 'active' ? 'Active' : 'Inactive'}</span>
        <span><b>Sales:</b> {s.salesOpen ? 'Open' : 'Close'}</span>
        <span><b>Web Check-in:</b> {s.webCheckin ? 'ON' : 'OFF'}</span>
      </div>
      <div className="tl-table-wrap" style={{ maxHeight: 420, overflowY: 'auto', borderTop: '1px solid var(--gray-200)' }}>
        <table className="tl-table">
          <thead><tr><th>Date</th><th>Created by</th><th>Description</th><th>Type</th></tr></thead>
          <tbody>
            {logs.isLoading && <tr><td colSpan={4} className="tl-empty"><i className="fa-solid fa-spinner fa-spin" /> Loading…</td></tr>}
            {!logs.isLoading && shown.length === 0 && <tr><td colSpan={4} className="tl-empty">No history records match your search.</td></tr>}
            {shown.map((e) => (
              <tr key={e.id}>
                <td className="small text-nowrap"><strong>{e.dateStr}</strong><div>{e.lt} LT</div><div className="text-muted">{e.gmt} GMT</div></td>
                <td className="small">{e.user}</td>
                <td className="small" style={{ whiteSpace: 'pre-line' }}>{e.details}</td>
                <td><span className={`state-tag ${e.kind === 'nesting' ? 'modified' : ''}`}>{LOG_TYPE_LABEL[e.kind]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </FsModal>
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
    <FsModal
      show
      onHide={close}
      size="lg"
      icon="fa-solid fa-code-branch"
      title="Split Flight Schedule"
      footer={<><Button variant="secondary" onClick={close} disabled={mut.isPending}>Close</Button><Button variant="primary" onClick={confirm} disabled={mut.isPending || !timesOk || (!!p && !p.ok)}>Split Schedule</Button></>}
    >
        <div className="sched-summary small mb-3">
          <strong>{s.flightNumber}</strong> {routeText(s)} | {s.aircraftType} ({s.aircraftRegistration})<br />Validity: {fmtDMY(s.startDate)} to {fmtDMY(s.endDate)}
        </div>
        <div className="mb-3">
          <div className="form-section-title"><i className="fa-regular fa-calendar" /> Split by Period</div>
          <label className="d-flex justify-content-between align-items-center mb-2" style={{ cursor: 'pointer' }}>
            <span className="action-label"><i className="fa-regular fa-pen-to-square" /> Enable date editing</span>
            <input type="checkbox" checked={byDate} onChange={(e) => { setByDate(e.target.checked); if (e.target.checked) setByDay(false); setErrors({}) }} />
          </label>
          <div className="field-grid">
            <div className="field"><label>New schedule starts on</label><input type="date" className="input-app" min={addDays(s.startDate, 1)} max={s.endDate} disabled={!byDate} value={splitDate} onChange={(e) => { setSplitDate(e.target.value); setErrors({}) }} /></div>
            <div className="field"><label>To</label><input type="date" className="input-app" value={s.endDate} disabled readOnly /></div>
          </div>
          {serverErrors.splitDate && <div className="field-error">{serverErrors.splitDate}</div>}
        </div>
        <div className="mb-3">
          <div className="form-section-title"><i className="fa-regular fa-calendar-check" /> Split by Departure Day</div>
          <label className="d-flex justify-content-between align-items-center mb-2" style={{ cursor: 'pointer' }}>
            <span className="action-label"><i className="fa-regular fa-hand-pointer" /> Enable day selection</span>
            <input type="checkbox" checked={byDay} onChange={(e) => { setByDay(e.target.checked); if (e.target.checked) setByDate(false); setErrors({}) }} />
          </label>
          <div className="d-flex flex-wrap gap-3">
            {s.operatingDays.map((d) => (
              <label className="check-row" key={d}>
                <input type="checkbox" className="split-day-cb" disabled={!byDay} checked={days.includes(d)} onChange={(e) => { setDays(e.target.checked ? [...days, d] : days.filter((x) => x !== d)); setErrors({}) }} /> <span>{DAY_NAMES[d - 1]}</span>
              </label>
            ))}
          </div>
          <div className="field-hint">Tick the days that move to the new schedule; the unticked days stay on this one.</div>
          {serverErrors.days && <div className="field-error">{serverErrors.days}</div>}
        </div>
        <div className="mb-3">
          <label className="d-flex justify-content-between align-items-center mb-2" style={{ cursor: 'pointer' }}>
            <span className="action-label"><i className="fa-regular fa-clock" /> Different times for the new schedule (everything else stays the same)</span>
            <input type="checkbox" checked={retime} onChange={(e) => { setRetime(e.target.checked); setTimes([]); setErrors({}) }} />
          </label>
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
        {Object.entries(serverErrors).filter(([k, m]) => m && !shown.has(k)).map(([k, m]) => <div key={k} className="field-error">{m}</div>)}
        {p && !p.ok && !Object.keys(p.errors).length && <div className="field-error">{p.message}</div>}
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
    </FsModal>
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
    <FsModal
      show
      onHide={close}
      size="lg"
      icon="fa-solid fa-calendar-plus"
      title="Extend Flight Schedule"
      footer={<><Button variant="secondary" onClick={close} disabled={mut.isPending}>Close this window</Button><Button variant="primary" onClick={confirm} disabled={mut.isPending}>Apply Extension</Button></>}
    >
        <div className="sched-summary small mb-3">
          <strong>{s.flightNumber}</strong> {routeText(s)} | {s.aircraftType} ({s.aircraftRegistration})<br />
          <div className="d-flex gap-2 mt-1"><span className="state-tag">Valid: {fmtDMY(s.startDate)} to {fmtDMY(s.endDate)}</span><span className="state-tag">Days: {opDays.map(dayCode).join(', ')}</span></div>
        </div>
        <div className="mb-3">
          <div className="form-section-title"><i className="fa-regular fa-calendar-plus" /> Increase validity period</div>
          <div className="field-grid">
            <div className="field"><label>Start Date</label><input type="date" className="input-app" value={s.startDate} disabled readOnly /></div>
            <div className="field"><label>End Date</label><input type="date" className="input-app" min={addDays(s.endDate, 1)} value={endDate} onChange={(e) => { setEndDate(e.target.value); setErrors({}) }} /></div>
          </div>
          {errors.endDate && <div className="field-error">{errors.endDate}</div>}
        </div>
        <div className="mb-3">
          <div className="form-section-title"><i className="fa-regular fa-calendar-check" /> Operating days</div>
          <div className="d-flex flex-wrap gap-3">
            {WEEKDAY_LIST.map((d) => (
              <div className="check-row" key={d}><input type="checkbox" className="extend-day-cb" checked={opDays.includes(d)} disabled readOnly /> <label>{DAY_NAMES[d - 1]}</label></div>
            ))}
          </div>
          <div className="field-hint">The schedule keeps its days. To fly different days from a date, extend first, then use <strong>Split</strong> by departure day.</div>
          {errors.operatingDays && <div className="field-error">{errors.operatingDays}</div>}
        </div>
        <div className="mb-3" style={{ background: '#f0f5ff' }}>
          <div className="form-section-title"><i className="fa-solid fa-plane-up" /> New flights to be generated</div>
          <div>
            {added > 0 ? <>Adds <strong>{added}</strong> flights ({s.flightCount} → {countFlights(s.startDate, endDate, opDays)} in total).</> : 'Based on the extended validity and new operating days, additional flight instances will be created.'}
          </div>
        </div>
        {otherErrors.map(([k, m]) => <div key={k} className="field-error">{m}</div>)}
    </FsModal>
  )
}
