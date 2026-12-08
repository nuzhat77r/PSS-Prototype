import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button, Form, Modal } from 'react-bootstrap'
import { useNavigate } from 'react-router-dom'
import { flightSchedulesApi } from '@/api/endpoints'
import type { FlightSchedule, ScheduleFlag, ScheduleSplit, SplitLegTime, Weekday } from '@/api/types'
import { DayPicker } from '@/components/DayPicker'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { addDays, blockError, countFlights, daysText, departureText, formatBlock, routeOf, TIME_RE, toMinutes, utcBlockMinutes, utcOffsetHours } from '@/utils/schedule'
import { FLAGS, jobsPath, notifySaved, useExtendSchedule, useSetScheduleFlag, useSplitSchedule } from './hooks'

const Summary = ({ s }: { s: FlightSchedule }) => (
  <div className="sched-summary">
    <strong>{s.flightNumber}</strong> {routeOf(s.legs).join(' → ')} · {s.legs[0] ? departureText(s.legs[0]) : ''}
    <div className="text-muted small">
      {s.startDate} → {s.endDate} · {daysText(s.operatingDays)} · {s.aircraftType} ({s.aircraftRegistration}) · {s.flightCount} flights
    </div>
  </div>
)

/** Confirm a flag change; remarks are mandatory and go into the schedule's history. */
export function FlagModal({ target, onClose }: { target: { schedule: FlightSchedule; flag: ScheduleFlag } | null; onClose: () => void }) {
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState('')
  const mut = useSetScheduleFlag()
  const toast = useToast()
  if (!target) return null
  const f = FLAGS[target.flag]
  const current = f.get(target.schedule)
  const close = () => {
    setRemarks('')
    setError('')
    onClose()
  }
  const confirm = () => {
    if (!remarks.trim()) return setError('Remarks are required for status changes')
    mut.mutate(
      { id: target.schedule.id, change: { flag: target.flag, value: !current, remarks } },
      {
        onSuccess: (s) => {
          // Reactivating with the aircraft busy elsewhere goes through, with a warning.
          notifySaved(toast, `${s.flightNumber}: ${f.label.toLowerCase()} ${!current ? f.on.toLowerCase() : f.off.toLowerCase()}`, s.warnings)
          close()
        },
        onError: (e) => setError(fieldErrors(e)?.remarks ?? e.message),
      },
    )
  }
  return (
    <Modal show onHide={close} centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>Change {f.label} Status</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Summary s={target.schedule} />
        <p className="my-3">
          {f.label}: <strong>{current ? f.on : f.off}</strong> <i className="fa-solid fa-arrow-right mx-2" /> <strong>{current ? f.off : f.on}</strong>
        </p>
        {target.flag === 'salesOpen' && current && <p className="small text-muted">Closing sales stops new bookings on every flight of this schedule.</p>}
        <Form.Group controlId="flag-remarks">
          <Form.Label>Remarks *</Form.Label>
          <Form.Control as="textarea" rows={2} value={remarks} onChange={(e) => { setRemarks(e.target.value); setError('') }} isInvalid={!!error} placeholder="Why is this changing?" autoFocus />
          <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
        </Form.Group>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={close} disabled={mut.isPending}>Cancel</Button>
        <Button onClick={confirm} disabled={mut.isPending}>{mut.isPending && <i className="fa-solid fa-spinner fa-spin me-2" />}Confirm</Button>
      </Modal.Footer>
    </Modal>
  )
}

/** Split by date (before/after) or by moving some weekdays into a new schedule. */
export function SplitModal({ schedule, onClose }: { schedule: FlightSchedule | null; onClose: () => void }) {
  const [mode, setMode] = useState<'date' | 'days'>('date')
  const [splitDate, setSplitDate] = useState('')
  const [days, setDays] = useState<Weekday[]>([])
  // Optional new times for the new schedule (one per leg); everything else is copied from this schedule.
  const [retime, setRetime] = useState(false)
  const [times, setTimes] = useState<SplitLegTime[]>([])
  const [keepDateRetimes, setKeepDateRetimes] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const mut = useSplitSchedule()
  const toast = useToast()
  const navigate = useNavigate()
  const airports = useAirportOptions()

  const s = schedule
  // The first leg also gets its departure day: the same day, or the next day (+1) for e.g. 21:00 moved to 01:00.
  const legTimes = retime && s
    ? (times.length === s.legs.length ? times : s.legs.map((l, i) => ({ departureTime: l.departureTime, arrivalTime: l.arrivalTime, arrivalDayOffset: l.arrivalDayOffset, ...(i === 0 ? { departureDayOffset: l.departureDayOffset || 0 } : {}) })))
    : null
  const blocks = useMemo(
    () => (s && legTimes && legTimes.every((t) => TIME_RE.test(t.departureTime) && TIME_RE.test(t.arrivalTime))
      ? utcBlockMinutes(s.legs.map((l, i) => ({ ...l, ...legTimes[i] })), s.startDate, (c) => airports.byCode.get(c))
      : null),
    [s, legTimes, airports.byCode],
  )
  const partsOk = !!s && (mode === 'date'
    ? !!splitDate && splitDate > s.startDate && splitDate <= s.endDate
    : days.length > 0 && days.length < s.operatingDays.length)
  const timesOk = !legTimes || (!!blocks && blocks.every((b) => !blockError(b)))
  const body: ScheduleSplit | null = s && partsOk
    ? { ...(mode === 'date' ? { mode, splitDate } : { mode, days }), ...(legTimes ? { legs: legTimes, keepDateRetimes } : {}) }
    : null
  // The server's dry run: what moves, which bookings get new times, which connections break.
  const debounced = useDebouncedValue(body && timesOk ? JSON.stringify(body) : null, 350)
  const preview = useQuery({
    queryKey: ['flight-schedule', 'split-preview', s?.id, debounced],
    queryFn: () => flightSchedulesApi.splitPreview(s!.id, JSON.parse(debounced!) as ScheduleSplit),
    enabled: !!s && !!debounced,
    staleTime: 0,
  })

  if (!s) return null
  const close = () => {
    setSplitDate('')
    setDays([])
    setRetime(false)
    setTimes([])
    setKeepDateRetimes(false)
    setErrors({})
    onClose()
  }
  const setTime = (i: number, patch: Partial<SplitLegTime>) => {
    const base = legTimes ?? []
    setTimes(base.map((t, n) => (n === i ? { ...t, ...patch } : t)))
    setErrors({})
  }
  const p = preview.data
  const confirm = () => {
    if (!body) return
    mut.mutate(
      { id: s.id, split: body },
      {
        onSuccess: ([, created]) => {
          // The new schedule inherits the offer template, so the server queues a job to apply it.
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
  // Same-day departures of the flight number (a next-day departure onto a day it already flies) vs the aircraft being busy.
  const warnings = p?.warnings ?? []
  const aircraftWarnings = warnings.filter((w) => w.startsWith('Aircraft '))
  const sameDayWarnings = warnings.filter((w) => !w.startsWith('Aircraft '))
  const localTime = (iso: string, minutesBefore = 0, code = s.legs[0].origin) => {
    const a = airports.byCode.get(code)
    const t = new Date(new Date(iso).getTime() - minutesBefore * 60000)
    if (!a) return t.toISOString().slice(11, 16) + 'Z'
    const local = new Date(t.getTime() + utcOffsetHours(a, iso.slice(0, 10)) * 3600000)
    return local.toISOString().slice(11, 16)
  }

  return (
    <Modal show onHide={close} centered size="lg" className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>Split Schedule</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Summary s={s} />
        <div className="d-flex gap-3 my-3">
          <Form.Check type="radio" id="split-date" name="split-mode" label="By date" checked={mode === 'date'} onChange={() => { setMode('date'); setErrors({}) }} />
          <Form.Check type="radio" id="split-days" name="split-mode" label="By weekday" checked={mode === 'days'} onChange={() => { setMode('days'); setErrors({}) }} />
        </div>
        {mode === 'date' ? (
          <Form.Group controlId="split-date-input">
            <Form.Label>New schedule starts on</Form.Label>
            <Form.Control type="date" min={addDays(s.startDate, 1)} max={s.endDate} value={splitDate} onChange={(e) => { setSplitDate(e.target.value); setErrors({}) }} isInvalid={!!serverErrors.splitDate} />
            <Form.Control.Feedback type="invalid">{serverErrors.splitDate}</Form.Control.Feedback>
          </Form.Group>
        ) : (
          <>
            <Form.Label>Move these days to a new schedule</Form.Label>
            <DayPicker value={days} onChange={(d) => { setDays(d); setErrors({}) }} disabledDays={([1, 2, 3, 4, 5, 6, 7] as Weekday[]).filter((d) => !s.operatingDays.includes(d))} invalid={!!serverErrors.days} />
            {serverErrors.days && <div className="field-error">{serverErrors.days}</div>}
          </>
        )}

        <Form.Check
          className="mt-3" type="switch" id="split-retime"
          label="Different times for the new schedule (everything else stays the same)"
          checked={retime} onChange={(e) => { setRetime(e.target.checked); setTimes([]); setErrors({}) }}
        />
        {legTimes && (
          <div className="split-times mt-2">
            {s.legs.map((l, i) => {
              const t = legTimes[i]
              const problem = blocks ? blockError(blocks[i]) : null
              const err = serverErrors[`legs.${i}.departureTime`] || serverErrors[`legs.${i}.departureDayOffset`] || serverErrors[`legs.${i}.arrivalTime`]
              // Moving a late departure past midnight (21:00 → 01:00) usually means the next day, not earlier the same day.
              const earlier = i === 0 && !t.departureDayOffset && !l.departureDayOffset && TIME_RE.test(t.departureTime) && toMinutes(t.departureTime) < toMinutes(l.departureTime)
              return (
                <div key={i} className="leg-times">
                  <strong>{l.origin} → {l.destination}</strong>
                  <span className="text-muted small">was {departureText(l)}–{l.arrivalTime}{l.arrivalDayOffset ? ` +${l.arrivalDayOffset}` : ''}</span>
                  <input aria-label={`Leg ${i + 1} new departure`} type="time" className="input-app" value={t.departureTime} onChange={(e) => setTime(i, { departureTime: e.target.value })} />
                  {i === 0 ? (
                    <select aria-label="Leg 1 departure day" className="input-app" title="Departure day (the flights keep their dates)" value={t.departureDayOffset || 0} onChange={(e) => setTime(i, { departureDayOffset: Number(e.target.value) })}>
                      <option value={0}>Same day</option><option value={1}>Next day (+1)</option>
                    </select>
                  ) : <span className="text-muted small" title="Later legs follow the previous arrival">—</span>}
                  <input aria-label={`Leg ${i + 1} new arrival`} type="time" className="input-app" value={t.arrivalTime} onChange={(e) => setTime(i, { arrivalTime: e.target.value })} />
                  <select aria-label={`Leg ${i + 1} arrival day`} className="input-app" value={t.arrivalDayOffset} onChange={(e) => setTime(i, { arrivalDayOffset: Number(e.target.value) })}>
                    <option value={0}>+0</option><option value={1}>+1</option><option value={2}>+2</option>
                  </select>
                  <span className={`small ${problem || err ? 'text-danger' : 'text-muted'}`} title="Block time (UTC)">
                    {err || problem || (blocks?.[i] != null ? formatBlock(blocks[i] as number) : '—')}
                  </span>
                  {earlier && (
                    <div className="leg-hint small text-warning-emphasis">
                      <i className="fa-solid fa-circle-info me-1" />Earlier than the current {l.departureTime} — choose Next day (+1) if it departs after midnight
                    </div>
                  )}
                </div>
              )
            })}
            <Form.Check
              className="mt-2" id="split-keep-retimes" label="Keep dates that already have their own times (otherwise they take the new times)"
              checked={keepDateRetimes} onChange={(e) => setKeepDateRetimes(e.target.checked)}
            />
          </div>
        )}

        {/* Errors no field above shows, so nothing the server says is hidden. */}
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
                {/* The aircraft also flying another flight at the new times: a warning only, the split can go ahead. */}
                {aircraftWarnings.length > 0 && (
                  <div className="alert alert-warning py-2 small mt-2 mb-0" role="alert">
                    <strong><i className="fa-solid fa-triangle-exclamation me-1" />Aircraft already in use</strong> <span className="text-muted">(you can still split; swap the aircraft on those dates later if needed)</span>
                    {aircraftWarnings.map((w) => <div key={w}>{w}</div>)}
                  </div>
                )}
                {/* A next-day departure onto a day the flight number already departs: also only a warning. */}
                {sameDayWarnings.length > 0 && (
                  <div className="alert alert-warning py-2 small mt-2 mb-0" role="alert">
                    <strong><i className="fa-solid fa-triangle-exclamation me-1" />Same flight twice on one day</strong> <span className="text-muted">(you can still split; each flight keeps its own date and code)</span>
                    {sameDayWarnings.map((w) => <div key={w}>{w}</div>)}
                  </div>
                )}
                {(p.connections ?? []).length > 0 && (
                  <div className="alert alert-warning py-2 small mt-2 mb-0">
                    <strong>Connections affected</strong>
                    {(p.connections ?? []).map((c) => (
                      <div key={c.id}>{c.first} → {c.second} at {c.hub}{c.published ? '' : ' (unpublished)'}: {c.issuesAfter.length ? c.issuesAfter.join('; ') : 'fixed by this change'}</div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={close} disabled={mut.isPending}>Cancel</Button>
        <Button onClick={confirm} disabled={mut.isPending || !body || !timesOk || (!!p && !p.ok)}>{mut.isPending && <i className="fa-solid fa-spinner fa-spin me-2" />}Split</Button>
      </Modal.Footer>
    </Modal>
  )
}

/**
 * Push the end date out on the schedule's current days. Shows how many flights get added.
 * The server refuses an extend that changes days: extend first, then split by days.
 */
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
  const confirm = () =>
    mut.mutate(
      { id: s.id, extend: { endDate, operatingDays: opDays } },
      {
        onSuccess: (x) => {
          // The aircraft also flying another flight on the added dates is only a warning.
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
  const otherErrors = Object.entries(errors).filter(([k]) => k !== 'endDate' && k !== 'operatingDays')
  return (
    <Modal show onHide={close} centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>Extend Schedule</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Summary s={s} />
        <Form.Group controlId="extend-end" className="my-3">
          <Form.Label>New end date</Form.Label>
          <Form.Control type="date" min={addDays(s.endDate, 1)} value={endDate} onChange={(e) => { setEndDate(e.target.value); setErrors({}) }} isInvalid={!!errors.endDate} />
          <Form.Control.Feedback type="invalid">{errors.endDate}</Form.Control.Feedback>
        </Form.Group>
        <div className="form-label">Operating days</div>
        <p className="mb-1"><strong>{daysText(opDays)}</strong> <span className="text-muted small">(kept as is)</span></p>
        <div className="field-hint small text-muted">To change days from a date, extend first, then use <strong>Split</strong> by weekday.</div>
        {errors.operatingDays && <div className="field-error">{errors.operatingDays}</div>}
        {otherErrors.map(([k, m]) => <div key={k} className="field-error">{m}</div>)}
        {added > 0 && <p className="mt-3 mb-0"><i className="fa-solid fa-circle-plus text-success me-1" /> Adds <strong>{added}</strong> flights ({s.flightCount} → {countFlights(s.startDate, endDate, opDays)} in total).</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={close} disabled={mut.isPending}>Cancel</Button>
        <Button onClick={confirm} disabled={mut.isPending || !endDate}>{mut.isPending && <i className="fa-solid fa-spinner fa-spin me-2" />}Extend</Button>
      </Modal.Footer>
    </Modal>
  )
}
