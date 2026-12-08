import { useEffect, useRef, useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi } from '@/api/endpoints'
import type { ActivityLogEntry } from '@/api/types'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { downloadCsv, logCategory } from './fsUtils'

/** "Activity Logs" modal: Added / Edited / Deleted / Exports counts, category tabs, search and CSV export, fed by the
 *  backend's activity log of one entity type. */
export function ActivityLogs({ show, onHide, entityType, subtitle, limit, csvName, title = 'Activity Logs' }: {
  show: boolean
  onHide: () => void
  entityType: string
  subtitle: string
  limit: number
  csvName: string
  title?: string
}) {
  const [filter, setFilter] = useState<'all' | 'added' | 'edited' | 'deleted'>('all')
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search, 250)
  const logs = useQuery({ queryKey: ['activity-logs', entityType, q], queryFn: () => activityLogsApi.list(entityType, q), enabled: show })
  const all = useQuery({ queryKey: ['activity-logs', entityType, ''], queryFn: () => activityLogsApi.list(entityType, ''), enabled: show })
  const wasOpen = useRef(false)
  useEffect(() => {
    if (show && !wasOpen.current) {
      setFilter('all')
      setSearch('')
    }
    wasOpen.current = show
  }, [show])
  const rows = logs.data ?? []
  const counts = { added: 0, edited: 0, deleted: 0, export: 0 }
  for (const l of all.data ?? []) counts[logCategory(l.action)]++
  const shown = rows.filter((l) => filter === 'all' || logCategory(l.action) === filter).slice(0, limit)
  const exportLog = () => {
    downloadCsv(csvName, [['Timestamp', 'Type', 'Entity', 'Details', 'User'], ...(all.data ?? []).map((l) => [l.timestamp, l.action, l.entityLabel, l.details, l.user])])
    activityLogsApi
      .record({ entityType, entityLabel: title, action: 'export', details: 'Exported the activity log' })
      .then(() => all.refetch())
      .catch(() => undefined)
  }
  const TYPE_CLASS = { added: 'log-type-create', edited: 'log-type-update', deleted: 'log-type-delete', export: 'log-type-status' } as const
  return (
    <Modal show={show} onHide={onHide} size="lg" centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>{title} <small className="text-muted fw-normal ms-2">{subtitle}</small></Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="d-flex flex-wrap gap-2 mb-3">
          <span className="sum-chip"><i className="fa-solid fa-circle-plus" /> Added <b>{counts.added}</b></span>
          <span className="sum-chip"><i className="fa-solid fa-pen" /> Edited <b>{counts.edited}</b></span>
          <span className="sum-chip"><i className="fa-solid fa-trash" /> Deleted <b>{counts.deleted}</b></span>
          <span className="sum-chip"><i className="fa-solid fa-download" /> Exports <b>{counts.export}</b></span>
        </div>
        <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
          <div className="tl-tabs flex-grow-0">
            {(['all', 'added', 'edited', 'deleted'] as const).map((f) => (
              <button key={f} type="button" className={`tl-tab${filter === f ? ' active' : ''}`} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
            ))}
          </div>
          <input className="input-app ms-auto" style={{ maxWidth: 260 }} placeholder="Search logs…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="log-list">
          {logs.isLoading && <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>}
          {!logs.isLoading && shown.length === 0 && <div className="state-box"><i className="fa-solid fa-clipboard-list" />No log entries found</div>}
          {shown.map((l: ActivityLogEntry) => {
            const cat = logCategory(l.action)
            return (
              <div key={l.id} className="log-item">
                <div className="log-item-header">
                  <span className={`log-type ${TYPE_CLASS[cat]}`}>{cat}</span>
                  <span className="log-time">{new Date(l.timestamp).toLocaleString()}</span>
                </div>
                <div className="log-details"><strong>{l.entityLabel}</strong> — {l.details}</div>
                <div className="log-user"><i className="fa-solid fa-user" /> {l.user}</div>
              </div>
            )
          })}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <span className="text-muted small me-auto">{shown.length} entr{shown.length === 1 ? 'y' : 'ies'}</span>
        <Button variant="outline-secondary" onClick={exportLog}><i className="fa-solid fa-download me-1" /> Export Log</Button>
        <Button variant="secondary" onClick={onHide}>Close</Button>
      </Modal.Footer>
    </Modal>
  )
}
