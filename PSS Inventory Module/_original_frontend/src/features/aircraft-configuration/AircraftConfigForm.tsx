import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { cabinsApi, referenceApi } from '@/api/endpoints'
import type { AircraftConfig, AircraftConfigInput, ActiveStatus } from '@/api/types'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SidePanel } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { configHooks } from './hooks'

interface Props {
  row?: AircraftConfig
  onClose: () => void
}

interface CabinRow {
  key: number
  cabinCode: string
  seats: string
}

let rowKey = 1
const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s))

export function AircraftConfigForm({ row, onClose }: Props) {
  const editing = !!row
  const [v, setV] = useState({
    aircraftCode: row?.aircraftCode ?? '',
    registration: row?.registration ?? '',
    airline: row?.airline ?? 'BS',
    status: (row?.status ?? 'active') as ActiveStatus,
    totalSeats: row ? String(row.totalSeats) : '',
    jumpSeats: row ? String(row.jumpSeats) : '0',
    modifiableByExternal: row?.modifiableByExternal ?? false,
    totalAllowedWeightKg: row?.totalAllowedWeightKg?.toString() ?? '',
    maxWeightKg: row?.maxWeightKg?.toString() ?? '',
    alertThresholdPct: row?.alertThresholdPct?.toString() ?? '',
  })
  const [cabins, setCabins] = useState<CabinRow[]>(() => (row?.cabins ?? []).map((c) => ({ key: rowKey++, cabinCode: c.cabinCode, seats: String(c.seats) })))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = configHooks.useSave()
  const toast = useToast()

  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })
  const cabinList = useQuery({ queryKey: ['aircraft-cabins', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => cabinsApi.list({ status: 'active', pageSize: 1000 }) })
  const modelOptions = useMemo(() => (models.data ?? []).map((m) => ({ value: m.code, label: m.code, hint: m.description })), [models.data])

  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }
  const setCabin = (key: number, patch: Partial<CabinRow>) => {
    setCabins((cs) => cs.map((c) => (c.key === key ? { ...c, ...patch } : c)))
    setErrors((e) => ({ ...e, cabins: '' }))
  }

  const cabinSum = cabins.reduce((s, c) => s + (Number(c.seats) || 0), 0)
  const total = Number(v.totalSeats) || 0
  const sumState = !cabins.length ? null : cabinSum === total ? 'ok' : 'mismatch'

  const submit = () => {
    const local: Record<string, string> = {}
    if (!v.aircraftCode) local.aircraftCode = 'Select an aircraft type'
    if (!v.registration.trim()) local.registration = 'Registration is required'
    if (!v.airline.trim()) local.airline = 'Airline is required'
    if (v.totalSeats === '') local.totalSeats = 'Total seats is required'
    if (Object.keys(local).length) return setErrors(local)

    const input: AircraftConfigInput = {
      aircraftCode: v.aircraftCode,
      registration: v.registration,
      airline: v.airline,
      status: v.status,
      totalSeats: Number(v.totalSeats),
      jumpSeats: Number(v.jumpSeats || 0),
      cabins: cabins.map((c) => ({ cabinCode: c.cabinCode, seats: Number(c.seats) })),
      modifiableByExternal: v.modifiableByExternal,
      totalAllowedWeightKg: numOrNull(v.totalAllowedWeightKg),
      maxWeightKg: numOrNull(v.maxWeightKg),
      alertThresholdPct: numOrNull(v.alertThresholdPct),
    }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: (saved) => {
          toast.success(`${saved.registration} ${editing ? 'updated' : 'added'}`)
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) setErrors(fe)
          else toast.error(err.message)
        },
      },
    )
  }

  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cls = (k: string) => `input-app${errors[k] ? ' is-invalid' : ''}`
  const usedCabins = cabins.map((c) => c.cabinCode)

  return (
    <SidePanel
      title={editing ? `Edit ${row.registration}` : 'Add Aircraft'}
      subtitle={editing ? row.aircraftType : 'Register a tail number and its cabin layout'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>
            {save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save
          </button>
        </>
      }
    >
      <h3 className="form-section-title">Aircraft</h3>
      <div className="field">
        <label htmlFor="ac-type">Aircraft type *</label>
        <SearchableSelect id="ac-type" options={modelOptions} value={v.aircraftCode} onChange={(x) => set('aircraftCode', x)} placeholder="Search by IATA code or model" invalid={!!errors.aircraftCode} disabled={editing} />
        {err('aircraftCode')}
      </div>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="ac-reg">Registration *</label>
          <input id="ac-reg" className={cls('registration')} placeholder="e.g. S2-AJA" value={v.registration} onChange={(e) => set('registration', e.target.value.toUpperCase())} disabled={editing} />
          {err('registration')}
        </div>
        <div className="field">
          <label htmlFor="ac-airline">Airline *</label>
          <input id="ac-airline" className={cls('airline')} maxLength={2} placeholder="e.g. BS" value={v.airline} onChange={(e) => set('airline', e.target.value.toUpperCase())} disabled={editing} />
          {err('airline')}
        </div>
      </div>
      {editing && <p className="field-hint mt-0 mb-3"><i className="fa-solid fa-lock me-1" />Type, registration and airline can't change once an aircraft is created.</p>}
      <label className="check-row">
        <input type="checkbox" checked={v.modifiableByExternal} onChange={(e) => set('modifiableByExternal', e.target.checked)} />
        <span>
          Modifiable by external system
          <small>Allow external systems to modify this aircraft's data</small>
        </span>
      </label>

      <h3 className="form-section-title">Status &amp; Capacity</h3>
      <div className="field-grid three">
        <div className="field">
          <label htmlFor="ac-status">Status *</label>
          <select id="ac-status" className="input-app" value={v.status} onChange={(e) => set('status', e.target.value as ActiveStatus)}>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="ac-total">Total seats *</label>
          <input id="ac-total" type="number" min="1" className={cls('totalSeats')} value={v.totalSeats} onChange={(e) => set('totalSeats', e.target.value)} />
          {err('totalSeats')}
        </div>
        <div className="field">
          <label htmlFor="ac-jump">Jump seats</label>
          <input id="ac-jump" type="number" min="0" className={cls('jumpSeats')} value={v.jumpSeats} onChange={(e) => set('jumpSeats', e.target.value)} />
          {err('jumpSeats')}
        </div>
      </div>

      <h3 className="form-section-title">
        Seats per Cabin
        {sumState && (
          <span className={`sum-chip ${sumState}`}>
            <i className={`fa-solid ${sumState === 'ok' ? 'fa-circle-check' : 'fa-triangle-exclamation'}`} /> {cabinSum} / {total || '—'} seats
          </span>
        )}
      </h3>
      {cabins.length === 0 && <p className="field-hint mt-0">No cabin breakdown yet. It's optional, but if you add one it must match the total seats.</p>}
      {cabins.map((c, idx) => (
        <div className="cabin-row" key={c.key}>
          <div className="field">
            <label htmlFor={`cab-${c.key}`} className="visually-hidden">Cabin</label>
            <select id={`cab-${c.key}`} className={cls(`cabins.${idx}.cabinCode`)} value={c.cabinCode} onChange={(e) => setCabin(c.key, { cabinCode: e.target.value })}>
              <option value="">Select cabin</option>
              {(cabinList.data?.items ?? []).map((cab) => (
                <option key={cab.code} value={cab.code} disabled={usedCabins.includes(cab.code) && cab.code !== c.cabinCode}>
                  {cab.code} - {cab.name}
                </option>
              ))}
            </select>
            {err(`cabins.${idx}.cabinCode`)}
          </div>
          <div className="field">
            <label htmlFor={`seats-${c.key}`} className="visually-hidden">Seats</label>
            <div className="input-unit">
              <input id={`seats-${c.key}`} type="number" min="1" className={cls(`cabins.${idx}.seats`)} placeholder="Seats" value={c.seats} onChange={(e) => setCabin(c.key, { seats: e.target.value })} />
              <span>seats</span>
            </div>
            {err(`cabins.${idx}.seats`)}
          </div>
          <button type="button" className="action-btn action-btn-delete" title="Remove cabin" onClick={() => setCabins((cs) => cs.filter((x) => x.key !== c.key))}>
            <i className="fa-solid fa-trash" />
          </button>
        </div>
      ))}
      {err('cabins')}
      <button
        type="button"
        className="btn-app btn-app-outline btn-sm-app mb-3"
        onClick={() => setCabins((cs) => [...cs, { key: rowKey++, cabinCode: '', seats: '' }])}
        disabled={cabins.length >= (cabinList.data?.items.length ?? 0)}
      >
        <i className="fa-solid fa-plus" /> Add cabin
      </button>

      <h3 className="form-section-title">Weight Limits &amp; Alerts <small>optional</small></h3>
      <div className="field-grid three">
        <div className="field">
          <label htmlFor="ac-tw">Total allowed</label>
          <div className="input-unit"><input id="ac-tw" type="number" min="0" className={cls('totalAllowedWeightKg')} value={v.totalAllowedWeightKg} onChange={(e) => set('totalAllowedWeightKg', e.target.value)} /><span>kg</span></div>
          {err('totalAllowedWeightKg')}
        </div>
        <div className="field">
          <label htmlFor="ac-mw" title="Maximum weight including passengers with issued or optioned coupons, their baggage allowance, excess baggage and ancillaries">
            Max weight <i className="fa-solid fa-circle-info text-muted" />
          </label>
          <div className="input-unit"><input id="ac-mw" type="number" min="0" className={cls('maxWeightKg')} value={v.maxWeightKg} onChange={(e) => set('maxWeightKg', e.target.value)} /><span>kg</span></div>
          {err('maxWeightKg')}
        </div>
        <div className="field">
          <label htmlFor="ac-at" title="Percentage of the total weight that triggers the alert">
            Alert threshold <i className="fa-solid fa-circle-info text-muted" />
          </label>
          <div className="input-unit"><input id="ac-at" type="number" min="1" max="100" className={cls('alertThresholdPct')} value={v.alertThresholdPct} onChange={(e) => set('alertThresholdPct', e.target.value)} /><span>%</span></div>
          {err('alertThresholdPct')}
        </div>
      </div>
    </SidePanel>
  )
}
