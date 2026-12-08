import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi } from '@/api/endpoints'
import type { ActivityLogEntry } from '@/api/types'
import './al-timeline.css'

/** Colour family of the al-* design: each category picks one of the four palettes. */
export type AlKey = 'added' | 'edited' | 'export' | 'deleted'

export interface AlCategory {
  key: AlKey
  /** Badge text on each entry, e.g. "CREATION". */
  badge: string
  /** Entry icon, e.g. "fa-plus-circle". */
  icon: string
  /** Stat label in the header bar, e.g. "Created". */
  stat: string
  stat_icon: string
  /** Filter tab label, e.g. "Creation". */
  tab: string
}

export const DEFAULT_AL_CATEGORIES: AlCategory[] = [
  { key: 'added', badge: 'CREATION', icon: 'fa-plus-circle', stat: 'Created', stat_icon: 'fa-plus-circle', tab: 'Creation' },
  { key: 'edited', badge: 'MODIFICATION', icon: 'fa-pen', stat: 'Modified', stat_icon: 'fa-edit', tab: 'Modification' },
  { key: 'export', badge: 'STATUS CHANGE', icon: 'fa-right-left', stat: 'Status', stat_icon: 'fa-right-left', tab: 'Status' },
  { key: 'deleted', badge: 'DELETION', icon: 'fa-trash', stat: 'Deleted', stat_icon: 'fa-trash', tab: 'Deletion' },
]

const DEFAULT_CLASSIFY = (l: ActivityLogEntry): AlKey => (l.action === 'create' ? 'added' : l.action === 'delete' ? 'deleted' : l.action === 'status' ? 'export' : 'edited')

const MAX_SHOWN = 30

interface Props {
  show: boolean
  onHide: () => void
  /** Subtitle under "Activity Log", e.g. "Track all SSR group changes". */
  subtitle: string
  entityType: string
  entityId?: string | number
  categories?: AlCategory[]
  classify?: (log: ActivityLogEntry) => AlKey
  /** Third meta item of an entry (after user and time); defaults to the entity id. */
  meta?: (log: ActivityLogEntry) => ReactNode
  csvName: string
  /** Heading; defaults to "Activity Log". */
  title?: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const dateStr = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
const timeStr = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Activity-log timeline (al-* design from the prototype) fed by the real /activity-logs trail. */
export function AlTimelineModal({ show, onHide, subtitle, entityType, entityId, categories = DEFAULT_AL_CATEGORIES, classify = DEFAULT_CLASSIFY, meta, csvName, title = 'Activity Log' }: Props) {
  const [filter, setFilter] = useState<'all' | AlKey>('all')
  const [search, setSearch] = useState('')
  const id = entityId === undefined ? undefined : String(entityId)
  const { data } = useQuery({ queryKey: ['activity-logs', entityType, '', id], queryFn: () => activityLogsApi.list(entityType, '', id), enabled: show })

  useEffect(() => {
    if (show) {
      setFilter('all')
      setSearch('')
    }
  }, [show])

  const logs = data ?? []
  const counts = useMemo(() => {
    const c: Record<AlKey, number> = { added: 0, edited: 0, export: 0, deleted: 0 }
    logs.forEach((l) => (c[classify(l)] += 1))
    return c
  }, [logs, classify])
  const catOf = (l: ActivityLogEntry) => categories.find((c) => c.key === classify(l)) ?? categories[0]

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase()
    return logs.filter((l) => {
      if (filter !== 'all' && classify(l) !== filter) return false
      if (s && !`${l.entityLabel} ${l.details} ${l.user} ${catOf(l).tab}`.toLowerCase().includes(s)) return false
      return true
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logs, filter, search])

  if (!show) return null

  const exportLog = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
    const lines = ['Date,Time,User,Action,Entity ID,Name,Details']
    filtered.forEach((l) => {
      const d = new Date(l.timestamp)
      lines.push([dateStr(d), `${timeStr(d)}:${pad(d.getSeconds())}`, l.user, catOf(l).tab, l.entityId, l.entityLabel, l.details].map(esc).join(','))
    })
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${csvName}_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="al-overlay" onClick={(e) => e.target === e.currentTarget && onHide()}>
      <div className="al-modal">
        <div className="al-header">
          <div className="al-header-top">
            <div className="al-header-left">
              <div className="al-header-icon"><i className="fas fa-history" /></div>
              <div className="al-header-text">
                <h2>{title}</h2>
                <p>{subtitle}</p>
              </div>
            </div>
            <button className="al-close-btn" onClick={onHide}><i className="fas fa-times" style={{ pointerEvents: 'none' }} /></button>
          </div>
          <div className="al-stats-bar">
            {categories.map((c) => (
              <div className="al-stat" key={c.key}>
                <i className={`fas ${c.stat_icon} al-stat-icon ${c.key}`} />
                <span className="al-stat-label">{c.stat}</span>
                <span className="al-stat-count">{counts[c.key]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="al-toolbar">
          <div className="al-filter-tabs">
            <button className={`al-filter-tab${filter === 'all' ? ' f-all' : ''}`} onClick={() => setFilter('all')}>All</button>
            {categories.map((c) => (
              <button key={c.key} className={`al-filter-tab${filter === c.key ? ` f-${c.key}` : ''}`} onClick={() => setFilter(c.key)}>{c.tab}</button>
            ))}
          </div>
          <div className="al-search-box">
            <i className="fas fa-search" />
            <input type="text" placeholder="Search logs…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="al-body">
          <div className="al-timeline">
            {filtered.length === 0 ? (
              <div className="al-empty"><i className="fas fa-inbox" /><p>No log entries found</p></div>
            ) : (
              <>
                {filtered.slice(0, MAX_SHOWN).map((l, i) => {
                  const c = catOf(l)
                  const d = new Date(l.timestamp)
                  return (
                    <div className="al-entry" key={l.id} style={{ animationDelay: `${i * 0.03}s` }}>
                      <div className={`al-entry-icon ${c.key}`}><i className={`fas ${c.icon}`} /></div>
                      <div className="al-entry-body">
                        <div className="al-entry-top">
                          <span className={`al-badge ${c.key}`}>{c.badge}</span>
                          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--dark)' }}>{l.entityLabel}</span>
                        </div>
                        <div className="al-entry-detail">{l.details}</div>
                        <div className="al-entry-meta">
                          <span className="al-meta-item"><i className="fas fa-user" />{l.user}</span>
                          <span className="al-meta-item"><i className="fas fa-clock" />{dateStr(d)} {timeStr(d)}</span>
                          <span className="al-meta-item"><i className="fas fa-hashtag" />{meta ? meta(l) : `ID ${l.entityId}`}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
                {filtered.length > MAX_SHOWN && (
                  <div style={{ textAlign: 'center', color: 'var(--gray-400)', fontSize: 12, padding: '8px 0 2px' }}>
                    Showing first {MAX_SHOWN} of {filtered.length} entries — refine your search to see more.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <div className="al-footer">
          <span className="al-count-text">{filtered.length} entr{filtered.length === 1 ? 'y' : 'ies'}</span>
          <button className="al-export-btn" onClick={exportLog}><i className="fas fa-download" /> Export Log</button>
        </div>
      </div>
    </div>
  )
}
