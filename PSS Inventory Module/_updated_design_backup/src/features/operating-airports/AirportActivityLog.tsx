import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi } from '@/api/endpoints'
import type { ActivityAction, ActivityLogEntry } from '@/api/types'
import './airport-activity-log.css'

export type LogCategory = 'added' | 'edited' | 'deleted' | 'export' | 'view'

const ICONS: Record<LogCategory, string> = { added: 'fa-plus-circle', edited: 'fa-pen', deleted: 'fa-trash', export: 'fa-download', view: 'fa-eye' }
const TAB_LABEL: Record<LogCategory, string> = { added: 'Added', edited: 'Edited', deleted: 'Deleted', export: 'Export', view: 'View' }
const DEFAULT_BADGE: Record<ActivityAction, string> = { create: 'CREATE', update: 'UPDATE', status: 'STATUS', delete: 'DELETE', export: 'EXPORT', view: 'VIEW' }

export const categoryOf = (action: ActivityAction): LogCategory =>
  action === 'create' ? 'added' : action === 'delete' ? 'deleted' : action === 'export' ? 'export' : action === 'view' ? 'view' : 'edited'

/** "2026-01-14 10:30:15", as the prototype's activity logs show it. */
const stamp = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

interface Props {
  show: boolean
  onHide: () => void
  /** Backend entity type, e.g. "operating-airport". */
  entityType: string
  /** Limit to one record's history. */
  entityId?: string | number
  title?: string
  subtitle: string
  /** Filter tabs after "All". */
  tabs: LogCategory[]
  /** Badge wording per action; defaults to CREATE / UPDATE / DELETE … */
  badges?: Partial<Record<ActivityAction, string>>
  /** Show at most this many entries (the prototype's City Pairs / Metropolitan City logs show the 10 latest). */
  limit?: number
  /** Modal width in px. */
  maxWidth?: number
  exportFileName: string
  /** Which stat tiles to show (the prototype always shows the same four). */
  emptyText?: string
}

/** The prototype's "al-*" activity-log timeline modal, fed by the shared activity-log API. */
export function AirportActivityLog({ show, onHide, entityType, entityId, title = 'Activity Log', subtitle, tabs, badges, limit, maxWidth = 880, exportFileName, emptyText = 'No log entries found' }: Props) {
  const [filter, setFilter] = useState<'all' | LogCategory>('all')
  const [search, setSearch] = useState('')
  const id = entityId === undefined ? undefined : String(entityId)
  const { data } = useQuery({ queryKey: ['activity-logs', entityType, '', id], queryFn: () => activityLogsApi.list(entityType, '', id), enabled: show })
  const entries: ActivityLogEntry[] = useMemo(() => data ?? [], [data])

  useEffect(() => {
    if (show) {
      setFilter('all')
      setSearch('')
    }
  }, [show])

  const counts = useMemo(() => {
    const c: Record<LogCategory, number> = { added: 0, edited: 0, deleted: 0, export: 0, view: 0 }
    for (const e of entries) c[categoryOf(e.action)]++
    return c
  }, [entries])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = entries.filter((e) => {
      if (filter !== 'all' && categoryOf(e.action) !== filter) return false
      return !q || [e.entityLabel, e.details, e.user, e.action, stamp(e.timestamp)].some((v) => v.toLowerCase().includes(q))
    })
    return limit ? list.slice(0, limit) : list
  }, [entries, filter, search, limit])

  if (!show) return null

  const badge = (a: ActivityAction) => badges?.[a] ?? DEFAULT_BADGE[a]

  const exportLog = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const csv = ['Timestamp,Action,Record,Details,User', ...entries.map((e) => [stamp(e.timestamp), e.action, e.entityLabel, e.details, e.user].map(esc).join(','))].join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${exportFileName}_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return createPortal(
    <div className="pal-root">
      <div className="pal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onHide()}>
        <div className="pal-modal" style={{ maxWidth }} role="dialog" aria-label={title}>
          <div className="pal-header">
            <div className="pal-header-top">
              <div className="pal-header-left">
                <div className="pal-header-icon"><i className="fas fa-history" /></div>
                <div className="pal-header-text">
                  <h2>{title}</h2>
                  <p>{subtitle}</p>
                </div>
              </div>
              <button type="button" className="pal-close-btn" onClick={onHide} aria-label="Close"><i className="fas fa-times" style={{ pointerEvents: 'none' }} /></button>
            </div>
            <div className="pal-stats-bar">
              <div className="pal-stat"><i className="fas fa-plus-circle pal-stat-icon added" /><span className="pal-stat-label">Added</span><span className="pal-stat-count">{counts.added}</span></div>
              <div className="pal-stat"><i className="fas fa-edit pal-stat-icon edited" /><span className="pal-stat-label">Edited</span><span className="pal-stat-count">{counts.edited}</span></div>
              <div className="pal-stat"><i className="fas fa-trash pal-stat-icon deleted" /><span className="pal-stat-label">Deleted</span><span className="pal-stat-count">{counts.deleted}</span></div>
              <div className="pal-stat"><i className="fas fa-download pal-stat-icon export" /><span className="pal-stat-label">Exports</span><span className="pal-stat-count">{counts.export}</span></div>
            </div>
          </div>

          <div className="pal-toolbar">
            <div className="pal-filter-tabs">
              {(['all', ...tabs] as const).map((t) => (
                <button key={t} type="button" className={`pal-filter-tab${filter === t ? ` f-${t}` : ''}`} onClick={() => setFilter(t)}>
                  {t === 'all' ? 'All' : TAB_LABEL[t]}
                </button>
              ))}
            </div>
            <div className="pal-search-box">
              <i className="fas fa-search" />
              <input type="text" placeholder="Search logs…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          <div className="pal-body">
            <div className="pal-timeline">
              {shown.length === 0 && (
                <div className="pal-empty">
                  <i className="fas fa-inbox" />
                  <p>{emptyText}</p>
                </div>
              )}
              {shown.map((e, i) => {
                const cat = categoryOf(e.action)
                return (
                  <div key={e.id} className="pal-entry" style={{ animationDelay: `${i * 0.04}s` }}>
                    <div className={`pal-entry-icon ${cat}`}><i className={`fas ${ICONS[cat]}`} /></div>
                    <div className="pal-entry-body">
                      <div className="pal-entry-top">
                        <span className={`pal-badge ${cat}`}>{badge(e.action)}</span>
                        <span className="pal-entry-title">{e.entityLabel}</span>
                      </div>
                      {e.details && <div className="pal-entry-detail">{e.details}</div>}
                      <div className="pal-entry-meta">
                        <span className="pal-meta-item"><i className="fas fa-user" />{e.user}</span>
                        <span className="pal-meta-item"><i className="fas fa-clock" />{stamp(e.timestamp)}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="pal-footer">
            <span className="pal-count-text">{shown.length} entr{shown.length === 1 ? 'y' : 'ies'}</span>
            <button type="button" className="pal-export-btn" onClick={exportLog} disabled={entries.length === 0}><i className="fas fa-download" /> Export Log</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
