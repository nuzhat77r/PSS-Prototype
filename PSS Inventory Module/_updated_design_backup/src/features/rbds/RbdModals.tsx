import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi, rbdHistoryApi } from '@/api/endpoints'
import type { ActivityLogEntry, RbdTemplate, RbdTimeLimitHistoryEntry, SalesChannelKey } from '@/api/types'
import { exportCsv } from '@/utils/exportCsv'
import { RBD_ENTITY, rbdTemplateHooks } from './hooks'
import { fmtMinutes } from './timeLimits'

type Notify = (message: string, type: 'success' | 'error' | 'info') => void

const Overlay = ({ id, className, active, onClose, children }: { id: string; className?: string; active: boolean; onClose?: () => void; children: React.ReactNode }) => (
  <div className={`modal-overlay${className ? ' ' + className : ''}${active ? ' active' : ''}`} id={id} onClick={(e) => onClose && e.target === e.currentTarget && onClose()}>
    {children}
  </div>
)

/** Esc closes whichever of these modals is open. */
export function useEscape(onEsc: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onEsc()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onEsc, enabled])
}

// ---------- Delete RBD ----------

export function DeleteRbdModal({ message, onCancel, onConfirm }: { message: string | null; onCancel: () => void; onConfirm: () => void }) {
  useEscape(onCancel, message !== null)
  return (
    <Overlay id="deleteModal" active={message !== null}>
      <div className="modal-content">
        <div className="modal-header">
          <div className="modal-icon"><i className="fas fa-exclamation-triangle" /></div>
          <h3 className="modal-title">Confirm Deletion</h3>
          <button className="modal-close" onClick={onCancel}><i className="fas fa-times" /></button>
        </div>
        <p className="modal-message">{message ?? 'Are you sure you want to delete this RBD? This action cannot be undone.'}</p>
        <div className="modal-actions">
          <button className="btn-modal btn-modal-cancel" onClick={onCancel}>Cancel</button>
          <button className="btn-modal btn-modal-delete" onClick={onConfirm}>Delete</button>
        </div>
      </div>
    </Overlay>
  )
}

// ---------- Activity log (card design) ----------

type LogType = 'created' | 'updated' | 'deleted' | 'other'
const logType = (l: ActivityLogEntry): LogType => (l.action === 'create' ? 'created' : l.action === 'delete' ? 'deleted' : l.action === 'update' || l.action === 'status' ? 'updated' : 'other')
const ICON: Record<LogType, string> = { created: 'fa-plus', updated: 'fa-edit', deleted: 'fa-trash', other: 'fa-info' }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function ActivityLogModal({ show, onClose }: { show: boolean; onClose: () => void }) {
  const [filter, setFilter] = useState<'all' | LogType>('all')
  const [search, setSearch] = useState('')
  const { data } = useQuery({ queryKey: ['activity-logs', RBD_ENTITY, '', undefined], queryFn: () => activityLogsApi.list(RBD_ENTITY, '', undefined), enabled: show })
  useEscape(onClose, show)
  useEffect(() => {
    if (show) {
      setFilter('all')
      setSearch('')
    }
  }, [show])

  const logs = data ?? []
  const count = (t: LogType) => logs.filter((l) => logType(l) === t).length
  const filtered = useMemo(() => {
    const s = search.toLowerCase()
    return logs.filter((l) => (filter === 'all' || logType(l) === filter) && (!s || `${l.entityLabel} ${l.action} ${l.user}`.toLowerCase().includes(s)))
  }, [logs, filter, search])

  const download = () => {
    exportCsv(
      `RBD_Activity_Logs_${new Date().toISOString().slice(0, 19).replace(/[:]/g, '-')}.csv`,
      [
        { header: 'Timestamp', value: (l: ActivityLogEntry) => new Date(l.timestamp).toLocaleString() },
        { header: 'Action', value: (l) => cap(logType(l)) },
        { header: 'RBD', value: (l) => l.entityLabel },
        { header: 'Details', value: (l) => l.details },
        { header: 'User', value: (l) => l.user },
      ],
      logs,
    )
  }

  return (
    <Overlay id="activityLogModal" active={show} onClose={onClose}>
      <div className="modal-content" style={{ maxWidth: 860, padding: 0, borderRadius: 16, overflow: 'hidden' }}>
        <div className="al-modal-header">
          <div className="al-header-top">
            <div className="al-header-title-wrap">
              <div className="al-header-icon"><i className="fas fa-history" /></div>
              <div>
                <div className="al-header-title">Activity Log</div>
                <div className="al-header-sub">Track all RBD configuration changes</div>
              </div>
            </div>
            <button className="al-close-btn" onClick={onClose}><i className="fas fa-times" /></button>
          </div>
          <div className="al-summary-badges">
            <div className="al-badge al-badge-added"><i className="fas fa-plus" /> Added <span>{count('created')}</span></div>
            <div className="al-badge al-badge-edited"><i className="fas fa-edit" /> Edited <span>{count('updated')}</span></div>
            <div className="al-badge al-badge-deleted"><i className="fas fa-trash" /> Deleted <span>{count('deleted')}</span></div>
            <div className="al-badge al-badge-export"><i className="fas fa-download" /> Exports <span>0</span></div>
          </div>
        </div>
        <div className="al-filter-bar">
          <div className="al-filter-tabs">
            {([['all', 'All'], ['created', 'Added'], ['updated', 'Edited'], ['deleted', 'Deleted'], ['other', 'Export']] as const).map(([k, label]) => (
              <button key={k} className={`al-filter-tab${filter === k ? ' active' : ''}`} onClick={() => setFilter(k)}>{label}</button>
            ))}
          </div>
          <div className="al-search-box">
            <i className="fas fa-search" />
            <input type="text" placeholder="Search logs..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="al-cards-list">
          {!filtered.length ? (
            <div style={{ textAlign: 'center', padding: 30, color: '#94a3b8' }}>No activity logs found.</div>
          ) : (
            filtered.slice(0, 50).map((l) => {
              const t = logType(l)
              return (
                <div className="al-card" key={l.id}>
                  <div className={`al-card-icon ${t}`}><i className={`fas ${ICON[t]}`} /></div>
                  <div className="al-card-body">
                    <span className={`al-card-action-badge ${t}`}>{t.toUpperCase()}</span>
                    <div className="al-card-title">RBD Configuration {cap(t)}</div>
                    <div className="al-card-detail">{l.entityLabel} {l.details}</div>
                  </div>
                  <div className="al-card-meta"><i className="fas fa-user-circle" /> {l.user}&nbsp;&nbsp;<i className="fas fa-clock" /> {new Date(l.timestamp).toLocaleString()}</div>
                </div>
              )
            })
          )}
        </div>
        <div className="al-modal-footer">
          <span className="al-entry-count">{filtered.length} entries</span>
          <button className="al-export-btn" onClick={download}><i className="fas fa-download" /> Export Log</button>
        </div>
      </div>
    </Overlay>
  )
}

// ---------- Time-limit history ----------

const CHANNEL_LABEL: Record<SalesChannelKey, { label: string; cls: string }> = {
  backOffice: { label: 'Back Office (0)', cls: 'back' },
  frontOffice: { label: 'Front Office (1)', cls: 'front' },
  extranetAgency: { label: 'Extranet (2)', cls: 'extranet' },
  gds: { label: 'GDS (3)', cls: 'gds' },
}
const FILTER_CHANNEL: Record<string, SalesChannelKey> = { BackOffice: 'backOffice', FrontOffice: 'frontOffice', Extranet: 'extranetAgency', GDS: 'gds' }

const Dur = ({ v }: { v: number }) => {
  const f = fmtMinutes(v)
  return <div className="history-dur">{f.main}{f.sub && <small>{f.sub}</small>}</div>
}
const Person = ({ s }: { s: string }) => {
  const m = s.match(/^(.*?)\s*\((\d+)\)\s*$/)
  return m ? <div className="history-person">{m[1]}<small>ID {m[2]}</small></div> : <div className="history-person">{s}</div>
}
const stamp = (iso: string) => iso.slice(0, 19).replace('T', ' ')
const DateCell = ({ iso }: { iso: string }) => {
  const [d, tm] = stamp(iso).split(' ')
  return <div className="history-date">{d}{tm && <small>{tm}</small>}</div>
}

export function HistoryModal({ show, onClose }: { show: boolean; onClose: () => void }) {
  const [channel, setChannel] = useState('all')
  const [search, setSearch] = useState('')
  const { data } = useQuery({ queryKey: ['rbd-time-limit-history'], queryFn: () => rbdHistoryApi.list({ pageSize: 1000 }), enabled: show })
  useEscape(onClose, show)
  const all = data?.items ?? []
  const filtered = useMemo(() => {
    const s = search.toLowerCase()
    return all.filter((i) => (channel === 'all' || i.channel === FILTER_CHANNEL[channel]) && (!s || i.creator.toLowerCase().includes(s) || i.modifier.toLowerCase().includes(s)))
  }, [all, channel, search])

  const download = () =>
    exportCsv(
      `TimeLimitHistory_${new Date().toISOString().slice(0, 19).replace(/[:]/g, '-')}.csv`,
      [
        { header: 'DistributionChannel', value: (i: RbdTimeLimitHistoryEntry) => CHANNEL_LABEL[i.channel].label },
        { header: 'TimeFrameFrom', value: (i) => i.fromMinutes },
        { header: 'TimeFrameTo', value: (i) => i.toMinutes },
        { header: 'LimitBeforeFlight', value: (i) => i.beforeFlightMinutes },
        { header: 'LimitAfterBooking', value: (i) => i.afterBookingMinutes },
        { header: 'Creator', value: (i) => i.creator },
        { header: 'Created', value: (i) => stamp(i.created) },
        { header: 'Modifier', value: (i) => i.modifier },
        { header: 'Modified', value: (i) => stamp(i.modified) },
      ],
      all,
    )

  return (
    <Overlay id="historyModal" className="history-modal" active={show} onClose={onClose}>
      <div className="modal-content history-modal-content">
        <div className="history-modal-header">
          <div className="history-header-left">
            <div className="history-header-icon"><i className="fas fa-clock-rotate-left" /></div>
            <div>
              <div className="history-modal-title">Time Limit History</div>
              <div className="history-modal-sub">Audit trail of booking-period and time-limit changes</div>
            </div>
          </div>
          <button className="history-modal-close" onClick={onClose}><i className="fas fa-times" /></button>
        </div>
        <div className="history-modal-body">
          <div className="history-filters">
            <div className="history-filter-group">
              <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="all">All channels</option>
                <option value="BackOffice">Back Office</option>
                <option value="FrontOffice">Front Office</option>
                <option value="Extranet">Extranet</option>
                <option value="GDS">GDS</option>
              </select>
              <div className="history-search"><i className="fas fa-search" /><input type="text" placeholder="Search creator or modifier..." autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            </div>
            <span className="history-total">Total entries: <strong>{filtered.length}</strong></span>
          </div>
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Distribution<br />Channel</th><th>Time Frame<br />From</th><th>Time Frame<br />To</th><th>Limit Before<br />Flight</th><th>Limit After<br />Booking</th>
                  <th>Creator</th><th>Created</th><th>Modifier</th><th>Modified</th>
                </tr>
              </thead>
              <tbody>
                {!filtered.length ? (
                  <tr><td colSpan={9} className="history-empty">No history entries match your filters.</td></tr>
                ) : (
                  filtered.map((i) => (
                    <tr key={i.id}>
                      <td><span className={`history-chan ${CHANNEL_LABEL[i.channel].cls}`}>{CHANNEL_LABEL[i.channel].label}</span></td>
                      <td><Dur v={i.fromMinutes} /></td>
                      <td><Dur v={i.toMinutes} /></td>
                      <td><Dur v={i.beforeFlightMinutes} /></td>
                      <td><Dur v={i.afterBookingMinutes} /></td>
                      <td><Person s={i.creator} /></td>
                      <td><DateCell iso={i.created} /></td>
                      <td><Person s={i.modifier} /></td>
                      <td><DateCell iso={i.modified} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="history-footer"><button className="download-history-btn" onClick={download}><i className="fas fa-download" /> Download full history (Excel)</button></div>
        </div>
      </div>
    </Overlay>
  )
}

// ---------- Template management ----------

export function TemplatesModal({ show, selectedName, onClose, onSelect, notify }: { show: boolean; selectedName: string | null; onClose: () => void; onSelect: (t: RbdTemplate) => void; notify: Notify }) {
  const { data } = rbdTemplateHooks.useList({ pageSize: 1000 }, show)
  const save = rbdTemplateHooks.useSave()
  const remove = rbdTemplateHooks.useRemove()
  const templates = data?.items ?? []
  const [search, setSearch] = useState('')
  const [newName, setNewName] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [renaming, setRenaming] = useState<{ id: number; value: string } | null>(null)
  useEscape(onClose, show)

  useEffect(() => {
    if (show) {
      setSearch('')
      setNewName('')
      setRenaming(null)
      setSelectedId(templates.find((t) => t.name === selectedName)?.id ?? null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])

  const q = search.trim().toLowerCase()
  const shown = templates.filter((t) => !q || t.name.toLowerCase().includes(q))
  const sel = templates.find((t) => t.id === selectedId)

  const create = () => {
    const n = newName.trim()
    if (!n) return notify('Please enter a template name.', 'error')
    if (templates.some((x) => x.name.toLowerCase() === n.toLowerCase())) return notify('A template with this name already exists.', 'error')
    save.mutate({ input: { name: n, channels: {} } }, { onSuccess: (t) => { setNewName(''); setSelectedId(t.id) }, onError: (e) => notify(e.message, 'error') })
  }
  const commitRename = (t: RbdTemplate, commit: boolean) => {
    const nn = renaming?.value.trim() ?? ''
    setRenaming(null)
    if (!commit || !nn || nn === t.name) return
    if (templates.some((x) => x.id !== t.id && x.name.toLowerCase() === nn.toLowerCase())) return notify('A template with this name already exists.', 'error')
    save.mutate({ id: t.id, input: { name: nn, channels: t.channels } }, { onError: (e) => notify(e.message, 'error') })
  }
  const select = (t: RbdTemplate | undefined) => (t ? onSelect(t) : notify('Please select a template first.', 'error'))

  return (
    <Overlay id="templatesModal" className="templates-modal" active={show} onClose={onClose}>
      <div className="modal-content">
        <div className="modal-header">
          <h3 className="modal-title"><i className="fas fa-layer-group" /> Template Management</h3>
          <button className="modal-close" onClick={onClose}><i className="fas fa-times" /></button>
        </div>
        <div className="new-template-section">
          <input type="text" className="new-template-input" placeholder="New template name, e.g. Corporate Standard" maxLength={60} value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create() } }} />
          <button type="button" className="new-template-btn" onClick={create}><i className="fas fa-plus-circle" /> Create Template</button>
        </div>
        <div className="template-toolbar">
          <div className="template-search"><i className="fas fa-search" /><input type="text" placeholder="Search templates..." autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <span className="template-count">{q ? `${shown.length} of ${templates.length} templates` : `${templates.length} template${templates.length === 1 ? '' : 's'}`}</span>
        </div>
        <div className="templates-grid">
          {!shown.length ? (
            <div className="template-empty"><i className="fas fa-folder-open" />{q ? 'No templates match your search.' : 'No templates yet. Create one above.'}</div>
          ) : (
            shown.map((t) => {
              const ch = t.channels ? Object.keys(t.channels).length : 0
              return (
                <div
                  key={t.id}
                  className={`template-card ${t.id === selectedId ? 'selected' : ''}`}
                  onClick={(e) => { if (!(e.target as HTMLElement).closest('.template-actions') && !(e.target as HTMLElement).closest('.template-rename-input')) setSelectedId(t.id) }}
                  onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('.template-actions') && !(e.target as HTMLElement).closest('.template-rename-input')) select(t) }}
                >
                  <div className="template-radio"><i className="fas fa-check" /></div>
                  <div className="template-icon"><i className="fas fa-file-alt" /></div>
                  <div className="template-info">
                    {renaming?.id === t.id ? (
                      <input
                        type="text"
                        className="template-rename-input"
                        autoFocus
                        maxLength={60}
                        value={renaming.value}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setRenaming({ id: t.id, value: e.target.value })}
                        onKeyDown={(e) => { if (e.key === 'Enter') commitRename(t, true); else if (e.key === 'Escape') { e.stopPropagation(); commitRename(t, false) } }}
                        onBlur={() => commitRename(t, true)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <div className="template-name" title={t.name}>{t.name}</div>
                    )}
                    <div className="template-meta">ID: {t.id} · {ch} channel{ch === 1 ? '' : 's'}</div>
                  </div>
                  <div className="template-actions">
                    <button type="button" className="template-action-btn rename" title="Rename" onClick={(e) => { e.stopPropagation(); setRenaming({ id: t.id, value: t.name }) }}><i className="fas fa-pencil" /></button>
                    <button
                      type="button"
                      className="template-action-btn delete"
                      title="Delete"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (window.confirm(`Delete "${t.name}"?`)) remove.mutate(t.id, { onSuccess: () => selectedId === t.id && setSelectedId(null), onError: (er) => notify(er.message, 'error') })
                      }}
                    >
                      <i className="fas fa-trash" />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
        <div className="modal-footer-actions">
          <span className="template-selected-label">{sel ? <>Selected: <strong>{sel.name}</strong></> : 'No template selected'}</span>
          <button className="btn-modal btn-modal-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-modal btn-modal-primary" disabled={!sel} onClick={() => select(sel)}>Select Template</button>
        </div>
      </div>
    </Overlay>
  )
}

// ---------- Save / delete channel confirmations ----------

export function SaveChannelModal({ channelName, count, errors, onCancel, onConfirm }: { channelName: string | null; count: number; errors: string[]; onCancel: () => void; onConfirm: () => void }) {
  useEscape(onCancel, channelName !== null)
  const bad = errors.length > 0
  return (
    <Overlay id="saveChannelModal" active={channelName !== null} onClose={onCancel}>
      <div className="modal-content dc-modal">
        <div className={`dc-icon sc-icon${bad ? ' warn' : ''}`}><i className={`fas ${bad ? 'fa-triangle-exclamation' : 'fa-floppy-disk'}`} /></div>
        <h3 className="dc-title">{bad ? 'Please fix the following' : `Save ${channelName} changes?`}</h3>
        <p className="dc-text">
          {bad ? <>{channelName} cannot be saved until these are resolved:</> : <><strong>{count} time-limit row{count === 1 ? '' : 's'}</strong> will be saved for <strong>{channelName}</strong>.</>}
        </p>
        <ul className="sc-errors" style={{ display: bad ? 'block' : 'none' }}>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        <div className="dc-actions">
          <button type="button" className="dc-btn dc-cancel" autoFocus={bad} onClick={onCancel}>{bad ? 'Okay, got it' : 'Cancel'}</button>
          {!bad && <button type="button" className="dc-btn sc-confirm" autoFocus onClick={onConfirm}><i className="fas fa-check" /> Yes, Save</button>}
        </div>
      </div>
    </Overlay>
  )
}

export function DeleteChannelModal({ channelName, count, onCancel, onConfirm }: { channelName: string | null; count: number; onCancel: () => void; onConfirm: () => void }) {
  useEscape(onCancel, channelName !== null)
  return (
    <Overlay id="deleteChannelModal" active={channelName !== null} onClose={onCancel}>
      <div className="modal-content dc-modal">
        <div className="dc-icon"><i className="fas fa-trash-can" /></div>
        <h3 className="dc-title">Delete {channelName} data?</h3>
        <p className="dc-text">All <strong>{count} time-limit row{count === 1 ? '' : 's'}</strong> configured for <strong>{channelName}</strong> will be permanently removed from this RBD.</p>
        <div className="dc-note"><i className="fas fa-triangle-exclamation" /> This action cannot be undone.</div>
        <div className="dc-actions">
          <button type="button" className="dc-btn dc-cancel" autoFocus onClick={onCancel}>Cancel</button>
          <button type="button" className="dc-btn dc-confirm" onClick={onConfirm}><i className="fas fa-trash" /> Yes, Delete</button>
        </div>
      </div>
    </Overlay>
  )
}
