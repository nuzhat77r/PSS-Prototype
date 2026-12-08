import { useState } from 'react'
import type { ActiveStatus, Combinability, FfpClass, Rbd, RbdInput, RbdTemplate, SalesChannelKey } from '@/api/types'
import { ApiError } from '@/api/client'
import { ConfirmModal } from '@/components/ConfirmModal'
import { SidePanel } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { HistoryModal, TemplatesModal } from './RbdModals'
import { LevelInfo } from './LevelInfo'
import { rbdHooks } from './hooks'
import { COMBINABILITY_LABEL, FFP_LABEL, levelTier } from './rbdMeta'
import { CHANNEL_ICON, CHANNEL_KEYS, CHANNEL_NAME, UNITS, rowToRule, ruleToRow, syncFrom, validateRows, type TlRow, type Unit } from './timeLimits'

interface ChState {
  /** What the table shows (edited live). */
  rows: TlRow[]
  /** Last saved/loaded rows: Cancel on a channel goes back to these. */
  saved: TlRow[]
  editing: boolean
}
type Channels = Record<SalesChannelKey, ChState>

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))
const emptyChannels = (): Channels => Object.fromEntries(CHANNEL_KEYS.map((c) => [c, { rows: [], saved: [], editing: false }])) as unknown as Channels
const channelsOf = (r: Rbd): Channels =>
  Object.fromEntries(
    CHANNEL_KEYS.map((c) => {
      const rows = (r.timeLimits?.channels?.[c] ?? []).map(ruleToRow)
      return [c, { rows, saved: rows.map((x) => ({ ...x })), editing: false }]
    }),
  ) as unknown as Channels

const blankRow = (from: TlRow | undefined): TlRow => ({
  fromValue: from ? from.toValue : '0', fromUnit: from ? from.toUnit : 'Days', toValue: '', toUnit: 'Days', afterValue: '', afterUnit: 'Days', beforeValue: '', beforeUnit: 'Days',
})

/** Error keys rendered next to a field; anything else is shown at the top of the form. */
const SHOWN = new Set(['code', 'name', 'level', 'status', 'broadcastToGds', 'ffpClass', 'maxAvailability', 'combinability'])

export function RbdForm({ row, all, onClose }: { row?: Rbd; all: Rbd[]; onClose: () => void }) {
  const save = rbdHooks.useSave()
  const toast = useToast()
  const [v, setV] = useState({
    code: row?.code ?? '',
    name: row?.name ?? '',
    level: row ? String(row.level) : '',
    broadcastToGds: row?.broadcastToGds ?? true,
    status: (row?.status ?? 'active') as ActiveStatus,
    ffpClass: (row?.ffpClass ?? 'NO_FFP') as FfpClass,
    maxAvailability: row?.maxAvailability != null ? String(row.maxAvailability) : '',
    combinability: (row?.combinability ?? 'NOT_APPLICABLE') as Combinability,
  })
  const [templateName, setTemplateName] = useState<string | null>(row?.templateName ?? null)
  const [tlEnabled, setTlEnabled] = useState(row ? row.timeLimits?.enabled !== false : true)
  const [ch, setCh] = useState<Channels>(() => (row ? channelsOf(row) : emptyChannels()))
  const [active, setActive] = useState<SalesChannelKey>('backOffice')
  const [globalEdit, setGlobalEdit] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [savePending, setSavePending] = useState<SalesChannelKey | null>(null)
  const [deletePending, setDeletePending] = useState<SalesChannelKey | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }
  const takenCodes = all.filter((r) => r.id !== row?.id).map((r) => r.code.toUpperCase())
  const tier = v.level !== '' && !Number.isNaN(Number(v.level)) ? levelTier(Number(v.level)) : null

  const patch = (c: SalesChannelKey, p: Partial<ChState>) => setCh((s) => ({ ...s, [c]: { ...s[c], ...p } }))
  const editRows = (c: SalesChannelKey, fn: (rows: TlRow[]) => TlRow[]) => {
    setCh((s) => ({ ...s, [c]: { ...s[c], rows: syncFrom(fn(s[c].rows)) } }))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith('timeLimits'))))
  }
  const toggleEdit = (c: SalesChannelKey, on: boolean) => setCh((s) => ({ ...s, [c]: { ...s[c], editing: on, rows: !on && s[c].editing ? s[c].saved.map((x) => ({ ...x })) : s[c].rows } }))
  const toggleGlobal = (on: boolean) => {
    setGlobalEdit(on)
    CHANNEL_KEYS.forEach((c) => toggleEdit(c, on))
  }
  const copyFromBackOffice = (to: SalesChannelKey) => {
    if (!ch.backOffice.saved.length) return toast.error('Back Office has no data to copy.')
    const rows = ch.backOffice.saved.map((x) => ({ ...x }))
    patch(to, { rows, saved: rows.map((x) => ({ ...x })) })
    toast.success('Copied from Back Office to ' + CHANNEL_NAME[to] + '.')
  }
  const applyTemplate = (t: RbdTemplate) => {
    setTemplateName(t.name)
    setShowTemplates(false)
  }

  const submit = () => {
    const local: Record<string, string> = {}
    if (!v.name.trim()) local.name = 'RBD Name required'
    if (!/^[A-Za-z]$/.test(v.code.trim())) local.code = 'RBD Code must be a single letter'
    else if (takenCodes.includes(v.code.trim().toUpperCase())) local.code = 'RBD Code already exists'
    if (v.level === '' || !Number.isInteger(Number(v.level)) || Number(v.level) < 0 || Number(v.level) > 200) local.level = 'RBD Level 0-200'
    if (v.maxAvailability !== '' && (!Number.isInteger(Number(v.maxAvailability)) || Number(v.maxAvailability) < 0)) local.maxAvailability = 'Max Availability must be a whole number (0 or more)'
    if (tlEnabled) {
      for (const c of CHANNEL_KEYS) {
        if (!ch[c].rows.length) continue
        const errs = validateRows(ch[c].rows)
        if (errs.length) {
          setActive(c)
          local.timeLimits = CHANNEL_NAME[c] + ': ' + errs[0]
          break
        }
      }
    }
    if (Object.keys(local).length) {
      setErrors(local)
      return toast.error(Object.values(local)[0])
    }
    const input: RbdInput = {
      code: v.code.trim().toUpperCase(),
      name: v.name.trim(),
      level: Number(v.level),
      broadcastToGds: v.broadcastToGds,
      status: v.status,
      ffpClass: v.ffpClass,
      maxAvailability: v.maxAvailability === '' ? null : Number(v.maxAvailability),
      combinability: v.combinability,
      templateName,
      timeLimits: { enabled: tlEnabled, channels: Object.fromEntries(CHANNEL_KEYS.map((c) => [c, ch[c].rows.map(rowToRule)])) as Record<SalesChannelKey, ReturnType<typeof rowToRule>[]> },
    }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: (saved) => {
          toast.success(`RBD ${saved.code} - ${saved.name} ${row ? 'updated' : 'added'} successfully`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) {
            setErrors(fe)
            toast.error(Object.values(fe)[0])
          } else if (e instanceof ApiError && e.status === 409) setErrors({ form: e.message })
          else toast.error(e.message)
        },
      },
    )
  }

  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cls = (k: string) => `input-app${errors[k] ? ' is-invalid' : ''}`
  const cur = ch[active]
  const channelErrs = Object.entries(errors).filter(([k, m]) => m && (k === 'timeLimits' || k.startsWith(`timeLimits.${active}`) || k === 'timeLimits.enabled')).map(([, m]) => m)

  const cell = (value: string, unit: Unit, label: string, readOnly: boolean, onChange?: (v: string, u: Unit) => void) => (
    <td>
      <div className="duration-input">
        <input type="number" min="0" aria-label={label} className="input-app" value={value} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value, unit)} />
        <select aria-label={`${label} unit`} className="input-app" value={unit} disabled={readOnly} onChange={(e) => onChange?.(value, e.target.value as Unit)}>
          {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
      </div>
    </td>
  )

  return (
    <SidePanel
      title={row ? `Edit RBD: ${row.code}` : 'Add New RBD'}
      subtitle={row ? row.name : 'Booking class with ticketing time limits per channel'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>
            {save.isPending && <i className="fa-solid fa-spinner fa-spin" />} {row ? 'Update RBD' : 'Add RBD'}
          </button>
        </>
      }
    >
      {Object.entries(errors).filter(([k, m]) => m && !SHOWN.has(k) && !k.startsWith('timeLimits')).map(([k, m]) => (
        <div key={k} className="alert alert-danger py-2 small"><i className="fa-solid fa-circle-exclamation me-2" />{m}</div>
      ))}
      <h3 className="form-section-title">Class Modification</h3>
      <div className="field-grid three">
        <div className="field">
          <label htmlFor="rbd-code">RBD Code *</label>
          <select id="rbd-code" className={cls('code')} value={v.code.toUpperCase()} onChange={(e) => set('code', e.target.value)} disabled={!!row}>
            <option value="">Select</option>
            {LETTERS.map((l) => <option key={l} value={l} disabled={takenCodes.includes(l)}>{l}{takenCodes.includes(l) ? ' (in use)' : ''}</option>)}
          </select>
          {errors.code ? err('code') : row && <div className="field-hint">Code can’t change once templates or bookings use it</div>}
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label htmlFor="rbd-name">RBD Name *</label>
          <input id="rbd-name" className={cls('name')} placeholder="e.g. Premium Economy" value={v.name} onChange={(e) => set('name', e.target.value)} />
          {err('name')}
        </div>
        <div className="field">
          <label htmlFor="rbd-level"><LevelInfo /> RBD Level *</label>
          <input id="rbd-level" type="number" min="0" max="200" className={cls('level')} placeholder="0–200" value={v.level} onChange={(e) => set('level', e.target.value)} />
          {errors.level ? err('level') : tier && <div className="field-hint"><span className={`tier-chip ${tier.className}`}>{tier.label}</span></div>}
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
          <label htmlFor="rbd-status">Status *</label>
          <select id="rbd-status" className={cls('status')} value={v.status} onChange={(e) => set('status', e.target.value as ActiveStatus)}>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
          {err('status')}
        </div>
        <div className="field">
          <label htmlFor="rbd-ffp">FFP Class *</label>
          <select id="rbd-ffp" className={cls('ffpClass')} value={v.ffpClass} onChange={(e) => set('ffpClass', e.target.value as FfpClass)}>
            {Object.entries(FFP_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {err('ffpClass')}
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label htmlFor="rbd-max" title="Maximum availability displayed in the booking engine">Max Availability in Booking Engine</label>
          <input id="rbd-max" type="number" min="0" className={cls('maxAvailability')} placeholder="No cap" value={v.maxAvailability} onChange={(e) => set('maxAvailability', e.target.value)} />
          {err('maxAvailability')}
        </div>
      </div>

      <h3 className="form-section-title">Combinability &amp; Time Limit Template</h3>
      <div className="tl-ctl-bar">
        <label htmlFor="rbd-comb" className="mb-0 fw-semibold small">Combinability Type:</label>
        <select id="rbd-comb" className={cls('combinability')} style={{ width: 200 }} value={v.combinability} onChange={(e) => set('combinability', e.target.value as Combinability)}>
          {Object.entries(COMBINABILITY_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <span className="ms-auto d-flex gap-2">
          <button type="button" className="btn-app btn-app-outline" onClick={() => setShowTemplates(true)}><i className="fa-solid fa-copy" /> Templates</button>
          <button type="button" className="btn-app btn-app-outline" onClick={() => setShowHistory(true)}><i className="fa-solid fa-clock-rotate-left" /> History</button>
        </span>
      </div>
      {err('combinability')}
      <div className="tpl-line">
        <input className="input-app" readOnly value={templateName ?? 'No template selected'} aria-label="Template name" />
        <button type="button" className="btn-app btn-app-outline" onClick={() => toggleGlobal(!globalEdit)}>
          {globalEdit ? <><i className="fa-solid fa-xmark" /> Cancel Editing</> : <><i className="fa-solid fa-pen" /> Edit Template</>}
        </button>
      </div>

      <h3 className="form-section-title">Time Limit Template Configuration</h3>
      <div className={`tl-editor${tlEnabled ? '' : ' disabled'}`}>
        <div className="tl-head">
          <label className="switch">
            <input type="checkbox" checked={tlEnabled} onChange={(e) => setTlEnabled(e.target.checked)} />
            <span>{tlEnabled ? 'Time limits enabled' : 'Time limits disabled'}</span>
          </label>
        </div>
        <div className="tl-tabs" role="tablist">
          {CHANNEL_KEYS.map((c) => (
            <button key={c} type="button" role="tab" aria-selected={active === c} className={`tl-tab${active === c ? ' active' : ''}`} onClick={() => setActive(c)}>
              <i className={`fa-solid ${CHANNEL_ICON[c]}`} /> {CHANNEL_NAME[c]}
              <span className="tl-count">{ch[c].rows.length}</span>
            </button>
          ))}
        </div>
        <div className="tl-current">
          <span>Currently editing: <strong>{CHANNEL_NAME[active]}</strong> settings</span>
          {active !== 'backOffice' && (
            <button type="button" className="btn-app btn-app-outline" onClick={() => copyFromBackOffice(active)}>
              <i className="fa-solid fa-copy" /> {cur.saved.length ? 'Copy from Back Office (overwrite)' : 'Copy from Back Office'}
            </button>
          )}
        </div>
        {channelErrs.map((m) => <div key={m} className="field-error mb-2"><i className="fa-solid fa-circle-exclamation" /> {m}</div>)}
        <div className="tl-table-wrap">
          <table className="tl-table">
            <thead>
              <tr><th colSpan={2}>Booking Period Before Flight</th><th colSpan={2}>Time Limit</th><th /></tr>
              <tr><th>From</th><th>To</th><th>After Booking</th><th>Before Flight</th><th /></tr>
            </thead>
            <tbody>
              {cur.rows.length === 0 && <tr><td colSpan={5} className="tl-empty">No rows for this channel.</td></tr>}
              {cur.rows.map((r, i) => {
                const ro = !cur.editing
                const rowErr = Object.entries(errors).filter(([k, m]) => m && (k === `timeLimits.${active}.${i}` || k.startsWith(`timeLimits.${active}.${i}.`))).map(([, m]) => m).join(' · ')
                return [
                  <tr key={i} className={rowErr ? 'has-error' : undefined}>
                    {cell(r.fromValue, r.fromUnit, 'From', true)}
                    {cell(r.toValue, r.toUnit, 'To', ro, (x, u) => editRows(active, (rs) => rs.map((q, j) => (j === i ? { ...q, toValue: x, toUnit: u } : q))))}
                    {cell(r.afterValue, r.afterUnit, 'After booking', ro, (x, u) => editRows(active, (rs) => rs.map((q, j) => (j === i ? { ...q, afterValue: x, afterUnit: u } : q))))}
                    {cell(r.beforeValue, r.beforeUnit, 'Before flight', ro, (x, u) => editRows(active, (rs) => rs.map((q, j) => (j === i ? { ...q, beforeValue: x, beforeUnit: u } : q))))}
                    <td>
                      <button type="button" className="action-btn action-btn-delete" title="Remove row" disabled={ro} onClick={() => editRows(active, (rs) => rs.filter((_, j) => j !== i))}><i className="fa-solid fa-trash" /></button>
                    </td>
                  </tr>,
                  rowErr && <tr key={`${i}-e`} className="tl-err-row"><td colSpan={5}><i className="fa-solid fa-circle-exclamation" /> {rowErr}</td></tr>,
                ]
              })}
            </tbody>
          </table>
        </div>
        <div className="tl-actions">
          <button type="button" className="btn-app btn-app-outline btn-sm-app" disabled={!cur.editing} onClick={() => editRows(active, (rs) => [...rs, blankRow(rs[rs.length - 1])])}><i className="fa-solid fa-plus" /> Add New Row</button>
          <span className="ms-auto d-flex gap-2 flex-wrap">
            <button type="button" className="btn-app btn-app-outline btn-sm-app" disabled={!cur.editing} onClick={() => setDeletePending(active)}><i className="fa-solid fa-trash" /> Delete {CHANNEL_NAME[active]} Data</button>
            <button type="button" className="btn-app btn-app-outline btn-sm-app" onClick={() => toggleEdit(active, !cur.editing)}>
              {cur.editing ? <><i className="fa-solid fa-xmark" /> Cancel</> : <><i className="fa-solid fa-pen" /> Edit {CHANNEL_NAME[active]}</>}
            </button>
            <button type="button" className="btn-app btn-app-info btn-sm-app" disabled={!cur.editing} onClick={() => setSavePending(active)}><i className="fa-solid fa-floppy-disk" /> Save {CHANNEL_NAME[active]}</button>
          </span>
        </div>
      </div>

      {row && (
        <div className="rbd-audit">
          <span><i className="fa-solid fa-circle-plus" /> Created <strong>{row.createdAt ? new Date(row.createdAt).toLocaleDateString('en-GB') : '—'}</strong> by <span className="badge-user">{row.createdBy || 'Admin User'}</span></span>
          <span><i className="fa-solid fa-pen" /> Modified <strong>{row.updatedAt ? new Date(row.updatedAt).toLocaleDateString('en-GB') : '—'}</strong> by <span className="badge-user">{row.updatedBy || 'Admin User'}</span></span>
        </div>
      )}

      <TemplatesModal show={showTemplates} selectedName={templateName} onClose={() => setShowTemplates(false)} onSelect={applyTemplate} />
      <HistoryModal show={showHistory} onClose={() => setShowHistory(false)} />
      <ConfirmModal
        show={savePending !== null}
        title={savePending && validateRows(ch[savePending].rows).length ? 'Please fix the following' : `Save ${savePending ? CHANNEL_NAME[savePending] : ''} changes?`}
        confirmLabel={savePending && validateRows(ch[savePending].rows).length ? 'Okay, got it' : 'Yes, Save'}
        onCancel={() => setSavePending(null)}
        onConfirm={() => {
          if (!savePending) return
          const c = savePending
          if (validateRows(ch[c].rows).length) return setSavePending(null)
          patch(c, { saved: ch[c].rows.map((x) => ({ ...x })), editing: false })
          setSavePending(null)
          toast.success(`${CHANNEL_NAME[c]} changes saved.`)
        }}
      >
        {savePending && (validateRows(ch[savePending].rows).length ? (
          <>
            <p>{CHANNEL_NAME[savePending]} cannot be saved until these are resolved:</p>
            <ul className="mb-0">{validateRows(ch[savePending].rows).map((e, i) => <li key={i}>{e}</li>)}</ul>
          </>
        ) : (
          <p className="mb-0"><strong>{ch[savePending].rows.length} time-limit row{ch[savePending].rows.length === 1 ? '' : 's'}</strong> will be saved for <strong>{CHANNEL_NAME[savePending]}</strong>.</p>
        ))}
      </ConfirmModal>
      <ConfirmModal
        show={deletePending !== null}
        title={`Delete ${deletePending ? CHANNEL_NAME[deletePending] : ''} data?`}
        confirmLabel="Yes, Delete"
        variant="danger"
        onCancel={() => setDeletePending(null)}
        onConfirm={() => {
          if (!deletePending) return
          const c = deletePending
          patch(c, { rows: [], saved: [] })
          setDeletePending(null)
          toast.success(`${CHANNEL_NAME[c]} data deleted.`)
        }}
      >
        {deletePending && (
          <>
            <p>All <strong>{ch[deletePending].rows.length} time-limit row{ch[deletePending].rows.length === 1 ? '' : 's'}</strong> configured for <strong>{CHANNEL_NAME[deletePending]}</strong> will be permanently removed from this RBD.</p>
            <p className="mb-0 small text-muted"><i className="fa-solid fa-triangle-exclamation" /> This action cannot be undone.</p>
          </>
        )}
      </ConfirmModal>
    </SidePanel>
  )
}
