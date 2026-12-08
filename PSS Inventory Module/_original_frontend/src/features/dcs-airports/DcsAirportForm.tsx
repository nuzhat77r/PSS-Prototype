import { useMemo, useState, type ReactNode } from 'react'
import type { BagTagMode, ConnectionKind, DcsAirport, DcsAirportInput, ExternalDcs } from '@/api/types'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SidePanel } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { CONNECTION_LABEL, DEFAULT_DCS, dcsHooks, EXTERNAL_DCS_LABEL } from './dcsMeta'

type Tab = 'general' | 'messaging' | 'checkin' | 'connections' | 'baggage' | 'apis'
const TABS: { key: Tab; label: string; fields: string[] }[] = [
  { key: 'general', label: 'General', fields: ['airportCode', 'externalDcs', 'status'] },
  { key: 'messaging', label: 'Messaging', fields: ['typeBAddress1', 'typeBAddress2', 'typeBAddressMan', 'email', 'pnlTimeLimitMin', 'adlTimeLimitMin', 'palTimeLimitMin', 'calTimeLimitMin', 'palTypeBAddress1', 'palTypeBAddress2', 'palTypeBAddressMan', 'palEmail'] },
  { key: 'checkin', label: 'Check-in & Boarding', fields: ['startCheckinMin', 'endCheckinMin', 'startBoardingMin', 'endBoardingMin', 'airportControlTimeMin', 'goShowLimitDays'] },
  { key: 'connections', label: 'Connections', fields: ['connectionTimes.'] },
  { key: 'baggage', label: 'Baggage', fields: ['bagTag'] },
  { key: 'apis', label: 'APIS', fields: ['apisEmail'] },
]

type NumKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends number ? K : never }[keyof DcsAirportInput]
type BoolKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends boolean ? K : never }[keyof DcsAirportInput]
type StrKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends string ? K : never }[keyof DcsAirportInput]

interface Props {
  row?: DcsAirport
  takenAirports: string[]
  onClose: () => void
}

export function DcsAirportForm({ row, takenAirports, onClose }: Props) {
  const [v, setV] = useState<DcsAirportInput>(() => {
    if (!row) return structuredClone(DEFAULT_DCS)
    const { id: _i, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = row
    return structuredClone(rest)
  })
  // Numbers as strings while editing so fields can be cleared.
  const [numText, setNumText] = useState<Record<string, string>>({})
  const [tab, setTab] = useState<Tab>('general')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = dcsHooks.useSave()
  const toast = useToast()
  const airports = useAirportOptions()
  const airportOptions = useMemo(() => airports.options.map((o) => ({ ...o, disabled: o.disabled || takenAirports.includes(o.value) })), [airports.options, takenAirports])

  const clearErr = (k: string) => setErrors((e) => ({ ...e, [k]: '' }))
  const setField = <K extends keyof DcsAirportInput>(k: K, val: DcsAirportInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    clearErr(k)
  }
  const tabHasError = (t: (typeof TABS)[number]) => Object.entries(errors).some(([k, m]) => m && t.fields.some((f) => (f.endsWith('.') ? k.startsWith(f) : k === f)))

  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cls = (k: string) => `input-app${errors[k] ? ' is-invalid' : ''}`

  const num = ({ k, label, unit = 'min', hint }: { k: NumKey; label: string; unit?: string; hint?: ReactNode }) => (
    <div className="field">
      <label htmlFor={`dcs-${k}`}>{label}</label>
      <div className="input-unit">
        <input
          id={`dcs-${k}`}
          type="number"
          min="0"
          className={cls(k)}
          value={numText[k] ?? String(v[k])}
          onChange={(e) => {
            setNumText((s) => ({ ...s, [k]: e.target.value }))
            setField(k, (e.target.value === '' ? NaN : Number(e.target.value)) as never)
          }}
        />
        <span>{unit}</span>
      </div>
      {errors[k] ? err(k) : hint && <div className="field-hint">{hint}</div>}
    </div>
  )
  const text = ({ k, label, placeholder, upper }: { k: StrKey; label: string; placeholder?: string; upper?: boolean }) => (
    <div className="field">
      <label htmlFor={`dcs-${k}`}>{label}</label>
      <input id={`dcs-${k}`} className={cls(k)} placeholder={placeholder} value={v[k]} maxLength={upper ? 7 : undefined} onChange={(e) => setField(k, (upper ? e.target.value.toUpperCase() : e.target.value) as never)} />
      {err(k)}
    </div>
  )
  const check = ({ k, label, hint }: { k: BoolKey; label: string; hint?: string }) => (
    <label className="check-row">
      <input type="checkbox" checked={v[k]} onChange={(e) => setField(k, e.target.checked as never)} />
      <span>{label}{hint && <small>{hint}</small>}</span>
    </label>
  )
  const setConn = (k: ConnectionKind, part: 'min' | 'max', val: string) => {
    setNumText((s) => ({ ...s, [`${k}.${part}`]: val }))
    setV((s) => ({ ...s, connectionTimes: { ...s.connectionTimes, [k]: { ...s.connectionTimes[k], [part]: val === '' ? NaN : Number(val) } } }))
    clearErr(`connectionTimes.${k}`)
  }

  const submit = () => {
    if (!v.airportCode) {
      setTab('general')
      return setErrors({ airportCode: 'Select an airport' })
    }
    save.mutate(
      { id: row?.id, input: v },
      {
        onSuccess: (saved) => {
          toast.success(`${saved.airportCode} DCS configuration ${row ? 'updated' : 'created'}`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (!fe) return toast.error(e.message)
          setErrors(fe)
          // Jump to the first tab that has a problem.
          const first = TABS.find((t) => Object.keys(fe).some((k) => t.fields.some((f) => (f.endsWith('.') ? k.startsWith(f) : k === f))))
          if (first) setTab(first.key)
        },
      },
    )
  }

  const ap = airports.byCode.get(v.airportCode)

  return (
    <SidePanel
      title={row ? `${row.airportCode} — DCS Configuration` : 'Add DCS Airport'}
      subtitle={ap ? `${ap.name}, ${ap.country}` : 'Departure control settings for one airport'}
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
      <div className="tl-tabs dcs-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`tl-tab${tab === t.key ? ' active' : ''}${tabHasError(t) ? ' has-error' : ''}`} onClick={() => setTab(t.key)}>
            {tabHasError(t) && <i className="fa-solid fa-circle-exclamation" />} {t.label}
          </button>
        ))}
      </div>

      <div className="dcs-tab-body">
        {tab === 'general' && (
          <>
            <div className="field">
              <label htmlFor="dcs-airportCode">Airport *</label>
              <SearchableSelect id="dcs-airportCode" options={airportOptions} value={v.airportCode} onChange={(x) => setField('airportCode', x)} disabled={!!row} invalid={!!errors.airportCode} placeholder="Search IATA code or city" />
              {errors.airportCode ? err('airportCode') : !row && <div className="field-hint">Airports that already have a DCS configuration are disabled.</div>}
            </div>
            <div className="field-grid">
              <div className="field">
                <label htmlFor="dcs-status">Status</label>
                <select id="dcs-status" className="input-app" value={v.status} onChange={(e) => setField('status', e.target.value as DcsAirportInput['status'])}>
                  <option value="active">Active</option>
                  <option value="inactive">Deactivated</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="dcs-ext">External DCS</label>
                <select id="dcs-ext" className={cls('externalDcs')} value={v.externalDcs} onChange={(e) => setField('externalDcs', e.target.value as ExternalDcs)}>
                  {Object.entries(EXTERNAL_DCS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
            </div>
            <div className="field-grid">
              {text({ k: "departureTerminal", label: "Departure terminal", placeholder: "e.g. T1" })}
              {text({ k: "arrivalTerminal", label: "Arrival terminal", placeholder: "e.g. T1" })}
            </div>
            {check({ k: "showInAgency", label: "Show in agency" })}
          </>
        )}

        {tab === 'messaging' && (
          <>
            <h3 className="form-section-title">Type B addressing</h3>
            <div className="field-grid three">
              {text({ k: "typeBAddress1", label: "Address 1 *", placeholder: "DACKKBS", upper: true })}
              {text({ k: "typeBAddress2", label: "Address 2", upper: true })}
              {text({ k: "typeBAddressMan", label: "Manual address", upper: true })}
            </div>
            {text({ k: "email", label: "Email", placeholder: "dcs.dac@us-bangla.com" })}
            <h3 className="form-section-title">PNL / ADL</h3>
            <div className="field-grid">
              {num({ k: "pnlTimeLimitMin", label: "PNL time limit", hint: "Minutes before departure the PNL is sent" })}
              {num({ k: "adlTimeLimitMin", label: "ADL time limit" })}
            </div>
            {check({ k: "multipleAdl", label: "Multiple ADL" })}
            {check({ k: "autoReloadPnl", label: "Auto reload PNL" })}
            {check({ k: "pnlCapitalLetters", label: "PNL in capital letters" })}
            {check({ k: "orderByClassOfService", label: "Order PNL/ADL by class of service", hint: "Instead of by prime RBD" })}
            {check({ k: "allowSpaceInNames", label: "Allow spaces in name and surname" })}
            {check({ k: "sendSsrDoc", label: "Send SSR DOCS in PNL/ADL/PRL" })}
            {check({ k: "priorityToMvt", label: "Priority to MVT message data" })}
            <h3 className="form-section-title">PAL / CAL</h3>
            <div className="field-grid">
              {num({ k: "palTimeLimitMin", label: "PAL time limit" })}
              {num({ k: "calTimeLimitMin", label: "CAL time limit" })}
            </div>
            <div className="field-grid three">
              {text({ k: "palTypeBAddress1", label: "PAL address 1", upper: true })}
              {text({ k: "palTypeBAddress2", label: "PAL address 2", upper: true })}
              {text({ k: "palTypeBAddressMan", label: "PAL manual address", upper: true })}
            </div>
            {text({ k: "palEmail", label: "PAL email" })}
          </>
        )}

        {tab === 'checkin' && (
          <>
            <p className="field-hint mt-0">All times are minutes before departure.</p>
            <div className="field-grid">
              {num({ k: "startCheckinMin", label: "Check-in opens" })}
              {num({ k: "endCheckinMin", label: "Check-in closes" })}
              {num({ k: "startBoardingMin", label: "Boarding starts" })}
              {num({ k: "endBoardingMin", label: "Boarding ends" })}
            </div>
            <Timeline v={v} />
            <div className="field-grid">
              {num({ k: "airportControlTimeMin", label: "Airport control time" })}
            </div>
            {check({ k: "classicBoarding", label: "Classic boarding" })}
            {check({ k: "barcodeReader", label: "Barcode reader" })}
            {check({ k: "realWeight", label: "Real weight", hint: "Weigh passengers/bags instead of standard weights" })}
            {check({ k: "allowGoShow", label: "Allow go-show" })}
            <div className="field-grid">
              {num({ k: "goShowLimitDays", label: "Go-show time limit", unit: "days" })}
            </div>
          </>
        )}

        {tab === 'connections' && (
          <>
            <p className="field-hint mt-0">Minimum and maximum connection time at this airport, in minutes.</p>
            <table className="tl-table conn-table">
              <thead>
                <tr><th>Connection</th><th>Minimum</th><th>Maximum</th></tr>
              </thead>
              <tbody>
                {(Object.keys(CONNECTION_LABEL) as ConnectionKind[]).map((k) => [
                  <tr key={k} className={errors[`connectionTimes.${k}`] ? 'has-error' : undefined}>
                    <td><strong>{CONNECTION_LABEL[k]}</strong></td>
                    {(['min', 'max'] as const).map((part) => (
                      <td key={part}>
                        <div className="input-unit">
                          <input type="number" min="0" aria-label={`${CONNECTION_LABEL[k]} ${part}`} className="input-app" value={numText[`${k}.${part}`] ?? String(v.connectionTimes[k][part])} onChange={(e) => setConn(k, part, e.target.value)} />
                          <span>min</span>
                        </div>
                      </td>
                    ))}
                  </tr>,
                  errors[`connectionTimes.${k}`] && <tr key={`${k}-e`} className="tl-err-row"><td colSpan={3}><i className="fa-solid fa-circle-exclamation" /> {errors[`connectionTimes.${k}`]}</td></tr>,
                ])}
              </tbody>
            </table>
          </>
        )}

        {tab === 'baggage' && (
          <>
            <div className="field" style={{ maxWidth: 260 }}>
              <label htmlFor="dcs-bag">Bag tag</label>
              <select id="dcs-bag" className={cls('bagTag')} value={v.bagTag} onChange={(e) => setField('bagTag', e.target.value as BagTagMode)}>
                <option value="automated">Automated</option>
                <option value="manual">Manual</option>
                <option value="mixed">Mixed</option>
              </select>
            </div>
            {check({ k: "groupCheckin", label: "Group check-in activated" })}
            <div className="ms-4">{check({ k: "samePnrOnly", label: "Only passengers from the same PNR" })}</div>
            {check({ k: "authorizeThroughCheckin", label: "Authorize through check-in" })}
            {check({ k: "specialBaggageCounter", label: "Special counter for baggage" })}
            {check({ k: "groupBaggagePooling", label: "Group baggage pooling" })}
            {check({ k: "excessBaggagePayment", label: "Excess baggage payment in DCS" })}
          </>
        )}

        {tab === 'apis' && (
          <>
            {text({ k: "apisContactName", label: "APIS contact name" })}
            <div className="field-grid">
              {text({ k: "apisPhone", label: "Phone", placeholder: "+880 …" })}
              {text({ k: "apisEmail", label: "Email" })}
            </div>
          </>
        )}
      </div>
    </SidePanel>
  )
}

/** Visual check of the check-in/boarding windows against departure. */
function Timeline({ v }: { v: DcsAirportInput }) {
  const max = Math.max(v.startCheckinMin || 0, 60)
  const pos = (m: number) => `${100 - (Math.min(Math.max(m || 0, 0), max) / max) * 100}%`
  const width = (a: number, b: number) => `${(Math.max((a || 0) - (b || 0), 0) / max) * 100}%`
  return (
    <div className="dcs-timeline" aria-hidden>
      <div className="dcs-tl-bar checkin" style={{ left: pos(v.startCheckinMin), width: width(v.startCheckinMin, v.endCheckinMin) }}>Check-in</div>
      <div className="dcs-tl-bar boarding" style={{ left: pos(v.startBoardingMin), width: width(v.startBoardingMin, v.endBoardingMin) }}>Boarding</div>
      <div className="dcs-tl-axis"><span>−{max} min</span><span>Departure</span></div>
    </div>
  )
}
