import { useState } from 'react'
import type { SalesChannelKey, TimeLimitRule } from '@/api/types'
import { fromMinutes, toMinutes, type DurationUnit } from '@/utils/duration'
import { CHANNELS } from './rbdMeta'

/** Editable row: each duration as value + unit, so users type "30 Days" rather than 43200. */
export interface DraftRule {
  key: number
  from: DraftDuration
  to: DraftDuration
  after: DraftDuration
  before: DraftDuration
}
interface DraftDuration {
  value: string
  unit: DurationUnit
}

let nextKey = 1
const draftDuration = (m: number): DraftDuration => {
  const d = fromMinutes(m)
  return { value: String(d.value), unit: d.unit }
}
export const toDraft = (r: TimeLimitRule): DraftRule => ({
  key: nextKey++,
  from: draftDuration(r.fromMinutes),
  to: draftDuration(r.toMinutes),
  after: draftDuration(r.afterBookingMinutes),
  before: draftDuration(r.beforeFlightMinutes),
})
const mins = (d: DraftDuration) => (d.value.trim() === '' ? NaN : toMinutes(Number(d.value), d.unit))
export const fromDraft = (r: DraftRule): TimeLimitRule => ({
  fromMinutes: mins(r.from),
  toMinutes: mins(r.to),
  afterBookingMinutes: mins(r.after),
  beforeFlightMinutes: mins(r.before),
})
const emptyRule = (): DraftRule => ({
  key: nextKey++,
  from: { value: '', unit: 'Days' },
  to: { value: '', unit: 'Days' },
  after: { value: '', unit: 'Days' },
  before: { value: '0', unit: 'Days' },
})

export type DraftChannels = Record<SalesChannelKey, DraftRule[]>

interface Props {
  enabled: boolean
  onEnabledChange: (v: boolean) => void
  channels: DraftChannels
  onChange: (channels: DraftChannels) => void
  /**
   * Server errors keyed `timeLimits.<channel>.<rowIndex>` (optionally `.field`), plus
   * channel-wide `timeLimits.<channel>` / `timeLimits` messages (e.g. gaps between bands).
   */
  errors: Record<string, string>
}

export function TimeLimitEditor({ enabled, onEnabledChange, channels, onChange, errors }: Props) {
  const [active, setActive] = useState<SalesChannelKey>('backOffice')
  const rows = channels[active]
  const setRows = (next: DraftRule[]) => onChange({ ...channels, [active]: next })
  const patch = (key: number, field: keyof Omit<DraftRule, 'key'>, d: Partial<DraftDuration>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, [field]: { ...r[field], ...d } } : r)))
  const copyFromBackOffice = () => setRows(channels.backOffice.map((r) => ({ ...structuredClone(r), key: nextKey++ })))
  const channelHasError = (ch: SalesChannelKey) => Object.keys(errors).some((k) => (k === `timeLimits.${ch}` || k.startsWith(`timeLimits.${ch}.`)) && errors[k])
  /** All messages for one band: `timeLimits.<ch>.<idx>` and any `timeLimits.<ch>.<idx>.<field>`. */
  const rowErrors = (idx: number) => Object.entries(errors).filter(([k, m]) => m && (k === `timeLimits.${active}.${idx}` || k.startsWith(`timeLimits.${active}.${idx}.`))).map(([, m]) => m)
  const channelErrors = [errors[`timeLimits.${active}`], errors.timeLimits, errors['timeLimits.enabled']].filter(Boolean)
  // Bands stay editable while time limits are off: the server still validates them, so errors must be fixable.
  const hasErrors = Object.keys(errors).some((k) => k.startsWith('timeLimits') && errors[k])

  const durationCell = (r: DraftRule, field: keyof Omit<DraftRule, 'key'>, label: string) => (
    <td>
      <div className="duration-input">
        <input
          type="number"
          min="0"
          aria-label={label}
          className="input-app"
          value={r[field].value}
          onChange={(e) => patch(r.key, field, { value: e.target.value })}
        />
        <select aria-label={`${label} unit`} className="input-app" value={r[field].unit} onChange={(e) => patch(r.key, field, { unit: e.target.value as DurationUnit })}>
          <option>Days</option>
          <option>Hours</option>
          <option>Min</option>
        </select>
      </div>
    </td>
  )

  return (
    <div className={`tl-editor${enabled || hasErrors ? '' : ' disabled'}`}>
      <div className="tl-head">
        <label className="switch">
          <input type="checkbox" checked={enabled} onChange={(e) => onEnabledChange(e.target.checked)} />
          <span>{enabled ? 'Time limits enabled' : 'Time limits disabled'}</span>
        </label>
      </div>
      {!enabled && (
        <div className={`field-hint mb-2${hasErrors ? ' text-danger' : ''}`}>
          <i className="fa-solid fa-circle-info me-1" />
          Time limits are off: these bands are kept but not applied. They’re still checked when you save{hasErrors ? ', so fix the problems below (or clear the bands)' : ''}.
        </div>
      )}

      <div className="tl-tabs" role="tablist">
        {CHANNELS.map((c) => (
          <button
            key={c.key}
            type="button"
            role="tab"
            aria-selected={active === c.key}
            className={`tl-tab${active === c.key ? ' active' : ''}${channelHasError(c.key) ? ' has-error' : ''}`}
            onClick={() => setActive(c.key)}
          >
            <i className={c.icon} /> {c.label}
            <span className="tl-count">{channels[c.key].length}</span>
          </button>
        ))}
      </div>

      {channelErrors.map((m) => <div key={m} className="field-error mb-2"><i className="fa-solid fa-circle-exclamation" /> {m}</div>)}
      <div className="tl-table-wrap">
        <table className="tl-table">
          <thead>
            <tr>
              <th colSpan={2}>Booking period before flight</th>
              <th colSpan={2}>Ticketing time limit</th>
              <th />
            </tr>
            <tr>
              <th>From</th>
              <th>To</th>
              <th>After booking</th>
              <th>Before flight</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="tl-empty">No bands for this channel.</td>
              </tr>
            )}
            {rows.map((r, idx) => {
              const msgs = rowErrors(idx)
              const err = msgs.length ? msgs.join(' · ') : ''
              return [
                <tr key={r.key} className={err ? 'has-error' : undefined}>
                  {durationCell(r, 'from', 'From')}
                  {durationCell(r, 'to', 'To')}
                  {durationCell(r, 'after', 'After booking')}
                  {durationCell(r, 'before', 'Before flight')}
                  <td>
                    <button type="button" className="action-btn action-btn-delete" title="Remove band" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  </td>
                </tr>,
                err && (
                  <tr key={`${r.key}-err`} className="tl-err-row">
                    <td colSpan={5}><i className="fa-solid fa-circle-exclamation" /> {err}</td>
                  </tr>
                ),
              ]
            })}
          </tbody>
        </table>
      </div>

      <div className="tl-actions">
        <button type="button" className="btn-app btn-app-outline btn-sm-app" onClick={() => setRows([...rows, emptyRule()])}>
          <i className="fa-solid fa-plus" /> Add band
        </button>
        {active !== 'backOffice' && (
          <button type="button" className="btn-app btn-app-outline btn-sm-app" onClick={copyFromBackOffice} disabled={channels.backOffice.length === 0} title={channels.backOffice.length ? 'Replace these bands with Back Office\'s' : 'Back Office has no bands to copy'}>
            <i className="fa-solid fa-copy" /> Copy from Back Office
          </button>
        )}
        {rows.length > 0 && (
          <button type="button" className="btn-app btn-app-outline btn-sm-app ms-auto" onClick={() => setRows([])}>
            <i className="fa-solid fa-eraser" /> Clear channel
          </button>
        )}
      </div>
    </div>
  )
}
