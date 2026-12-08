import { useMemo, useState, type ReactNode } from 'react'
import type { BagTagMode, ConnectionKind, DcsAirport, DcsAirportInput, ExternalDcs } from '@/api/types'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SidePanel } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { DEFAULT_DCS, dcsHooks, EXTERNAL_DCS_LABEL } from './dcsMeta'

type Tab = 'general' | 'messaging' | 'checkin' | 'connections' | 'baggage' | 'apis'
const SALES_KEYS = ['salesClosingBoMin', 'salesClosingExtranetMin', 'salesClosingWebMin', 'salesClosingGdsMin'] as const
const TABS: { key: Tab; label: string; fields: string[] }[] = [
  { key: 'general', label: 'General', fields: ['airportCode', 'externalDcs', 'status', 'departureTerminal', 'arrivalTerminal'] },
  { key: 'messaging', label: 'Messaging', fields: ['typeBAddress1', 'typeBAddress2', 'typeBAddressMan', 'email', 'pnlTimeLimitMin', 'adlTimeLimitMin', 'palTimeLimitMin', 'calTimeLimitMin', 'palTypeBAddress1', 'palTypeBAddress2', 'palTypeBAddressMan', 'palEmail'] },
  { key: 'checkin', label: 'Check-in & Boarding', fields: ['startCheckinMin', 'endCheckinMin', 'startBoardingMin', 'endBoardingMin', 'airportControlTimeMin', 'goShowLimitDays', ...SALES_KEYS] },
  { key: 'connections', label: 'Connections', fields: ['connectionTimes.'] },
  { key: 'baggage', label: 'Baggage', fields: ['bagTag'] },
  { key: 'apis', label: 'APIS', fields: ['apisEmail'] },
]

const CONN: { kind: ConnectionKind; label: string }[] = [
  { kind: 'domDom', label: 'Domestic to domestic' },
  { kind: 'intlDom', label: 'International to domestic' },
  { kind: 'domIntl', label: 'Domestic to international' },
  { kind: 'intlIntl', label: 'International to international' },
]

type NumKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends number ? K : never }[keyof DcsAirportInput]
type BoolKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends boolean ? K : never }[keyof DcsAirportInput]
type StrKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends string ? K : never }[keyof DcsAirportInput]

interface Props {
  row?: DcsAirport
  takenAirports: string[]
  onClose: () => void
}

/** Add / edit form beside the table. */
export function DcsAirportForm({ row, takenAirports, onClose }: Props) {
  const [v, setV] = useState<DcsAirportInput>(() => {
    if (!row) return structuredClone(DEFAULT_DCS)
    const { id: _i, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = row
    return structuredClone(rest)
  })
  // Numbers are edited as text so a field can be emptied (saved as 0).
  const [numText, setNumText] = useState<Record<string, string>>({})
  const [tab, setTab] = useState<Tab>('general')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = dcsHooks.useSave()
  const toast = useToast()
  const airports = useAirportOptions()
  const airportOptions = useMemo(() => airports.options.map((o) => ({ ...o, disabled: o.disabled || takenAirports.includes(o.value) })), [airports.options, takenAirports])
  const ap = airports.byCode.get(v.airportCode)

  const clearErr = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e))
  const setField = <K extends keyof DcsAirportInput>(k: K, val: DcsAirportInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    clearErr(k)
  }
  const matches = (t: (typeof TABS)[number], k: string) => t.fields.some((f) => (f.endsWith('.') ? k.startsWith(f) : k === f))
  const tabHasError = (t: (typeof TABS)[number]) => Object.entries(errors).some(([k, m]) => m && matches(t, k))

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
            setField(k, (e.target.value === '' ? 0 : Number(e.target.value)) as never)
          }}
        />
        <span>{unit}</span>
      </div>
      {errors[k] ? err(k) : hint && <div className="field-hint">{hint}</div>}
    </div>
  )
  const text = ({ k, label, placeholder, upper, type }: { k: StrKey; label: string; placeholder?: string; upper?: boolean; type?: string }) => (
    <div className="field">
      <label htmlFor={`dcs-${k}`}>{label}</label>
      <input id={`dcs-${k}`} type={type ?? 'text'} className={cls(k)} placeholder={placeholder} value={v[k]} maxLength={upper ? 7 : undefined} onChange={(e) => setField(k, (upper ? e.target.value.toUpperCase() : e.target.value) as never)} />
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
    setV((s) => ({ ...s, connectionTimes: { ...s.connectionTimes, [k]: { ...s.connectionTimes[k], [part]: val === '' ? 0 : Number(val) } } }))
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
          toast.success(`DCS Airport ${saved.airportCode} ${row ? 'updated' : 'created'} successfully!`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (!fe) return toast.error(e.message)
          setErrors(fe)
          toast.error(Object.values(fe)[0] || e.message)
          // Jump to the first tab that has a problem.
          const first = TABS.find((t) => Object.keys(fe).some((k) => matches(t, k)))
          if (first) setTab(first.key)
        },
      },
    )
  }

  const salesError = SALES_KEYS.some((k) => errors[k])

  return (
    <SidePanel
      title={row ? `Edit DCS Airport - ${row.airportCode}` : 'Add DCS Airport'}
      subtitle={ap ? `${ap.name}, ${ap.country}` : 'Departure control settings for one airport'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>
            {save.isPending && <i className="fa-solid fa-spinner fa-spin" />} {save.isPending ? 'Saving…' : 'Save Changes'}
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
            <div className="field-grid">
              <div className="field">
                <label htmlFor="dcs-airportCode">IATA Code *</label>
                <SearchableSelect id="dcs-airportCode" options={airportOptions} value={v.airportCode} onChange={(x) => setField('airportCode', x)} disabled={!!row} invalid={!!errors.airportCode} placeholder="Search IATA code or city" />
                {errors.airportCode ? err('airportCode') : !row && <div className="field-hint">Airports that already have a DCS configuration are disabled.</div>}
              </div>
              <div className="field">
                <label htmlFor="dcs-airportName">Airport Name</label>
                <input id="dcs-airportName" className="input-app" value={ap?.name ?? ''} placeholder="Filled from Operating Airports" readOnly />
              </div>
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
                {err('externalDcs')}
              </div>
            </div>
            <h3 className="form-section-title">Terminal configuration</h3>
            <div className="field-grid">
              {text({ k: 'departureTerminal', label: 'Departure terminal', placeholder: 'Enter departure terminal' })}
              {text({ k: 'arrivalTerminal', label: 'Arrival terminal', placeholder: 'Enter arrival terminal' })}
            </div>
            {check({ k: 'showInAgency', label: 'Show in agency' })}
          </>
        )}

        {tab === 'messaging' && (
          <>
            <h3 className="form-section-title">Type B addressing</h3>
            <div className="field-grid three">
              {text({ k: 'typeBAddress1', label: 'Type B Address 1 *', placeholder: 'e.g., PEKKMCA', upper: true })}
              {text({ k: 'typeBAddress2', label: 'Type B Address 2', placeholder: 'Optional', upper: true })}
              {text({ k: 'typeBAddressMan', label: 'Type B Address Man', placeholder: 'Optional', upper: true })}
            </div>
            {text({ k: 'email', label: 'Email', placeholder: 'airport@example.com', type: 'email' })}
            <h3 className="form-section-title">PNL / ADL</h3>
            <div className="field-grid">
              {num({ k: 'pnlTimeLimitMin', label: 'PNL Time Limit', hint: 'Minutes before departure the PNL is sent' })}
              {num({ k: 'adlTimeLimitMin', label: 'ADL Time Limit' })}
            </div>
            {check({ k: 'multipleAdl', label: 'Multiple ADL' })}
            {check({ k: 'autoReloadPnl', label: 'Auto reload PNL' })}
            {check({ k: 'pnlCapitalLetters', label: 'PNL in capital letters' })}
            {check({ k: 'orderByClassOfService', label: 'Order PNL/ADL by class of service instead of by RBD' })}
            {check({ k: 'allowSpaceInNames', label: 'Allow space in name and surname for PNL/ADL' })}
            {check({ k: 'sendSsrDoc', label: 'Send SSR DOC in PNL/ADL/PRL' })}
            {check({ k: 'priorityToMvt', label: "Priority to MVT message's data" })}
            <h3 className="form-section-title">PAL / CAL</h3>
            <div className="field-grid">
              {num({ k: 'palTimeLimitMin', label: 'PAL Time Limit' })}
              {num({ k: 'calTimeLimitMin', label: 'CAL Time Limit' })}
            </div>
            <div className="field-grid three">
              {text({ k: 'palTypeBAddress1', label: 'PAL Type B Address 1', placeholder: 'Optional', upper: true })}
              {text({ k: 'palTypeBAddress2', label: 'PAL Type B Address 2', placeholder: 'Optional', upper: true })}
              {text({ k: 'palTypeBAddressMan', label: 'PAL Type B Address Man', placeholder: 'Optional', upper: true })}
            </div>
            {text({ k: 'palEmail', label: 'PAL Email', placeholder: 'Optional', type: 'email' })}
          </>
        )}

        {tab === 'checkin' && (
          <>
            <p className="field-hint mt-0">All times are minutes before departure.</p>
            <div className="field-grid">
              {num({ k: 'startCheckinMin', label: 'Start Check-in' })}
              {num({ k: 'endCheckinMin', label: 'End Check-in' })}
              {num({ k: 'startBoardingMin', label: 'Start Boarding' })}
              {num({ k: 'endBoardingMin', label: 'End Boarding' })}
            </div>
            <Timeline v={v} />
            <div className="field-grid">
              {num({ k: 'airportControlTimeMin', label: 'Airport Control Time' })}
            </div>

            <h3 className="form-section-title">Sales closing (minutes)</h3>
            <table className="tl-table conn-table">
              <thead>
                <tr><th>BO</th><th>Extranet Agency</th><th>Web</th><th>GDS &amp; Partner</th></tr>
              </thead>
              <tbody>
                <tr className={salesError ? 'has-error' : undefined}>
                  {SALES_KEYS.map((k) => (
                    <td key={k}>
                      <input
                        id={`dcs-${k}`}
                        type="number"
                        min="0"
                        aria-label={k}
                        className="input-app"
                        value={numText[k] ?? String(v[k])}
                        onChange={(e) => {
                          setNumText((s) => ({ ...s, [k]: e.target.value }))
                          setField(k, (e.target.value === '' ? 0 : Number(e.target.value)) as never)
                        }}
                      />
                    </td>
                  ))}
                </tr>
                {salesError && <tr className="tl-err-row"><td colSpan={4}><i className="fa-solid fa-circle-exclamation" /> Sales closing must be whole minutes (0–10080)</td></tr>}
              </tbody>
            </table>

            <h3 className="form-section-title">Settings</h3>
            {check({ k: 'classicBoarding', label: 'Classic boarding' })}
            {check({ k: 'barcodeReader', label: 'Bar code reader' })}
            {check({ k: 'realWeight', label: 'Real weight', hint: 'Weigh passengers/bags instead of standard weights' })}
            {check({ k: 'allowGoShow', label: 'Allow GoShow' })}

            <h3 className="form-section-title">GoShow configuration</h3>
            <div className="field-grid">
              {num({ k: 'goShowLimitDays', label: 'GoShow Time Limit', unit: 'days' })}
            </div>
          </>
        )}

        {tab === 'connections' && (
          <>
            <p className="field-hint mt-0">Minimum/Maximum connection times at this airport, in minutes.</p>
            <table className="tl-table conn-table">
              <thead>
                <tr><th>Connection</th><th>min CT</th><th>max CT</th></tr>
              </thead>
              <tbody>
                {CONN.map(({ kind, label }) => [
                  <tr key={kind} className={errors[`connectionTimes.${kind}`] ? 'has-error' : undefined}>
                    <td><strong>{label}</strong></td>
                    {(['min', 'max'] as const).map((part) => (
                      <td key={part}>
                        <div className="input-unit">
                          <input type="number" min="0" aria-label={`${label} ${part}`} className="input-app" value={numText[`${kind}.${part}`] ?? String(v.connectionTimes[kind][part])} onChange={(e) => setConn(kind, part, e.target.value)} />
                          <span>min</span>
                        </div>
                      </td>
                    ))}
                  </tr>,
                  errors[`connectionTimes.${kind}`] && <tr key={`${kind}-e`} className="tl-err-row"><td colSpan={3}><i className="fa-solid fa-circle-exclamation" /> {errors[`connectionTimes.${kind}`]}</td></tr>,
                ])}
              </tbody>
            </table>
          </>
        )}

        {tab === 'baggage' && (
          <>
            <div className="field" style={{ maxWidth: 260 }}>
              <label htmlFor="dcs-bag">Bag Tag</label>
              <select id="dcs-bag" className={cls('bagTag')} value={v.bagTag} onChange={(e) => setField('bagTag', e.target.value as BagTagMode)}>
                <option value="automated">Automated</option>
                <option value="manual">Manual</option>
                <option value="mixed">Mixed</option>
              </select>
              {err('bagTag')}
            </div>
            {check({ k: 'groupCheckin', label: 'Group Check-in Activated' })}
            <div className="ms-4">{check({ k: 'samePnrOnly', label: 'Only passenger from same PNR' })}</div>
            {check({ k: 'authorizeThroughCheckin', label: 'Authorize through check-in' })}
            {check({ k: 'specialBaggageCounter', label: 'Special counter for baggage' })}
            {check({ k: 'groupBaggagePooling', label: 'Activate group baggage pooling' })}
            {check({ k: 'excessBaggagePayment', label: 'Excess baggage payment in DCS' })}
          </>
        )}

        {tab === 'apis' && (
          <>
            {text({ k: 'apisContactName', label: 'APIS Contact Name', placeholder: 'Optional' })}
            <div className="field-grid">
              {text({ k: 'apisPhone', label: 'APIS Phone Number', placeholder: 'Optional' })}
              {text({ k: 'apisEmail', label: 'APIS Email', placeholder: 'Optional', type: 'email' })}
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
