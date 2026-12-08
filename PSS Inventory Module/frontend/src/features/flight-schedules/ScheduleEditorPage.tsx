import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { aircraftConfigsApi, cabinsApi, offerTemplatesApi, referenceApi } from '@/api/endpoints'
import type { AncillaryConfigRow, CommentChip, ConnectionKind, FlightLeg, FlightSchedule, FlightScheduleInput, PassengerConfigRow, SsrLimit } from '@/api/types'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DayPicker } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { Tooltip } from '@/components/Tooltip'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { formatBlock, utcBlockMinutes } from '@/utils/schedule'
import { AncillaryEditor, defaultAncillary } from './AncillaryEditor'
import { jobsPath, notifySaved, scheduleHooks } from './hooks'
import './flight-schedules.css'
import './schedule-editor.css'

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

/** Hover tooltip of the (i) buttons of the form (anchored to the trigger by the shared Tooltip). */
function InfoTip({ kind, legs }: { kind: 'weight' | 'pieces' | 'coupon' | 'nesting'; legs: string[] }) {
  const std: [string, number, number][] = [['Y', 10, 100], ['Q', 20, 90], ['B', 30, 70], ['Z', 40, 40]]
  const block = (title: string, rows: [string, number, number][]) => (
    <div className="ws-nest-sec"><div className="ws-nest-title">{title}</div>{rows.map((r) => <div key={r[0]} className="ws-nest-row"><span className="ws-rbd">{r[0]}</span><span className="ws-nest-val">{r[1]}</span><span className="ws-nest-val ws-nest-avail">{r[2]}</span></div>)}</div>
  )
  const text = kind === 'pieces' ? 'Weight concept: number of ancillaries additional baggage. Piece concept : additional baggage piece allowance.' : 'Maximum weight beyond bag allowance per coupon, including excess bag and ancillaries.'
  const content =
    kind === 'nesting' ? (
      <div>
        <strong>Offer &amp; availability by aircraft size</strong>
        <div className="ws-nest-wrap">
          {block('As defined in the nesting template', std)}
          {block('For a 100 seats aircraft', std)}
          {block('For a 40 seats aircraft', [['Y', 10, 40], ['Q', 20, 30], ['B', 10, 10]])}
        </div>
      </div>
    ) : kind === 'weight' ? (
      <div>
        <div>Maximum weight beyond bag allowance, including excess bag and ancillaries.</div>
        <div className="mt-1"><strong>Current weight on leg(s)</strong></div>
        {legs.length ? <ul className="ws-tip-list">{legs.map((x) => <li key={x}><span>{x}</span> <b>0 Kg</b></li>)}</ul> : <div>No city pair selected yet — add legs in the City Pairs step.</div>}
      </div>
    ) : (
      <div>{text}</div>
    )
  return <Tooltip content={content} maxWidth={kind === 'nesting' ? 420 : 280} />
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
  const err = (k: string) => (errors[k] ? <div className="field-error">{errors[k]}</div> : null)
  const stepErrors = (n: number) => Object.entries(errors).filter(([k, m]) => m && stepOf(k) === n)

  const airportOptions = (cur?: string) => {
    const list = airports.options.map((o) => ({ code: o.value, name: airports.byCode.get(o.value)?.city ?? '', disabled: o.disabled }))
    if (cur && !list.some((x) => x.code === cur)) list.unshift({ code: cur, name: '', disabled: false })
    return list
  }
  const blocks = useMemo(() => utcBlockMinutes(v.legs, v.startDate, (c) => airports.byCode.get(c)), [v.legs, v.startDate, airports.byCode])
  const legSummary = v.legs.filter((l) => l.origin && l.destination).map((l) => `${l.origin} → ${l.destination}`)

  const days = v.operatingDays

  const paxUsed = paxRows.filter((r) => r.passengerType).reduce((s, r) => s + (r.seats || 0), 0) + (paxEntry.seats || 0)
  const clampSeats = (val: number, others: number) => {
    const v0 = Math.max(0, Number.isNaN(val) ? 0 : val)
    return capacity ? Math.min(v0, Math.max(0, capacity - others)) : v0
  }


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

  const stepHasError = (n: number) => stepErrors(n).length > 0
  const statusSelect = (id: string, label: string, value: string, opts: [string, string][], onChange: (v: string) => void) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="input-app" value={value} onChange={(e) => onChange(e.target.value)}>{opts.map(([val, text]) => <option key={val} value={val}>{text}</option>)}</select>
    </div>
  )

  return (
    <>
      <PageHeader
        icon="fa-solid fa-calendar-plus"
        title={schedule ? 'Edit Flight Schedule' : 'Configure Flight Schedule'}
        subtitle={<><Link to="/flights/schedules">Flight Schedules</Link> / {schedule ? `${schedule.flightNumber} ${legSummary.join(' ')}` : 'New'}</>}
        actions={
          <>
            {v.published && <span className="status-badge status-active" role="status" title="Published"><i className="fa-solid fa-circle me-1" />Publish to GDS in SSIM format</span>}
            <button type="button" className="btn-app btn-app-outline" title="Close and return to Flight Schedules" onClick={() => navigate('/flights/schedules')}>Close</button>
          </>
        }
      />
      <div className="wizard">
        <nav className="panel wizard-steps" aria-label="Wizard steps">
          {STEPS.map((s, i) => (
            <button key={s.title} type="button" className={`wizard-step${step === i + 1 ? ' active' : ''}${stepHasError(i + 1) ? ' error' : ''}`} onClick={() => setStep(i + 1)} aria-current={step === i + 1 ? 'step' : undefined}>
              <span className="num">{stepHasError(i + 1) ? <i className="fa-solid fa-exclamation" /> : step > i + 1 ? <i className="fa-solid fa-check" /> : i + 1}</span>
              <span>{s.title}</span>
            </button>
          ))}
        </nav>
        <form className="panel" noValidate onSubmit={(e) => { e.preventDefault(); if (step < 5) setStep(step + 1); else submit() }}>
          <div className="wizard-body">
            <h2>{STEPS[step - 1].title}</h2>
            {alert?.kind === 'ok' && <div className="alert alert-success small py-2"><i className="fa-solid fa-check-circle me-2" />{alert.text}</div>}
            {alert?.kind === 'err' && <div className="alert alert-danger small py-2"><i className="fa-solid fa-exclamation-circle me-2" />{alert.text}</div>}
            {step === 1 && (
              <div className="field-grid three">
                {statusSelect('fs-status', 'Flight Status', v.status, [['active', 'Active'], ['inactive', 'Inactive']], (x) => set('status', x as 'active' | 'inactive'))}
                {statusSelect('fs-sales', 'Sales Status', v.salesOpen ? 'open' : 'close', [['open', 'Open'], ['close', 'Close']], (x) => set('salesOpen', x === 'open'))}
                {statusSelect('fs-web', 'Web Check-in', v.webCheckin ? 'on' : 'off', [['on', 'ON'], ['off', 'OFF']], (x) => set('webCheckin', x === 'on'))}
              </div>
            )}
          {/* STEP 1 */}
          {step === 1 && (
          <div id="step1">
            <div className="field-grid">
              <div className="field">
                <label htmlFor="flightNumber" className="required">Flight Number</label>
                <div className="d-flex gap-1">
                  <input type="text" id="airlineCode" className="input-app" style={{ width: 56, textAlign: "center", flex: "none" }} value={airline} maxLength={2} onChange={(e) => set('flightNumber', e.target.value.toUpperCase().slice(0, 2) + digits)} />
                  <input type="text" id="flightNumber" className="input-app" placeholder="e.g., 101" value={digits} onChange={(e) => set('flightNumber', airline + e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 5))} />
                </div>
                {err('flightNumber')}
              </div>
              <div className="field">
                <label htmlFor="aircraftType" className="required">Aircraft</label>
                <select id="aircraftType" className="input-app" value={v.aircraftRegistration} onChange={(e) => set('aircraftRegistration', e.target.value)}>
                  <option value="">Select</option>
                  {aircraftList.filter((a) => a.status === 'active' || a.registration === v.aircraftRegistration).map((a) => <option key={a.id} value={a.registration}>{a.aircraftType} -- {a.registration}</option>)}
                </select>
                {err('aircraftRegistration')}
              </div>
            </div>
            <h3 className="form-section-title">Validity Period</h3>
            <div className="field-grid">
              <div className="field"><label htmlFor="startDate" className="required">From Date</label><input type="date" id="startDate" className="input-app" value={v.startDate} onChange={(e) => set('startDate', e.target.value)} />{err('startDate')}</div>
              <div className="field"><label htmlFor="endDate" className="required">To Date</label><input type="date" id="endDate" className="input-app" min={v.startDate || undefined} value={v.endDate} onChange={(e) => set('endDate', e.target.value)} />{err('endDate')}</div>
              <div className="field">
                <label className="required">Operating Days</label>
                <DayPicker value={days} onChange={(d) => set('operatingDays', d)} invalid={!!errors.operatingDays} showBulk />
                {err('operatingDays')}
              </div>
            </div>
            <div className="field">
              <label>Display comment on</label>
              <div className="d-flex flex-wrap gap-4">
                {CHIPS.map(([val, , text]) => (
                  <label key={val} className="check-row"><input type="checkbox" value={val} checked={(v.displayCommentOn ?? []).includes(val)} onChange={(e) => set('displayCommentOn', e.target.checked ? [...(v.displayCommentOn ?? []), val] : (v.displayCommentOn ?? []).filter((x) => x !== val))} /><span>{text}</span></label>
                ))}
              </div>
              {err('displayCommentOn')}
            </div>
            <h3 className="form-section-title">Maximum Additional Excess Baggage</h3>
            <div className="field-grid three">
              {([['weightPerAircraftKg', 'Weight per Aircraft', 'kg', 'weight'], ['maxPiecesPerCoupon', 'Max pieces per coupon', 'pcs', 'pieces'], ['weightPerCouponKg', 'Weight per coupon', 'kg', 'coupon']] as const).map(([k, label, unit, kind]) => (
                <div className="field" key={k}>
                  <label htmlFor={`eb-${k}`}>{label} <InfoTip kind={kind} legs={kind === 'weight' ? legSummary : []} /></label>
                  <div className="input-unit"><input id={`eb-${k}`} type="number" className="input-app" min={0} value={v.excessBaggage[k] ?? ''} onChange={(e) => set('excessBaggage', { ...v.excessBaggage, [k]: num(e.target.value) })} /><span>{unit}</span></div>
                  {err(`excessBaggage.${k}`)}
                </div>
              ))}
            </div>
            <div className="field-grid">
              {([['gdsPublication', 'Comment for GDS publication', 'Enter comment for GDS publication'], ['gdsBooking', 'Comment for GDS booking', 'Enter comment for GDS booking']] as const).map(([k, label, ph]) => (
                <div className="field" key={k}>
                  <label htmlFor={`gds-${k}`}>{label}</label>
                  <textarea id={`gds-${k}`} className="input-app textarea-app" rows={3} maxLength={250} placeholder={ph} value={v.comment[k]} onChange={(e) => set('comment', { ...v.comment, [k]: e.target.value })} />
                  <div className="field-hint text-end">{v.comment[k].length} / 250</div>
                </div>
              ))}
            </div>
          </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
          <div id="step2">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span />
              <button type="button" className="btn-app btn-app-outline btn-sm-app" id="addCityPairBtn" onClick={() => { const last = v.legs[v.legs.length - 1]; set('legs', [...v.legs, emptyLeg(last?.destination ?? '')]); setEditingLegs((s) => new Set(s).add(v.legs.length)) }} disabled={v.legs.length >= 6}>
                <i className="fa-solid fa-plus" /> Add City Pair
              </button>
            </div>
            {err('legs')}
            <div id="cityPairLegsContainer">
              {v.legs.map((l, n) => {
                const editing = editingLegs.has(n)
                const dis = !editing
                const k = `legs.${n}`
                const block = blocks[n]
                const aps = (cur: string) => airportOptions(cur)
                return (
                  <div className="leg-card" key={n} data-leg={n + 1}>
                    <div className="leg-head">
                      <h3 className="form-section-title mb-0">
                        City Pair Information &mdash; Leg {n + 1}
                        {l.origin && l.destination && <span className="state-tag ms-2"><i className="fa-solid fa-circle-check" /> {l.origin} → {l.destination}{block ? ` · ${formatBlock(block)}` : ''}</span>}
                      </h3>
                      <div className="d-flex gap-1 ms-auto">
                        {!editing ? (
                          <button type="button" className="action-btn action-btn-edit" title="Edit" onClick={() => setEditingLegs((s) => new Set(s).add(n))}><i className="fa-solid fa-pen" /></button>
                        ) : (
                          <button type="button" className="action-btn action-btn-view" title="Save" style={{ display: 'inline-block' }} onClick={() => setEditingLegs((s) => { const t = new Set(s); t.delete(n); return t })}><i className="fa-solid fa-check" /></button>
                        )}
                        {n > 0 && <button type="button" className="action-btn action-btn-delete" title="Remove this leg" onClick={() => { set('legs', v.legs.filter((_, i) => i !== n).map((x, i, arr) => (i > 0 ? { ...x, origin: arr[i - 1].destination } : x))); setEditingLegs(new Set()) }}><i className="fa-solid fa-trash" /></button>}
                      </div>
                    </div>
                    <div className="table-responsive"><table className="tl-table leg-table">
                      <thead>
                        <tr><th>Departure *</th><th>Arrival *</th><th>Dep. Time *</th><th>Arr. Time *</th><th>Dep. Term.</th><th>Arr. Term.</th><th>Check-in (Mins)</th><th>Boarding (Mins)</th><th>Check-in Comment</th></tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>
                            <select className="input-app dep-select" disabled={dis || n > 0} value={l.origin} onChange={(e) => setLeg(n, { origin: e.target.value })}>
                              <option value="">Select Airport</option>
                              {aps(l.origin).map((a) => <option key={a.code} value={a.code} disabled={a.disabled && a.code !== l.origin}>{a.name ? `${a.code} - ${a.name}` : a.code}</option>)}
                            </select>
                            {err(`${k}.origin`)}
                          </td>
                          <td>
                            <select className="input-app arr-select" disabled={dis} value={l.destination} onChange={(e) => setLeg(n, { destination: e.target.value })}>
                              <option value="">Select Airport</option>
                              {aps(l.destination).map((a) => <option key={a.code} value={a.code} disabled={a.disabled && a.code !== l.destination}>{a.name ? `${a.code} - ${a.name}` : a.code}</option>)}
                            </select>
                            {err(`${k}.destination`)}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <input type="time" className="input-app dep-time" disabled={dis} value={l.departureTime} onChange={(e) => setLeg(n, { departureTime: e.target.value })} />
                              {n === 0 && <select aria-label="Departure day" title="Departure day (the flight keeps its date)" className="input-app" style={{ width: 62, padding: '0 4px' }} disabled={dis} value={l.departureDayOffset || 0} onChange={(e) => setLeg(n, { departureDayOffset: Number(e.target.value) })}><option value={0}>+0</option><option value={1}>+1</option></select>}
                            </div>
                            {err(`${k}.departureTime`)}{err(`${k}.departureDayOffset`)}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <input type="time" className="input-app arr-time" disabled={dis} value={l.arrivalTime} onChange={(e) => setLeg(n, { arrivalTime: e.target.value })} />
                              <select aria-label="Arrival day" title="Arrival day offset" className="input-app" style={{ width: 62, padding: '0 4px' }} disabled={dis} value={l.arrivalDayOffset} onChange={(e) => setLeg(n, { arrivalDayOffset: Number(e.target.value) })}><option value={0}>+0</option><option value={1}>+1</option><option value={2}>+2</option></select>
                            </div>
                            {err(`${k}.arrivalTime`)}{err(`${k}.arrivalDayOffset`)}
                          </td>
                          <td><input type="text" className="input-app dep-term" disabled={dis} value={l.departureTerminal} onChange={(e) => setLeg(n, { departureTerminal: e.target.value })} /></td>
                          <td><input type="text" className="input-app arr-term" disabled={dis} value={l.arrivalTerminal} onChange={(e) => setLeg(n, { arrivalTerminal: e.target.value })} /></td>
                          <td><input type="text" className="input-app checkin-min" placeholder="Start - End" disabled={dis} value={l.checkinMin ?? ''} onChange={(e) => setLeg(n, { checkinMin: e.target.value })} /></td>
                          <td><input type="text" className="input-app boarding-min" placeholder="Start - End" disabled={dis} value={l.boardingMin ?? ''} onChange={(e) => setLeg(n, { boardingMin: e.target.value })} /></td>
                          <td><input type="text" className="input-app checkin-comment" placeholder="Comment" disabled={dis} value={l.checkinComment ?? ''} onChange={(e) => setLeg(n, { checkinComment: e.target.value })} /></td>
                        </tr>
                      </tbody>
                    </table></div>
                  </div>
                )
              })}
            </div>
            <div className="connection-times">
              <h3 className="form-section-title">Connection Times</h3>
              <div className="field-grid" style={{ marginBottom: 10 }}>
                {CT_ROWS.map(([kind, label]) => (
                  <div className="field" key={kind}>
                    <label>{label}</label>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <input type="number" className="input-app" placeholder="Min CT" value={v.connectionTimeOverrides[kind] ?? ''} onChange={(e) => set('connectionTimeOverrides', { ...v.connectionTimeOverrides, [kind]: num(e.target.value) })} />
                      <input type="number" className="input-app" placeholder="Max CT" value={v.connectionTimeMax?.[kind] ?? ''} onChange={(e) => set('connectionTimeMax', { ...v.connectionTimeMax, [kind]: num(e.target.value) })} />
                    </div>
                    {err(`connectionTimeOverrides.${kind}`)}{err(`connectionTimeMax.${kind}`)}
                  </div>
                ))}
              </div>
              <div className="field">
                <label>Traffic Restriction</label>
                <div className="radio-group" style={{ display: 'flex', gap: 20 }}>
                  <div className="check-row"><input type="radio" id="noRestriction" name="trafficRestriction" checked={v.trafficRestriction === 'NONE'} onChange={() => set('trafficRestriction', 'NONE')} /><label htmlFor="noRestriction">No restriction</label></div>
                  <div className="check-row"><input type="radio" id="govtApproval" name="trafficRestriction" checked={v.trafficRestriction === 'GOVERNMENT_APPROVAL'} onChange={() => set('trafficRestriction', 'GOVERNMENT_APPROVAL')} /><label htmlFor="govtApproval">Subject to Government Approval</label></div>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
          <div id="step3">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
              <h3 className="form-section-title" style={{ marginBottom: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>Passenger Configuration<InfoTip kind="nesting" legs={[]} /></h3>
              <div id="seatCapacityInfo" style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center', padding: '6px 14px', border: '1px solid #e2e8f0', borderRadius: 8, background: '#f8fafc', fontSize: 13 }}>
                {!capacity ? (
                  <span style={{ color: '#6c757d' }}><i className="fa-solid fa-circle-info" /> Select an aircraft in step 1 to allocate seats by its capacity.</span>
                ) : (
                  <>
                    <span><i className="fa-solid fa-plane" style={{ color: 'var(--primary)' }} /> <strong>{aircraft?.aircraftType} -- {aircraft?.registration}</strong></span>
                    <span>Capacity: <strong>{capacity}</strong> seats</span>
                    <span>Allocated: <strong>{paxUsed}</strong></span>
                    <span style={{ color: paxUsed > capacity ? '#dc3545' : '#28a745' }}>{paxUsed > capacity ? <>Over capacity by <strong>{paxUsed - capacity}</strong></> : <>Remaining: <strong>{capacity - paxUsed}</strong></>}</span>
                  </>
                )}
              </div>
            </div>
            <table className="tl-table" id="passengerConfigTable">
              <thead><tr><th>Passenger Type</th><th>Cabin</th><th>Seats</th><th>Actions</th></tr></thead>
              <tbody id="passengerConfigBody">
                {paxRows.map((r, i) => {
                  const patch = (p: Partial<PassengerConfigRow & { locked: boolean }>) => setPaxRows((rows) => rows.map((x, j) => (j === i ? { ...x, ...p } : x)))
                  const others = paxRows.reduce((s, x, j) => (j === i ? s : s + (x.passengerType ? x.seats || 0 : 0)), 0) + (paxEntry.seats || 0)
                  return (
                    <tr key={i}>
                      <td><select className="input-app" disabled={r.locked} value={r.passengerType} onChange={(e) => patch({ passengerType: e.target.value as 'Adult' })}><option value="">Select passenger type</option>{PAX_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}</select></td>
                      <td><select className="input-app cabin-wide" disabled={r.locked} value={r.cabinCode} onChange={(e) => patch({ cabinCode: e.target.value })}><option value="">Select cabin</option>{cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></td>
                      <td><input type="number" className="input-app" disabled={r.locked} value={r.seats} onChange={(e) => patch({ seats: clampSeats(Number(e.target.value), others) })} /></td>
                      <td>
                        {r.locked ? <button className="action-btn action-btn-edit" title="Edit" onClick={() => patch({ locked: false })}><i className="fa-solid fa-pen" /></button> : <button className="action-btn action-btn-view" title="Save" onClick={() => patch({ locked: true })}><i className="fa-solid fa-check" /></button>}
                        <button className="action-btn action-btn-delete" title="Delete" onClick={() => setPaxRows((rows) => rows.filter((_, j) => j !== i))}><i className="fa-solid fa-trash" /></button>
                      </td>
                    </tr>
                  )
                })}
                <tr className="last-row">
                  <td><select className="input-app" style={paxBad && !paxEntry.type ? { borderColor: '#dc3545' } : undefined} value={paxEntry.type} onChange={(e) => setPaxEntry({ ...paxEntry, type: e.target.value })}><option value="">Select passenger type</option>{PAX_TYPES.map((o) => <option key={o} value={o}>{o}</option>)}</select></td>
                  <td><select className="input-app cabin-wide" style={paxBad && !paxEntry.cabin ? { borderColor: '#dc3545' } : undefined} value={paxEntry.cabin} onChange={(e) => setPaxEntry({ ...paxEntry, cabin: e.target.value })}><option value="">Select cabin</option>{cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></td>
                  <td><input type="number" className="input-app" value={paxEntry.seats} onChange={(e) => setPaxEntry({ ...paxEntry, seats: clampSeats(Number(e.target.value), paxRows.reduce((s, x) => s + (x.passengerType ? x.seats || 0 : 0), 0)) })} /></td>
                  <td>
                    <button className="action-btn" id="addPassengerRowBtn" title="Add new row" onClick={() => {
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
            {stepErrors(3).filter(([k]) => k.startsWith('passengerConfig')).map(([k, m]) => <div key={k} className="field-error">{keyLabel(k)}: {m}</div>)}

            <h3 className="form-section-title">Special Services Request (SSR)</h3>
            <table className="tl-table" id="ssrTable">
              <thead><tr><th>Special Service</th><th>Cabin</th><th>Maximum Quantity</th><th>Avail. Until Flight (min)</th><th className="fare-info-col">Fare Information</th><th>Actions</th></tr></thead>
              <tbody id="ssrBody">
                {ssrRows.map((r, i) => {
                  const patch = (p: Partial<SsrLimit & { locked: boolean }>) => setSsrRows((rows) => rows.map((x, j) => (j === i ? { ...x, ...p } : x)))
                  return (
                    <tr key={i} className={errors[`ssrLimits.${i}`] ? 'has-error' : undefined}>
                      <td><select className="input-app" disabled={r.locked} value={r.ssrCode} onChange={(e) => patch({ ssrCode: e.target.value })}><option value="">Select special service</option>{(ssr.data ?? []).map((c) => <option key={c.code} value={c.code}>{c.code} - {c.description}</option>)}</select></td>
                      <td><select className="input-app cabin-wide" disabled={r.locked} value={r.cabinCode} onChange={(e) => patch({ cabinCode: e.target.value })}><option value="">All cabins</option>{cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></td>
                      <td><input type="number" className="input-app" disabled={r.locked} value={Number.isNaN(r.maxQuantity) ? '' : r.maxQuantity} onChange={(e) => patch({ maxQuantity: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                      <td><input type="number" className="input-app" disabled={r.locked} value={Number.isNaN(r.availableUntilMin) ? '' : r.availableUntilMin} onChange={(e) => patch({ availableUntilMin: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                      <td className="fare-info-col"><div className="fare-input-group"><select className="input-app" disabled={r.locked} value={r.fareCurrency ?? 'BDT'} onChange={(e) => patch({ fareCurrency: e.target.value })}><option value="BDT">BDT</option><option value="USD">USD</option></select><input type="number" className="input-app" disabled={r.locked} value={r.fareAmount ?? 0} onChange={(e) => patch({ fareAmount: Number(e.target.value) })} /></div></td>
                      <td>
                        {r.locked ? <button className="action-btn action-btn-edit" title="Edit" onClick={() => patch({ locked: false })}><i className="fa-solid fa-pen" /></button> : <button className="action-btn action-btn-view" title="Save" onClick={() => patch({ locked: true })}><i className="fa-solid fa-check" /></button>}
                        <button className="action-btn action-btn-delete" title="Delete" onClick={() => setSsrRows((rows) => rows.filter((_, j) => j !== i))}><i className="fa-solid fa-trash" /></button>
                      </td>
                    </tr>
                  )
                })}
                <tr className="ssr-last-row">
                  <td><select className="input-app" style={ssrBad && !ssrEntry.ssrCode ? { borderColor: '#dc3545' } : undefined} value={ssrEntry.ssrCode} onChange={(e) => setSsrEntry({ ...ssrEntry, ssrCode: e.target.value })}><option value="">Select special service</option>{(ssr.data ?? []).map((c) => <option key={c.code} value={c.code}>{c.code} - {c.description}</option>)}</select></td>
                  <td><select className="input-app cabin-wide" value={ssrEntry.cabinCode} onChange={(e) => setSsrEntry({ ...ssrEntry, cabinCode: e.target.value })}><option value="">All cabins</option>{cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></td>
                  <td><input type="number" className="input-app" placeholder="0" value={Number.isNaN(ssrEntry.maxQuantity) ? '' : ssrEntry.maxQuantity} onChange={(e) => setSsrEntry({ ...ssrEntry, maxQuantity: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                  <td><input type="number" className="input-app" placeholder="0" value={Number.isNaN(ssrEntry.availableUntilMin) ? '' : ssrEntry.availableUntilMin} onChange={(e) => setSsrEntry({ ...ssrEntry, availableUntilMin: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                  <td className="fare-info-col"><div className="fare-input-group"><select className="input-app" value={ssrEntry.fareCurrency} onChange={(e) => setSsrEntry({ ...ssrEntry, fareCurrency: e.target.value })}><option value="BDT">BDT</option><option value="USD">USD</option></select><input type="number" className="input-app" value={ssrEntry.fareAmount ?? 0} onChange={(e) => setSsrEntry({ ...ssrEntry, fareAmount: Number(e.target.value) })} /></div></td>
                  <td>
                    <button className="action-btn" id="addSSRRowBtn" title="Add new row" onClick={() => {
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
            {stepErrors(3).filter(([k]) => k.startsWith('ssrLimits')).map(([k, m]) => <div key={k} className="field-error">{keyLabel(k)}: {m}</div>)}

            <AncillaryEditor value={v.ancillaryConfig ?? []} onChange={(rows: AncillaryConfigRow[]) => setV((s) => ({ ...s, ancillaryConfig: rows }))} />
          </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
          <div id="step4">
            <div className="d-flex flex-column gap-2 mb-3">
              {([
                ['replacePassengerConstraints', 'On aircraft change, replace previous passenger constraints with the new aircraft rules.'],
                ['replaceSsrSet', 'When aircraft is modified, remove old SSR constraints and apply the new aircraft SSR set.'],
                ['allowOverbooking', 'Allow overbooking automatically if the aircraft type changes.'],
                ['replaceSeatMapRules', "Clear old seat-map restrictions and apply the new aircraft's seat-map rules."],
                ['notifyPassengersOnTimeChange', 'Notify passengers via email if the flight time changes.'],
              ] as const).map(([k, label], i) => (
                <div className="check-row" key={k}><input type="checkbox" id={`rule${i + 1}`} checked={v.aircraftChangeRules[k]} onChange={(e) => set('aircraftChangeRules', { ...v.aircraftChangeRules, [k]: e.target.checked })} /><label htmlFor={`rule${i + 1}`}>{label}</label></div>
              ))}
            </div>
            <h3 className="form-section-title">Comment Management</h3>
            <div className="field-grid">
              <div className="field">
                <label htmlFor="commentLanguage">Language</label>
                <select id="commentLanguage" className="input-app" value={v.comment.language.toLowerCase()} onChange={(e) => set('comment', { ...v.comment, language: e.target.value[0].toUpperCase() + e.target.value.slice(1) })}>
                  <option value="english">English</option><option value="french">French</option><option value="portuguese">Portuguese</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="generalComment">General Comment</label>
                <textarea id="generalComment" className="input-app" rows={2} placeholder="Enter Internal Comment" value={v.comment.general} onChange={(e) => set('comment', { ...v.comment, general: e.target.value })} />
                {err('comment.general')}
              </div>
            </div>
            <div className="field">
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 600 }}>Displayed on</label>
              <div className="d-flex flex-wrap gap-4 mb-3">
                {([['backOffice', 'displayBackOffice', 'Back Office Booking'], ['frontOffice', 'displayFrontOffice', 'Front Office Booking'], ['extranet', 'displayExtranet', 'Extranet Booking'], ['ticket', 'displayPassengerTicket', 'Passenger Ticket'], ['dcs', 'displayDCS', 'DCS']] as const).map(([k, id, label]) => (
                  <div className="check-row" key={k}><input type="checkbox" id={id} checked={v.comment.displayOn[k]} onChange={(e) => set('comment', { ...v.comment, displayOn: { ...v.comment.displayOn, [k]: e.target.checked } })} /><label htmlFor={id}>{label}</label></div>
                ))}
              </div>
            </div>
            <div className="d-flex flex-wrap gap-4">
              <div className="check-row"><input type="checkbox" id="updateComments" checked={!!v.comment.updateComments} onChange={(e) => set('comment', { ...v.comment, updateComments: e.target.checked })} /><label htmlFor="updateComments">Update Comments</label></div>
              <div className="check-row"><input type="checkbox" id="updateSalesChannel" checked={!!v.comment.updateSalesChannel} onChange={(e) => set('comment', { ...v.comment, updateSalesChannel: e.target.checked })} /><label htmlFor="updateSalesChannel">Update Sales Channel Display</label></div>
            </div>
          </div>
          )}

          {/* STEP 5 */}
          {step === 5 && (
          <div id="step5">
            <div id="offerSetupContainer">
              {savedLegs.length === 0 ? (
                <div className="state-box"><i className="fa-solid fa-route" />No city pair legs saved yet. Go to Step 2, configure your city pairs and save each leg to see offer templates here.</div>
              ) : (
                savedLegs.map(({ l, n }) => {
                  const sel = legOffer(n)
                  return (
                    <div className="sched-summary d-flex flex-wrap align-items-center justify-content-between gap-3 mb-2" key={n}>
                      <div>
                        <div className="small text-muted">City Pair</div>
                        <div className="fw-bold">{l.origin} → {l.destination}<span className="text-muted small ms-1">● Leg {n + 1}</span></div>
                        <div className="small text-muted"><i className="fa-solid fa-clock" style={{ fontSize: 11 }} /> {l.departureTime} → {l.arrivalTime}</div>
                      </div>
                      <div className="d-flex align-items-end gap-2">
                        <div className="field mb-0">
                          <label>Offer Template</label>
                          <select className="input-app offer-template-select" value={sel} onChange={(e) => setLegOffer(n, e.target.value ? Number(e.target.value) : null)}>
                            <option value="">— Choose Offer Template —</option>
                            {tplOptions.map((t) => <option key={t.id} value={t.id} disabled={t.status !== 'active' && t.id !== sel}>{t.name}</option>)}
                          </select>
                        </div>
                        <button type="button" className="btn-app btn-app-outline" onClick={() => {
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
              <button type="button" className="btn-app btn-app-primary" id="applyOfferTemplateBtn" onClick={() => setApplyConfirm(true)}><i className="fa-solid fa-bolt" /> Apply offer template modifications</button>
            </div>
            <div className="mt-3">
              <div className="d-flex flex-column gap-2 mb-3">
                <div className="check-row"><input type="checkbox" id="overwriteOffer" checked={v.offerOptions.overwriteManualChanges} onChange={(e) => set('offerOptions', { ...v.offerOptions, overwriteManualChanges: e.target.checked })} /><label htmlFor="overwriteOffer">Overwrite manually edited offer</label></div>
                <div className="check-row"><input type="checkbox" id="limitCapacity" checked={v.offerOptions.limitToAircraftCapacity} onChange={(e) => set('offerOptions', { ...v.offerOptions, limitToAircraftCapacity: e.target.checked })} /><label htmlFor="limitCapacity">Limit the offer according to aircraft&apos;s capacity</label></div>
              </div>
              {err('offerOptions')}
            </div>
            {schedule && <p style={{ fontSize: 12.5, marginTop: 10 }}><Link to={`/flights/schedules/jobs?scheduleId=${schedule.id}`}>See background jobs for this schedule</Link></p>}
          </div>
          )}

          {Object.entries(errors).filter(([k, m]) => m && stepOf(k) < 0).map(([k, m]) => <div key={k} className="alert alert-danger small py-2" style={{ display: 'flex' }}><i className="fa-solid fa-exclamation-circle" /><span>{keyLabel(k)}: {m}</span></div>)}

          </div>

          <div className="wizard-footer">
            <div className="d-flex gap-2">
              <Link to="/flights/schedules" className="btn-app btn-app-outline text-decoration-none">Cancel</Link>
              {step > 1 && <button type="button" className="btn-app btn-app-outline" onClick={() => setStep(step - 1)}><i className="fa-solid fa-arrow-left" /> Previous</button>}
            </div>
            <div className="d-flex gap-2">
              {step < 5 && <button type="button" className="btn-app btn-app-outline" onClick={() => setStep(step + 1)}>Next <i className="fa-solid fa-arrow-right" /></button>}
              <button type="button" className="btn-app btn-app-primary" disabled={save.isPending} onClick={() => submit()}>
                {save.isPending && <i className="fa-solid fa-spinner fa-spin" />} {step === 5 ? 'Save Schedules' : schedule ? 'Save changes' : 'Create schedule'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <ConfirmModal show={applyConfirm} title="Confirm Template Modification" confirmLabel="Confirm" onCancel={() => setApplyConfirm(false)} onConfirm={() => { setApplyConfirm(false); submit({ thenJobs: true }) }}>
        <p>Do you confirm the <strong>offer template modification</strong>?</p>
        <div className="alert alert-info small mb-0"><i className="fa-solid fa-circle-info me-1" /> This will apply the selected offer templates to schedule <strong>{v.flightNumber || '—'}({fmtDateSlash(v.startDate)}-{fmtDateSlash(v.endDate)})</strong> and create a background job.</div>
      </ConfirmModal>
    </>
  )
}

const fmtDateSlash = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '—')
