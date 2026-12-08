import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { cabinsApi, referenceApi, ssrGroupsApi } from '@/api/endpoints'
import type {
  AircraftConfig,
  AircraftConfigInput,
  AircraftOpsStatus,
  AircraftRestriction,
  AircraftSsrStock,
  AircraftStatusProcessed,
  AircraftStatusSchedule,
  CabinSeats,
} from '@/api/types'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { DEFAULT_SSR, OPS_STATUSES, OPS_STATUS_LABELS, PAX_LABELS, fmtDate, nowGmt, toMs, todayIso } from './constants'
import { GmtDateTimePicker } from './GmtDateTimePicker'
import { configHooks } from './hooks'

interface Props {
  row?: AircraftConfig
  onClose: () => void
  onSaved: () => void
}

const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 16)
const num = (s: string) => (s.trim() === '' ? null : Number(s))
const nextId = (list: { id: number }[]) => (list.length ? Math.max(...list.map((x) => x.id)) + 1 : 1)

type CabinRow = CabinSeats & { id: number }

export function AircraftConfigForm({ row, onClose, onSaved }: Props) {
  const editing = !!row
  const toast = useToast()
  const save = configHooks.useSave()
  const notify = (msg: string) => toast.error(msg)

  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })
  const cabinList = useQuery({ queryKey: ['aircraft-cabins', 'list', { pageSize: 1000 }], queryFn: () => cabinsApi.list({ pageSize: 1000 }) })
  const ssrCodes = useQuery({ queryKey: ['reference', 'ssr-codes'], queryFn: referenceApi.ssrCodes, staleTime: Infinity })
  const ssrGroups = useQuery({ queryKey: ['ssr-group', 'list', { pageSize: 1000 }], queryFn: () => ssrGroupsApi.list({ pageSize: 1000 }), staleTime: 60_000 })

  // Cabins an aircraft can use: the active ones, plus any it already has.
  const cabins = cabinList.data?.items ?? []
  const cabinName = (code: string) => (code === 'all' ? 'All cabins' : cabins.find((c) => c.code === code)?.name ?? code)
  const activeCabins = useMemo(
    () => cabins.filter((c) => c.status === 'active' || (row?.cabins ?? []).some((x) => x.cabinCode === c.code)).sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || a.name.localeCompare(b.name)),
    [cabins, row],
  )
  const defaultCabin = activeCabins.find((c) => c.code === 'Y')?.code ?? activeCabins[activeCabins.length - 1]?.code ?? ''

  // ----- identity / information -----
  const [code, setCode] = useState(row?.aircraftCode ?? '')
  const [registration, setRegistration] = useState(row?.registration ?? '')
  const [airline, setAirline] = useState(row?.airline ?? '')
  const [external, setExternal] = useState(row?.modifiableByExternal ?? false)
  const [status, setStatus] = useState<AircraftOpsStatus | ''>(row?.operationalStatus ?? '')
  const [totalSeats, setTotalSeats] = useState(row ? String(row.totalSeats) : '')
  const [jumpSeats, setJumpSeats] = useState(row ? String(row.jumpSeats) : '')
  const [totalAllowed, setTotalAllowed] = useState(row?.totalAllowedWeightKg?.toString() ?? '')
  const [maxWeight, setMaxWeight] = useState(row?.maxWeightKg?.toString() ?? '')
  const [alert, setAlert] = useState(row?.alertThresholdPct?.toString() ?? '')

  // ----- status schedule -----
  const initial = useMemo(() => {
    let sched = (row?.statusSchedule ?? []).map((s) => ({ ...s }))
    let processed: AircraftStatusProcessed[] = (row?.statusProcessed ?? []).map((p) => ({ ...p }))
    let current: AircraftOpsStatus | '' = row?.operationalStatus ?? ''
    if (row) {
      if (!processed.length && !sched.length) processed = [{ status: 'maintenance', start: '2026-09-20 06:00', processed: '2026-09-20 06:00' }]
      // Schedules whose start time has passed are processed and the status is applied.
      const due = sched.filter((s) => toMs(s.start) <= Date.now()).sort((a, b) => toMs(a.start) - toMs(b.start))
      if (due.length) {
        due.forEach((s) => processed.unshift({ status: s.status, start: s.start, processed: nowGmt() }))
        sched = sched.filter((s) => toMs(s.start) > Date.now())
        current = due[due.length - 1].status
      }
    }
    return { sched, processed, current }
  }, [row])
  const [sched, setSched] = useState<AircraftStatusSchedule[]>(initial.sched)
  const [processed] = useState<AircraftStatusProcessed[]>(initial.processed)
  useEffect(() => {
    if (initial.current) setStatus(initial.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [schedStatus, setSchedStatus] = useState<AircraftOpsStatus | ''>('')
  const [schedStart, setSchedStart] = useState('')

  // ----- cabins -----
  const [cabinRows, setCabinRows] = useState<CabinRow[]>(() => (row?.cabins ?? []).map((c, i) => ({ ...c, id: i + 1, created: c.created || todayIso(), by: c.by || 'Admin User' })))
  const [editingCabin, setEditingCabin] = useState<number | 'new' | null>(null)
  const [cabinDraft, setCabinDraft] = useState({ cabinCode: '', seats: '' })

  // ----- passenger type constraints -----
  const [restrictions, setRestrictions] = useState<AircraftRestriction[]>(() =>
    row ? (row.restrictions ?? []).map((r) => ({ ...r })) : [{ id: 1, cabinCode: '', pax: 'infant', max: 13, created: todayIso(), by: 'Admin User' }],
  )
  const [editingRestriction, setEditingRestriction] = useState<number | 'new' | null>(null)
  const [restrictionDraft, setRestrictionDraft] = useState({ cabinCode: '', pax: '', max: '' })
  // The default constraint's cabin is Economy; resolve it once the cabins are known.
  useEffect(() => {
    if (!row && defaultCabin) setRestrictions((rs) => rs.map((r) => (r.cabinCode ? r : { ...r, cabinCode: defaultCabin })))
  }, [row, defaultCabin])

  // ----- SSR stock -----
  const [ssr, setSsr] = useState<AircraftSsrStock[]>(() =>
    row
      ? (row.ssrStock ?? []).map((s) => ({ ...s, history: (s.history ?? []).map((h) => ({ ...h })) }))
      : [{ id: 1, services: [...DEFAULT_SSR.services], cabinCode: 'all', max: DEFAULT_SSR.max, minutes: DEFAULT_SSR.minutes, history: [{ at: '2026-10-05 09:00', by: 'Admin User', text: 'Created with max quantity 4, available until 120 min before flight' }] }],
  )
  const [ssrReplace, setSsrReplace] = useState(row?.ssrReplace ?? false)
  const [ssrEditing, setSsrEditing] = useState<{ id: number | null } | null>(null)
  const [ssrDraft, setSsrDraft] = useState({ services: [] as string[], cabinCode: 'all', max: '', minutes: '' })
  const [ssrHistoryOpen, setSsrHistoryOpen] = useState<Set<number>>(new Set())

  const total = parseInt(totalSeats, 10) || 0
  const allocated = cabinRows.reduce((s, c) => s + (Number(c.seats) || 0), 0)
  const typeOptions = useMemo(() => [...(models.data ?? [])].sort((a, b) => a.description.localeCompare(b.description)), [models.data])
  const model = (models.data ?? []).find((m) => m.code === code)

  // Latest "Created dd/mm/yyyy by X" of a list.
  const createdNote = (items: { created?: string | null; by?: string | null }[]) => {
    const latest = items.reduce<{ created?: string | null; by?: string | null } | null>((a, c) => (!a || (c.created ?? '') >= (a.created ?? '') ? c : a), null)
    if (!latest?.created) return null
    return (
      <div className="cabin-created" style={{ display: 'flex' }}>
        <i className="fas fa-circle-plus" />
        Created <b>{fmtDate(latest.created)}</b> by <span className="by">{latest.by}</span>
      </div>
    )
  }

  // ----- cabin handlers -----
  const saveCabin = (id: number | 'new') => {
    const seats = parseInt(cabinDraft.seats, 10)
    if (!cabinDraft.cabinCode) return notify('Please select a cabin')
    if (cabinDraft.seats === '' || Number.isNaN(seats) || seats < 1) return notify('Please enter a valid number of seats')
    if (cabinRows.some((c) => c.id !== id && c.cabinCode === cabinDraft.cabinCode)) return notify('This cabin is already defined for the aircraft')
    const others = cabinRows.filter((c) => c.id !== id).reduce((s, c) => s + c.seats, 0)
    if (total && others + seats > total) return notify(`Total cabin seats (${others + seats}) cannot exceed the aircraft capacity (${total})`)
    if (id === 'new') setCabinRows((cs) => [...cs, { id: nextId(cs), cabinCode: cabinDraft.cabinCode, seats, created: todayIso(), by: 'Admin User' }])
    else setCabinRows((cs) => cs.map((c) => (c.id === id ? { ...c, cabinCode: cabinDraft.cabinCode, seats } : c)))
    setEditingCabin(null)
  }

  // ----- constraint handlers -----
  const saveRestriction = (id: number | 'new') => {
    const max = parseInt(restrictionDraft.max, 10)
    if (!restrictionDraft.pax) return notify('Please select a passenger type')
    if (restrictionDraft.max === '' || Number.isNaN(max) || max < 0) return notify('Please enter a valid maximum number')
    if (total && max > total) return notify(`Maximum (${max}) cannot exceed the aircraft capacity (${total})`)
    if (restrictions.some((r) => r.id !== id && r.cabinCode === restrictionDraft.cabinCode && r.pax === restrictionDraft.pax)) return notify('A restriction for this cabin and passenger type already exists')
    if (id === 'new') setRestrictions((rs) => [...rs, { id: nextId(rs), cabinCode: restrictionDraft.cabinCode, pax: restrictionDraft.pax, max, created: todayIso(), by: 'Admin User' }])
    else setRestrictions((rs) => rs.map((r) => (r.id === id ? { ...r, cabinCode: restrictionDraft.cabinCode, pax: restrictionDraft.pax, max } : r)))
    setEditingRestriction(null)
  }

  // ----- SSR handlers -----
  const closeSsrEditor = () => {
    setSsrEditing(null)
    setSsrDraft({ services: [], cabinCode: 'all', max: '', minutes: '' })
  }
  const openSsrEditor = (s?: AircraftSsrStock) => {
    setSsrEditing({ id: s ? s.id : null })
    setSsrDraft(s ? { services: [...s.services], cabinCode: s.cabinCode, max: String(s.max), minutes: String(s.minutes) } : { services: [], cabinCode: 'all', max: '', minutes: '' })
  }
  const saveSsr = () => {
    const max = parseInt(ssrDraft.max, 10)
    const minutes = parseInt(ssrDraft.minutes, 10)
    const services = ssrDraft.services
    if (!services.length) return notify('Please select at least one special service')
    if (Number.isNaN(max) || max < 1) return notify('Please enter a valid maximum quantity')
    if (Number.isNaN(minutes) || minutes < 0) return notify('Please enter the minutes before flight')
    const editingId = ssrEditing?.id ?? null
    const dup = services.find((c) => ssr.some((s) => s.id !== editingId && s.cabinCode === ssrDraft.cabinCode && s.services.includes(c)))
    if (dup) return notify(`${dup} is already configured for that cabin`)
    if (editingId !== null) {
      setSsr((list) =>
        list.map((s) =>
          s.id === editingId
            ? { ...s, services, cabinCode: ssrDraft.cabinCode, max, minutes, history: [...s.history, { at: stamp(), by: 'Admin User', text: `Updated: max quantity ${max}, available until ${minutes} min before flight` }] }
            : s,
        ),
      )
    } else {
      setSsr((list) => [...list, { id: nextId(list), services, cabinCode: ssrDraft.cabinCode, max, minutes, history: [{ at: stamp(), by: 'Admin User', text: `Created with max quantity ${max}, available until ${minutes} min before flight` }] }])
    }
    closeSsrEditor()
  }

  // ----- status schedule -----
  const addSchedule = () => {
    if (!schedStatus) return notify('Please select the scheduled aircraft status')
    if (!schedStart) return notify('Please enter the schedule start (GMT)')
    const start = schedStart.replace('T', ' ')
    if (toMs(start) <= Date.now()) return notify('The schedule start must be in the future')
    if (sched.some((s) => s.start === start)) return notify('A status change is already scheduled for that time')
    setSched((s) => [...s, { id: nextId(s), status: schedStatus, start }])
    setSchedStatus('')
    setSchedStart('')
  }

  // ----- submit -----
  const submit = () => {
    if (!code || !model) return notify('Please select an aircraft type')
    if (!registration.trim()) return notify('Please enter registration number')
    if (!airline.trim()) return notify('Please enter airline code')
    if (!status) return notify('Please select aircraft status')
    if (!totalSeats) return notify('Please enter total seats')
    if (!cabinRows.length) return notify('Please add at least one cabin')
    if (editingCabin !== null) return notify('Please save or cancel the open cabin first')
    if (allocated > total) return notify(`Cabin seats (${allocated}) exceed the aircraft capacity (${totalSeats})`)
    if (editingRestriction !== null) return notify('Please save or cancel the open passenger type constraint first')
    if (ssrEditing !== null) return notify('Please save or cancel the open SSR stock entry first')

    const input: AircraftConfigInput = {
      aircraftCode: code,
      registration: registration.trim().toUpperCase(),
      airline: airline.trim().toUpperCase(),
      status: status === 'available' ? 'active' : 'inactive',
      operationalStatus: status,
      totalSeats: total,
      jumpSeats: parseInt(jumpSeats, 10) || 0,
      cabins: cabinRows.map((c) => ({ cabinCode: c.cabinCode, seats: c.seats, created: c.created, by: c.by })),
      modifiableByExternal: external,
      totalAllowedWeightKg: num(totalAllowed),
      maxWeightKg: num(maxWeight),
      alertThresholdPct: num(alert),
      restrictions: restrictions.map((r) => ({ ...r })),
      ssrStock: ssr,
      ssrReplace,
      statusSchedule: sched,
      statusProcessed: processed,
    }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: () => {
          toast.success(editing ? 'Aircraft updated successfully!' : 'New aircraft added successfully!')
          onSaved()
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          const first = fe ? Object.values(fe)[0] : undefined
          if (fe?.registration && /already/i.test(fe.registration)) notify('This registration number already exists')
          else notify(first ?? err.message)
        },
      },
    )
  }

  const locked = editing // type, registration and airline identify the tail, so they can't change once created.

  return (
    <div className="split-form-container">
      <div className="form-header">
        <div>
          <h2 className="form-title">{editing ? 'Edit Aircraft' : 'Add New Aircraft'}</h2>
          <p className="form-subtitle">{editing ? `Edit ${row.aircraftType} configuration` : 'Configure a new aircraft type with weight specifications.'}</p>
        </div>
        <button type="button" className="close-form-btn" onClick={onClose} aria-label="Close form"><i className="fas fa-times" /></button>
      </div>
      <div className="form-content">
        {/* Aircraft Type & Code */}
        <div className="form-section">
          <h3 className="section-title">Aircraft Type &amp; Code</h3>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label required">
                Select the type of aircraft
                <span className="info-icon-container">
                  <i className="fas fa-info-circle info-icon" />
                  <span className="info-tooltip">This tool ensures the aircraft type cannot be changed once used on an upcoming flight schedule.</span>
                </span>
              </label>
              <select className="form-select" value={model ? code : ''} onChange={(e) => setCode(e.target.value)} disabled={locked}>
                <option value="">Select aircraft type</option>
                {typeOptions.map((m) => <option key={m.code} value={m.code}>{m.description}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label required">Aircraft Code</label>
              <input type="text" className="form-input" placeholder="e.g. 738, 388" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} disabled={locked} maxLength={3} />
            </div>
          </div>
        </div>

        {/* Information */}
        <div className="form-section">
          <h3 className="section-title">Information</h3>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label required">Aircraft Registration Number</label>
              <input type="text" className="form-input" placeholder="e.g. N123AB" value={registration} onChange={(e) => setRegistration(e.target.value.toUpperCase())} disabled={locked} />
            </div>
            <div className="form-group">
              <label className="form-label required">Airline</label>
              <input type="text" className="form-input" placeholder="Enter Airline Code" value={airline} onChange={(e) => setAirline(e.target.value.toUpperCase())} disabled={locked} maxLength={2} />
            </div>
          </div>
          <div className="form-group">
            <div className="checkbox-group">
              <input type="checkbox" id="modifiableByExternal" className="form-checkbox" checked={external} onChange={(e) => setExternal(e.target.checked)} />
              <label htmlFor="modifiableByExternal" className="checkbox-label">Modifiable by External System</label>
            </div>
          </div>
        </div>

        {/* Status & Capacity */}
        <div className="form-section">
          <h3 className="section-title">Status &amp; Capacity</h3>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label required">Aircraft Status</label>
              <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value as AircraftOpsStatus | '')}>
                <option value="">Select status</option>
                {OPS_STATUSES.map((s) => <option key={s} value={s}>{OPS_STATUS_LABELS[s]}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label required">Total Seats</label>
              <input type="number" className="form-input" placeholder="e.g. 180" value={totalSeats} onChange={(e) => setTotalSeats(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Jump Seats</label>
              <input type="number" className="form-input" placeholder="e.g. 20" value={jumpSeats} onChange={(e) => setJumpSeats(e.target.value)} />
            </div>
          </div>

          <div className="sched-card">
            <div className="sched-head"><i className="fas fa-calendar-check" /> Aircraft Status Schedule</div>
            <div className="sched-form">
              <div className="ssr-field">
                <label>Aircraft status</label>
                <select className="form-select" value={schedStatus} onChange={(e) => setSchedStatus(e.target.value as AircraftOpsStatus | '')}>
                  <option value="" disabled>Select status</option>
                  {OPS_STATUSES.map((s) => <option key={s} value={s}>{OPS_STATUS_LABELS[s]}</option>)}
                </select>
              </div>
              <div className="ssr-field">
                <label>Schedule Start (GMT)</label>
                <GmtDateTimePicker value={schedStart} onChange={setSchedStart} onError={notify} />
              </div>
              <button type="button" className="ssr-add-btn" onClick={addSchedule}><i className="fas fa-plus" />Add Schedule</button>
            </div>
            <div className="sched-table-wrap">
              <table className="sched-table">
                <thead><tr><th>Aircraft status</th><th>Schedule Start (GMT)</th><th className="c">Actions</th></tr></thead>
                <tbody>
                  {sched.length === 0 ? (
                    <tr><td colSpan={3} className="sched-empty">No status changes scheduled.</td></tr>
                  ) : (
                    [...sched].sort((a, b) => toMs(a.start) - toMs(b.start)).map((s) => (
                      <tr key={s.id}>
                        <td><span className={`sched-badge ${s.status}`}>{OPS_STATUS_LABELS[s.status]}</span></td>
                        <td>{s.start}</td>
                        <td className="c">
                          <button type="button" className="restriction-edit-btn danger" title="Remove schedule" onClick={() => setSched((x) => x.filter((y) => y.id !== s.id))}><i className="fas fa-trash" /></button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="sched-head sub"><i className="fas fa-clock-rotate-left" /> Recently Processed <span className="sched-count">{processed.length}</span></div>
            <div className="sched-table-wrap">
              <table className="sched-table">
                <thead><tr><th>Aircraft status</th><th>Schedule Start (GMT)</th><th>Processed Date (GMT)</th></tr></thead>
                <tbody>
                  {processed.length === 0 ? (
                    <tr><td colSpan={3} className="sched-empty">Nothing processed yet.</td></tr>
                  ) : (
                    processed.map((p, i) => (
                      <tr key={i}>
                        <td><span className={`sched-badge ${p.status}`}>{OPS_STATUS_LABELS[p.status]}</span></td>
                        <td>{p.start}</td>
                        <td>{p.processed}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Weight Limits & Alerts */}
        <div className="form-section">
          <h3 className="section-title">Weight Limits &amp; Alerts</h3>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Total Allowed Weight</label>
              <input type="number" className="form-input" placeholder="0" value={totalAllowed} onChange={(e) => setTotalAllowed(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label field-with-info">
                <span className="form-label-wrapper">
                  Max Weight<i className="fas fa-info-circle info-icon-inline" />
                  <span className="inline-info-tooltip">Maximum weight including the weight of passengers whose coupons are issued or in option, their baggage allowance, excess baggage and ancillaries</span>
                </span>
              </label>
              <input type="number" className="form-input" placeholder="0" value={maxWeight} onChange={(e) => setMaxWeight(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label field-with-info">
                <span className="form-label-wrapper">
                  Alert Threshold (%)<i className="fas fa-info-circle info-icon-inline" />
                  <span className="inline-info-tooltip">Percentage of the total weight that triggers the alert (e.g. enter 80 for 80%)</span>
                </span>
              </label>
              <div style={{ position: 'relative' }}>
                <input type="number" className="form-input" placeholder="e.g. 80" min={0} max={100} style={{ paddingRight: 36 }} value={alert} onChange={(e) => setAlert(e.target.value)} />
                <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: '#6b7280', fontSize: 14, fontWeight: 500, pointerEvents: 'none' }}>%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Number of Seats Per Cabin */}
        <div className="form-section cabin-section">
          <h3 className="section-title"><i className="fas fa-chair" /> Number of Seats Per Cabin</h3>
          <p className="restriction-hint">Split the aircraft capacity between its cabins. The total cannot exceed the aircraft seats.</p>
          <div className="restriction-list">
            {!cabinRows.length && editingCabin !== 'new' && <div className="restriction-empty">No cabins defined for this aircraft.</div>}
            {[...cabinRows.map((c) => ({ ...c, isNew: false })), ...(editingCabin === 'new' ? [{ id: -1, cabinCode: '', seats: 0, isNew: true }] : [])].map((c) => {
              const id: number | 'new' = c.isNew ? 'new' : c.id
              const isEditing = editingCabin === id
              return (
                <div className={`restriction-card${isEditing ? ' editing' : ''}`} key={String(id)}>
                  {!c.isNew && (
                    <div className="cabin-summary">
                      <span className="restriction-tag"><span className="dot" />{cabinName(c.cabinCode)}</span>
                      <span className="restriction-count"><small>Seats</small> {c.seats}</span>
                      <button type="button" className="restriction-edit-btn" title="Edit" onClick={() => { setEditingCabin(id); setCabinDraft({ cabinCode: c.cabinCode, seats: String(c.seats) }) }}><i className="fas fa-pen" /></button>
                    </div>
                  )}
                  {isEditing && (
                    <div className="cabin-editor">
                      <select className="form-select c-cabin" value={cabinDraft.cabinCode} onChange={(e) => setCabinDraft((d) => ({ ...d, cabinCode: e.target.value }))}>
                        <option value="" disabled>Cabin</option>
                        {activeCabins.map((cab) => <option key={cab.code} value={cab.code}>{cab.name}</option>)}
                      </select>
                      <input type="number" min={1} className="form-input c-seats" placeholder="Number of seats" value={cabinDraft.seats} onChange={(e) => setCabinDraft((d) => ({ ...d, seats: e.target.value }))} />
                      <div className="restriction-actions">
                        <button type="button" className="r-save" onClick={() => saveCabin(id)}><i className="fas fa-floppy-disk" />Save</button>
                        {!c.isNew && <button type="button" className="r-del" onClick={() => { setCabinRows((cs) => cs.filter((x) => x.id !== c.id)); setEditingCabin(null) }}><i className="fas fa-trash" />Delete</button>}
                        <button type="button" className="r-cancel" onClick={() => setEditingCabin(null)}><i className="fas fa-xmark" />Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="cabin-footer-row">
            <button type="button" className="add-cabin-btn" onClick={() => { setEditingCabin('new'); setCabinDraft({ cabinCode: '', seats: '' }) }}><i className="fas fa-plus" />Add Cabin</button>
            {createdNote(cabinRows)}
          </div>
          {allocated > total && (
            <div className="seat-allocation over" style={{ display: 'flex' }}>
              <i className="fas fa-exclamation-circle" /> Allocated {allocated} of {total} seats. Exceeds aircraft capacity by {allocated - total}.
            </div>
          )}
        </div>

        {/* Passenger Type Constraints */}
        <div className="form-section restriction-section" id="restrictionSection">
          <h3 className="section-title"><i className="fas fa-hand" /> Passenger Type Constraints for this Aircraft</h3>
          <div className="restriction-list">
            {!restrictions.length && editingRestriction !== 'new' && <div className="restriction-empty">No passenger type constraints defined for this aircraft.</div>}
            {[...restrictions.map((r) => ({ ...r, isNew: false })), ...(editingRestriction === 'new' ? [{ id: -1, cabinCode: defaultCabin, pax: '', max: 0, isNew: true }] : [])].map((r) => {
              const id: number | 'new' = r.isNew ? 'new' : r.id
              const isEditing = editingRestriction === id
              return (
                <div className={`restriction-card${isEditing ? ' editing' : ''}`} key={String(id)}>
                  {!r.isNew && (
                    <div className="restriction-summary">
                      <span className="restriction-tag"><span className="dot" />{cabinName(r.cabinCode)}</span>
                      <span className="restriction-tag pax"><span className="dot" />{PAX_LABELS[r.pax] ?? r.pax}</span>
                      <span className="restriction-count"><small>Max</small> {r.max}</span>
                      <button type="button" className="restriction-edit-btn" title="Edit" onClick={() => { setEditingRestriction(id); setRestrictionDraft({ cabinCode: r.cabinCode, pax: r.pax, max: String(r.max) }) }}><i className="fas fa-pen" /></button>
                    </div>
                  )}
                  {isEditing && (
                    <div className="restriction-editor">
                      <select className="form-select r-cabin" value={restrictionDraft.cabinCode} onChange={(e) => setRestrictionDraft((d) => ({ ...d, cabinCode: e.target.value }))}>
                        {activeCabins.map((cab) => <option key={cab.code} value={cab.code}>{cab.name}</option>)}
                      </select>
                      <select className="form-select r-pax" value={restrictionDraft.pax} onChange={(e) => setRestrictionDraft((d) => ({ ...d, pax: e.target.value }))}>
                        <option value="" disabled>Passenger type</option>
                        <option disabled>-----------------</option>
                        {Object.entries(PAX_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <input type="number" min={0} className="form-input r-max" placeholder="Max" value={restrictionDraft.max} onChange={(e) => setRestrictionDraft((d) => ({ ...d, max: e.target.value }))} />
                      <div className="restriction-actions">
                        <button type="button" className="r-save" onClick={() => saveRestriction(id)}><i className="fas fa-floppy-disk" />Save</button>
                        {!r.isNew && <button type="button" className="r-del" onClick={() => { setRestrictions((rs) => rs.filter((x) => x.id !== r.id)); setEditingRestriction(null) }}><i className="fas fa-trash" />Delete</button>}
                        <button type="button" className="r-cancel" onClick={() => setEditingRestriction(null)}><i className="fas fa-xmark" />Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="cabin-footer-row">
            <button type="button" className="add-cabin-btn" onClick={() => { setEditingRestriction('new'); setRestrictionDraft({ cabinCode: defaultCabin, pax: '', max: '' }) }}><i className="fas fa-plus" />Add a restriction</button>
            {createdNote(restrictions)}
          </div>
        </div>

        {/* SSR Stock Management */}
        <div className="form-section ssr-section" id="ssrSection">
          <h3 className="section-title"><i className="fas fa-wheelchair-move" /> SSR Stock Management for this Aircraft</h3>
          <div className="restriction-list">
            {ssr.length === 0 && <div className="restriction-empty">No SSR stock configured for this aircraft.</div>}
            {ssr.map((s) => (
              <div className="restriction-card" key={s.id}>
                <div className="ssr-summary">
                  <div className="ssr-codes">{s.services.map((c) => <span key={c} className="ssr-code-chip" title={ssrTitle(c, ssrCodes.data, ssrGroups.data?.items)}>{c}</span>)}</div>
                  <span className="restriction-tag"><span className="dot" />{cabinName(s.cabinCode)}</span>
                  <span className="restriction-count"><small>Max</small> {s.max}</span>
                  <span className="restriction-count"><small>Until</small> {s.minutes} <small>mins</small></span>
                  <button type="button" className="restriction-edit-btn" title="Edit" onClick={() => openSsrEditor(s)}><i className="fas fa-pen" /></button>
                  <button
                    type="button"
                    className="restriction-edit-btn"
                    title="History"
                    onClick={() => setSsrHistoryOpen((o) => { const n = new Set(o); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n })}
                  >
                    <i className="fas fa-eye" />
                  </button>
                </div>
                {ssrHistoryOpen.has(s.id) && (
                  <ul className="ssr-hist">
                    {[...s.history].reverse().map((h, i) => <li key={i}><i className="fas fa-circle" /><b>{h.at}</b> by {h.by} &middot; {h.text}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {ssrEditing && (
            <div className="restriction-card editing">
              <div className="ssr-editor">
                <div className="ssr-field">
                  <label>Special service(s)</label>
                  <SsrMultiSelect
                    value={ssrDraft.services}
                    onChange={(services) => setSsrDraft((d) => ({ ...d, services }))}
                    codes={ssrCodes.data ?? []}
                    groups={ssrGroups.data?.items ?? []}
                  />
                </div>
                <div className="ssr-field">
                  <label>Cabin</label>
                  <select className="form-select" value={ssrDraft.cabinCode} onChange={(e) => setSsrDraft((d) => ({ ...d, cabinCode: e.target.value }))}>
                    <option value="all">All cabins</option>
                    {activeCabins.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </select>
                </div>
                <div className="ssr-field">
                  <label>Max quantity</label>
                  <input type="number" min={1} className="form-input" placeholder="0" value={ssrDraft.max} onChange={(e) => setSsrDraft((d) => ({ ...d, max: e.target.value }))} />
                </div>
                <div className="ssr-field">
                  <label title="Minutes before the flight until which this service can be sold">Available until (mins)</label>
                  <input type="number" min={0} className="form-input" placeholder="e.g. 120" value={ssrDraft.minutes} onChange={(e) => setSsrDraft((d) => ({ ...d, minutes: e.target.value }))} />
                </div>
                <div className="restriction-actions">
                  <button type="button" className="r-save" onClick={saveSsr}><i className="fas fa-floppy-disk" />Save</button>
                  <button
                    type="button"
                    className="r-del"
                    onClick={() => {
                      // A new (unsaved) entry has nothing stored yet, so Delete simply discards it.
                      if (ssrEditing.id !== null) {
                        const id = ssrEditing.id
                        setSsr((l) => l.filter((s) => s.id !== id))
                      }
                      closeSsrEditor()
                    }}
                  >
                    <i className="fas fa-trash" />Delete
                  </button>
                  <button type="button" className="r-cancel" onClick={closeSsrEditor}><i className="fas fa-xmark" />Cancel</button>
                </div>
              </div>
            </div>
          )}
          <div className="cabin-footer-row">
            <button type="button" className="add-cabin-btn" onClick={() => openSsrEditor()}><i className="fas fa-plus" />Add SSR stock</button>
            {(() => {
              const latest = ssr.reduce<AircraftSsrStock | null>((a, s) => (!a || (s.history[0]?.at ?? '') >= (a.history[0]?.at ?? '') ? s : a), null)
              const h = latest?.history[0]
              return h ? (
                <div className="cabin-created" style={{ display: 'flex' }}>
                  <i className="fas fa-circle-plus" />
                  Created <b>{fmtDate(h.at.slice(0, 10))}</b> by <span className="by">{h.by}</span>
                </div>
              ) : null
            })()}
          </div>
          <label className="ssr-replace">
            <input type="checkbox" checked={ssrReplace} onChange={(e) => setSsrReplace(e.target.checked)} />
            <span>Replace actual configuration for all related flights</span>
          </label>
        </div>

        <div className="form-actions">
          <button type="button" className="btn-cancel" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="button" className="btn-save" onClick={submit} disabled={save.isPending}>Save</button>
        </div>
      </div>
    </div>
  )
}

function ssrTitle(code: string, codes?: { code: string; description: string }[], groups?: { name: string; description: string; codes: string[] }[]): string {
  const g = groups?.find((x) => x.name === code)
  if (g) return `(${g.codes.join(',')}) - ${g.description}`
  return codes?.find((c) => c.code === code)?.description ?? ''
}

/** The prototype's multi-select of special services: SSR groups first, then individual codes, with search, Clear and Done. */
function SsrMultiSelect({
  value,
  onChange,
  codes,
  groups,
}: {
  value: string[]
  onChange: (v: string[]) => void
  codes: { code: string; description: string }[]
  groups: { name: string; description: string; codes: string[] }[]
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const wrap = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onDoc = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [])
  useEffect(() => {
    if (open) {
      setQ('')
      search.current?.focus()
    }
  }, [open])

  const needle = q.trim().toLowerCase()
  const groupItems = groups.map((g) => ({ key: g.name, text: `(${g.codes.join(',')}) - ${g.description}` })).filter((x) => !needle || `${x.key} ${x.text}`.toLowerCase().includes(needle))
  const codeItems = codes.map((c) => ({ key: c.code, text: c.description })).filter((x) => !needle || `${x.key} ${x.text}`.toLowerCase().includes(needle))
  const toggle = (k: string, on: boolean) => onChange(on ? [...value, k] : value.filter((x) => x !== k))
  const row = (x: { key: string; text: string }) => (
    <label className="ms-opt" key={x.key}>
      <input type="checkbox" checked={value.includes(x.key)} onChange={(e) => toggle(x.key, e.target.checked)} />
      <span><b>{x.key}</b> {x.text}</span>
    </label>
  )
  const label = !value.length ? 'Select service(s)' : value.length <= 3 ? value.join(', ') : `${value.slice(0, 3).join(', ')} +${value.length - 3}`
  return (
    <div className={`ms${open ? ' open' : ''}`} ref={wrap}>
      <button type="button" className={`form-select ms-trigger${value.length ? '' : ' placeholder'}`} onClick={() => setOpen((o) => !o)}>{label}</button>
      <div className="ms-panel">
        <input ref={search} type="text" className="ms-search" placeholder="Search SSR code or name..." autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="ms-list">
          {groupItems.length > 0 && <div className="ms-head">SSR Group</div>}
          {groupItems.map(row)}
          {codeItems.map(row)}
          {!groupItems.length && !codeItems.length && <div className="ms-none">No matching service</div>}
        </div>
        <div className="ms-foot">
          <button type="button" onClick={() => onChange([])}>Clear</button>
          <button type="button" className="primary" onClick={() => setOpen(false)}>Done</button>
        </div>
      </div>
    </div>
  )
}
