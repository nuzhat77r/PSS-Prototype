import { useMemo, useState, type ReactNode } from 'react'
import type { BagTagMode, ConnectionKind, DcsAirport, DcsAirportInput, ExternalDcs } from '@/api/types'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { DEFAULT_DCS, dcsHooks, EXTERNAL_DCS_LABEL } from './dcsMeta'

type NumKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends number ? K : never }[keyof DcsAirportInput]
type BoolKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends boolean ? K : never }[keyof DcsAirportInput]
type StrKey = { [K in keyof DcsAirportInput]: DcsAirportInput[K] extends string ? K : never }[keyof DcsAirportInput]

const CONN: { kind: ConnectionKind; label: string }[] = [
  { kind: 'domDom', label: 'Domestic to domestic' },
  { kind: 'intlDom', label: 'International to domestic' },
  { kind: 'domIntl', label: 'Domestic to international' },
  { kind: 'intlIntl', label: 'International to international' },
]

interface Props {
  row?: DcsAirport
  takenAirports: string[]
  onClose: () => void
}

/** Add / edit form beside the table, laid out like the prototype's "Edit DCS Airport" panel. */
export function DcsAirportForm({ row, takenAirports, onClose }: Props) {
  const [v, setV] = useState<DcsAirportInput>(() => {
    if (!row) return structuredClone(DEFAULT_DCS)
    const { id: _i, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = row
    return structuredClone(rest)
  })
  // Numbers are edited as text so a field can be emptied (saved as 0, like the prototype).
  const [numText, setNumText] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = dcsHooks.useSave()
  const toast = useToast()
  const airports = useAirportOptions()
  const airportOptions = useMemo(() => airports.options.filter((o) => !takenAirports.includes(o.value)), [airports.options, takenAirports])
  const ap = airports.byCode.get(v.airportCode)

  const clear = (k: string) => setErrors((e) => (e[k] ? { ...e, [k]: '' } : e))
  const set = <K extends keyof DcsAirportInput>(k: K, val: DcsAirportInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    clear(k)
  }
  const err = (k: string) => errors[k] && <div className="ua-err">{errors[k]}</div>

  const numVal = (k: string, current: number) => numText[k] ?? String(current)
  const numInput = (k: NumKey, extra?: { id?: string }) => (
    <input
      type="number"
      className="form-control"
      id={extra?.id ?? `dcs-${k}`}
      value={numVal(k, v[k])}
      onChange={(e) => {
        setNumText((s) => ({ ...s, [k]: e.target.value }))
        set(k, (e.target.value === '' ? 0 : Number(e.target.value)) as never)
      }}
    />
  )
  const textInput = (k: StrKey, placeholder: string, opts?: { type?: string; upper?: boolean }) => (
    <input
      type={opts?.type ?? 'text'}
      className="form-control"
      id={`dcs-${k}`}
      placeholder={placeholder}
      maxLength={opts?.upper ? 7 : undefined}
      value={v[k]}
      onChange={(e) => set(k, (opts?.upper ? e.target.value.toUpperCase() : e.target.value) as never)}
    />
  )
  const field = (label: string, control: ReactNode, key?: string) => (
    <div className="form-field-group">
      <label className="form-field-label">{label}</label>
      <div className="form-field-control">{control}</div>
      {key && err(key)}
    </div>
  )
  const checkbox = (k: BoolKey, label: string, cls: 'form-field-label' | 'option-label' = 'form-field-label') => (
    <>
      <input type="checkbox" id={`dcs-${k}`} checked={v[k]} onChange={(e) => set(k, e.target.checked as never)} />
      <label className={cls} htmlFor={`dcs-${k}`}>{label}</label>
    </>
  )
  const setConn = (kind: ConnectionKind, part: 'min' | 'max', val: string) => {
    setNumText((s) => ({ ...s, [`${kind}.${part}`]: val }))
    setV((s) => ({ ...s, connectionTimes: { ...s.connectionTimes, [kind]: { ...s.connectionTimes[kind], [part]: val === '' ? 0 : Number(val) } } }))
    clear(`connectionTimes.${kind}`)
  }

  const submit = () => {
    if (!v.airportCode) return setErrors({ airportCode: 'Select an airport' })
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
        },
      },
    )
  }

  return (
    <div className="edit-form-container" style={{ display: 'block' }}>
      <div className="edit-form-header">
        <h3 className="edit-form-title">{row ? `Edit DCS Airport - ${row.airportCode}` : 'Add DCS Airport'}</h3>
        <div className="edit-form-actions">
          <button className="btn-save" onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save Changes'}</button>
          <button className="btn-cancel-edit" onClick={onClose} disabled={save.isPending}>Cancel</button>
        </div>
      </div>

      <div className="edit-form-content">
        {/* Airport Information */}
        <div className="form-section">
          <div className="form-section-header">Airport Information</div>
          <div className="form-section-content">
            <div className="form-row">
              {field(
                'IATA Code',
                row ? (
                  <input type="text" className="form-control" value={v.airportCode} readOnly />
                ) : (
                  <select className="form-control" id="dcs-airportCode" value={v.airportCode} onChange={(e) => set('airportCode', e.target.value)}>
                    <option value="">{airports.isLoading ? 'Loading airports…' : 'Select an operating airport'}</option>
                    {airportOptions.map((o) => <option key={o.value} value={o.value}>{o.value} — {o.hint}</option>)}
                  </select>
                ),
                'airportCode',
              )}
              {field('Airport Name', <input type="text" className="form-control" value={ap?.name ?? ''} placeholder="Filled from Operating Airports" readOnly />)}
            </div>
            <div className="form-row">
              {field(
                'Status',
                <select className="form-control" id="dcs-status" value={v.status} onChange={(e) => set('status', e.target.value as DcsAirportInput['status'])}>
                  <option value="active">Active</option>
                  <option value="inactive">Deactivated</option>
                </select>,
                'status',
              )}
              {field(
                'External DCS',
                <select className="form-control" id="dcs-externalDcs" value={v.externalDcs} onChange={(e) => set('externalDcs', e.target.value as ExternalDcs)}>
                  {Object.entries(EXTERNAL_DCS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>,
                'externalDcs',
              )}
            </div>
            <div className="form-row">
              <div className="form-field-group"><div className="checkbox-group">{checkbox('showInAgency', 'Show in agency')}</div></div>
            </div>
          </div>
        </div>

        {/* Main Information */}
        <div className="form-section">
          <div className="form-section-header">Main Information</div>
          <div className="form-section-content">
            <div className="form-row">
              {field('Type B Address 1', textInput('typeBAddress1', 'e.g., PEKKMCA', { upper: true }), 'typeBAddress1')}
              {field('Type B Address 2', textInput('typeBAddress2', 'Optional', { upper: true }), 'typeBAddress2')}
            </div>
            <div className="form-row">
              {field('Type B Address Man', textInput('typeBAddressMan', 'Optional', { upper: true }), 'typeBAddressMan')}
              {field('Email', textInput('email', 'airport@example.com', { type: 'email' }), 'email')}
            </div>
            <div className="form-row">
              {field('Start Check-in (min)', numInput('startCheckinMin'), 'startCheckinMin')}
              {field('End Check-in (min)', numInput('endCheckinMin'), 'endCheckinMin')}
            </div>
            <div className="form-row">
              {field('Start Boarding (min)', numInput('startBoardingMin'), 'startBoardingMin')}
              {field('End Boarding (min)', numInput('endBoardingMin'), 'endBoardingMin')}
            </div>
            <div className="form-row">
              {field('PNL Time Limit (min)', numInput('pnlTimeLimitMin'), 'pnlTimeLimitMin')}
              {field('ADL Time Limit (min)', numInput('adlTimeLimitMin'), 'adlTimeLimitMin')}
            </div>
            <div className="form-row">
              {field('Airport Control Time (min)', numInput('airportControlTimeMin'), 'airportControlTimeMin')}
              <div className="form-field-group"><div className="checkbox-group">{checkbox('multipleAdl', 'Multiple ADL')}</div></div>
            </div>
          </div>
        </div>

        {/* Options */}
        <div className="form-section">
          <div className="form-section-header">Options</div>
          <div className="form-section-content">
            <div className="terminal-configuration">
              <h4 style={{ fontSize: 13, marginBottom: 10, color: 'var(--form-accent)' }}>TERMINAL CONFIGURATION</h4>
              <div className="form-row">
                {field('Departure terminal', textInput('departureTerminal', 'Enter departure terminal'), 'departureTerminal')}
                {field('Arrival terminal', textInput('arrivalTerminal', 'Enter arrival terminal'), 'arrivalTerminal')}
              </div>
            </div>

            <div style={{ marginTop: 20, marginBottom: 20 }}>
              <h4 style={{ fontSize: 13, marginBottom: 10, color: 'var(--form-accent)' }}>SALES CLOSING (MINUTES)</h4>
              <table className="sales-closing-table">
                <thead>
                  <tr><th>BO</th><th>Extranet Agency</th><th>Web</th><th>GDS &amp; Partner</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{numInput('salesClosingBoMin', { id: 'salesClosingBo' })}</td>
                    <td>{numInput('salesClosingExtranetMin', { id: 'salesClosingExtranet' })}</td>
                    <td>{numInput('salesClosingWebMin', { id: 'salesClosingWeb' })}</td>
                    <td>{numInput('salesClosingGdsMin', { id: 'salesClosingGds' })}</td>
                  </tr>
                </tbody>
              </table>
              {(errors.salesClosingBoMin || errors.salesClosingExtranetMin || errors.salesClosingWebMin || errors.salesClosingGdsMin) && <div className="ua-err">Sales closing must be whole minutes (0–10080)</div>}
            </div>

            <div className="settings-section">
              <h4 style={{ fontSize: 13, marginBottom: 10, color: 'var(--form-accent)' }}>SETTINGS</h4>
              <div className="options-grid">
                <div className="option-column">
                  <div className="option-item">{checkbox('classicBoarding', 'Classic boarding', 'option-label')}</div>
                  <div className="option-item">{checkbox('barcodeReader', 'Bar code reader', 'option-label')}</div>
                  <div className="option-item">{checkbox('realWeight', 'Real weight', 'option-label')}</div>
                </div>
                <div className="option-column">
                  <div className="option-item">{checkbox('autoReloadPnl', 'Auto reload PNL', 'option-label')}</div>
                  <div className="option-item">{checkbox('allowGoShow', 'Allow GoShow', 'option-label')}</div>
                  <div className="option-item">{checkbox('orderByClassOfService', 'Order PNL/ADL by class of service instead of by RBD', 'option-label')}</div>
                </div>
              </div>
            </div>

            <div className="additional-options">
              <h4 style={{ fontSize: 13, marginBottom: 10, color: 'var(--form-accent)' }}>ADDITIONAL OPTIONS</h4>
              <div className="options-grid">
                <div className="option-column">
                  <div className="option-item">{checkbox('allowSpaceInNames', 'Allow space in name and surname for PNL/ADL', 'option-label')}</div>
                </div>
                <div className="option-column">
                  <div className="option-item">{checkbox('pnlCapitalLetters', 'PNL in capital letters', 'option-label')}</div>
                </div>
              </div>
            </div>

            <div className="goshow-configuration">
              <h4 style={{ fontSize: 13, marginBottom: 10, color: 'var(--form-accent)' }}>GOSHOW CONFIGURATION</h4>
              <div className="form-row">{field('GoShow Time Limit (days)', numInput('goShowLimitDays'), 'goShowLimitDays')}</div>
            </div>
          </div>
        </div>

        {/* Minimum/Maximum Connection Times */}
        <div className="form-section">
          <div className="form-section-header">Minimum/Maximum Connection Times (min)</div>
          <div className="form-section-content">
            <div className="connection-times-grid">
              {CONN.map(({ kind, label }) => (
                <div className="connection-time-group" key={kind}>
                  <label className="connection-time-label">{label}</label>
                  <div className="connection-time-inputs">
                    <div className="connection-time-input">
                      <small>min CT</small>
                      <input type="number" className="form-control" value={numText[`${kind}.min`] ?? String(v.connectionTimes[kind].min)} onChange={(e) => setConn(kind, 'min', e.target.value)} />
                    </div>
                    <div className="connection-time-input">
                      <small>max CT</small>
                      <input type="number" className="form-control" value={numText[`${kind}.max`] ?? String(v.connectionTimes[kind].max)} onChange={(e) => setConn(kind, 'max', e.target.value)} />
                    </div>
                  </div>
                  {err(`connectionTimes.${kind}`)}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Parameters */}
        <div className="form-section">
          <div className="form-section-header">Parameters</div>
          <div className="form-section-content">
            <div className="form-row">
              {field(
                'Bag Tag',
                <select className="form-control" id="dcs-bagTag" value={v.bagTag} onChange={(e) => set('bagTag', e.target.value as BagTagMode)}>
                  <option value="automated">Automated</option>
                  <option value="manual">Manual</option>
                  <option value="mixed">Mixed</option>
                </select>,
                'bagTag',
              )}
            </div>
            <div className="parameters-grid" style={{ marginTop: 20 }}>
              <div className="parameter-group">
                <div className="parameter-item"><div className="checkbox-group">{checkbox('groupCheckin', 'Group Check-in Activated')}</div></div>
                <div className="parameter-item"><div className="checkbox-group">{checkbox('samePnrOnly', 'Only passenger from same PNR')}</div></div>
                <div className="parameter-item"><div className="checkbox-group">{checkbox('authorizeThroughCheckin', 'Authorize through check-in')}</div></div>
                <div className="parameter-item"><div className="checkbox-group">{checkbox('specialBaggageCounter', 'Special counter for baggage')}</div></div>
              </div>
              <div className="parameter-group">
                <div className="parameter-item"><div className="checkbox-group">{checkbox('groupBaggagePooling', 'Activate group baggage pooling')}</div></div>
                <div className="parameter-item"><div className="checkbox-group">{checkbox('excessBaggagePayment', 'Excess baggage payment in DCS')}</div></div>
                <div className="parameter-item"><div className="checkbox-group">{checkbox('sendSsrDoc', 'Send SSR DOC in PNL/ADL/PRL')}</div></div>
                <div className="parameter-item"><div className="checkbox-group">{checkbox('priorityToMvt', "Priority to MVT message's data")}</div></div>
              </div>
            </div>
            <div className="parameters-grid" style={{ marginTop: 20 }}>
              <div className="parameter-group">
                <div className="parameter-item"><label className="form-field-label">PAL Time Limit (min)</label>{numInput('palTimeLimitMin')}{err('palTimeLimitMin')}</div>
                <div className="parameter-item"><label className="form-field-label">CAL Time Limit (min)</label>{numInput('calTimeLimitMin')}{err('calTimeLimitMin')}</div>
                <div className="parameter-item"><label className="form-field-label">PAL Type B Address 1</label>{textInput('palTypeBAddress1', 'Optional', { upper: true })}{err('palTypeBAddress1')}</div>
                <div className="parameter-item"><label className="form-field-label">PAL Type B Address Man</label>{textInput('palTypeBAddressMan', 'Optional', { upper: true })}{err('palTypeBAddressMan')}</div>
              </div>
              <div className="parameter-group">
                <div className="parameter-item"><label className="form-field-label">PAL Type B Address 2</label>{textInput('palTypeBAddress2', 'Optional', { upper: true })}{err('palTypeBAddress2')}</div>
                <div className="parameter-item"><label className="form-field-label">PAL Email</label>{textInput('palEmail', 'Optional', { type: 'email' })}{err('palEmail')}</div>
                <div className="parameter-item"><label className="form-field-label">APIS Contact Name</label>{textInput('apisContactName', 'Optional')}</div>
                <div className="parameter-item"><label className="form-field-label">APIS Phone Number</label>{textInput('apisPhone', 'Optional')}</div>
              </div>
            </div>
            <div className="form-row" style={{ marginTop: 15 }}>
              {field('APIS Email', textInput('apisEmail', 'Optional', { type: 'email' }), 'apisEmail')}
              <div className="form-field-group" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
