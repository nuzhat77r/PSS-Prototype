import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { referenceApi, ssrGroupsApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { SsrGroup, SsrGroupFilters, SsrGroupInput } from '@/api/types'
import { AlTimelineModal, type AlCategory, type AlKey } from '@/components/AlTimelineModal'
import { fieldErrors } from '@/utils/apiErrors'
import './ssr-page.css'

const ENTITY = 'ssr-group'
const hooks = crudHooks<SsrGroup, SsrGroupInput, SsrGroupFilters>(ENTITY, ssrGroupsApi)
const ROWS_PER_PAGE = 9
const MAX_VISIBLE_CODES = 8

const LOG_CATEGORIES: AlCategory[] = [
  { key: 'added', badge: 'CREATION', icon: 'fa-plus-circle', stat: 'Created', stat_icon: 'fa-plus-circle', tab: 'Creation' },
  { key: 'edited', badge: 'MODIFICATION', icon: 'fa-pen', stat: 'Modified', stat_icon: 'fa-edit', tab: 'Modification' },
  { key: 'export', badge: 'CODE UPDATE', icon: 'fa-right-left', stat: 'Code Update', stat_icon: 'fa-right-left', tab: 'Code Update' },
  { key: 'deleted', badge: 'DELETION', icon: 'fa-trash', stat: 'Deleted', stat_icon: 'fa-trash', tab: 'Deletion' },
]
const classifyLog = (l: { action: string; details: string }): AlKey =>
  l.action === 'create' ? 'added' : l.action === 'delete' ? 'deleted' : l.details.startsWith('Updated codes of') ? 'export' : 'edited'

interface SsrOption { code: string; description: string }

/** Multi-select dropdown of SSR codes: tag input + checklist with Select All / Deselect All. */
function SsrCodeDropdown({ options, selected, onChange, withControls = true }: { options: SsrOption[]; selected: string[]; onChange: (codes: string[]) => void; withControls?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])
  const toggle = (code: string) => onChange(selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code])
  const known = new Set(options.map((o) => o.code))

  return (
    <div className="dropdown-search-container" ref={ref}>
      <div className="dropdown-wrapper">
        <div className="dropdown-input-container" onClick={(e) => { e.stopPropagation(); setOpen((o) => !o) }}>
          {selected.length === 0 ? (
            <span className="dropdown-placeholder">Click to select SSR codes</span>
          ) : (
            selected.filter((c) => known.has(c)).map((code) => (
              <div className="selected-tag" key={code}>
                {code}{' '}
                <button type="button" className="selected-tag-remove" onClick={(e) => { e.stopPropagation(); onChange(selected.filter((c) => c !== code)) }}><i className="fa-solid fa-times" /></button>
              </div>
            ))
          )}
        </div>
        <div className="dropdown-icon"><i className={`fa-solid ${open ? 'fa-chevron-up' : 'fa-chevron-down'}`} /></div>
        <div className={`dropdown-options${open ? ' show' : ''}`}>
          {withControls && (
            <div className="dropdown-controls">
              <button type="button" className="select-all-btn" onClick={(e) => { e.stopPropagation(); onChange(options.map((o) => o.code)) }}>Select All</button>
              <button type="button" className="deselect-all-btn" onClick={(e) => { e.stopPropagation(); onChange([]) }}>Deselect All</button>
            </div>
          )}
          {options.map((o) => (
            <div key={o.code} className={`dropdown-option${selected.includes(o.code) ? ' selected' : ''}`} onClick={() => toggle(o.code)}>
              <input type="checkbox" className="option-checkbox" checked={selected.includes(o.code)} onChange={() => toggle(o.code)} onClick={(e) => e.stopPropagation()} />
              <div><span className="option-code">{o.code}</span> <span className="option-description">{o.description}</span></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function pageNumbers(current: number, total: number): (number | 'dots-l' | 'dots-r')[] {
  if (total <= 1) return []
  const out: (number | 'dots-l' | 'dots-r')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) out.push('dots-l')
  for (let i = start; i <= end; i++) if (i !== 1 && i !== total) out.push(i)
  if (end < total - 1) out.push('dots-r')
  out.push(total)
  return out
}

export function SsrGroupsPage() {
  const [name, setName] = useState('')
  const [codes, setCodes] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<{ row?: SsrGroup } | null>(null)
  const [deleting, setDeleting] = useState<SsrGroup | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setDebounced(name.trim()), 200)
    return () => clearTimeout(t)
  }, [name])

  const catalogQ = useQuery({ queryKey: ['reference', 'ssr-codes'], queryFn: referenceApi.ssrCodes, staleTime: Infinity })
  const options: SsrOption[] = catalogQ.data ?? []

  const { data } = hooks.useList({ search: debounced, codes: codes.join(','), page, pageSize: ROWS_PER_PAGE })
  const remove = hooks.useRemove()
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / ROWS_PER_PAGE))
  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])
  const rows = data?.items ?? []
  const start = (page - 1) * ROWS_PER_PAGE + 1
  const end = Math.min(page * ROWS_PER_PAGE, total)

  return (
    <div className="ssr-page">
      <div id="ssrContent">
        <div className="page-header">
          <div>
            <h1 className="page-title"><i className="fa-solid fa-layer-group" />SSR Stock Control</h1>
            <p className="page-description">Manage SSR (Special Service Request) groups for inventory control</p>
          </div>
          <div className="header-actions">
            <button className="btn-new" onClick={() => setModal({})}><i className="fa-solid fa-plus" />New SSR Group</button>
            <button className="btn-activity-log" onClick={() => setShowLogs(true)}><i className="fa-solid fa-list-check" />Activity Logs</button>
          </div>
        </div>

        <div className="search-container">
          <div className="search-row">
            <div className="search-group">
              <label className="search-label" htmlFor="ssrGroupName">SSR Group Name</label>
              <input type="text" id="ssrGroupName" className="search-input" placeholder="Enter SSR group name" value={name} onChange={(e) => { setName(e.target.value); setPage(1) }} />
            </div>
            <div className="search-group">
              <label className="search-label">SSR Code(s)</label>
              <SsrCodeDropdown options={options} selected={codes} onChange={(c) => { setCodes(c); setPage(1) }} />
            </div>
          </div>
        </div>

        <div className="table-container">
          <div className="table-scroll">
            <table className="ssr-table">
              <thead>
                <tr>
                  <th>SSR group name</th>
                  <th>SSR code(s)</th>
                  <th className="action-cell">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={3} style={{ textAlign: 'center', padding: 48, color: '#999' }}>
                      <i className="fa-solid fa-layer-group" style={{ fontSize: 34, display: 'block', marginBottom: 12, color: '#cbd5e1' }} />
                      No SSR groups found. Click "New SSR Group" to create one.
                    </td>
                  </tr>
                ) : (
                  rows.map((g) => {
                    const subtitle = g.description || `${g.codes.length} code${g.codes.length !== 1 ? 's' : ''}`
                    return (
                      <tr key={g.id}>
                        <td>
                          <div className="group-name-cell">
                            <div className="group-name-text">
                              <span className="gname">{g.name}</span>
                              <span className="gdesc">{subtitle}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="ssr-code-list">
                            {g.codes.slice(0, MAX_VISIBLE_CODES).map((c) => <span key={c} className="ssr-code-badge">{c}</span>)}
                            {g.codes.length > MAX_VISIBLE_CODES && <span className="ssr-code-badge ssr-code-more">+{g.codes.length - MAX_VISIBLE_CODES}</span>}
                          </div>
                        </td>
                        <td className="action-cell">
                          <div className="action-buttons">
                            <button className="btn-edit" onClick={() => setModal({ row: g })}><i className="fa-solid fa-edit" /> Edit</button>
                            <button className="btn-delete" onClick={() => setDeleting(g)}><i className="fa-solid fa-trash" /> Delete</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <div className="entries-info">{total === 0 ? 'No results found' : `Showing ${start} to ${end} of ${total} entries`}</div>
            <div className="pagination-controls">
              <button className="pagination-btn" disabled={page === 1} onClick={() => setPage(1)}><i className="fas fa-angle-double-left" /></button>
              <button className="pagination-btn" disabled={page === 1} onClick={() => setPage(page - 1)}><i className="fas fa-angle-left" /></button>
              <div className="pagination-numbers">
                {pageNumbers(page, totalPages).map((p) =>
                  typeof p === 'number' ? (
                    <span key={p} className={`page-number${p === page ? ' active' : ''}`} onClick={() => setPage(p)}>{p}</span>
                  ) : (
                    <span key={p} className="page-number dots">...</span>
                  ),
                )}
              </div>
              <button className="pagination-btn" disabled={page === totalPages} onClick={() => setPage(page + 1)}><i className="fas fa-angle-right" /></button>
              <button className="pagination-btn" disabled={page === totalPages} onClick={() => setPage(totalPages)}><i className="fas fa-angle-double-right" /></button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 14, color: '#666' }}>Go to:</span>
                <GoTo page={page} totalPages={totalPages} onGo={setPage} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {modal && <GroupModal key={modal.row?.id ?? 'new'} row={modal.row} options={options} onClose={() => setModal(null)} />}

      <div className={`modal-overlay${deleting ? ' show' : ''}`} onClick={(e) => e.target === e.currentTarget && setDeleting(null)}>
        <div className="modal-content confirmation-modal">
          <div className="confirmation-body">
            <div className="confirmation-icon"><i className="fa-solid fa-exclamation-triangle" /></div>
            <h3 className="modal-title">Confirm Deletion</h3>
            <p className="confirmation-text">Are you sure you want to delete this SSR group?</p>
            <p className="confirmation-details">{deleting ? `Group: ${deleting.name} (${deleting.codes.join(', ')})` : ''}</p>
          </div>
          <div className="modal-footer">
            <button className="btn-secondary" onClick={() => setDeleting(null)}>Cancel</button>
            <button
              className="btn-danger"
              disabled={remove.isPending}
              onClick={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null), onError: (e) => alert(e.message) })}
            >
              <i className="fa-solid fa-trash" /> Delete
            </button>
          </div>
        </div>
      </div>

      <AlTimelineModal show={showLogs} onHide={() => setShowLogs(false)} subtitle="Track all SSR group changes" entityType={ENTITY} categories={LOG_CATEGORIES} classify={classifyLog} csvName="ssr_activity_log" />
    </div>
  )
}

function GoTo({ page, totalPages, onGo }: { page: number; totalPages: number; onGo: (p: number) => void }) {
  const [v, setV] = useState(String(page))
  useEffect(() => setV(String(page)), [page])
  return (
    <input
      type="number"
      min={1}
      max={totalPages}
      className="page-input"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        let p = parseInt(v, 10)
        if (isNaN(p) || p < 1) p = 1
        else if (p > totalPages) p = totalPages
        setV(String(p))
        onGo(p)
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  )
}

function GroupModal({ row, options, onClose }: { row?: SsrGroup; options: SsrOption[]; onClose: () => void }) {
  const [name, setName] = useState(row?.name ?? '')
  const [description, setDescription] = useState(row?.description ?? '')
  const [codes, setCodes] = useState<string[]>(row?.codes ?? [])
  const save = hooks.useSave()
  const allCodes = useMemo(() => options.map((o) => o.code), [options])

  const submit = () => {
    if (!name.trim()) return alert('Please enter SSR Group Name')
    if (codes.length === 0) return alert('Please select at least one SSR Code')
    save.mutate(
      { id: row?.id, input: { name: name.trim(), description: description.trim(), codes } },
      {
        onSuccess: onClose,
        onError: (err) => {
          const fe = fieldErrors(err)
          alert(fe ? Object.values(fe).filter(Boolean).join('\n') : err.message)
        },
      },
    )
  }

  return (
    <div className="modal-overlay show" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="modal-header">
          <h3 className="modal-title"><i className="fa-solid fa-layer-group" /><span>{row ? 'Edit SSR Group' : 'New SSR Group'}</span></h3>
          <button className="modal-close" onClick={onClose}><i className="fa-solid fa-times" /></button>
        </div>
        <div className="modal-body">
          <form onSubmit={(e) => { e.preventDefault(); submit() }}>
            <div className="form-group">
              <label className="form-label" htmlFor="groupName"><i className="fa-solid fa-asterisk" /> SSR Group Name</label>
              <input type="text" id="groupName" className="form-control" placeholder="Enter SSR group name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="groupDescription"><i className="fa-solid fa-align-left" /> Description</label>
              <textarea id="groupDescription" className="form-control" placeholder="Enter description (optional)" rows={3} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label"><i className="fa-solid fa-asterisk" /> SSR Code(s)</label>
              <SsrCodeDropdown options={options} selected={codes} onChange={setCodes} />
              <div className="modal-dropdown-controls">
                <button type="button" className="control-btn" onClick={() => setCodes(allCodes)}>Select All</button>
                <button type="button" className="control-btn" onClick={() => setCodes([])}>Deselect All</button>
              </div>
            </div>
          </form>
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={save.isPending}><i className="fa-solid fa-save" /> Save SSR Group</button>
        </div>
      </div>
    </div>
  )
}
