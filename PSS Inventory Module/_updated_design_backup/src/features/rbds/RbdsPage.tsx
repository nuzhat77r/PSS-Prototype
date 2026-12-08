import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Rbd } from '@/api/types'
import { ActivityLogModal, DeleteRbdModal } from './RbdModals'
import { RbdForm, type Notify } from './RbdForm'
import { LevelGuide, useStableTooltip } from './StableTooltip'
import { rbdHooks } from './hooks'
import './rbd-setup.css'
import './rbds.css'

const ROWS_PER_PAGE = 20
type SortKey = 'name' | 'rbd' | 'level'
type Editing = { mode: 'add' } | { mode: 'edit'; id: number } | null
type Note = { id: number; message: string; type: 'success' | 'error' | 'info' }

export function RbdsPage() {
  const { data } = rbdHooks.useList({ pageSize: 1000 })
  const remove = rbdHooks.useRemove()
  const all = useMemo(() => data?.items ?? [], [data])
  const [editing, setEditing] = useState<Editing>(null)
  const [formKey, setFormKey] = useState(0)
  const [toDelete, setToDelete] = useState<Rbd | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [notes, setNotes] = useState<Note[]>([])
  const noteId = useRef(0)

  const notify: Notify = useCallback((message, type) => {
    const id = ++noteId.current
    setNotes((n) => [...n, { id, message, type }])
    window.setTimeout(() => setNotes((n) => n.filter((x) => x.id !== id)), 3000)
  }, [])

  const openForm = (e: Editing) => {
    setEditing(e)
    setFormKey((k) => k + 1)
  }
  const editingRow = editing?.mode === 'edit' ? (all.find((r) => r.id === editing.id) ?? null) : null
  const split = editing !== null

  const confirmDelete = () => {
    if (!toDelete) return
    const r = toDelete
    setToDelete(null)
    remove.mutate(r.id, { onError: (e) => notify(e.message, 'error') })
  }

  // Esc closes the activity log too (the other modals handle their own).
  useEffect(() => {
    if (!showLogs) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setShowLogs(false)
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [showLogs])

  const list = (variant: 'full' | 'split') => (
    <RbdList variant={variant} all={all} onAdd={() => openForm({ mode: 'add' })} onEdit={(r) => openForm({ mode: 'edit', id: r.id })} onDelete={setToDelete} onLogs={() => setShowLogs(true)} />
  )

  return (
    <div className="rbd-page">
      {!split ? (
        list('full')
      ) : (
        <div className="split-view-container active">
          <div className="left-panel">{list('split')}</div>
          <RbdForm
            key={formKey}
            row={editingRow}
            all={all}
            notify={notify}
            onClose={() => setEditing(null)}
            onSaved={() => setEditing(null)}
          />
        </div>
      )}

      <DeleteRbdModal message={toDelete ? `Delete RBD ${toDelete.code} (${toDelete.name})?` : null} onCancel={() => setToDelete(null)} onConfirm={confirmDelete} />
      <ActivityLogModal show={showLogs} onClose={() => setShowLogs(false)} />
      {notes.map((n) => (
        <div key={n.id} className={`notification ${n.type}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className={`fas ${n.type === 'success' ? 'fa-check-circle' : n.type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}`} />
            <span>{n.message}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

function RbdList({ variant, all, onAdd, onEdit, onDelete, onLogs }: { variant: 'full' | 'split'; all: Rbd[]; onAdd: () => void; onEdit: (r: Rbd) => void; onDelete: (r: Rbd) => void; onLogs: () => void }) {
  const [search, setSearch] = useState('')
  const [byName, setByName] = useState(true)
  const [byCode, setByCode] = useState(true)
  const [byLevel, setByLevel] = useState(true)
  const [dropdown, setDropdown] = useState(false)
  const [lo, setLo] = useState('')
  const [hi, setHi] = useState('')
  const [statusF, setStatusF] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey | null; dir: 'asc' | 'desc' }>({ key: null, dir: 'asc' })
  const [page, setPage] = useState(1)
  const tip = useStableTooltip(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!dropdown) return
    const h = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setDropdown(false)
    document.addEventListener('click', h)
    return () => document.removeEventListener('click', h)
  }, [dropdown])

  const filtered = useMemo(() => {
    const s = search.toLowerCase()
    let l = parseInt(lo), h = parseInt(hi)
    if (!Number.isNaN(l) && !Number.isNaN(h) && l > h) [l, h] = [h, l]
    const res = all.filter((r) => {
      const ms = (statusF === 'all' || (statusF === 'active') === (r.status === 'active')) && (Number.isNaN(l) || r.level >= l) && (Number.isNaN(h) || r.level <= h)
      if (!s) return ms
      const m = (byName && r.name.toLowerCase().includes(s)) || (byCode && r.code.toLowerCase().includes(s)) || (byLevel && String(r.level).toLowerCase().includes(s))
      return m && ms
    })
    if (!sort.key) return res
    const k = sort.key
    return [...res].sort((a, b) => {
      const av = k === 'name' ? a.name.toLowerCase() : k === 'rbd' ? a.code.toLowerCase() : a.level
      const bv = k === 'name' ? b.name.toLowerCase() : k === 'rbd' ? b.code.toLowerCase() : b.level
      return sort.dir === 'asc' ? (av > bv ? 1 : av < bv ? -1 : 0) : av < bv ? 1 : av > bv ? -1 : 0
    })
  }, [all, search, byName, byCode, byLevel, lo, hi, statusF, sort])

  const total = filtered.length
  const totalPages = Math.ceil(total / ROWS_PER_PAGE)
  const cp = Math.min(Math.max(page, 1), Math.max(totalPages, 1))
  const rows = filtered.slice((cp - 1) * ROWS_PER_PAGE, cp * ROWS_PER_PAGE)
  const si = total > 0 ? (cp - 1) * ROWS_PER_PAGE + 1 : 0
  const ei = Math.min(cp * ROWS_PER_PAGE, total)
  const reset = () => setPage(1)

  const sortBy = (k: SortKey) => {
    setSort((s) => (s.key === k ? { key: k, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key: k, dir: 'asc' }))
  }
  const Sortable = ({ k, label, info }: { k: SortKey; label: string; info?: boolean }) => (
    <div className="sortable-header" data-sort={k} onClick={(e) => { e.stopPropagation(); sortBy(k) }}>
      {info && (variant === 'full' ? <i className="fas fa-info-circle level-info-icon" id="levelInfoIcon" {...(tip.iconProps as object)} /> : <i className="fas fa-info-circle level-info-icon" />)}
      {label}
      <div className="sort-icons"><i className="fas fa-caret-up sort-icon" data-direction="asc" /><i className="fas fa-caret-down sort-icon" data-direction="desc" /></div>
    </div>
  )

  // Page numbers: 1 … (cp-1..cp+1) … last
  const pageNumbers: (number | 'dots-l' | 'dots-r')[] = []
  if (totalPages === 1) pageNumbers.push(1)
  else if (totalPages > 1) {
    pageNumbers.push(1)
    const sp = Math.max(2, cp - 1), ep = Math.min(totalPages - 1, cp + 1)
    if (sp > 2) pageNumbers.push('dots-l')
    for (let i = sp; i <= ep; i++) if (i !== 1 && i !== totalPages) pageNumbers.push(i)
    if (ep < totalPages - 1) pageNumbers.push('dots-r')
    pageNumbers.push(totalPages)
  }

  const content = (
    <>
      <div className="table-title-bar">
        <h2 className="table-title">RBD Configuration</h2>
        <div className="title-actions-group">
          <button className="btn-add" onClick={onAdd}><i className="fas fa-plus" />Add New RBD</button>
          <div className="search-box" ref={box}>
            <input type="text" placeholder="Search by Name, RBD Code, RBD Level..." value={search} onChange={(e) => { setSearch(e.target.value); reset() }} />
            <i className="fas fa-search search-icon" onClick={(e) => { e.stopPropagation(); setDropdown((d) => !d) }} />
            <div className={`search-dropdown${dropdown ? ' active' : ''}`}>
              <label><input type="checkbox" checked={byName} onChange={(e) => { setByName(e.target.checked); reset() }} />Name</label>
              <label><input type="checkbox" checked={byCode} onChange={(e) => { setByCode(e.target.checked); reset() }} />RBD Code</label>
              <label><input type="checkbox" checked={byLevel} onChange={(e) => { setByLevel(e.target.checked); reset() }} />RBD Level</label>
            </div>
          </div>
          <div className="level-range">
            <label htmlFor={`levelMin-${variant}`}>Class level between:</label>
            <input type="number" id={`levelMin-${variant}`} min={1} step={1} inputMode="numeric" aria-label="Minimum class level" value={lo} onChange={(e) => { setLo(e.target.value); reset() }} />
            <span>and</span>
            <input type="number" id={`levelMax-${variant}`} min={1} step={1} inputMode="numeric" aria-label="Maximum class level" value={hi} onChange={(e) => { setHi(e.target.value); reset() }} />
          </div>
          <div className="status-filter">
            <label htmlFor={`statusFilter-${variant}`}>Status:</label>
            <select id={`statusFilter-${variant}`} className="status-select" value={statusF} onChange={(e) => { setStatusF(e.target.value); reset() }}>
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="deactivated">Deactivated</option>
            </select>
          </div>
          <button className="btn-secondary" onClick={onLogs}><i className="fas fa-history" />Activity Logs</button>
        </div>
      </div>
      <div className="table-responsive">
        <table className="rbd-table">
          <thead>
            <tr>
              <th>{Sortable({ k: 'name', label: 'RBD Name' })}</th>
              <th>{Sortable({ k: 'rbd', label: 'RBD Code' })}</th>
              <th className="level-header">
                {Sortable({ k: 'level', label: 'RBD Level', info: true })}
                {variant === 'full' && <div className={`level-info-tooltip${tip.active ? ' active' : ''}`} id="levelInfoTooltip" {...(tip.tipProps as object)}><LevelGuide /></div>}
              </th>
              <th>Broadcast to GDS</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.code}</td>
                <td>{r.level}</td>
                <td><span className={`broadcast-text ${r.broadcastToGds ? 'broadcast-yes' : 'broadcast-no'}`}>{r.broadcastToGds ? 'Yes' : 'No'}</span></td>
                <td><span className={`status-badge ${r.status === 'active' ? 'status-active' : 'status-deactivated'}`}>{r.status === 'active' ? 'Active' : 'Deactivated'}</span></td>
                <td>
                  <div className="action-buttons">
                    <button className="table-btn edit" onClick={() => onEdit(r)}><i className="fas fa-edit" /> Edit</button>
                    <button className="table-btn delete" onClick={() => onDelete(r)}><i className="fas fa-trash" /> Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pagination-container">
        <div className="pagination-info">Showing {si} to {ei} of {total} entries</div>
        <div className="pagination-controls">
          <button className="pagination-btn" disabled={cp === 1} onClick={() => setPage(1)}><i className="fas fa-angle-double-left" /></button>
          <button className="pagination-btn" disabled={cp === 1} onClick={() => setPage(cp - 1)}><i className="fas fa-angle-left" /></button>
          <div className="pagination-numbers">
            {pageNumbers.map((p) => (typeof p === 'number' ? <span key={p} className={`page-number${p === cp ? ' active' : ''}`} onClick={() => setPage(p)}>{p}</span> : <span key={p} className="page-number">...</span>))}
          </div>
          <button className="pagination-btn" disabled={cp === totalPages || totalPages === 0} onClick={() => setPage(cp + 1)}><i className="fas fa-angle-right" /></button>
          <button className="pagination-btn" disabled={cp === totalPages || totalPages === 0} onClick={() => setPage(totalPages)}><i className="fas fa-angle-double-right" /></button>
          <div>
            <span>Go to:</span>
            <input type="number" min={1} className="page-input" key={cp} defaultValue={cp} onBlur={(e) => { const p = parseInt(e.target.value) || 1; setPage(Math.min(Math.max(p, 1), Math.max(totalPages, 1))) }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          </div>
        </div>
      </div>
    </>
  )

  return variant === 'full' ? (
    <div className="full-table-container" id="fullTableContainer">{content}</div>
  ) : (
    <div className="table-container" id="tableContainer">{content}</div>
  )
}
