import { useState } from 'react'
import type { ActiveStatus, Combinability, FfpClass, Rbd, RbdInput, SalesChannelKey } from '@/api/types'
import { ApiError } from '@/api/client'
import { SidePanel } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { rbdHooks } from './hooks'
import { COMBINABILITY_LABEL, CHANNELS, FFP_LABEL, levelTier } from './rbdMeta'
import { fromDraft, TimeLimitEditor, toDraft, type DraftChannels } from './TimeLimitEditor'

interface Props {
  row?: Rbd
  takenCodes: string[]
  onClose: () => void
}

/** Error keys rendered next to a field; anything else is shown at the top of the form. */
const SHOWN = new Set(['code', 'name', 'level', 'status', 'broadcastToGds', 'ffpClass', 'maxAvailability', 'combinability'])
const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))
const emptyChannels = (): DraftChannels => ({ backOffice: [], frontOffice: [], extranetAgency: [], gds: [] })

export function RbdForm({ row, takenCodes, onClose }: Props) {
  const [v, setV] = useState({
    code: row?.code ?? '',
    name: row?.name ?? '',
    level: row ? String(row.level) : '',
    broadcastToGds: row?.broadcastToGds ?? true,
    status: (row?.status ?? 'active') as ActiveStatus,
    ffpClass: (row?.ffpClass ?? 'NO_FFP') as FfpClass,
    maxAvailability: row?.maxAvailability?.toString() ?? '',
    combinability: (row?.combinability ?? 'NOT_APPLICABLE') as Combinability,
  })
  const [tlEnabled, setTlEnabled] = useState(row?.timeLimits.enabled ?? true)
  const [channels, setChannels] = useState<DraftChannels>(() =>
    row ? (Object.fromEntries(CHANNELS.map((c) => [c.key, row.timeLimits.channels[c.key].map(toDraft)])) as DraftChannels) : emptyChannels(),
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = rbdHooks.useSave()
  const toast = useToast()

  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }
  const tier = v.level !== '' && !Number.isNaN(Number(v.level)) ? levelTier(Number(v.level)) : null

  const submit = () => {
    const local: Record<string, string> = {}
    if (!v.code) local.code = 'Select a code'
    if (!v.name.trim()) local.name = 'Name is required'
    if (v.level === '') local.level = 'Level is required'
    if (Object.keys(local).length) return setErrors(local)

    // Order bands furthest-from-departure first (as the server stores them) so error indices line up.
    const ordered = Object.fromEntries(
      CHANNELS.map((c) => [c.key, [...channels[c.key]].sort((a, b) => (fromDraft(b).fromMinutes || 0) - (fromDraft(a).fromMinutes || 0))]),
    ) as DraftChannels
    setChannels(ordered)

    const input: RbdInput = {
      code: v.code,
      name: v.name,
      level: Number(v.level),
      broadcastToGds: v.broadcastToGds,
      status: v.status,
      ffpClass: v.ffpClass,
      maxAvailability: v.maxAvailability.trim() === '' ? null : Number(v.maxAvailability),
      combinability: v.combinability,
      timeLimits: {
        enabled: tlEnabled,
        channels: Object.fromEntries(CHANNELS.map((c) => [c.key, ordered[c.key].map(fromDraft)])) as Record<SalesChannelKey, ReturnType<typeof fromDraft>[]>,
      },
    }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: (saved) => {
          toast.success(`RBD ${saved.code} - ${saved.name} ${row ? 'updated' : 'created'}`)
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) setErrors(fe)
          // A refusal without field errors (e.g. 409 "T is used by templates…") stays visible in the form.
          else if (err instanceof ApiError && err.status === 409) setErrors({ form: err.message })
          else toast.error(err.message)
        },
      },
    )
  }

  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cls = (k: string) => `input-app${errors[k] ? ' is-invalid' : ''}`

  return (
    <SidePanel
      title={row ? `Edit RBD ${row.code}` : 'Add RBD'}
      subtitle={row ? row.name : 'Booking class with ticketing time limits per channel'}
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
      {Object.entries(errors).filter(([k, m]) => m && !SHOWN.has(k) && !k.startsWith('timeLimits')).map(([k, m]) => (
        <div key={k} className="alert alert-danger py-2 small"><i className="fa-solid fa-circle-exclamation me-2" />{m}</div>
      ))}
      <h3 className="form-section-title">Class</h3>
      <div className="field-grid three">
        <div className="field">
          <label htmlFor="rbd-code">RBD code *</label>
          {/* The backend refuses re-coding an RBD that templates or bookings use (409), so the code is fixed once created. */}
          <select id="rbd-code" className={cls('code')} value={v.code} onChange={(e) => set('code', e.target.value)} disabled={!!row} aria-describedby={row ? 'rbd-code-hint' : undefined}>
            <option value="">Select</option>
            {LETTERS.map((l) => (
              <option key={l} value={l} disabled={l !== row?.code && takenCodes.includes(l)}>{l}{l !== row?.code && takenCodes.includes(l) ? ' (in use)' : ''}</option>
            ))}
          </select>
          {errors.code ? err('code') : row && <div id="rbd-code-hint" className="field-hint">Code can’t change once templates or bookings use it</div>}
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label htmlFor="rbd-name">Name *</label>
          <input id="rbd-name" className={cls('name')} placeholder="e.g. Economy Saver" value={v.name} onChange={(e) => set('name', e.target.value)} />
          {err('name')}
        </div>
        <div className="field">
          <label htmlFor="rbd-level" title="Pricing level: defines how accessible the booking class is">Level *</label>
          <input id="rbd-level" type="number" min="0" max="200" className={cls('level')} placeholder="0–200" value={v.level} onChange={(e) => set('level', e.target.value)} />
          {errors.level ? err('level') : tier && <div className="field-hint"><span className={`tier-chip ${tier.className}`}>{tier.label}</span></div>}
        </div>
        <div className="field">
          <label htmlFor="rbd-status">Status *</label>
          <select id="rbd-status" className={cls('status')} value={v.status} onChange={(e) => set('status', e.target.value as ActiveStatus)}>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
          {err('status')}
        </div>
        <div className="field">
          <label htmlFor="rbd-gds">Broadcast to GDS *</label>
          <select id="rbd-gds" className={cls('broadcastToGds')} value={v.broadcastToGds ? 'yes' : 'no'} onChange={(e) => set('broadcastToGds', e.target.value === 'yes')}>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
          {err('broadcastToGds')}
        </div>
        <div className="field">
          <label htmlFor="rbd-ffp">FFP class *</label>
          <select id="rbd-ffp" className={cls('ffpClass')} value={v.ffpClass} onChange={(e) => set('ffpClass', e.target.value as FfpClass)}>
            {Object.entries(FFP_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {err('ffpClass')}
        </div>
        <div className="field">
          <label htmlFor="rbd-comb">Combinability *</label>
          <select id="rbd-comb" className={cls('combinability')} value={v.combinability} onChange={(e) => set('combinability', e.target.value as Combinability)}>
            {Object.entries(COMBINABILITY_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {err('combinability')}
        </div>
        <div className="field">
          <label htmlFor="rbd-max">Max availability shown</label>
          <input id="rbd-max" type="number" min="0" className={cls('maxAvailability')} placeholder="No cap" value={v.maxAvailability} onChange={(e) => set('maxAvailability', e.target.value)} />
          {err('maxAvailability')}
        </div>
      </div>
      <details className="level-help">
        <summary><i className="fa-solid fa-circle-info" /> What do levels mean?</summary>
        <ul>
          <li><strong>0–50</strong> Public classes</li>
          <li><strong>51–85</strong> Private classes for vendors</li>
          <li><strong>86–99</strong> Private classes for the company</li>
          <li><strong>100+</strong> Private classes for specific users</li>
        </ul>
      </details>

      <h3 className="form-section-title">Ticketing Time Limits</h3>
      <TimeLimitEditor
        enabled={tlEnabled}
        onEnabledChange={setTlEnabled}
        channels={channels}
        onChange={(c) => {
          setChannels(c)
          setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith('timeLimits.'))))
        }}
        errors={errors}
      />
    </SidePanel>
  )
}
