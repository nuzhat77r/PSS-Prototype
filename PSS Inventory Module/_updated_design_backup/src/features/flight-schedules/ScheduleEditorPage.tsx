import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { aircraftConfigsApi, cabinsApi, offerTemplatesApi, referenceApi } from '@/api/endpoints'
import type { AncillaryConfigRow, CommentChip, ConnectionKind, FlightLeg, FlightSchedule, FlightScheduleInput, PassengerConfigRow, SsrLimit, Weekday } from '@/api/types'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { formatBlock, utcBlockMinutes } from '@/utils/schedule'
import { AncillaryEditor, defaultAncillary } from './AncillaryEditor'
import { jobsPath, notifySaved, scheduleHooks } from './hooks'
import { DAY2, ProtoModal, WEEKDAY_LIST } from './protoUi'
import './fs-proto.css'
import './fs-page.css'

const STEPS = [
  { title: 'Aircraft Type', prefixes: ['flightNumber', 'aircraftRegistration', 'startDate', 'endDate', 'operatingDays', 'status', 'salesOpen', 'webCheckin', 'published', 'excessBaggage', 'displayCommentOn', 'codeshareType', 'ssimStatus', 'partnerFlight'] },
  { title: 'City Pairs', prefixes: ['legs', 'connectionTimeOverrides', 'connectionTimeMax', 'trafficRestriction'] },
  { title: 'Passenger Rules', prefixes: ['passengerConfig', 'ssrLimits', 'ancillaryConfig'] },
  { title: 'Operational Rules', prefixes: ['aircraftChangeRules', 'comment'] },
  { title: 'Offer Setup', prefixes: ['offerTemplateId', 'offerOptions', 'legOfferTemplates'] },
] as const

const OFFER_KEYS = ['offerTemplateId', 'offerOptions', 'aircraftRegistration', 'startDate', 'endDate', 'operatingDays', 'legs'] as const
const CHIPS: [CommentChip, string, string][] = [['back', 'dc-back', 'Back office booking'], ['front', 'dc-front', 'Front office booking'], ['extranet', 'dc-extranet', 'Extranet booking'], ['passenger', 'dc-passenger', 'Passenger ticket'], ['pnr', 'dc-pnr', 'PNR Synthesis']]
const CT_ROWS: [ConnectionKind, string][] = [['domDom', 'Domestic to Domestic Flights (mins)'], ['domIntl', 'Domestic to International Flights (mins)'], ['intlDom', 'International to Domestic Flights (mins)'], ['intlIntl', 'International to International Flights (mins)']]
const PAX_TYPES = ['Infant', 'Child', 'Adult'] as const

const emptyLeg = (origin = ''): FlightLeg => ({ origin, destination: '', departureTime: '', arrivalTime: '', arrivalDayOffset: 0, departureTerminal: '', arrivalTerminal: '', checkinMin: '', boardingMin: '', checkinComment: '' })

const BLANK: FlightScheduleInput = {
  flightNumber: 'BS',
  aircraftRegistration: '',
  startDate: '',
  endDate: '',
  operatingDays: [],
  legs: [emptyLeg('')],
  status: 'active',
  salesOpen: true,
  webCheckin: true,
  published: false,
  excessBaggage: { weightPerAircraftKg: 0, maxPiecesPerCoupon: 0, weightPerCouponKg: 0 },
  connectionTimeOverrides: { domDom: null, intlDom: null, domIntl: null, intlIntl: null },
  connectionTimeMax: { domDom: null, intlDom: null, domIntl: null, intlIntl: null },
  trafficRestriction: 'NONE',
  offerTemplateId: null,
  offerOptions: { overwriteManualChanges: false, limitToAircraftCapacity: false },
  ssrLimits: [],
  aircraftChangeRules: { replacePassengerConstraints: true, replaceSsrSet: true, allowOverbooking: false, replaceSeatMapRules: true, notifyPassengersOnTimeChange: false },
  comment: { language: 'English', general: '', gdsPublication: '', gdsBooking: '', displayOn: { backOffice: false, frontOffice: true, extranet: false, ticket: true, dcs: true }, updateComments: false, updateSalesChannel: false },
  codeshareType: '',
  ssimStatus: 'missing',
  partnerFlight: '',
  displayCommentOn: [],
  passengerConfig: [],
  ancillaryConfig: [],
  legOfferTemplates: [],
}

const toInput = (s: FlightSchedule): FlightScheduleInput => {
  const { id: _i, aircraftType: _t, flightCount: _f, createdAt: _c, updatedAt: _u, updatedBy: _b, warnings: _w, ...rest } = s
  return structuredClone({ ...BLANK, ...rest, offerTemplateId: rest.offerTemplateId ?? null, offerOptions: rest.offerOptions ?? BLANK.offerOptions })
}
const keyLabel = (k: string) =>
  k
    .replace(/^legs\.(\d+)/, (_, n) => `Leg ${Number(n) + 1}`)
    .replace(/^ssrLimits\.(\d+)/, (_, n) => `SSR ${Number(n) + 1}`)
    .replace(/^passengerConfig\.(\d+)/, (_, n) => `Passenger row ${Number(n) + 1}`)
    .split('.')
    .map((p) => p.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())
    .join(' ')
    .replace(/^./, (c) => c.toUpperCase())
const num = (s: string) => (s.trim() === '' ? null : Number(s))

/** The prototype's hover tooltip for the (i) buttons of the form. */
function InfoTip({ kind, legs }: { kind: 'weight' | 'pieces' | 'coupon' | 'nesting'; legs: string[] }) {
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean; arrow: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const show = () => {
    const r = btn.current!.getBoundingClientRect()
    setPos({ left: r.left + r.width / 2, top: r.top, above: true, arrow: 0 })
  }
  useEffect(() => {
    if (!pos || !tip.current || !btn.current) return
    const r = btn.current.getBoundingClientRect(), m = 12, gap = 12
    const w = tip.current.offsetWidth, h = tip.current.offsetHeight
    const above = r.top - h - gap >= m
    let left = r.left + r.width / 2 - w / 2
    left = Math.max(m, Math.min(left, window.innerWidth - w - m))
    const top = above ? r.top - h - gap : Math.min(r.bottom + gap, window.innerHeight - h - m)
    const arrow = Math.max(16, Math.min(w - 16, r.left + r.width / 2 - left))
    if (Math.abs(pos.left - left) > 0.5 || Math.abs(pos.top - top) > 0.5 || pos.above !== above) setPos({ left, top, above, arrow })
  }, [pos])
  const std: [string, number, number][] = [['Y', 10, 100], ['Q', 20, 90], ['B', 30, 70], ['Z', 40, 40]]
  const block = (title: string, rows: [string, number, number][]) => (
    <div className="ws-nest-sec"><div className="ws-nest-title">{title}</div>{rows.map((r) => <div key={r[0]} className="ws-nest-row"><span className="ws-rbd">{r[0]}</span><span className="ws-nest-val">{r[1]}</span><span className="ws-nest-val ws-nest-avail">{r[2]}</span></div>)}</div>
  )
  const text = kind === 'pieces' ? 'Weight concept: number of ancillaries additional baggage. Piece concept : additional baggage piece allowance.' : 'Maximum weight beyond bag allowance per coupon, including excess bag and ancillaries.'
  return (
    <>
      <button type="button" ref={btn} className={`info-tip-btn${pos ? ' open' : ''}`} data-tip={kind} aria-label="More information" onMouseEnter={show} onMouseLeave={() => setPos(null)} onFocus={show} onBlur={() => setPos(null)}>
        <i className="fa-solid fa-circle-info" />
      </button>
      {pos && (
        <div ref={tip} className={`ws-tip show ${pos.above ? 'above' : 'below'}${kind === 'nesting' ? ' wide' : ''}`} role="tooltip" style={{ left: pos.left, top: pos.top, ['--arrow-x' as string]: `${pos.arrow}px` }}>
          {kind === 'nesting' ? (
            <>
              <div className="ws-tip-head"><i className="fa-solid fa-circle-info" /><div><strong>Offer &amp; availability by aircraft size</strong></div></div>
              <div className="ws-nest-wrap">
                {block('As defined in the nesting template', std)}
                {block('For a 100 seats aircraft', std)}
                {block('For a 40 seats aircraft', [['Y', 10, 40], ['Q', 20, 30], ['B', 10, 10]])}
              </div>
            </>
          ) : kind === 'weight' ? (
            <>
              <div className="ws-tip-head"><i className="fa-solid fa-circle-info" /><div>Maximum weight beyond bag allowance, including excess bag and ancillaries.</div></div>
              <div className="ws-tip-sub">Current weight on leg(s)</div>
              {legs.length ? <ul className="ws-tip-list">{legs.map((x) => <li key={x}><span>{x}</span><b>0 Kg</b></li>)}</ul> : <div className="ws-tip-empty">No city pair selected yet — add legs in the City Pairs step.</div>}
            </>
          ) : (
            <div className="ws-tip-head"><i className="fa-solid fa-circle-info" /><div>{text}</div></div>
          )}
        </div>
      )}
    </>
  )
}

export function ScheduleEditorPage() {
  const { id } = useParams()
  const scheduleId = id ? Number(id) : null
  const existing = scheduleHooks.useItem(scheduleId)
  if (scheduleId && existing.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading schedule…</div>
  if (scheduleId && existing.error) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{existing.error.message} <Link to="/flights/schedules">Back to schedules</Link></div>
  return <ScheduleEditor key={scheduleId ?? 'new'} schedule={existing.data} />
}

function ScheduleEditor({ schedule }: { schedule?: FlightSchedule }) {
  const [v, setV] = useState<FlightScheduleInput>(() => {
    const base = schedule ? toInput(schedule) : structuredClone(BLANK)
    if (!base.ancillaryConfig?.length) base.ancillaryConfig = defaultAncillary()
    return base
  })
  const [step, setStep] = useState(1)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [alert, setAlert] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [editingLegs, setEditingLegs] = useState<Set<number>>(() => new Set(schedule ? [] : [0]))
  const [applyConfirm, setApplyConfirm] = useState(false)
  const [paxRows, setPaxRows] = useState<(PassengerConfigRow & { locked: boolean })[]>(() => {
    const rows = (schedule?.passengerConfig ?? []).map((r) => ({ ...r, locked: true }))
    return schedule ? rows : [{ passengerType: '' as 'Adult', cabinCode: '', seats: 0, locked: false }]
  })
  const [paxEntry, setPaxEntry] = useState<{ type: string; cabin: string; seats: number }>({ type: '', cabin: '', seats: 0 })
  const [paxBad, setPaxBad] = useState(false)
  const [ssrRows, setSsrRows] = useState<(SsrLimit & { locked: boolean })[]>(() => {
    const rows = (schedule?.ssrLimits ?? []).map((r) => ({ ...r, locked: true }))
    return schedule ? rows : [{ ssrCode: '', cabinCode: '', maxQuantity: 0, availableUntilMin: 0, fareCurrency: 'BDT', fareAmount: 0, locked: false }]
  })
  const [ssrEntry, setSsrEntry] = useState<SsrLimit>({ ssrCode: '', cabinCode: '', maxQuantity: NaN, availableUntilMin: NaN, fareCurrency: 'BDT', fareAmount: 0 })
  const [ssrBad, setSsrBad] = useState(false)
  const save = scheduleHooks.useSave()
  const toast = useToast()
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }) })
  const cabins = useQuery({ queryKey: ['aircraft-cabins', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => cabinsApi.list({ status: 'active', pageSize: 1000 }) })
  const ssr = useQuery({ queryKey: ['reference', 'ssr-codes'], queryFn: referenceApi.ssrCodes, staleTime: Infinity })
  const templates = useQuery({ queryKey: ['offer-template', 'list', { pageSize: 1000 }], queryFn: () => offerTemplatesApi.list({ pageSize: 1000 }) })
  const aircraftList = fleet.data?.items ?? []
  const aircraft = aircraftList.find((a) => a.registration === v.aircraftRegistration)
  const capacity = aircraft?.totalSeats ?? 0

  useEffect(() => {
    document.title = schedule ? 'Edit Flight Schedule | US-Bangla Inventory' : 'Configure Flight Schedule | US-Bangla Inventory'
  }, [schedule])

  const airline = v.flightNumber.slice(0, 2)
  const digits = v.flightNumber.slice(2)
  const stepOf = (k: string) => {
    const i = STEPS.findIndex((s) => s.prefixes.some((p) => k === p || k.startsWith(p + '.')))
    return i < 0 ? -1 : i + 1
  }
  const set = <K extends keyof FlightScheduleInput>(k: K, val: FlightScheduleInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([x]) => !(x === k || x.startsWith(k + '.')))))
  }
  const setLeg = (n: number, patch: Partial<FlightLeg>) => {
    setV((s) => {
      const legs = s.legs.map((l, i) => (i === n ? { ...l, ...patch } : l))
      if (patch.destination !== undefined && legs[n + 1]) legs[n + 1] = { ...legs[n + 1], origin: patch.destination }
      return { ...s, legs }
    })
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([x]) => !x.startsWith(`legs.${n}`) && x !== 'legs')))
  }
  const err = (k: string) => (errors[k] ? <div className="fs-field-error">{errors[k]}</div> : null)
  const stepErrors = (n: number) => Object.entries(errors).filter(([k, m]) => m && stepOf(k) === n)

  const airportOptions = (cur?: string) => {
    const list = airports.options.map((o) => ({ code: o.value, name: airports.byCode.get(o.value)?.city ?? '', disabled: o.disabled }))
    if (cur && !list.some((x) => x.code === cur)) list.unshift({ code: cur, name: '', disabled: false })
    return list
  }
  const blocks = useMemo(() => utcBlockMinutes(v.legs, v.startDate, (c) => airports.byCode.get(c)), [v.legs, v.startDate, airports.byCode])
  const legSummary = v.legs.filter((l) => l.origin && l.destination).map((l) => `${l.origin} → ${l.destination}`)

  const days = v.operatingDays
  const toggleDay = (d: Weekday) => set('operatingDays', days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort() as Weekday[])

  const paxUsed = paxRows.filter((r) => r.passengerType).reduce((s, r) => s + (r.seats || 0), 0) + (paxEntry.seats || 0)
  const clampSeats = (val: number, others: number) => {
    const v0 = Math.max(0, Number.isNaN(val) ? 0 : val)
    return capacity ? Math.min(v0, Math.max(0, capacity - others)) : v0
  }

  const flagGroup = (title: string, a: { id: string; text: string; on: boolean; ind: string; set: () => void }, b: { id: string; text: string; on: boolean; ind: string; set: () => void }) => (
    <div className="status-control-group">
      <div className="status-label">{title}</div>
      <div className="status-checkbox-group">
        {[a, b].map((o) => (
          <div className="status-option" id={o.id} key={o.id}>
            <input type="checkbox" className="status-checkbox" checked={o.on} onChange={() => !o.on && o.set()} />
            <span className="status-text">{o.text}</span>
            <span className={`status-indicator ${o.ind}`} />
          </div>
        ))}
      </div>
    </div>
  )

  const buildInput = (): FlightScheduleInput => {
    const legs = v.legs.filter((l) => l.origin || l.destination || l.departureTime || l.arrivalTime)
    const offerSel = (v.legOfferTemplates ?? []).slice(0, legs.length)
    const firstOffer = offerSel.find((x) => !!x) ?? null
    return {
      ...v,
      legs: legs.length ? legs : v.legs,
      offerTemplateId: firstOffer ?? (offerSel.length ? null : v.offerTemplateId),
      legOfferTemplates: offerSel,
      passengerConfig: paxRows.filter((r) => r.passengerType && r.cabinCode).map(({ locked: _l, ...r }) => r),
      ssrLimits: ssrRows.filter((r) => r.ssrCode).map(({ locked: _l, ...r }) => r),
      displayCommentOn: v.displayCommentOn ?? [],
    }
  }
  const stepError = (text: string, s: number) => {
    setStep(s)
    setAlert({ kind: 'err', text })
    window.setTimeout(() => setAlert(null), 3000)
  }
  const submit = (opts?: { thenJobs?: boolean }) => {
    const a = v.flightNumber.slice(0, 2), n = v.flightNumber.slice(2)
    if (!a || !n) return stepError('Flight number is required', 1)
    if (!v.aircraftRegistration) return stepError('Aircraft type is required', 1)
    if (!v.startDate || !v.endDate) return stepError('Validity period dates are required', 1)
    if (!v.operatingDays.length) return stepError('At least one operating day must be selected', 1)
    save.mutate(
      { id: schedule?.id, input: buildInput() },
      {
        onSuccess: (saved) => {
          const queued = !!saved.offerTemplateId && (!schedule || OFFER_KEYS.some((k) => JSON.stringify(schedule[k]) !== JSON.stringify(saved[k])))
          const msg = `${saved.flightNumber} ${schedule ? 'updated' : 'created'}: ${saved.flightCount} flights`
          setAlert({ kind: 'ok', text: 'Flight schedule saved successfully!' })
          if (queued) notifySaved(toast, `${msg}; offer template job queued`, saved.warnings, { label: 'View job', onClick: () => navigate(jobsPath(saved.id)) })
          else notifySaved(toast, msg, saved.warnings)
          window.setTimeout(() => navigate(opts?.thenJobs ? jobsPath(saved.id) : '/flights/schedules'), 900)
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (!fe || !Object.keys(fe).length) {
            setAlert({ kind: 'err', text: e.message })
            return toast.error(e.message)
          }
          setErrors(fe)
          const steps = Object.keys(fe).map(stepOf).filter((i) => i > 0)
          if (steps.length) setStep(Math.min(...steps))
          setAlert({ kind: 'err', text: Object.values(fe)[0] })
          window.setTimeout(() => setAlert(null), 4000)
        },
      },
    )
  }

  const cabinOptions = cabins.data?.items ?? []
  const tplOptions = templates.data?.items ?? []
  const legOffer = (n: number) => (v.legOfferTemplates?.[n] ?? (n === 0 ? v.offerTemplateId : null)) ?? ''
  const setLegOffer = (n: number, id: number | null) => {
    const arr = Array.from({ length: v.legs.length }, (_, i) => v.legOfferTemplates?.[i] ?? (i === 0 ? v.offerTemplateId : null) ?? null)
    arr[n] = id
    setV((s) => ({ ...s, legOfferTemplates: arr, offerTemplateId: arr.find((x) => !!x) ?? null }))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([x]) => !x.startsWith('offerTemplateId') && !x.startsWith('legOfferTemplates'))))
  }
  const savedLegs = v.legs.map((l, n) => ({ l, n })).filter(({ l }) => l.origin && l.destination)

  return (
    <div className="fs-proto">
      <div id="addScheduleView" className="fs-page-form">
        <div className="form-container">
          <div className="status-controls-row">
            {flagGroup('Flight Status:',
              { id: 'flight-active-option', text: 'Active', on: v.status === 'active', ind: 'active-indicator', set: () => set('status', 'active') },
              { id: 'flight-inactive-option', text: 'Inactive', on: v.status === 'inactive', ind: 'inactive-indicator', set: () => set('status', 'inactive') })}
            {flagGroup('Sales Status:',
              { id: 'sales-open-option', text: 'Open', on: v.salesOpen, ind: 'open-indicator', set: () => set('salesOpen', true) },
              { id: 'sales-close-option', text: 'Close', on: !v.salesOpen, ind: 'close-indicator', set: () => set('salesOpen', false) })}
            {flagGroup('Web Check-in:',
              { id: 'web-on-option', text: 'ON', on: v.webCheckin, ind: 'on-indicator', set: () => set('webCheckin', true) },
              { id: 'web-off-option', text: 'OFF', on: !v.webCheckin, ind: 'off-indicator', set: () => set('webCheckin', false) })}
          </div>

          <div className="form-header">
            <h1 className="form-title" id="formTitle"><i className="fa-solid fa-calendar-plus" /><span id="formTitleText">{schedule ? 'Edit Flight Schedule' : 'Configure Flight Schedule'}</span></h1>
            {v.published && (
              <div className="gds-notice" id="gdsNotice" role="status" style={{ display: 'inline-flex' }}><span className="gds-notice-text">Publish to GDS in SSIM format</span><span className="gds-live-dot" title="Published" /></div>
            )}
            <div className="form-actions">
              <button className="back-btn close-form-btn" id="backBtn" title="Close and return to Flight Schedules" onClick={() => navigate('/flights/schedules')}>Close</button>
            </div>
          </div>

          <div className="progress-steps">
            {STEPS.map((s, i) => (
              <div className="progress-step" key={s.title} data-step={i + 1} onClick={() => setStep(i + 1)}>
                <div className={`step-circle${step === i + 1 ? ' active' : step > i + 1 ? ' completed' : ''}`}>{i + 1}</div>
                <div className={`step-label${step === i + 1 ? ' active' : ''}`}>{s.title}</div>
              </div>
            ))}
          </div>

          {alert?.kind === 'ok' && <div id="successAlert" className="alert alert-success" style={{ display: 'flex' }}><i className="fa-solid fa-check-circle" /><span>{alert.text}</span></div>}
          {alert?.kind === 'err' && <div id="errorAlert" className="alert alert-error" style={{ display: 'flex' }}><i className="fa-solid fa-exclamation-circle" /><span id="errorMessage">{alert.text}</span></div>}

          {/* STEP 1 */}
          <div className={`form-step${step === 1 ? ' active' : ''}`} id="step1">
            <h2 className="step-title">Aircraft Type Configuration</h2>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="flightNumber" className="required">Flight Number</label>
                <div className="flight-number-split">
                  <input type="text" id="airlineCode" className="airline-code-input" value={airline} maxLength={2} onChange={(e) => set('flightNumber', e.target.value.toUpperCase().slice(0, 2) + digits)} />
                  <input type="text" id="flightNumber" className="flight-number-input" placeholder="e.g., 101" value={digits} onChange={(e) => set('flightNumber', airline + e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 5))} />
                </div>
                {err('flightNumber')}
              </div>
              <div className="form-group">
                <label htmlFor="aircraftType" className="required">Aircraft</label>
                <select id="aircraftType" className="form-control" value={v.aircraftRegistration} onChange={(e) => set('aircraftRegistration', e.target.value)}>
                  <option value="">Select</option>
                  {aircraftList.filter((a) => a.status === 'active' || a.registration === v.aircraftRegistration).map((a) => <option key={a.id} value={a.registration}>{a.aircraftType} -- {a.registration}</option>)}
                </select>
                {err('aircraftRegistration')}
              </div>
            </div>
            <h3 className="step-subtitle">Validity Period</h3>
            <div className="form-row validity-row">
              <div className="form-group"><label htmlFor="startDate" className="required">From Date</label><input type="date" id="startDate" className="form-control" value={v.startDate} onChange={(e) => set('startDate', e.target.value)} />{err('startDate')}</div>
              <div className="form-group"><label htmlFor="endDate" className="required">To Date</label><input type="date" id="endDate" className="form-control" min={v.startDate || undefined} value={v.endDate} onChange={(e) => set('endDate', e.target.value)} />{err('endDate')}</div>
              <div className="form-group">
                <label className="required">Operating Days</label>
                <div className="days-container">
                  <div className="days-buttons" id="daysButtons">
                    {WEEKDAY_LIST.map((d) => (
                      <button type="button" key={d} className={`day-btn${days.includes(d) ? ' active' : ''}`} data-day={DAY2[d - 1]} onClick={() => toggleDay(d)}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d - 1]}</button>
                    ))}
                    {days.length < 7 ? (
                      <button type="button" className="day-btn" id="selectAllDays" onClick={() => set('operatingDays', [...WEEKDAY_LIST])}>Select All</button>
                    ) : (
                      <button type="button" className="day-btn" id="deselectAllDays" onClick={() => set('operatingDays', [])}>Deselect All</button>
                    )}
                  </div>
                </div>
                {err('operatingDays')}
              </div>
            </div>
            <div className="form-group display-comment-group">
              <label>Display comment on</label>
              <div className="dc-chips" id="displayCommentChips">
                {CHIPS.map(([val, cls, text]) => (
                  <label key={val} className={`dc-chip ${cls}`}>
                    <input type="checkbox" value={val} checked={(v.displayCommentOn ?? []).includes(val)} onChange={(e) => set('displayCommentOn', e.target.checked ? [...(v.displayCommentOn ?? []), val] : (v.displayCommentOn ?? []).filter((x) => x !== val))} />
                    <span className="dc-body"><i className="fa-solid fa-check" />{text}</span>
                  </label>
                ))}
              </div>
              {err('displayCommentOn')}
            </div>
            <h3 className="step-subtitle mt-extra">Maximum Additional Excess Baggage</h3>
            <table className="baggage-table">
              <thead>
                <tr>
                  <th><span className="weight-th">Weight per Aircraft <InfoTip kind="weight" legs={legSummary} /></span></th>
                  <th><span className="weight-th">Max pieces per coupon <InfoTip kind="pieces" legs={[]} /></span></th>
                  <th><span className="weight-th">Weight per coupon <InfoTip kind="coupon" legs={[]} /></span></th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  {(['weightPerAircraftKg', 'maxPiecesPerCoupon', 'weightPerCouponKg'] as const).map((k) => (
                    <td key={k}><input type="number" className="form-control" min={0} value={v.excessBaggage[k] ?? ''} onChange={(e) => set('excessBaggage', { ...v.excessBaggage, [k]: num(e.target.value) })} />{err(`excessBaggage.${k}`)}</td>
                  ))}
                </tr>
              </tbody>
            </table>
            <div className="gds-comments">
              {([['gdsPublication', 'fa-comment-dots', 'Comment for GDS publication', 'Enter comment for GDS publication'], ['gdsBooking', 'fa-ticket', 'Comment for GDS booking', 'Enter comment for GDS booking']] as const).map(([k, icon, label, ph]) => (
                <div className="gds-card" key={k}>
                  <div className="gds-head"><span className="ic"><i className={`fa-solid ${icon}`} /></span><label htmlFor={`gds-${k}`}>{label}</label></div>
                  <textarea id={`gds-${k}`} rows={3} maxLength={250} placeholder={ph} value={v.comment[k]} onChange={(e) => set('comment', { ...v.comment, [k]: e.target.value })} />
                  <div className="gds-foot"><em className={v.comment[k].length >= 225 ? 'near' : undefined}>{v.comment[k].length} / 250</em></div>
                </div>
              ))}
            </div>
          </div>

          {/* STEP 2 */}
          <div className={`form-step${step === 2 ? ' active' : ''}`} id="step2">
            <h2 className="step-title">
              City Pair Configuration
              <button type="button" className="add-code-share-btn" id="addCityPairBtn" onClick={() => { const last = v.legs[v.legs.length - 1]; set('legs', [...v.legs, emptyLeg(last?.destination ?? '')]); setEditingLegs((s) => new Set(s).add(v.legs.length)) }} disabled={v.legs.length >= 6}>
                <i className="fa-solid fa-plus" /> Add City Pair
              </button>
            </h2>
            {err('legs')}
            <div id="cityPairLegsContainer">
              {v.legs.map((l, n) => {
                const editing = editingLegs.has(n)
                const dis = !editing
                const k = `legs.${n}`
                const block = blocks[n]
                const aps = (cur: string) => airportOptions(cur)
                return (
                  <div className="leg-item" key={n} data-leg={n + 1}>
                    <div className="leg-header">
                      <h3 className="step-subtitle">
                        City Pair Information &mdash; Leg {n + 1}
                        {l.origin && l.destination && <span className="leg-saved-badge"><i className="fa-solid fa-circle-check" /> {l.origin} → {l.destination}{block ? ` · ${formatBlock(block)}` : ''}</span>}
                      </h3>
                      <div className="leg-actions">
                        {!editing ? (
                          <button type="button" className="edit-leg-btn action-icon-btn edit" title="Edit" onClick={() => setEditingLegs((s) => new Set(s).add(n))}><i className="fa-solid fa-pen" /></button>
                        ) : (
                          <button type="button" className="save-leg-btn action-icon-btn save" title="Save" style={{ display: 'inline-block' }} onClick={() => setEditingLegs((s) => { const t = new Set(s); t.delete(n); return t })}><i className="fa-solid fa-check" /></button>
                        )}
                        {n > 0 && <button type="button" className="delete-leg-btn action-icon-btn delete" title="Remove this leg" onClick={() => { set('legs', v.legs.filter((_, i) => i !== n).map((x, i, arr) => (i > 0 ? { ...x, origin: arr[i - 1].destination } : x))); setEditingLegs(new Set()) }}><i className="fa-solid fa-trash" /></button>}
                      </div>
                    </div>
                    <table className="config-table leg-table">
                      <thead>
                        <tr><th>Departure *</th><th>Arrival *</th><th>Dep. Time *</th><th>Arr. Time *</th><th>Dep. Term.</th><th>Arr. Term.</th><th>Check-in (Mins)</th><th>Boarding (Mins)</th><th>Check-in Comment</th></tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>
                            <select className="form-control dep-select" disabled={dis || n > 0} value={l.origin} onChange={(e) => setLeg(n, { origin: e.target.value })}>
                              <option value="">Select Airport</option>
                              {aps(l.origin).map((a) => <option key={a.code} value={a.code} disabled={a.disabled && a.code !== l.origin}>{a.name ? `${a.code} - ${a.name}` : a.code}</option>)}
                            </select>
                            {err(`${k}.origin`)}
                          </td>
                          <td>
                            <select className="form-control arr-select" disabled={dis} value={l.destination} onChange={(e) => setLeg(n, { destination: e.target.value })}>
                              <option value="">Select Airport</option>
                              {aps(l.destination).map((a) => <option key={a.code} value={a.code} disabled={a.disabled && a.code !== l.destination}>{a.name ? `${a.code} - ${a.name}` : a.code}</option>)}
                            </select>
                            {err(`${k}.destination`)}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <input type="time" className="form-control dep-time" disabled={dis} value={l.departureTime} onChange={(e) => setLeg(n, { departureTime: e.target.value })} />
                              {n === 0 && <select aria-label="Departure day" title="Departure day (the flight keeps its date)" className="form-control" style={{ width: 62, padding: '0 4px' }} disabled={dis} value={l.departureDayOffset || 0} onChange={(e) => setLeg(n, { departureDayOffset: Number(e.target.value) })}><option value={0}>+0</option><option value={1}>+1</option></select>}
                            </div>
                            {err(`${k}.departureTime`)}{err(`${k}.departureDayOffset`)}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <input type="time" className="form-control arr-time" disabled={dis} value={l.arrivalTime} onChange={(e) => setLeg(n, { arrivalTime: e.target.value })} />
                              <select aria-label="Arrival day" title="Arrival day offset" className="form-control" style={{ width: 62, padding: '0 4px' }} disabled={dis} value={l.arrivalDayOffset} onChange={(e) => setLeg(n, { arrivalDayOffset: Number(e.target.value) })}><option value={0}>+0</option><option value={1}>+1</option><option value={2}>+2</option></select>
                            </div>
                            {err(`${k}.arrivalTime`)}{err(`${k}.arrivalDayOffset`)}
                          </td>
                          <td><input type="text" className="form-control dep-term" disabled={dis} value={l.departureTerminal} onChange={(e) => setLeg(n, { departureTerminal: e.target.value })} /></td>
                          <td><input type="text" className="form-control arr-term" disabled={dis} value={l.arrivalTerminal} onChange={(e) => setLeg(n, { arrivalTerminal: e.target.value })} /></td>
                          <td><input type="text" className="form-control checkin-min" placeholder="Start - End" disabled={dis} value={l.checkinMin ?? ''} onChange={(e) => setLeg(n, { checkinMin: e.target.value })} /></td>
                          <td><input type="text" className="form-control boarding-min" placeholder="Start - End" disabled={dis} value={l.boardingMin ?? ''} onChange={(e) => setLeg(n, { boardingMin: e.target.value })} /></td>
                          <td><input type="text" className="form-control checkin-comment" placeholder="Comment" disabled={dis} value={l.checkinComment ?? ''} onChange={(e) => setLeg(n, { checkinComment: e.target.value })} /></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )
              })}
            </div>
            <div className="connection-times">
              <h3 className="step-subtitle">Connection Times</h3>
              <div className="form-row" style={{ marginBottom: 10 }}>
                {CT_ROWS.map(([kind, label]) => (
                  <div className="form-group" key={kind}>
                    <label>{label}</label>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <input type="number" className="form-control" placeholder="Min CT" value={v.connectionTimeOverrides[kind] ?? ''} onChange={(e) => set('connectionTimeOverrides', { ...v.connectionTimeOverrides, [kind]: num(e.target.value) })} />
                      <input type="number" className="form-control" placeholder="Max CT" value={v.connectionTimeMax?.[kind] ?? ''} onChange={(e) => set('connectionTimeMax', { ...v.connectionTimeMax, [kind]: num(e.target.value) })} />
                    </div>
                    {err(`connectionTimeOverrides.${kind}`)}{err(`connectionTimeMax.${kind}`)}
                  </div>
                ))}
              </div>
              <div className="form-group">
                <label>Traffic Restriction</label>
                <div className="radio-group" style={{ display: 'flex', gap: 20 }}>
                  <div className="radio-item"><input type="radio" id="noRestriction" name="trafficRestriction" checked={v.trafficRestriction === 'NONE'} onChange={() => set('trafficRestriction', 'NONE')} /><label htmlFor="noRestriction">No restriction</label></div>
                  <div className="radio-item"><input type="radio" id="govtApproval" name="trafficRestriction" checked={v.trafficRestriction === 'GOVERNMENT_APPROVAL'} onChange={() => set('trafficRestriction', 'GOVERNMENT_APPROVAL')} /><label htmlFor="govtApproval">Subject to Government Approval</label></div>
                </div>
              </div>
            </div>
          </div>

          {/* STEP 3 */}
          <div className={`form-step${step === 3 ? ' active' : ''}`} id="step3">
            <h2 className="step-title">Passenger Type Rules</h2>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
              <h3 className="step-subtitle" style={{ marginBottom: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>Passenger Configuration<InfoTip kind="nesting" legs={[]} /></h3>
              <div id="seatCapacityInfo" style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center', padding: '6px 14px', border: '1px solid #e2e8f0', borderRadius: 8, background: '#f8fafc', fontSize: 13 }}>
                {!capacity ? (
                  <span style={{ color: '#6c757d' }}><i className="fa-solid fa-circle-info" /> Select an aircraft in step 1 to allocate seats by its capacity.</span>
                ) : (
                  <>
                    <span><i className="fa-solid fa-plane" style={{ color: '#00275e' }} /> <strong>{aircraft?.aircraftType} -- {aircraft?.registration}</strong></span>
                    <span>Capacity: <strong>{capacity}</strong> seats</span>
                    <span>Allocated: <strong>{paxUsed}</strong></span>
                    <span style={{ color: paxUsed > capacity ? '#dc3545' : '#28a745' }}>{paxUsed > capacity ? <>Over capacity by <strong>{paxUsed - capacity}</strong></> : <>Remaining: <strong>{capacity - paxUsed}</strong></>}</span>
                  </>
                )}
              </div>
            </div>
            <table className="config-table" id="passengerConfigTable">
              <thead><tr><th>Passenger Type</th><th>Cabin</th><th>Seats</th><th>Actions</th></tr></thead>
              <tbody id="passengerConfigBody">
                {paxRows.map((r, i) => {
                  const patch = (p: Partial<PassengerConfigRow & { locked: boolean }>) => setPaxRows((rows) => rows.map((x, j) => (j === i ? { ...x, ...p } : x)))
                  const others = paxRows.reduce((s, x, j) => (j === i ? s : s + (x.passengerType ? x.seats || 0 : 0)), 0) + (paxEntry.seats || 0)
                  return (
                    <tr key={i}>
                      <td><select className="form-control" disabled={r.locked} value={r.passengerType} onChange={(e) => patch({ passengerType: e.target.value as 'Adult' })}><option value="">Select passenger type</option>{PAX_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}</select></td>
                      <td><select className="form-control cabin-wide" disabled={r.locked} value={r.cabinCode} onChange={(e) => patch({ cabinCode: e.target.value })}><option value="">Select cabin</option>{cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></td>
                      <td><input type="number" className="form-control" disabled={r.locked} value={r.seats} onChange={(e) => patch({ seats: clampSeats(Number(e.target.value), others) })} /></td>
                      <td>
                        {r.locked ? <button className="action-icon-btn edit" title="Edit" onClick={() => patch({ locked: false })}><i className="fa-solid fa-pen" /></button> : <button className="action-icon-btn save" title="Save" onClick={() => patch({ locked: true })}><i className="fa-solid fa-check" /></button>}
                        <button className="action-icon-btn delete" title="Delete" onClick={() => setPaxRows((rows) => rows.filter((_, j) => j !== i))}><i className="fa-solid fa-trash" /></button>
                      </td>
                    </tr>
                  )
                })}
                <tr className="last-row">
                  <td><select className="form-control" style={paxBad && !paxEntry.type ? { borderColor: '#dc3545' } : undefined} value={paxEntry.type} onChange={(e) => setPaxEntry({ ...paxEntry, type: e.target.value })}><option value="">Select passenger type</option>{PAX_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}</select></td>
                  <td><select className="form-control cabin-wide" style={paxBad && !paxEntry.cabin ? { borderColor: '#dc3545' } : undefined} value={paxEntry.cabin} onChange={(e) => setPaxEntry({ ...paxEntry, cabin: e.target.value })}><option value="">Select cabin</option>{cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></td>
                  <td><input type="number" className="form-control" value={paxEntry.seats} onChange={(e) => setPaxEntry({ ...paxEntry, seats: clampSeats(Number(e.target.value), paxRows.reduce((s, x) => s + (x.passengerType ? x.seats || 0 : 0), 0)) })} /></td>
                  <td>
                    <button className="action-icon-btn add" id="addPassengerRowBtn" title="Add new row" onClick={() => {
                      setPaxBad(true)
                      if (!paxEntry.type || !paxEntry.cabin) return
                      setPaxRows((rows) => [...rows, { passengerType: paxEntry.type as 'Adult', cabinCode: paxEntry.cabin, seats: paxEntry.seats || 0, locked: true }])
                      setPaxEntry({ type: '', cabin: '', seats: 0 })
                      setPaxBad(false)
                    }}><i className="fa-solid fa-plus" /></button>
                  </td>
                </tr>
              </tbody>
            </table>
            {stepErrors(3).filter(([k]) => k.startsWith('passengerConfig')).map(([k, m]) => <div key={k} className="fs-field-error">{keyLabel(k)}: {m}</div>)}

            <h3 className="step-subtitle">Special Services Request (SSR)</h3>
            <table className="config-table" id="ssrTable">
              <thead><tr><th>Special Service</th><th>Cabin</th><th>Maximum Quantity</th><th>Avail. Until Flight (min)</th><th className="fare-info-col">Fare Information</th><th>Actions</th></tr></thead>
              <tbody id="ssrBody">
                {ssrRows.map((r, i) => {
                  const patch = (p: Partial<SsrLimit & { locked: boolean }>) => setSsrRows((rows) => rows.map((x, j) => (j === i ? { ...x, ...p } : x)))
                  return (
                    <tr key={i} className={errors[`ssrLimits.${i}`] ? 'has-error' : undefined}>
                      <td><select className="form-control" disabled={r.locked} value={r.ssrCode} onChange={(e) => patch({ ssrCode: e.target.value })}><option value="">Select special service</option>{(ssr.data ?? []).map((c) => <option key={c.code} value={c.code}>{c.code} - {c.description}</option>)}</select></td>
                      <td><select className="form-control cabin-wide" disabled={r.locked} value={r.cabinCode} onChange={(e) => patch({ cabinCode: e.target.value })}><option value="">All cabins</option>{cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></td>
                      <td><input type="number" className="form-control" disabled={r.locked} value={Number.isNaN(r.maxQuantity) ? '' : r.maxQuantity} onChange={(e) => patch({ maxQuantity: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                      <td><input type="number" className="form-control" disabled={r.locked} value={Number.isNaN(r.availableUntilMin) ? '' : r.availableUntilMin} onChange={(e) => patch({ availableUntilMin: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                      <td className="fare-info-col"><div className="fare-input-group"><select className="form-control" disabled={r.locked} value={r.fareCurrency ?? 'BDT'} onChange={(e) => patch({ fareCurrency: e.target.value })}><option value="BDT">BDT</option><option value="USD">USD</option></select><input type="number" className="form-control" disabled={r.locked} value={r.fareAmount ?? 0} onChange={(e) => patch({ fareAmount: Number(e.target.value) })} /></div></td>
                      <td>
                        {r.locked ? <button className="action-icon-btn edit" title="Edit" onClick={() => patch({ locked: false })}><i className="fa-solid fa-pen" /></button> : <button className="action-icon-btn save" title="Save" onClick={() => patch({ locked: true })}><i className="fa-solid fa-check" /></button>}
                        <button className="action-icon-btn delete" title="Delete" onClick={() => setSsrRows((rows) => rows.filter((_, j) => j !== i))}><i className="fa-solid fa-trash" /></button>
                      </td>
                    </tr>
                  )
                })}
                <tr className="ssr-last-row">
                  <td><select className="form-control" style={ssrBad && !ssrEntry.ssrCode ? { borderColor: '#dc3545' } : undefined} value={ssrEntry.ssrCode} onChange={(e) => setSsrEntry({ ...ssrEntry, ssrCode: e.target.value })}><option value="">Select special service</option>{(ssr.data ?? []).map((c) => <option key={c.code} value={c.code}>{c.code} - {c.description}</option>)}</select></td>
                  <td><select className="form-control cabin-wide" value={ssrEntry.cabinCode} onChange={(e) => setSsrEntry({ ...ssrEntry, cabinCode: e.target.value })}><option value="">All cabins</option>{cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></td>
                  <td><input type="number" className="form-control" placeholder="0" value={Number.isNaN(ssrEntry.maxQuantity) ? '' : ssrEntry.maxQuantity} onChange={(e) => setSsrEntry({ ...ssrEntry, maxQuantity: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                  <td><input type="number" className="form-control" placeholder="0" value={Number.isNaN(ssrEntry.availableUntilMin) ? '' : ssrEntry.availableUntilMin} onChange={(e) => setSsrEntry({ ...ssrEntry, availableUntilMin: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                  <td className="fare-info-col"><div className="fare-input-group"><select className="form-control" value={ssrEntry.fareCurrency} onChange={(e) => setSsrEntry({ ...ssrEntry, fareCurrency: e.target.value })}><option value="BDT">BDT</option><option value="USD">USD</option></select><input type="number" className="form-control" value={ssrEntry.fareAmount ?? 0} onChange={(e) => setSsrEntry({ ...ssrEntry, fareAmount: Number(e.target.value) })} /></div></td>
                  <td>
                    <button className="action-icon-btn add" id="addSSRRowBtn" title="Add new row" onClick={() => {
                      setSsrBad(true)
                      if (!ssrEntry.ssrCode) return
                      setSsrRows((rows) => [...rows, { ...ssrEntry, maxQuantity: Number.isNaN(ssrEntry.maxQuantity) ? 0 : ssrEntry.maxQuantity, availableUntilMin: Number.isNaN(ssrEntry.availableUntilMin) ? 0 : ssrEntry.availableUntilMin, locked: true }])
                      setSsrEntry({ ssrCode: '', cabinCode: '', maxQuantity: NaN, availableUntilMin: NaN, fareCurrency: 'BDT', fareAmount: 0 })
                      setSsrBad(false)
                    }}><i className="fa-solid fa-plus" /></button>
                  </td>
                </tr>
              </tbody>
            </table>
            {stepErrors(3).filter(([k]) => k.startsWith('ssrLimits')).map(([k, m]) => <div key={k} className="fs-field-error">{keyLabel(k)}: {m}</div>)}

            <AncillaryEditor value={v.ancillaryConfig ?? []} onChange={(rows: AncillaryConfigRow[]) => setV((s) => ({ ...s, ancillaryConfig: rows }))} />
          </div>

          {/* STEP 4 */}
          <div className={`form-step${step === 4 ? ' active' : ''}`} id="step4">
            <h2 className="step-title">Aircraft Change Rules</h2>
            <div className="checkbox-group">
              {([
                ['replacePassengerConstraints', 'On aircraft change, replace previous passenger constraints with the new aircraft rules.'],
                ['replaceSsrSet', 'When aircraft is modified, remove old SSR constraints and apply the new aircraft SSR set.'],
                ['allowOverbooking', 'Allow overbooking automatically if the aircraft type changes.'],
                ['replaceSeatMapRules', "Clear old seat-map restrictions and apply the new aircraft's seat-map rules."],
                ['notifyPassengersOnTimeChange', 'Notify passengers via email if the flight time changes.'],
              ] as const).map(([k, label], i) => (
                <div className="checkbox-item" key={k}><input type="checkbox" id={`rule${i + 1}`} checked={v.aircraftChangeRules[k]} onChange={(e) => set('aircraftChangeRules', { ...v.aircraftChangeRules, [k]: e.target.checked })} /><label htmlFor={`rule${i + 1}`}>{label}</label></div>
              ))}
            </div>
            <h3 className="step-subtitle">Comment Management</h3>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="commentLanguage">Language</label>
                <select id="commentLanguage" className="form-control" value={v.comment.language.toLowerCase()} onChange={(e) => set('comment', { ...v.comment, language: e.target.value[0].toUpperCase() + e.target.value.slice(1) })}>
                  <option value="english">English</option><option value="french">French</option><option value="portuguese">Portuguese</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="generalComment">General Comment</label>
                <textarea id="generalComment" className="form-control" rows={2} placeholder="Enter Internal Comment" value={v.comment.general} onChange={(e) => set('comment', { ...v.comment, general: e.target.value })} />
                {err('comment.general')}
              </div>
            </div>
            <div className="form-group">
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>Displayed on</label>
              <div className="checkbox-group" style={{ display: 'flex', flexWrap: 'wrap', gap: 15 }}>
                {([['backOffice', 'displayBackOffice', 'Back Office Booking'], ['frontOffice', 'displayFrontOffice', 'Front Office Booking'], ['extranet', 'displayExtranet', 'Extranet Booking'], ['ticket', 'displayPassengerTicket', 'Passenger Ticket'], ['dcs', 'displayDCS', 'DCS']] as const).map(([k, id, label]) => (
                  <div className="checkbox-item" key={k}><input type="checkbox" id={id} checked={v.comment.displayOn[k]} onChange={(e) => set('comment', { ...v.comment, displayOn: { ...v.comment.displayOn, [k]: e.target.checked } })} /><label htmlFor={id}>{label}</label></div>
                ))}
              </div>
            </div>
            <div className="checkbox-group" style={{ display: 'flex', gap: 20 }}>
              <div className="checkbox-item"><input type="checkbox" id="updateComments" checked={!!v.comment.updateComments} onChange={(e) => set('comment', { ...v.comment, updateComments: e.target.checked })} /><label htmlFor="updateComments">Update Comments</label></div>
              <div className="checkbox-item"><input type="checkbox" id="updateSalesChannel" checked={!!v.comment.updateSalesChannel} onChange={(e) => set('comment', { ...v.comment, updateSalesChannel: e.target.checked })} /><label htmlFor="updateSalesChannel">Update Sales Channel Display</label></div>
            </div>
          </div>

          {/* STEP 5 */}
          <div className={`form-step${step === 5 ? ' active' : ''}`} id="step5">
            <h2 className="step-title">Offer Template Configuration</h2>
            <div className="offer-setup-container" id="offerSetupContainer">
              {savedLegs.length === 0 ? (
                <div className="offer-empty-msg"><i className="fa-solid fa-route" />No city pair legs saved yet. Go to Step 2, configure your city pairs and save each leg to see offer templates here.</div>
              ) : (
                savedLegs.map(({ l, n }) => {
                  const sel = legOffer(n)
                  return (
                    <div className="offer-row" key={n}>
                      <div className="city-pair-section">
                        <div className="city-pair-label">City Pair :</div>
                        <div className="city-pair-value">{l.origin} <span className="arrow">→</span> {l.destination}<span className="offer-type" style={{ fontSize: 11, color: '#888', marginLeft: 4 }}>● Leg {n + 1}</span></div>
                        <div className="offer-type" style={{ marginTop: 4 }}><i className="fa-solid fa-clock" style={{ fontSize: 11 }} /> {l.departureTime} → {l.arrivalTime}</div>
                      </div>
                      <div className="offer-template-section">
                        <div className="template-select-container">
                          <div className="offer-template-label">Offer Template</div>
                          <select className="form-control offer-template-select" value={sel} onChange={(e) => setLegOffer(n, e.target.value ? Number(e.target.value) : null)}>
                            <option value="">— Choose Offer Template —</option>
                            {tplOptions.map((t) => <option key={t.id} value={t.id} disabled={t.status !== 'active' && t.id !== sel}>{t.name}</option>)}
                          </select>
                        </div>
                        <button type="button" className="preview-btn preview-offer-btn" onClick={() => {
                          if (!sel) return toast.error('Please select an offer template first')
                          window.open(`/aircraft/offer-templates/${sel}/settings`, '_blank')
                        }}><i className="fa-solid fa-eye" /> Preview</button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
            {err('offerTemplateId')}{err('legOfferTemplates')}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, marginBottom: 4 }}>
              <button type="button" className="apply-offer-template-btn" id="applyOfferTemplateBtn" onClick={() => setApplyConfirm(true)}><i className="fa-solid fa-bolt" /> Apply offer template modifications</button>
            </div>
            <div className="offer-options">
              <div className="checkbox-group">
                <div className="checkbox-item"><input type="checkbox" id="overwriteOffer" checked={v.offerOptions.overwriteManualChanges} onChange={(e) => set('offerOptions', { ...v.offerOptions, overwriteManualChanges: e.target.checked })} /><label htmlFor="overwriteOffer">Overwrite manually edited offer</label></div>
                <div className="checkbox-item"><input type="checkbox" id="limitCapacity" checked={v.offerOptions.limitToAircraftCapacity} onChange={(e) => set('offerOptions', { ...v.offerOptions, limitToAircraftCapacity: e.target.checked })} /><label htmlFor="limitCapacity">Limit the offer according to aircraft&apos;s capacity</label></div>
              </div>
              {err('offerOptions')}
            </div>
            {schedule && <p style={{ fontSize: 12.5, marginTop: 10 }}><Link to={`/flights/schedules/jobs?scheduleId=${schedule.id}`}>See background jobs for this schedule</Link></p>}
          </div>

          {Object.entries(errors).filter(([k, m]) => m && stepOf(k) < 0).map(([k, m]) => <div key={k} className="alert alert-error" style={{ display: 'flex' }}><i className="fa-solid fa-exclamation-circle" /><span>{keyLabel(k)}: {m}</span></div>)}

          <div className="step-navigation">
            <button type="button" className="btn-prev" id="prevStep" disabled={step === 1} onClick={() => setStep(step - 1)}><i className="fa-solid fa-arrow-left" />Previous</button>
            <button type="button" className="btn-next" id="nextStep" disabled={save.isPending} onClick={() => (step < 5 ? setStep(step + 1) : submit())}>
              {step === 5 ? <>Save Schedules <i className="fa-solid fa-check" /></> : <>Next <i className="fa-solid fa-arrow-right" /></>}
            </button>
          </div>
        </div>

        <ProtoModal open={applyConfirm} onClose={() => setApplyConfirm(false)} id="offerConfirmModal" contentClass="fs-confirm-card">
          <div className="modal-header" style={{ background: 'none', padding: 0 }}>
            <div className="modal-icon"><i className="fa-solid fa-bolt" /></div>
            <div className="modal-title" style={{ color: '#00275e' }}>Confirm Template Modification</div>
          </div>
          <div className="modal-body" style={{ padding: '16px 24px' }}>
            <p>Do you confirm the <strong>offer template modification</strong>?</p>
            <div className="info-box"><i className="fa-solid fa-circle-info" /> This will apply the selected offer templates to schedule <strong>{v.flightNumber || '—'}({fmtDateSlash(v.startDate)}-{fmtDateSlash(v.endDate)})</strong> and create a background job.</div>
          </div>
          <div className="modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '0 24px 20px' }}>
            <button className="modal-btn modal-btn-cancel" onClick={() => setApplyConfirm(false)}>Cancel</button>
            <button className="modal-btn modal-btn-ok" onClick={() => { setApplyConfirm(false); submit({ thenJobs: true }) }}><i className="fa-solid fa-check" /> Confirm</button>
          </div>
        </ProtoModal>
      </div>
    </div>
  )
}

const fmtDateSlash = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '—')
