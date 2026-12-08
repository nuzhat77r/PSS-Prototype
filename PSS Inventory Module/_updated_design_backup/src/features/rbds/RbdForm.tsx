import { useState } from 'react'
import type { Combinability, FfpClass, Rbd, RbdInput, RbdTemplate, SalesChannelKey } from '@/api/types'
import { fieldErrors } from '@/utils/apiErrors'
import { HistoryModal, DeleteChannelModal, SaveChannelModal, TemplatesModal } from './RbdModals'
import { LevelGuide, useStableTooltip } from './StableTooltip'
import { rbdHooks } from './hooks'
import { COMBINABILITY_LABEL } from './rbdMeta'
import { CHANNEL_ICON, CHANNEL_KEYS, CHANNEL_NAME, UNITS, rowToRule, ruleToRow, syncFrom, validateRows, type TlRow, type Unit } from './timeLimits'

export type Notify = (message: string, type: 'success' | 'error' | 'info') => void

const COMB_OPTIONS = (Object.keys(COMBINABILITY_LABEL) as Combinability[]).map((k) => ({ value: k, label: COMBINABILITY_LABEL[k] }))

interface ChState {
  /** What the table shows (edited live). */
  rows: TlRow[]
  /** Last saved/loaded rows: Cancel on a channel goes back to these. */
  saved: TlRow[]
  editing: boolean
}
type Channels = Record<SalesChannelKey, ChState>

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

export function RbdForm({ row, all, notify, onClose, onSaved }: { row: Rbd | null; all: Rbd[]; notify: Notify; onClose: () => void; onSaved: () => void }) {
  const save = rbdHooks.useSave()
  const [name, setName] = useState(row?.name ?? '')
  const [code, setCode] = useState(row?.code ?? '')
  const [level, setLevel] = useState(row ? String(row.level) : '')
  const [broadcast, setBroadcast] = useState<'' | 'Yes' | 'No'>(row ? (row.broadcastToGds ? 'Yes' : 'No') : '')
  const [status, setStatus] = useState<'' | 'active' | 'deactivated'>(row ? (row.status === 'active' ? 'active' : 'deactivated') : '')
  const [ffp, setFfp] = useState<'' | FfpClass>(row?.ffpClass ?? '')
  const [maxAvail, setMaxAvail] = useState(row?.maxAvailability != null ? String(row.maxAvailability) : '')
  const [comb, setComb] = useState<Combinability>(row?.combinability ?? 'NOT_APPLICABLE')
  const [templateName, setTemplateName] = useState<string | null>(row?.templateName ?? null)
  const [tlEnabled, setTlEnabled] = useState(row ? row.timeLimits?.enabled !== false : true)
  const [ch, setCh] = useState<Channels>(() => (row ? channelsOf(row) : emptyChannels()))
  const [active, setActive] = useState<SalesChannelKey>('backOffice')
  const [globalEdit, setGlobalEdit] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [savePending, setSavePending] = useState<SalesChannelKey | null>(null)
  const [deletePending, setDeletePending] = useState<SalesChannelKey | null>(null)
  const guide = useStableTooltip(true)

  const patch = (c: SalesChannelKey, p: Partial<ChState>) => setCh((s) => ({ ...s, [c]: { ...s[c], ...p } }))
  const editRows = (c: SalesChannelKey, fn: (rows: TlRow[]) => TlRow[]) => setCh((s) => ({ ...s, [c]: { ...s[c], rows: syncFrom(fn(s[c].rows)) } }))
  const toggleEdit = (c: SalesChannelKey, on: boolean) => setCh((s) => ({ ...s, [c]: { ...s[c], editing: on, rows: !on && s[c].editing ? s[c].saved.map((x) => ({ ...x })) : s[c].rows } }))
  const toggleGlobal = (on: boolean) => {
    setGlobalEdit(on)
    CHANNEL_KEYS.forEach((c) => toggleEdit(c, on))
  }
  const copyFromBackOffice = (to: SalesChannelKey) => {
    if (!ch.backOffice.saved.length) return notify('Back Office has no data to copy.', 'error')
    const rows = ch.backOffice.saved.map((x) => ({ ...x }))
    patch(to, { rows, saved: rows.map((x) => ({ ...x })) })
    notify('Copied from Back Office to ' + CHANNEL_NAME[to] + '.', 'success')
  }

  const applyTemplate = (t: RbdTemplate) => {
    setTemplateName(t.name)
    setShowTemplates(false)
  }

  const submit = () => {
    const err = (m: string) => { notify(m, 'error'); return false }
    if (!name.trim()) return err('RBD Name required')
    if (!/^[A-Za-z]$/.test(code.trim())) return err('RBD Code must be a single letter')
    if (all.find((r) => r.id !== row?.id && r.code.toLowerCase() === code.trim().toLowerCase())) return err('RBD Code already exists')
    if (level === '' || !Number.isInteger(Number(level)) || Number(level) < 0 || Number(level) > 200) return err('RBD Level 0-200')
    if (!broadcast || !status || !ffp || !comb) return err('All fields required')
    if (maxAvail !== '' && (!Number.isInteger(Number(maxAvail)) || Number(maxAvail) < 0)) return err('Max Availability must be a whole number (0 or more)')
    if (tlEnabled) {
      for (const c of CHANNEL_KEYS) {
        if (!ch[c].rows.length) continue
        const errors = validateRows(ch[c].rows)
        if (errors.length) {
          setActive(c)
          return err(CHANNEL_NAME[c] + ': ' + errors[0])
        }
      }
    }
    const input: RbdInput = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      level: Number(level),
      broadcastToGds: broadcast === 'Yes',
      status: status === 'active' ? 'active' : 'inactive',
      ffpClass: ffp as FfpClass,
      maxAvailability: maxAvail === '' ? null : Number(maxAvail),
      combinability: comb,
      templateName,
      timeLimits: { enabled: tlEnabled, channels: Object.fromEntries(CHANNEL_KEYS.map((c) => [c, ch[c].rows.map(rowToRule)])) as Record<SalesChannelKey, ReturnType<typeof rowToRule>[]> },
    }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: () => {
          notify(row ? 'RBD updated successfully.' : 'RBD added successfully.', 'success')
          onSaved()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          notify(fe ? Object.values(fe)[0] : e.message, 'error')
        },
      },
    )
    return true
  }

  const cur = ch[active]

  return (
    <div className="right-panel" id="rightPanel">
      <div className="form-panel-header">
        <h2 className="form-panel-title"><i className={`fas ${row ? 'fa-edit' : 'fa-plus-circle'}`} /> {row ? `Edit RBD: ${row.code}` : 'Add New RBD'}</h2>
        <button className="close-form-btn" onClick={onClose}><i className="fas fa-times" /></button>
      </div>
      <div className="form-panel-content">
        <div className="full-form-container">
          <form onSubmit={(e) => e.preventDefault()}>
            <div className="full-form-section section-class-mod">
              <h3 className="full-section-title"><i className="fas fa-edit" />Class Modification</h3>
              <div className="full-form-grid">
                <div className="full-form-group"><label htmlFor="fullRbdName" className="full-form-label required">RBD Name</label><input type="text" id="fullRbdName" className="full-form-control" placeholder="e.g., Premium Economy" required value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="full-form-group"><label htmlFor="fullRbdCode" className="full-form-label required">RBD Code</label><input type="text" id="fullRbdCode" className="full-form-control" placeholder="e.g., A" required maxLength={1} style={{ textTransform: 'uppercase' }} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></div>
                <div className="full-form-group">
                  <label htmlFor="fullRbdLevel" className="full-form-label with-info required">RBD Level<i className="fas fa-info-circle full-form-info-icon" {...(guide.iconProps as object)} /></label>
                  <input type="number" id="fullRbdLevel" className="full-form-control" placeholder="0-200" required min={0} max={200} value={level} onChange={(e) => setLevel(e.target.value)} />
                  <div className={`form-level-info-tooltip side-tip${guide.active ? ' active' : ''}`} {...(guide.tipProps as object)}><LevelGuide /></div>
                </div>
                <div className="full-form-group"><label htmlFor="fullBroadcastGDS" className="full-form-label required">Broadcast to GDS</label><select id="fullBroadcastGDS" className="full-form-control" required value={broadcast} onChange={(e) => setBroadcast(e.target.value as 'Yes' | 'No')}><option value="" disabled>Yes / No</option><option value="Yes">Yes</option><option value="No">No</option></select></div>
                <div className="full-form-group"><label htmlFor="fullStatus" className="full-form-label required">Status</label><select id="fullStatus" className="full-form-control" required value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'deactivated')}><option value="" disabled>Active / Deactivated</option><option value="active">Active</option><option value="deactivated">Deactivated</option></select></div>
                <div className="full-form-group"><label htmlFor="fullFfpClass" className="full-form-label required">FFP Class</label><select id="fullFfpClass" className="full-form-control" required value={ffp} onChange={(e) => setFfp(e.target.value as FfpClass)}><option value="" disabled>No FFP / FFP only</option><option value="NO_FFP">No FFP</option><option value="FFP_ONLY">FFP only</option></select></div>
                <div className="full-form-group span-2"><label htmlFor="fullMaxAvailability" className="full-form-label" title="Maximum Availability Displayed in Booking Engine">Max Availability in Booking Engine</label><input type="number" id="fullMaxAvailability" className="full-form-control" placeholder="Enter number" min={0} value={maxAvail} onChange={(e) => setMaxAvail(e.target.value)} /></div>
              </div>
            </div>

            <div className={`full-form-section${tlEnabled ? '' : ' tl-disabled-state'}`}>
              <div className="combinability-header-section">
                <div className="combinability-header">
                  <div className="combinability-header-left">
                    <h3>Combinability Type:</h3>
                    <div className="dropdown-container">
                      <select className="dropdown-select" value={comb} onChange={(e) => setComb(e.target.value as Combinability)}>
                        {COMB_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="combinability-header-right">
                    <button type="button" className="templates-btn" onClick={() => setShowTemplates(true)}><i className="fas fa-copy" />Templates</button>
                    <button type="button" className="history-btn" onClick={() => setShowHistory(true)}><i className="fas fa-history" />History</button>
                  </div>
                </div>
              </div>
              <div className="template-name-field">
                <div className="template-name-input-group">
                  <input type="text" className="template-name-input" placeholder="No template selected" readOnly value={templateName ?? 'No template selected'} />
                  <button type="button" className={`edit-template-btn${globalEdit ? ' editing' : ''}`} onClick={() => toggleGlobal(!globalEdit)}>
                    {globalEdit ? <><i className="fas fa-times" /> Cancel Editing</> : <><i className="fas fa-edit" /> Edit Template</>}
                  </button>
                </div>
              </div>
              <div className="template-config-header">
                <div className="template-config-title-row">
                  <h3 className="template-config-title"><i className="fas fa-clock" />Time Limit Template Configuration</h3>
                  <div className="time-limit-toggle">
                    <button type="button" className={`tl-toggle-btn tl-enable${tlEnabled ? ' active' : ''}`} onClick={() => setTlEnabled(true)}><i className="fas fa-check-circle" />Enable</button>
                    <button type="button" className={`tl-toggle-btn tl-disable${tlEnabled ? '' : ' active'}`} onClick={() => setTlEnabled(false)}><i className="fas fa-ban" />Disable</button>
                  </div>
                </div>
                <div className="template-channels-selection">
                  {CHANNEL_KEYS.map((c) => (
                    <button key={c} type="button" className={`template-channel-btn${active === c ? ' active' : ''}`} onClick={() => setActive(c)}><i className={`fas ${CHANNEL_ICON[c]}`} />{CHANNEL_NAME[c]}</button>
                  ))}
                </div>
              </div>
              <div className="current-channel-indicator">
                <span>Currently editing: <strong>{CHANNEL_NAME[active]}</strong> settings</span>
                <button type="button" className="copy-backoffice-btn" style={{ display: active === 'backOffice' ? 'none' : 'flex' }} onClick={() => copyFromBackOffice(active)}>
                  <i className="fas fa-copy" /> {cur.saved.length ? 'Copy from Back Office (overwrite)' : 'Copy from Back Office'}
                </button>
              </div>
              {CHANNEL_KEYS.map((c) => {
                const st = ch[c]
                const ro = !st.editing
                return (
                  <div key={c} id={`${c}Content`} className={`combinability-content${active === c ? ' active' : ''}`}>
                    <div className="combined-table-container">
                      <table className="combined-table">
                        <thead>
                          <tr><th colSpan={2}>Booking Period Before Flight</th><th colSpan={2}>Time Limit</th><th /></tr>
                          <tr><th>From</th><th>To</th><th>After Booking</th><th>Before Flight</th><th /></tr>
                        </thead>
                        <tbody>
                          {st.rows.map((r, i) => (
                            <tr key={i}>
                              <ValueCell value={r.fromValue} unit={r.fromUnit} readOnly />
                              <ValueCell value={r.toValue} unit={r.toUnit} readOnly={ro} onChange={(v, u) => editRows(c, (rs) => rs.map((x, j) => (j === i ? { ...x, toValue: v, toUnit: u } : x)))} />
                              <ValueCell value={r.afterValue} unit={r.afterUnit} readOnly={ro} onChange={(v, u) => editRows(c, (rs) => rs.map((x, j) => (j === i ? { ...x, afterValue: v, afterUnit: u } : x)))} />
                              <ValueCell value={r.beforeValue} unit={r.beforeUnit} readOnly={ro} onChange={(v, u) => editRows(c, (rs) => rs.map((x, j) => (j === i ? { ...x, beforeValue: v, beforeUnit: u } : x)))} />
                              <td className="action-cell">
                                <button type="button" className={`delete-icon-btn${ro ? ' readonly' : ''}`} onClick={() => !ro && editRows(c, (rs) => rs.filter((_, j) => j !== i))}><i className="fas fa-trash-alt" /></button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <button type="button" className={`add-row-btn${ro ? ' readonly' : ''}`} onClick={() => !ro && editRows(c, (rs) => [...rs, blankRow(rs[rs.length - 1])])}><i className="fas fa-plus" />Add New Row</button>
                    </div>
                    <div className="channel-actions">
                      <button type="button" className={`delete-channel-btn${ro ? ' readonly' : ''}`} onClick={() => !ro && setDeletePending(c)}><i className="fas fa-trash" />Delete {CHANNEL_NAME[c]} Data</button>
                      <button type="button" className={`edit-channel-btn${st.editing ? ' edit-mode' : ''}`} onClick={() => toggleEdit(c, !st.editing)}>
                        {st.editing ? <><i className="fas fa-times" /> Cancel</> : <><i className="fas fa-edit" /> Edit {CHANNEL_NAME[c]}</>}
                      </button>
                      <button type="button" className={`save-channel-btn${ro ? ' readonly' : ''}`} onClick={() => !ro && setSavePending(c)}><i className="fas fa-save" />Save {CHANNEL_NAME[c]}</button>
                    </div>
                  </div>
                )
              })}
            </div>
          </form>
        </div>
      </div>
      {row && (
        <div className="rbd-audit-info" style={{ display: 'flex' }}>
          <div className="rbd-audit-line"><i className="fas fa-circle-plus" /><span>Created <strong>{row.createdAt ? new Date(row.createdAt).toLocaleDateString('en-GB') : '—'}</strong> by</span><span className="rbd-audit-badge">{row.createdBy || 'Admin User'}</span></div>
          <div className="rbd-audit-line"><i className="fas fa-pen" /><span>Modified <strong>{row.updatedAt ? new Date(row.updatedAt).toLocaleDateString('en-GB') : '—'}</strong> by</span><span className="rbd-audit-badge">{row.updatedBy || 'Admin User'}</span></div>
        </div>
      )}
      <div className="form-actions-split">
        <button type="button" className="btn-cancel-split" onClick={() => { onClose(); notify('Form cancelled.', 'info') }}><i className="fas fa-times" />Cancel</button>
        <button type="button" className="btn-save-split" disabled={save.isPending} onClick={submit}><i className="fas fa-save" />{row ? 'Update RBD' : 'Add RBD'}</button>
      </div>

      <TemplatesModal show={showTemplates} selectedName={templateName} onClose={() => setShowTemplates(false)} onSelect={applyTemplate} notify={notify} />
      <HistoryModal show={showHistory} onClose={() => setShowHistory(false)} />
      <SaveChannelModal
        channelName={savePending ? CHANNEL_NAME[savePending] : null}
        count={savePending ? ch[savePending].rows.length : 0}
        errors={savePending ? validateRows(ch[savePending].rows) : []}
        onCancel={() => setSavePending(null)}
        onConfirm={() => {
          if (!savePending) return
          const c = savePending
          patch(c, { saved: ch[c].rows.map((x) => ({ ...x })), editing: false })
          setSavePending(null)
          notify(`${CHANNEL_NAME[c]} changes saved.`, 'success')
        }}
      />
      <DeleteChannelModal
        channelName={deletePending ? CHANNEL_NAME[deletePending] : null}
        count={deletePending ? ch[deletePending].rows.length : 0}
        onCancel={() => setDeletePending(null)}
        onConfirm={() => {
          if (!deletePending) return
          const c = deletePending
          patch(c, { rows: [], saved: [] })
          setDeletePending(null)
          notify(`${CHANNEL_NAME[c]} data deleted.`, 'success')
        }}
      />
    </div>
  )
}

function ValueCell({ value, unit, readOnly, onChange }: { value: string; unit: Unit; readOnly?: boolean; onChange?: (v: string, u: Unit) => void }) {
  return (
    <td className="value-cell">
      <div>
        <input type="number" value={value} readOnly={readOnly} className={readOnly ? 'readonly' : undefined} onChange={(e) => onChange?.(e.target.value, unit)} />
        <select value={unit} disabled={readOnly} className={readOnly ? 'readonly' : undefined} onChange={(e) => onChange?.(value, e.target.value as Unit)}>
          {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
      </div>
    </td>
  )
}
