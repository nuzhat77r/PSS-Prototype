import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { aircraftConfigsApi, cabinsApi, cityPairsApi, offerTemplatesApi, referenceApi } from '@/api/endpoints'
import type { Applicability, ConnectionKind, FlightLeg, FlightSchedule, FlightScheduleInput, SsrLimit, TrafficRestriction } from '@/api/types'
import { DayPicker } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { CONNECTION_LABEL } from '@/features/dcs-airports/dcsMeta'
import { keepCurrent, useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { checkApplicability } from '@/utils/allocation'
import { blockError, countFlights, daysText, departureText, formatBlock, routeOf, utcBlockMinutes } from '@/utils/schedule'
import { jobsPath, notifySaved, scheduleHooks } from './hooks'
import './flight-schedules.css'

const STEPS = [
  { key: 'flight', title: 'Flight & Aircraft', hint: 'Number, aircraft, validity', prefixes: ['flightNumber', 'aircraftRegistration', 'startDate', 'endDate', 'operatingDays', 'status', 'salesOpen', 'webCheckin', 'published'] },
  { key: 'route', title: 'Route & Times', hint: 'Legs and timings', prefixes: ['legs'] },
  { key: 'pax', title: 'Passenger Rules', hint: 'Baggage and SSR limits', prefixes: ['excessBaggage', 'ssrLimits'] },
  { key: 'ops', title: 'Operational Rules', hint: 'Connections, comments', prefixes: ['connectionTimeOverrides', 'trafficRestriction', 'comment', 'aircraftChangeRules'] },
  { key: 'offer', title: 'Offer Setup', hint: 'Seat allocation template', prefixes: ['offerTemplateId', 'offerOptions'] },
  { key: 'review', title: 'Review & Save', hint: 'Check before saving', prefixes: [] },
] as const

/** Changes that re-apply the schedule's offer template (the server queues a background job). */
const OFFER_KEYS = ['offerTemplateId', 'offerOptions', 'aircraftRegistration', 'startDate', 'endDate', 'operatingDays', 'legs'] as const

const emptyLeg = (origin = ''): FlightLeg => ({ origin, destination: '', departureTime: '', arrivalTime: '', arrivalDayOffset: 0, departureTerminal: '', arrivalTerminal: '' })

const BLANK: FlightScheduleInput = {
  flightNumber: 'BS',
  aircraftRegistration: '',
  startDate: '',
  endDate: '',
  operatingDays: [],
  legs: [emptyLeg('DAC')],
  status: 'active',
  salesOpen: true,
  webCheckin: true,
  published: false,
  excessBaggage: { weightPerAircraftKg: null, maxPiecesPerCoupon: null, weightPerCouponKg: null },
  connectionTimeOverrides: { domDom: null, intlDom: null, domIntl: null, intlIntl: null },
  trafficRestriction: 'NONE',
  offerTemplateId: null,
  offerOptions: { overwriteManualChanges: false, limitToAircraftCapacity: true },
  ssrLimits: [],
  aircraftChangeRules: { replacePassengerConstraints: true, replaceSsrSet: true, allowOverbooking: false, replaceSeatMapRules: true, notifyPassengersOnTimeChange: true },
  comment: { language: 'English', general: '', gdsPublication: '', gdsBooking: '', displayOn: { backOffice: true, frontOffice: false, extranet: false, ticket: false, dcs: false } },
}

const toInput = (s: FlightSchedule): FlightScheduleInput => {
  const { id: _i, aircraftType: _t, flightCount: _f, createdAt: _c, updatedAt: _u, updatedBy: _b, warnings: _w, ...rest } = s
  // Schedules saved before offer templates existed lack these fields.
  return structuredClone({ ...rest, offerTemplateId: rest.offerTemplateId ?? null, offerOptions: rest.offerOptions ?? BLANK.offerOptions })
}
/** Readable name for a backend error key, e.g. `legs.0.arrivalDayOffset` -> `Leg 1 arrival day offset`. */
const keyLabel = (k: string) =>
  k
    .replace(/^legs\.(\d+)/, (_, n) => `Leg ${Number(n) + 1}`)
    .replace(/^ssrLimits\.(\d+)/, (_, n) => `SSR limit ${Number(n) + 1}`)
    .split('.')
    .map((p) => p.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())
    .join(' ')
    .replace(/^./, (c) => c.toUpperCase())

const optNum = (s: string) => (s.trim() === '' ? null : Number(s))
const reqNum = (s: string) => (s.trim() === '' ? NaN : Number(s))

export function ScheduleEditorPage() {
  const { id } = useParams()
  const scheduleId = id ? Number(id) : null
  const existing = scheduleHooks.useItem(scheduleId)
  if (scheduleId && existing.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading schedule…</div>
  if (scheduleId && existing.error) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{existing.error.message} <Link to="/flights/schedules">Back to schedules</Link></div>
  return <ScheduleEditor key={scheduleId ?? 'new'} schedule={existing.data} />
}

function ScheduleEditor({ schedule }: { schedule?: FlightSchedule }) {
  const [v, setV] = useState<FlightScheduleInput>(() => (schedule ? toInput(schedule) : structuredClone(BLANK)))
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  /** A refusal with no field errors (e.g. 409: bookings would be stranded); stays until the next save attempt. */
  const [refusal, setRefusal] = useState<string | null>(null)
  const save = scheduleHooks.useSave()
  const toast = useToast()
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }) })
  const cabins = useQuery({ queryKey: ['aircraft-cabins', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => cabinsApi.list({ status: 'active', pageSize: 1000 }) })
  const ssr = useQuery({ queryKey: ['reference', 'ssr-codes'], queryFn: referenceApi.ssrCodes, staleTime: Infinity })
  const cityPairs = useQuery({ queryKey: ['city-pair', 'list', { pageSize: 1000 }], queryFn: () => cityPairsApi.list({ pageSize: 1000 }) })
  const templates = useQuery({ queryKey: ['offer-template', 'list', { pageSize: 1000 }], queryFn: () => offerTemplatesApi.list({ pageSize: 1000 }) })

  const aircraft = fleet.data?.items.find((a) => a.registration === v.aircraftRegistration)
  // The backend's verdict for the SELECTED template (it normalizes flight numbers and knows wildcards
  // the client may not), re-checked shortly after the aircraft, route or flight number changes.
  const applTargetKey = aircraft && v.offerTemplateId ? JSON.stringify({ id: v.offerTemplateId, aircraftCode: aircraft.aircraftCode, route: routeOf(v.legs).filter(Boolean).join('-'), flightNumber: v.flightNumber.replace(/\s+/g, '').toUpperCase() }) : ''
  const debouncedApplKey = useDebouncedValue(applTargetKey, 400)
  const serverAppl = useQuery({
    queryKey: ['offer-template', 'applicability', debouncedApplKey],
    queryFn: () => {
      const { id, ...target } = JSON.parse(debouncedApplKey) as { id: number; aircraftCode: string; route: string; flightNumber: string }
      return offerTemplatesApi.applicability(id, target)
    },
    enabled: !!debouncedApplKey,
    staleTime: 30_000,
  })
  /** Server verdict for the selected template, only once it matches the current inputs. */
  const serverCheck: Applicability | undefined = applTargetKey && debouncedApplKey === applTargetKey ? serverAppl.data : undefined
  const serverChecking = !!applTargetKey && (debouncedApplKey !== applTargetKey || serverAppl.isFetching)
  // The schedule's own aircraft stays selectable if it was deactivated since (the server accepts it unchanged).
  const aircraftOptions = useMemo(
    () => keepCurrent((fleet.data?.items ?? []).map((a) => ({ value: a.registration, label: a.registration, hint: `${a.aircraftType} · ${a.totalSeats} seats${a.status === 'active' ? '' : ' (deactivated)'}`, disabled: a.status !== 'active' })), schedule?.aircraftRegistration),
    [fleet.data, schedule?.aircraftRegistration],
  )
  // Same for each leg's saved airports, per leg and side, so only unchanged values get through.
  const legAirportOptions = (n: number, side: 'origin' | 'destination') => keepCurrent(airports.options, schedule?.legs[n]?.[side])
  // Block time in UTC (each airport's GMT offset + summer time), not the local clock difference.
  const blocks = useMemo(() => utcBlockMinutes(v.legs, v.startDate, (c) => airports.byCode.get(c)), [v.legs, v.startDate, airports.byCode])
  const blockErrors = useMemo(() => {
    const out: Record<string, string> = {}
    blocks.forEach((b, n) => {
      const m = blockError(b)
      if (m) out[`legs.${n}.arrivalTime`] = m
    })
    return out
  }, [blocks])
  const directPairs = useMemo(() => new Set((cityPairs.data?.items ?? []).filter((c) => !c.connection).map((c) => `${c.origin}-${c.destination}`)), [cityPairs.data])
  const flights = countFlights(v.startDate, v.endDate, v.operatingDays)

  useEffect(() => {
    document.title = schedule ? `Edit ${schedule.flightNumber} | US-Bangla Inventory` : 'Add Flight Schedule | US-Bangla Inventory'
  }, [schedule])

  const clear = (prefix: string) => setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k === prefix || k.startsWith(prefix + '.')))))
  const set = <K extends keyof FlightScheduleInput>(k: K, val: FlightScheduleInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    clear(k)
  }
  const setLeg = (n: number, patch: Partial<FlightLeg>) => {
    setV((s) => {
      const legs = s.legs.map((l, i) => (i === n ? { ...l, ...patch } : l))
      // Keep the chain intact: the next leg departs from where this one arrives.
      if (patch.destination !== undefined && legs[n + 1]) legs[n + 1] = { ...legs[n + 1], origin: patch.destination }
      return { ...s, legs }
    })
    clear(`legs.${n}`)
    clear('legs')
  }
  const stepOf = (k: string) => STEPS.findIndex((s) => s.prefixes.some((p) => k === p || k.startsWith(p + '.')))
  // Server errors win; the client-side block-time check fills in where the server hasn't spoken.
  const allErrors: Record<string, string> = { ...blockErrors, ...errors }
  const stepHasError = (i: number) => Object.entries(allErrors).some(([k, m]) => m && stepOf(k) === i)
  // Keys a field on the current step displays; whatever is left is listed, so no error is ever hidden.
  // (Filled while the step's JSX is built, which happens before leftoverErrors() below it runs.)
  const shown = new Set<string>()
  const err = (k: string) => {
    shown.add(k)
    return allErrors[k] && <div className="field-error">{allErrors[k]}</div>
  }
  const cls = (k: string) => `input-app${allErrors[k] ? ' is-invalid' : ''}`
  const leftoverErrors = () => {
    if (step === STEPS.length - 1) return null // Review lists every error already.
    const rest = Object.entries(allErrors).filter(([k, m]) => m && !shown.has(k) && (stepOf(k) === step || stepOf(k) < 0))
    if (!rest.length) return null
    return (
      <div className="alert alert-danger mt-3 small mb-0" role="alert">
        <strong>Also needs attention:</strong>
        <ul className="mb-0">{rest.map(([k, m]) => <li key={k}><strong>{keyLabel(k)}:</strong> {m}</li>)}</ul>
      </div>
    )
  }

  const submit = () => {
    setRefusal(null)
    if (Object.keys(blockErrors).length) {
      setStep(1)
      return toast.error('Check the leg times')
    }
    save.mutate(
      { id: schedule?.id, input: v },
      {
        onSuccess: (saved) => {
          const queued = !!saved.offerTemplateId && (!schedule || OFFER_KEYS.some((k) => JSON.stringify(schedule[k]) !== JSON.stringify(saved[k])))
          const msg = `${saved.flightNumber} ${schedule ? 'updated' : 'created'}: ${saved.flightCount} flights`
          // Saved either way; the aircraft also flying another flight then is a warning, not an error.
          if (queued) notifySaved(toast, `${msg}; offer template job queued`, saved.warnings, { label: 'View job', onClick: () => navigate(jobsPath(saved.id)) })
          else notifySaved(toast, msg, saved.warnings)
          navigate('/flights/schedules')
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (!fe || !Object.keys(fe).length) {
            // e.g. 409: bookings would be stranded, or a booked flight's route would change.
            setRefusal(e.message)
            return toast.error(e.message)
          }
          setErrors(fe)
          // First step with an error; keys no step knows stay on the current step's leftover list.
          const steps = Object.keys(fe).map(stepOf).filter((i) => i >= 0)
          if (steps.length) setStep(Math.min(...steps))
          toast.error('Some fields need attention')
        },
      },
    )
  }

  const lastLeg = v.legs[v.legs.length - 1]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-calendar-plus"
        title={schedule ? `Edit ${schedule.flightNumber}` : 'Add Flight Schedule'}
        subtitle={
          <>
            <Link to="/flights/schedules">Flight Schedules</Link> / {schedule ? `${schedule.flightNumber} ${routeOf(schedule.legs).join('-')}` : 'New'}
          </>
        }
      />
      <div className="wizard">
        <nav className="panel wizard-steps" aria-label="Wizard steps">
          {STEPS.map((s, i) => (
            <button key={s.key} type="button" className={`wizard-step${i === step ? ' active' : ''}${stepHasError(i) ? ' error' : ''}`} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
              <span className="num">{stepHasError(i) ? <i className="fa-solid fa-exclamation" /> : i + 1}</span>
              <span>{s.title}<small>{s.hint}</small></span>
            </button>
          ))}
        </nav>

        <form
          className="panel"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <div className="wizard-body">
            <h2>{STEPS[step].title}</h2>
            {refusal && (
              <div className="alert alert-danger d-flex align-items-start gap-2 small" role="alert">
                <i className="fa-solid fa-ban mt-1" />
                <div className="flex-grow-1"><strong>The server refused this save:</strong> {refusal}</div>
                <button type="button" className="btn-close btn-sm" aria-label="Dismiss" onClick={() => setRefusal(null)} />
              </div>
            )}

            {step === 0 && (
              <>
                <p className="lead-hint">The flight number can’t operate twice on the same day across overlapping schedules.</p>
                <div className="field-grid">
                  <div className="field">
                    <label htmlFor="sc-fn">Flight number *</label>
                    <input id="sc-fn" className={cls('flightNumber')} placeholder="BS101" value={v.flightNumber} onChange={(e) => set('flightNumber', e.target.value.toUpperCase().replace(/\s/g, ''))} />
                    {err('flightNumber')}
                  </div>
                  <div className="field">
                    <label htmlFor="sc-ac">Aircraft *</label>
                    <SearchableSelect id="sc-ac" options={aircraftOptions} value={v.aircraftRegistration} onChange={(x) => set('aircraftRegistration', x)} placeholder="Search registration or type" invalid={!!errors.aircraftRegistration} />
                    {aircraft && aircraft.status !== 'active' && !errors.aircraftRegistration && <div className="field-hint text-warning"><i className="fa-solid fa-triangle-exclamation me-1" />Deactivated aircraft: it can stay on this schedule, but can’t be picked again once changed.</div>}
                    {errors.aircraftRegistration ? err('aircraftRegistration') : aircraft && <div className="field-hint">{aircraft.aircraftType}, {aircraft.totalSeats} seats{aircraft.cabins.length ? ` (${aircraft.cabins.map((c) => c.cabinCode + c.seats).join(' ')})` : ''}</div>}
                  </div>
                  <div className="field">
                    <label htmlFor="sc-start">Valid from *</label>
                    <input id="sc-start" type="date" className={cls('startDate')} value={v.startDate} onChange={(e) => set('startDate', e.target.value)} />
                    {err('startDate')}
                  </div>
                  <div className="field">
                    <label htmlFor="sc-end">Valid to *</label>
                    <input id="sc-end" type="date" min={v.startDate || undefined} className={cls('endDate')} value={v.endDate} onChange={(e) => set('endDate', e.target.value)} />
                    {err('endDate')}
                  </div>
                </div>
                <div className="field">
                  <div className="field-label">Operating days *</div>
                  <DayPicker value={v.operatingDays} onChange={(d) => set('operatingDays', d)} invalid={!!errors.operatingDays} showBulk />
                  {errors.operatingDays ? err('operatingDays') : v.startDate && v.endDate && <div className="field-hint">{flights} flights will be generated ({daysText(v.operatingDays) || 'no days selected'}).</div>}
                </div>
                {!schedule && (
                  <>
                    <h3 className="form-section-title">Initial status</h3>
                    <div className="d-flex flex-wrap gap-4">
                      <label className="check-row"><input type="checkbox" checked={v.status === 'active'} onChange={(e) => set('status', e.target.checked ? 'active' : 'inactive')} /><span>Flight active</span></label>
                      <label className="check-row"><input type="checkbox" checked={v.salesOpen} onChange={(e) => set('salesOpen', e.target.checked)} /><span>Open for sale</span></label>
                      <label className="check-row"><input type="checkbox" checked={v.webCheckin} onChange={(e) => set('webCheckin', e.target.checked)} /><span>Web check-in</span></label>
                      <label className="check-row"><input type="checkbox" checked={v.published} onChange={(e) => set('published', e.target.checked)} /><span>Published</span></label>
                    </div>
                    {err('status')}
                    {err('salesOpen')}
                    {err('webCheckin')}
                    {err('published')}
                  </>
                )}
                {schedule && <p className="field-hint">Use the status buttons on the schedule list to change flight, sales, web check-in or publication (they need remarks).</p>}
              </>
            )}

            {step === 1 && (
              <>
                <p className="lead-hint">Local times. Each leg departs from the previous leg’s arrival airport. Block time is worked out in UTC from each airport’s time zone.</p>
                {err('legs')}
                {v.legs.map((l, n) => {
                  const k = `legs.${n}`
                  const hasErr = Object.keys(allErrors).some((x) => x.startsWith(k + '.') && allErrors[x])
                  const block = blocks[n]
                  const noPair = l.origin && l.destination && !directPairs.has(`${l.origin}-${l.destination}`)
                  return (
                    <div key={n} className={`leg-card${hasErr ? ' has-error' : ''}`}>
                      <div className="leg-head">
                        Leg {n + 1}
                        {block !== null && block > 0 && <span className="block"><i className="fa-regular fa-clock" /> {formatBlock(block)} block</span>}
                        {v.legs.length > 1 && (
                          <button type="button" className="action-btn action-btn-delete ms-auto" title="Remove leg" onClick={() => set('legs', v.legs.filter((_, i) => i !== n).map((x, i, arr) => (i > 0 ? { ...x, origin: arr[i - 1].destination } : x)))}>
                            <i className="fa-solid fa-trash" />
                          </button>
                        )}
                      </div>
                      <div className="leg-grid">
                        <div className="field span2">
                          <label htmlFor={`leg-${n}-o`}>From *</label>
                          <SearchableSelect id={`leg-${n}-o`} options={legAirportOptions(n, 'origin')} value={l.origin} onChange={(x) => setLeg(n, { origin: x })} disabled={n > 0} invalid={!!errors[`${k}.origin`]} placeholder="Airport" />
                          {err(`${k}.origin`)}
                        </div>
                        <div className="field span2">
                          <label htmlFor={`leg-${n}-d`}>To *</label>
                          <SearchableSelect id={`leg-${n}-d`} options={legAirportOptions(n, 'destination')} value={l.destination} onChange={(x) => setLeg(n, { destination: x })} invalid={!!errors[`${k}.destination`]} placeholder="Airport" />
                          {err(`${k}.destination`)}
                        </div>
                        <div className="field">
                          <label htmlFor={`leg-${n}-dt`}>Departs *</label>
                          {n === 0 ? (
                            // The first leg can depart the day after the flight date (e.g. Monday's flight at 01:00 Tuesday); the flight keeps its date.
                            <div className="d-flex gap-1">
                              <input id={`leg-${n}-dt`} type="time" className={cls(`${k}.departureTime`)} value={l.departureTime} onChange={(e) => setLeg(n, { departureTime: e.target.value })} />
                              <select aria-label="Departure day" title="Departure day (the flight keeps its date)" className={cls(`${k}.departureDayOffset`)} style={{ width: 64 }} value={l.departureDayOffset || 0} onChange={(e) => setLeg(n, { departureDayOffset: Number(e.target.value) })}>
                                <option value={0}>+0</option>
                                <option value={1}>+1</option>
                              </select>
                            </div>
                          ) : (
                            <input id={`leg-${n}-dt`} type="time" className={cls(`${k}.departureTime`)} value={l.departureTime} onChange={(e) => setLeg(n, { departureTime: e.target.value })} />
                          )}
                          {err(`${k}.departureTime`)}
                          {err(`${k}.departureDayOffset`)}
                          {n === 0 && !!l.departureDayOffset && <div className="field-hint small text-muted">Departs the day after the flight date</div>}
                        </div>
                        <div className="field">
                          <label htmlFor={`leg-${n}-at`}>Arrives *</label>
                          <div className="d-flex gap-1">
                            <input id={`leg-${n}-at`} type="time" className={cls(`${k}.arrivalTime`)} value={l.arrivalTime} onChange={(e) => setLeg(n, { arrivalTime: e.target.value })} />
                            <select aria-label="Arrival day" className={cls(`${k}.arrivalDayOffset`)} style={{ width: 64 }} value={l.arrivalDayOffset} onChange={(e) => setLeg(n, { arrivalDayOffset: Number(e.target.value) })}>
                              <option value={0}>+0</option>
                              <option value={1}>+1</option>
                              <option value={2}>+2</option>
                            </select>
                          </div>
                          {err(`${k}.arrivalTime`)}
                          {err(`${k}.arrivalDayOffset`)}
                        </div>
                        <div className="field">
                          <label htmlFor={`leg-${n}-dterm`}>Dep. terminal</label>
                          <input id={`leg-${n}-dterm`} className="input-app" value={l.departureTerminal} onChange={(e) => setLeg(n, { departureTerminal: e.target.value })} />
                        </div>
                        <div className="field">
                          <label htmlFor={`leg-${n}-aterm`}>Arr. terminal</label>
                          <input id={`leg-${n}-aterm`} className="input-app" value={l.arrivalTerminal} onChange={(e) => setLeg(n, { arrivalTerminal: e.target.value })} />
                        </div>
                      </div>
                      {noPair && <div className="leg-warn"><i className="fa-solid fa-triangle-exclamation me-1" />No direct city pair {l.origin}–{l.destination} in City Pairs. Mileage and APIS rules won’t apply until one is added.</div>}
                    </div>
                  )
                })}
                <button type="button" className="btn-app btn-app-outline btn-sm-app" disabled={v.legs.length >= 6 || !lastLeg.destination} onClick={() => set('legs', [...v.legs, emptyLeg(lastLeg.destination)])}>
                  <i className="fa-solid fa-plus" /> Add leg from {lastLeg.destination || '…'}
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <h3 className="form-section-title">Maximum additional excess baggage <small>optional</small></h3>
                <div className="field-grid three">
                  {([['weightPerAircraftKg', 'Weight per aircraft', 'kg'], ['maxPiecesPerCoupon', 'Max pieces per coupon', 'pcs'], ['weightPerCouponKg', 'Weight per coupon', 'kg']] as const).map(([key, label, unit]) => (
                    <div className="field" key={key}>
                      <label htmlFor={`eb-${key}`}>{label}</label>
                      <div className="input-unit">
                        <input id={`eb-${key}`} type="number" min="0" className={cls(`excessBaggage.${key}`)} value={v.excessBaggage[key] ?? ''} onChange={(e) => { set('excessBaggage', { ...v.excessBaggage, [key]: optNum(e.target.value) }) }} />
                        <span>{unit}</span>
                      </div>
                      {err(`excessBaggage.${key}`)}
                    </div>
                  ))}
                </div>
                <h3 className="form-section-title">SSR limits <small>cap special services per flight</small></h3>
                {v.ssrLimits.length === 0 && <p className="field-hint mt-0">No limits: SSRs follow the default availability.</p>}
                {v.ssrLimits.length > 0 && (
                  <table className="tl-table mb-2">
                    <thead><tr><th>SSR</th><th>Cabin</th><th>Max quantity</th><th>Available until</th><th /></tr></thead>
                    <tbody>
                      {v.ssrLimits.map((s, n) => {
                        const patch = (p: Partial<SsrLimit>) => set('ssrLimits', v.ssrLimits.map((x, i) => (i === n ? { ...x, ...p } : x)))
                        shown.add(`ssrLimits.${n}`)
                        return [
                          <tr key={n} className={errors[`ssrLimits.${n}`] ? 'has-error' : undefined}>
                            <td style={{ minWidth: 200 }}>
                              <SearchableSelect options={(ssr.data ?? []).map((c) => ({ value: c.code, label: c.code, hint: c.description }))} value={s.ssrCode} onChange={(x) => patch({ ssrCode: x })} placeholder="SSR code" />
                            </td>
                            <td>
                              <select aria-label="Cabin" className="input-app" value={s.cabinCode} onChange={(e) => patch({ cabinCode: e.target.value })}>
                                <option value="">All cabins</option>
                                {(cabins.data?.items ?? []).map((c) => <option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}
                              </select>
                            </td>
                            <td><input aria-label="Max quantity" type="number" min="0" className="input-app" value={Number.isNaN(s.maxQuantity) ? '' : s.maxQuantity} onChange={(e) => patch({ maxQuantity: reqNum(e.target.value) })} /></td>
                            <td><div className="input-unit"><input aria-label="Available until" type="number" min="0" className="input-app" value={Number.isNaN(s.availableUntilMin) ? '' : s.availableUntilMin} onChange={(e) => patch({ availableUntilMin: reqNum(e.target.value) })} /><span>min</span></div></td>
                            <td><button type="button" className="action-btn action-btn-delete" title="Remove" onClick={() => set('ssrLimits', v.ssrLimits.filter((_, i) => i !== n))}><i className="fa-solid fa-trash" /></button></td>
                          </tr>,
                          errors[`ssrLimits.${n}`] && <tr key={`${n}-e`} className="tl-err-row"><td colSpan={5}><i className="fa-solid fa-circle-exclamation" /> {errors[`ssrLimits.${n}`]}</td></tr>,
                        ]
                      })}
                    </tbody>
                  </table>
                )}
                <button type="button" className="btn-app btn-app-outline btn-sm-app" onClick={() => set('ssrLimits', [...v.ssrLimits, { ssrCode: '', cabinCode: '', maxQuantity: NaN, availableUntilMin: 1440 }])}>
                  <i className="fa-solid fa-plus" /> Add SSR limit
                </button>
                <p className="field-hint mt-3"><i className="fa-solid fa-circle-info me-1" />Ancillary products per flight will be configured here once the Ancillary module is migrated.</p>
              </>
            )}

            {step === 3 && (
              <>
                <h3 className="form-section-title">Minimum connection time overrides <small>blank = airport default from DCS Airports</small></h3>
                <div className="field-grid">
                  {(Object.keys(CONNECTION_LABEL) as ConnectionKind[]).map((k) => (
                    <div className="field" key={k}>
                      <label htmlFor={`mct-${k}`}>{CONNECTION_LABEL[k]}</label>
                      <div className="input-unit">
                        <input id={`mct-${k}`} type="number" min="0" className={cls(`connectionTimeOverrides.${k}`)} placeholder="Default" value={v.connectionTimeOverrides[k] ?? ''} onChange={(e) => set('connectionTimeOverrides', { ...v.connectionTimeOverrides, [k]: optNum(e.target.value) })} />
                        <span>min</span>
                      </div>
                      {err(`connectionTimeOverrides.${k}`)}
                    </div>
                  ))}
                </div>
                <div className="field" style={{ maxWidth: 320 }}>
                  <label htmlFor="sc-traffic">Traffic restriction</label>
                  <select id="sc-traffic" className={cls('trafficRestriction')} value={v.trafficRestriction} onChange={(e) => set('trafficRestriction', e.target.value as TrafficRestriction)}>
                    <option value="NONE">No restriction</option>
                    <option value="GOVERNMENT_APPROVAL">Subject to government approval</option>
                  </select>
                  {err('trafficRestriction')}
                </div>
                <h3 className="form-section-title">When the aircraft changes</h3>
                {([
                  ['replacePassengerConstraints', 'Replace passenger constraints with the new aircraft’s rules'],
                  ['replaceSsrSet', 'Remove old SSR constraints and apply the new aircraft’s SSR set'],
                  ['allowOverbooking', 'Allow overbooking automatically if the aircraft type changes'],
                  ['replaceSeatMapRules', 'Clear old seat-map restrictions and apply the new seat map'],
                  ['notifyPassengersOnTimeChange', 'Email passengers if the flight time changes'],
                ] as const).map(([k, label]) => (
                  <label className="check-row" key={k}>
                    <input type="checkbox" checked={v.aircraftChangeRules[k]} onChange={(e) => set('aircraftChangeRules', { ...v.aircraftChangeRules, [k]: e.target.checked })} />
                    <span>{label}</span>
                  </label>
                ))}
                <h3 className="form-section-title">Comments</h3>
                <div className="field-grid">
                  <div className="field">
                    <label htmlFor="sc-lang">Language</label>
                    <select id="sc-lang" className="input-app" value={v.comment.language} onChange={(e) => set('comment', { ...v.comment, language: e.target.value })}>
                      {['English', 'French', 'Portuguese'].map((l) => <option key={l}>{l}</option>)}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="sc-comment">General comment</label>
                  <textarea id="sc-comment" rows={2} maxLength={1000} className={`${cls('comment.general')} textarea-app`} value={v.comment.general} onChange={(e) => set('comment', { ...v.comment, general: e.target.value })} />
                  {err('comment.general')}
                </div>
                <div className="field-label mb-1" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)' }}>Show the comment on</div>
                <div className="d-flex flex-wrap gap-3 mb-3">
                  {([['backOffice', 'Back office booking'], ['frontOffice', 'Front office booking'], ['extranet', 'Extranet booking'], ['ticket', 'Passenger ticket'], ['dcs', 'DCS']] as const).map(([k, l]) => (
                    <label className="check-row mb-0" key={k}>
                      <input type="checkbox" checked={v.comment.displayOn[k]} onChange={(e) => set('comment', { ...v.comment, displayOn: { ...v.comment.displayOn, [k]: e.target.checked } })} />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
                <div className="field-grid">
                  <div className="field">
                    <label htmlFor="sc-gdsp">GDS publication comment</label>
                    <input id="sc-gdsp" className="input-app" value={v.comment.gdsPublication} onChange={(e) => set('comment', { ...v.comment, gdsPublication: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="sc-gdsb">GDS booking comment</label>
                    <input id="sc-gdsb" className="input-app" value={v.comment.gdsBooking} onChange={(e) => set('comment', { ...v.comment, gdsBooking: e.target.value })} />
                  </div>
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <p className="lead-hint">The template’s cabins, groups and RBDs are applied to every future flight by a background job when you save.</p>
                {err('offerTemplateId')}
                <div className="offer-list" role="radiogroup" aria-label="Offer template">
                  <label className={`target-row${v.offerTemplateId === null ? ' selected' : ''}`}>
                    <input type="radio" name="tpl" checked={v.offerTemplateId === null} onChange={() => set('offerTemplateId', null)} />
                    <span className="grow"><strong>No template</strong><div className="small text-muted">Flights have no RBD allocation until one is applied.</div></span>
                  </label>
                  {(templates.data?.items ?? [])
                    .map((t) => ({ t, check: aircraft ? checkApplicability(t.restrictions, { aircraftCode: aircraft.aircraftCode, route: routeOf(v.legs).filter(Boolean), flightNumber: v.flightNumber }) : { applies: false, reasons: ['Choose an aircraft first'] } }))
                    // Selected first, then usable templates, then the rest.
                    .sort((a, b) => Number(b.t.id === v.offerTemplateId) - Number(a.t.id === v.offerTemplateId) || Number(b.check.applies && b.t.status === 'active') - Number(a.check.applies && a.t.status === 'active') || a.t.id - b.t.id)
                    .map(({ t, check: clientCheck }) => {
                    const selected = v.offerTemplateId === t.id
                    // Prefer the backend's answer for the selected template: it's what the save is validated against.
                    const check = selected && serverCheck ? serverCheck : clientCheck
                    const differs = selected && !!serverCheck && serverCheck.applies !== clientCheck.applies
                    const disabled = t.status !== 'active' || !check.applies
                    return (
                      <label key={t.id} className={`target-row${v.offerTemplateId === t.id ? ' selected' : ''}${disabled ? ' dim' : ''}`} title={disabled ? (t.status !== 'active' ? 'Deactivated' : check.reasons.join('; ')) : undefined}>
                        <input type="radio" name="tpl" checked={v.offerTemplateId === t.id} disabled={disabled && v.offerTemplateId !== t.id} onChange={() => set('offerTemplateId', t.id)} />
                        <span className="grow">
                          <strong>{t.id} {t.name}</strong>
                          <span className="cabin-chips ms-2">{t.allocation.cabins.map((c) => <span key={c.cabinCode} className="cabin-chip">{c.cabinCode}<b>{c.capacity}</b></span>)}</span>
                          <div className={`small ${check.applies && t.status === 'active' ? 'text-success' : 'text-muted'}`}>
                            {t.status !== 'active' ? 'Deactivated' : check.applies ? <><i className="fa-solid fa-circle-check me-1" />Can be used on this schedule</> : check.reasons.join('; ')}
                          </div>
                          {selected && aircraft && (
                            <div className="small text-muted">
                              {serverChecking ? (
                                <><i className="fa-solid fa-spinner fa-spin me-1" />Checking with the server…</>
                              ) : serverAppl.error && debouncedApplKey === applTargetKey ? (
                                <span className="text-danger"><i className="fa-solid fa-triangle-exclamation me-1" />Couldn’t check with the server: {serverAppl.error.message}</span>
                              ) : serverCheck ? (
                                <>
                                  <i className={`fa-solid ${serverCheck.applies ? 'fa-server' : 'fa-ban'} me-1`} />
                                  Server: {serverCheck.applies ? 'allowed' : `not allowed (${serverCheck.reasons.join('; ') || 'no reason given'})`}
                                  {differs && <> · differs from the local check ({clientCheck.applies ? 'allowed' : clientCheck.reasons.join('; ')}); the server’s answer applies</>}
                                </>
                              ) : null}
                            </div>
                          )}
                        </span>
                        <Link to={`/aircraft/offer-templates/${t.id}/settings`} target="_blank" className="small" onClick={(e) => e.stopPropagation()}>Settings</Link>
                      </label>
                    )
                  })}
                </div>
                <h3 className="form-section-title">Apply options</h3>
                {err('offerOptions')}
                <label className="check-row">
                  <input type="checkbox" checked={v.offerOptions.overwriteManualChanges} onChange={(e) => set('offerOptions', { ...v.offerOptions, overwriteManualChanges: e.target.checked })} />
                  <span>Overwrite manually edited flights<small>Otherwise dates changed in Flight Lists keep their current offer</small></span>
                </label>
                {err('offerOptions.overwriteManualChanges')}
                <label className="check-row">
                  <input type="checkbox" checked={v.offerOptions.limitToAircraftCapacity} onChange={(e) => set('offerOptions', { ...v.offerOptions, limitToAircraftCapacity: e.target.checked })} />
                  <span>Limit the offer to the aircraft’s capacity<small>Otherwise flights fail where the template needs more seats than the aircraft has</small></span>
                </label>
                {err('offerOptions.limitToAircraftCapacity')}
                {schedule && <p className="field-hint"><Link to={`/flights/schedules/jobs?scheduleId=${schedule.id}`}>See background jobs for this schedule</Link></p>}
              </>
            )}

            {step === 5 && (
              <>
                <p className="lead-hint">Saving validates everything; any problems are highlighted on their step.</p>
                <dl className="review-grid">
                  <div className="review-item"><dt>Flight</dt><dd>{v.flightNumber || '—'}</dd></div>
                  <div className="review-item"><dt>Route</dt><dd>{routeOf(v.legs).filter(Boolean).join(' → ') || '—'}</dd></div>
                  <div className="review-item"><dt>Aircraft</dt><dd>{aircraft ? `${aircraft.registration} · ${aircraft.aircraftType}` : '—'}</dd></div>
                  <div className="review-item"><dt>Validity</dt><dd>{v.startDate || '?'} → {v.endDate || '?'}</dd></div>
                  <div className="review-item"><dt>Days</dt><dd>{daysText(v.operatingDays) || '—'}</dd></div>
                  <div className="review-item"><dt>Dated flights</dt><dd>{flights}</dd></div>
                  <div className="review-item"><dt>Legs</dt><dd>{v.legs.map((l) => `${l.origin || '?'}–${l.destination || '?'} ${l.departureTime ? departureText(l) : '--:--'}/${l.arrivalTime || '--:--'}${l.arrivalDayOffset ? ` +${l.arrivalDayOffset}` : ''}`).join(', ')}</dd></div>
                  <div className="review-item"><dt>SSR limits</dt><dd>{v.ssrLimits.length ? v.ssrLimits.map((s) => `${s.ssrCode || '?'}×${Number.isNaN(s.maxQuantity) ? '?' : s.maxQuantity}`).join(', ') : 'None'}</dd></div>
                  <div className="review-item"><dt>Offer template</dt><dd>{v.offerTemplateId ? (templates.data?.items.find((t) => t.id === v.offerTemplateId)?.name ?? v.offerTemplateId) : 'None'}</dd></div>
                  <div className="review-item"><dt>Traffic</dt><dd>{v.trafficRestriction === 'NONE' ? 'No restriction' : 'Government approval'}</dd></div>
                </dl>
                {Object.values(allErrors).some(Boolean) && (
                  <div className="alert alert-danger mt-3 small mb-0">
                    <strong>Fix these before saving:</strong>
                    <ul className="mb-0">
                      {Object.entries(allErrors).filter(([, m]) => m).map(([k, m]) => {
                        const i = stepOf(k)
                        return (
                          <li key={k}>
                            <strong>{keyLabel(k)}:</strong> {m}
                            {i >= 0 && <button type="button" className="btn btn-link btn-sm p-0 ms-1 align-baseline" onClick={() => setStep(i)}>Go to {STEPS[i].title}</button>}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </>
            )}
            {leftoverErrors()}
          </div>

          <div className="wizard-footer">
            <div className="d-flex gap-2">
              <Link to="/flights/schedules" className="btn-app btn-app-outline text-decoration-none">Cancel</Link>
              {step > 0 && <button type="button" className="btn-app btn-app-outline" onClick={() => setStep(step - 1)}><i className="fa-solid fa-arrow-left" /> Back</button>}
            </div>
            <div className="d-flex gap-2">
              {step < STEPS.length - 1 && <button type="button" className="btn-app btn-app-outline" onClick={() => setStep(step + 1)}>Next <i className="fa-solid fa-arrow-right" /></button>}
              <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>
                {save.isPending && <i className="fa-solid fa-spinner fa-spin" />} {schedule ? 'Save changes' : 'Create schedule'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </>
  )
}
