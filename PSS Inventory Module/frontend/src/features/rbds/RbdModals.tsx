import { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { rbdHistoryApi } from '@/api/endpoints'
import type { RbdTemplate, RbdTimeLimitHistoryEntry, SalesChannelKey } from '@/api/types'
import { ConfirmModal } from '@/components/ConfirmModal'
import { useToast } from '@/components/Toast'
import { exportCsv } from '@/utils/exportCsv'
import { rbdTemplateHooks } from './hooks'
import { fmtMinutes } from './timeLimits'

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
    <Modal show={show} onHide={onClose} size="xl" centered scrollable className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title as="h5"><i className="fa-solid fa-clock-rotate-left me-2" />Time Limit History</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="small text-muted">Audit trail of booking-period and time-limit changes</p>
        <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
          <select className="input-app" style={{ width: 170 }} value={channel} onChange={(e) => setChannel(e.target.value)} aria-label="Channel">
            <option value="all">All channels</option>
            <option value="BackOffice">Back Office</option>
            <option value="FrontOffice">Front Office</option>
            <option value="Extranet">Extranet</option>
            <option value="GDS">GDS</option>
          </select>
          <input className="input-app" style={{ width: 260 }} placeholder="Search creator or modifier..." autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
          <span className="ms-auto small text-muted">Total entries: <strong>{filtered.length}</strong></span>
        </div>
        <div className="table-responsive">
          <table className="table-app rbd-hist-table">
            <thead>
              <tr>
                <th>Distribution channel</th><th>Time frame from</th><th>Time frame to</th><th>Limit before flight</th><th>Limit after booking</th>
                <th>Creator</th><th>Created</th><th>Modifier</th><th>Modified</th>
              </tr>
            </thead>
            <tbody>
              {!filtered.length ? (
                <tr><td colSpan={9} className="table-empty">No history entries match your filters.</td></tr>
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
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn-app btn-app-outline" onClick={download}><i className="fa-solid fa-download" /> Download full history</button>
        <button type="button" className="btn-app btn-app-primary" onClick={onClose}>Close</button>
      </Modal.Footer>
    </Modal>
  )
}

// ---------- Template management ----------

export function TemplatesModal({ show, selectedName, onClose, onSelect }: { show: boolean; selectedName: string | null; onClose: () => void; onSelect: (t: RbdTemplate) => void }) {
  const { data } = rbdTemplateHooks.useList({ pageSize: 1000 }, show)
  const save = rbdTemplateHooks.useSave()
  const remove = rbdTemplateHooks.useRemove()
  const toast = useToast()
  const templates = data?.items ?? []
  const [search, setSearch] = useState('')
  const [newName, setNewName] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [renaming, setRenaming] = useState<{ id: number; value: string } | null>(null)
  const [deleting, setDeleting] = useState<RbdTemplate | null>(null)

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
    if (!n) return toast.error('Please enter a template name.')
    if (templates.some((x) => x.name.toLowerCase() === n.toLowerCase())) return toast.error('A template with this name already exists.')
    save.mutate({ input: { name: n, channels: {} } }, { onSuccess: (t) => { setNewName(''); setSelectedId(t.id) }, onError: (e) => toast.error(e.message) })
  }
  const commitRename = (t: RbdTemplate, commit: boolean) => {
    const nn = renaming?.value.trim() ?? ''
    setRenaming(null)
    if (!commit || !nn || nn === t.name) return
    if (templates.some((x) => x.id !== t.id && x.name.toLowerCase() === nn.toLowerCase())) return toast.error('A template with this name already exists.')
    save.mutate({ id: t.id, input: { name: nn, channels: t.channels } }, { onError: (e) => toast.error(e.message) })
  }
  const select = (t: RbdTemplate | undefined) => (t ? onSelect(t) : toast.error('Please select a template first.'))

  return (
    <>
      <Modal show={show && !deleting} onHide={onClose} centered scrollable className="modal-app">
        <Modal.Header closeButton>
          <Modal.Title as="h5"><i className="fa-solid fa-layer-group me-2" />Template Management</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="tpl-line">
            <input className="input-app" placeholder="New template name, e.g. Corporate Standard" maxLength={60} value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create() } }} />
            <button type="button" className="btn-app btn-app-primary" onClick={create}><i className="fa-solid fa-plus" /> Create Template</button>
          </div>
          <div className="d-flex align-items-center gap-2">
            <input className="input-app" placeholder="Search templates..." autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
            <span className="small text-muted text-nowrap">{q ? `${shown.length} of ${templates.length} templates` : `${templates.length} template${templates.length === 1 ? '' : 's'}`}</span>
          </div>
          <div className="tpl-list">
            {!shown.length ? (
              <div className="text-center text-muted py-4"><i className="fa-regular fa-folder-open d-block mb-2" />{q ? 'No templates match your search.' : 'No templates yet. Create one above.'}</div>
            ) : (
              shown.map((t) => {
                const ch = t.channels ? Object.keys(t.channels).length : 0
                return (
                  <div key={t.id} className={`tpl-card${t.id === selectedId ? ' selected' : ''}`} onClick={() => setSelectedId(t.id)} onDoubleClick={() => select(t)}>
                    <i className={`fa-solid ${t.id === selectedId ? 'fa-circle-check text-success' : 'fa-file-lines text-muted'}`} />
                    <div>
                      {renaming?.id === t.id ? (
                        <input
                          className="input-app"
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
                        <div className="tpl-name" title={t.name}>{t.name}</div>
                      )}
                      <div className="tpl-meta">ID: {t.id} · {ch} channel{ch === 1 ? '' : 's'}</div>
                    </div>
                    <div className="tpl-actions">
                      <button type="button" className="action-btn action-btn-edit" title="Rename" onClick={(e) => { e.stopPropagation(); setRenaming({ id: t.id, value: t.name }) }}><i className="fa-solid fa-pencil" /></button>
                      <button type="button" className="action-btn action-btn-delete" title="Delete" onClick={(e) => { e.stopPropagation(); setDeleting(t) }}><i className="fa-solid fa-trash" /></button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <span className="me-auto small text-muted">{sel ? <>Selected: <strong>{sel.name}</strong></> : 'No template selected'}</span>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-app btn-app-primary" disabled={!sel} onClick={() => select(sel)}>Select Template</button>
        </Modal.Footer>
      </Modal>
      <ConfirmModal
        show={show && !!deleting}
        title="Delete template"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => { if (selectedId === deleting.id) setSelectedId(null); setDeleting(null) }, onError: (er) => { toast.error(er.message); setDeleting(null) } })}
      >
        <p className="mb-0">Delete &quot;{deleting?.name}&quot;?</p>
      </ConfirmModal>
    </>
  )
}
