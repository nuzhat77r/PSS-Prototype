import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi } from '@/api/endpoints'
import type { ActivityLogEntry } from '@/api/types'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { downloadCsv, LOG_ICON, logCategory, ProtoModal } from './protoUi'

/** The prototype's "Activity Logs" modal (al-* timeline): counts, All / Added / Edited / Deleted tabs, search and CSV
 *  export, fed by the backend's activity log of one entity type. */
export function ProtoActivityLogs({ open, onClose, entityType, subtitle, limit, bare, csvName, title = 'Activity Logs' }: {
  open: boolean
  onClose: () => void
  entityType: string
  subtitle: string
  limit: number
  bare?: boolean
  csvName: string
  title?: string
}) {
  const [filter, setFilter] = useState<'all' | 'added' | 'edited' | 'deleted'>('all')
  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search, 250)
  const logs = useQuery({ queryKey: ['activity-logs', entityType, q], queryFn: () => activityLogsApi.list(entityType, q), enabled: open })
  const all = useQuery({ queryKey: ['activity-logs', entityType, ''], queryFn: () => activityLogsApi.list(entityType, ''), enabled: open })
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open && !wasOpen.current) {
      setFilter('all')
      setSearch('')
    }
    wasOpen.current = open
  }, [open])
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
  return (
    <ProtoModal open={open} onClose={onClose} id="activityLogModal" bare={bare}>
      <div className="al-header">
        <div className="al-header-top">
          <div className="al-header-left">
            <div className="al-header-icon"><i className="fa-solid fa-clock-rotate-left" /></div>
            <div className="al-header-text"><h2>{title}</h2><p>{subtitle}</p></div>
          </div>
          <button className="al-close-btn" onClick={onClose}><i className="fa-solid fa-times" style={{ pointerEvents: 'none' }} /></button>
        </div>
        <div className="al-stats-bar">
          <div className="al-stat"><i className="fas fa-plus-circle al-stat-icon added" /><span className="al-stat-label">Added</span><span className="al-stat-count">{counts.added}</span></div>
          <div className="al-stat"><i className="fas fa-edit al-stat-icon edited" /><span className="al-stat-label">Edited</span><span className="al-stat-count">{counts.edited}</span></div>
          <div className="al-stat"><i className="fas fa-trash al-stat-icon deleted" /><span className="al-stat-label">Deleted</span><span className="al-stat-count">{counts.deleted}</span></div>
          <div className="al-stat"><i className="fas fa-download al-stat-icon export" /><span className="al-stat-label">Exports</span><span className="al-stat-count">{counts.export}</span></div>
        </div>
      </div>
      <div className="al-toolbar">
        <div className="al-filter-tabs">
          {(['all', 'added', 'edited', 'deleted'] as const).map((f) => (
            <button key={f} type="button" className={`al-filter-tab${filter === f ? ` f-${f}` : ''}`} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
        <div className="al-search-box"><i className="fas fa-search" /><input type="text" placeholder="Search logs…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      </div>
      <div className="al-body">
        <div className="al-timeline">
          {logs.isLoading && <div className="al-empty"><i className="fas fa-spinner fa-spin" /><p>Loading…</p></div>}
          {!logs.isLoading && shown.length === 0 && <div className="al-empty"><i className="fas fa-inbox" /><p>No log entries found</p></div>}
          {shown.map((l: ActivityLogEntry, i) => {
            const cat = logCategory(l.action)
            return (
              <div className="al-entry" key={l.id} style={{ animationDelay: `${i * 0.04}s` }}>
                <div className={`al-entry-icon ${cat}`}><i className={`fas ${LOG_ICON[cat]}`} /></div>
                <div className="al-entry-body">
                  <div className="al-entry-top">
                    <span className={`al-badge ${cat}`}>{cat.toUpperCase()}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{l.entityLabel}</span>
                  </div>
                  <div className="al-entry-detail">{l.details}</div>
                  <div className="al-entry-meta">
                    <span className="al-meta-item"><i className="fas fa-user" />{l.user}</span>
                    <span className="al-meta-item"><i className="fa-regular fa-calendar" />{new Date(l.timestamp).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div className="al-footer">
        <span className="al-count-text">{shown.length} entr{shown.length === 1 ? 'y' : 'ies'}</span>
        <button className="al-export-btn" onClick={exportLog}><i className="fas fa-download" /> Export Log</button>
      </div>
    </ProtoModal>
  )
}
