import { useEffect, useMemo, useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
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

/** "2026-01-14 10:30:15" */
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
  /** Show at most this many entries (City Pairs / Metropolitan City show the 10 latest). */
  limit?: number
  /** Modal width in px (default: the standard large modal). */
  maxWidth?: number
  exportFileName: string
  emptyText?: string
  /** Plain history list: no stats, tabs, search or export (used for a single record's history). */
  compact?: boolean
}

/** Activity-log viewer shared by Operating Airports, DCS Airports, City Pairs and Metropolitan City. */
export function AirportActivityLog({ show, onHide, entityType, entityId, title = 'Activity Log', subtitle, tabs, badges, limit, maxWidth, exportFileName, emptyText = 'No log entries found', compact }: Props) {
  const [filter, setFilter] = useState<'all' | LogCategory>('all')
  const [search, setSearch] = useState('')
  const id = entityId === undefined ? undefined : String(entityId)
  const { data, isLoading, error } = useQuery({ queryKey: ['activity-logs', entityType, '', id], queryFn: () => activityLogsApi.list(entityType, '', id), enabled: show })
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

  return (
    <Modal show={show} onHide={onHide} size={maxWidth && maxWidth < 700 ? undefined : 'lg'} centered scrollable className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>
          <i className="fa-solid fa-clock-rotate-left me-2" />
          {title}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="form-hint">{subtitle}</p>

        {!compact && (
          <>
            <div className="alog-stats">
              <span className="alog-stat added"><i className="fa-solid fa-plus-circle" /> Added <b>{counts.added}</b></span>
              <span className="alog-stat edited"><i className="fa-solid fa-pen" /> Edited <b>{counts.edited}</b></span>
              <span className="alog-stat deleted"><i className="fa-solid fa-trash" /> Deleted <b>{counts.deleted}</b></span>
              <span className="alog-stat export"><i className="fa-solid fa-download" /> Exports <b>{counts.export}</b></span>
            </div>

            <div className="alog-toolbar">
              <div className="tl-tabs">
                {(['all', ...tabs] as const).map((t) => (
                  <button key={t} type="button" className={`tl-tab${filter === t ? ' active' : ''}`} onClick={() => setFilter(t)}>
                    {t === 'all' ? 'All' : TAB_LABEL[t]}
                  </button>
                ))}
              </div>
              <input className="input-app alog-search" placeholder="Search logs…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </>
        )}

        <div className="log-list alog-list">
          {isLoading && <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>}
          {error && <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{error.message}</div>}
          {!isLoading && !error && shown.length === 0 && <div className="state-box"><i className="fa-solid fa-inbox" />{emptyText}</div>}
          {shown.map((e) => {
            const cat = categoryOf(e.action)
            return (
              <div key={e.id} className="log-item">
                <div className="log-item-header">
                  <span className={`alog-badge ${cat}`}><i className={`fa-solid ${ICONS[cat]}`} /> {badge(e.action)}</span>
                  <span className="log-time">{stamp(e.timestamp)}</span>
                </div>
                <div className="log-details">
                  <strong>{e.entityLabel}</strong>
                  {e.details && <> — {e.details}</>}
                </div>
                <div className="log-user">
                  <i className="fa-solid fa-user" /> {e.user}
                </div>
              </div>
            )
          })}
        </div>
      </Modal.Body>
      <Modal.Footer>
        {!compact && <span className="alog-count">{shown.length} entr{shown.length === 1 ? 'y' : 'ies'}</span>}
        {!compact && (
          <Button variant="outline-secondary" onClick={exportLog} disabled={entries.length === 0}>
            <i className="fa-solid fa-download me-2" />Export Log
          </Button>
        )}
        <Button variant="secondary" onClick={onHide}>Close</Button>
      </Modal.Footer>
    </Modal>
  )
}
