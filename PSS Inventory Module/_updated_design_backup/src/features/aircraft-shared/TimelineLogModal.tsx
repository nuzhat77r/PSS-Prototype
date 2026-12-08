import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi } from '@/api/endpoints'
import type { ActivityLogEntry } from '@/api/types'
import { formatTimestamp } from './format'
import './aircraft-shared.css'

type Category = 'added' | 'edited' | 'deleted' | 'export'
const ICONS: Record<Category, string> = { added: 'fa-plus-circle', edited: 'fa-pen', deleted: 'fa-trash', export: 'fa-download' }
const LABELS: Record<Category, string> = { added: 'ADDED', edited: 'EDITED', deleted: 'DELETED', export: 'EXPORT' }
const FILTER_CLASS: Record<string, string> = { all: 'f-all', added: 'f-added', edited: 'f-edited', deleted: 'f-deleted', export: 'f-export' }

/** Backend actions -> the prototypes' four log categories. */
export function categoryOf(action: string): Category {
  if (action === 'delete') return 'deleted'
  if (action === 'export') return 'export'
  if (action === 'update' || action === 'status') return 'edited'
  return 'added'
}

export interface TimelineVariant {
  subtitle: string
  searchPlaceholder: string
  /** Stats chips and filter tabs: Added/Edited/Deleted/Exports (types, seat mapping) or Created/Updated/Deleted (configuration). */
  categories: { key: Category; stat: string; tab: string }[]
  /** Entry title: the entry's own title text for seeded history, else the category wording. */
  titleFor: (category: Category) => string
  /** Show the aircraft + registration chips (Aircraft Configuration) instead of a title. */
  aircraftEntries?: boolean
  exportFileName: string
}

interface TimelineLogModalProps {
  show: boolean
  onHide: () => void
  entityType: string
  variant: TimelineVariant
}

/** "Boeing 737-800 (S2-AGF)" -> ["Boeing 737-800", "S2-AGF"]. */
function splitAircraft(label: string): [string, string] {
  const m = /^(.*) \(([^()]+)\)$/.exec(label)
  return m ? [m[1], m[2]] : [label, '']
}

/** The prototypes' "Activity Log" modal: stats bar, filter tabs, search, timeline and CSV export. Data comes from the backend activity log. */
export function TimelineLogModal({ show, onHide, entityType, variant }: TimelineLogModalProps) {
  const [filter, setFilter] = useState<'all' | Category>('all')
  const [search, setSearch] = useState('')
  const { data } = useQuery({ queryKey: ['activity-logs', entityType, '', undefined], queryFn: () => activityLogsApi.list(entityType), enabled: show })
  const logs: ActivityLogEntry[] = useMemo(() => data ?? [], [data])

  const counts = useMemo(() => {
    const c: Record<Category, number> = { added: 0, edited: 0, deleted: 0, export: 0 }
    for (const l of logs) c[categoryOf(l.action)]++
    return c
  }, [logs])

  const q = search.trim().toLowerCase()
  const shown = logs.filter((l) => {
    const cat = categoryOf(l.action)
    if (filter !== 'all' && cat !== filter) return false
    if (!q) return true
    return [l.entityLabel, l.details, l.user, formatTimestamp(l.timestamp), variant.titleFor(cat)].some((v) => v.toLowerCase().includes(q))
  })

  const exportCsv = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const header = variant.aircraftEntries ? 'Timestamp,Action,Aircraft,Registration,User,Details' : 'Time,Action,Details,User'
    const rows = logs.map((l) => {
      const cat = categoryOf(l.action)
      if (variant.aircraftEntries) {
        const [ac, reg] = splitAircraft(l.entityLabel)
        return [formatTimestamp(l.timestamp), LABELS[cat], ac, reg, l.user, l.details].map(esc).join(',')
      }
      const seeded = l.entityId === '-'
      return [formatTimestamp(l.timestamp), seeded ? l.entityLabel : variant.titleFor(cat), seeded ? l.details : `${l.entityLabel} ${l.details}`, l.user].map(esc).join(',')
    })
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${variant.exportFileName}_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (!show) return null
  const close = () => {
    setFilter('all')
    setSearch('')
    onHide()
  }

  return (
    <div className="al-overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="al-dialog" role="dialog" aria-modal="true" aria-label="Activity Log">
        <div className="al-header">
          <div className="al-header-top">
            <div className="al-header-left">
              <div className="al-header-icon"><i className="fas fa-history" /></div>
              <div className="al-header-text">
                <h2>Activity Log</h2>
                <p>{variant.subtitle}</p>
              </div>
            </div>
            <button type="button" className="al-close-btn" onClick={close} aria-label="Close"><i className="fas fa-times" style={{ pointerEvents: 'none' }} /></button>
          </div>
          <div className="al-stats-bar">
            {variant.categories.map((c) => (
              <div className="al-stat" key={c.key}>
                <i className={`fas ${c.key === 'added' ? 'fa-plus-circle' : c.key === 'edited' ? 'fa-edit' : c.key === 'deleted' ? 'fa-trash' : 'fa-download'} al-stat-icon ${c.key}`} />
                <span className="al-stat-label">{c.stat}</span>
                <span className="al-stat-count">{counts[c.key]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="al-toolbar">
          <div className="al-filter-tabs">
            <button type="button" className={`al-filter-tab${filter === 'all' ? ` ${FILTER_CLASS.all}` : ''}`} onClick={() => setFilter('all')}>All</button>
            {variant.categories.map((c) => (
              <button type="button" key={c.key} className={`al-filter-tab${filter === c.key ? ` ${FILTER_CLASS[c.key]}` : ''}`} onClick={() => setFilter(c.key)}>
                {c.tab}
              </button>
            ))}
          </div>
          <div className="al-search-box">
            <i className="fas fa-search" />
            <input type="text" placeholder={variant.searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        <div className="al-body">
          <div className="al-timeline">
            {shown.length === 0 ? (
              <div className="al-empty"><i className="fas fa-inbox" /><p>No log entries found</p></div>
            ) : (
              shown.map((l, i) => {
                const cat = categoryOf(l.action)
                const seeded = l.entityId === '-'
                const [ac, reg] = variant.aircraftEntries ? splitAircraft(l.entityLabel) : ['', '']
                return (
                  <div className="al-entry" key={l.id} style={{ animationDelay: `${Math.min(i, 12) * 0.04}s` }}>
                    <div className={`al-entry-icon ${cat}`}><i className={`fas ${ICONS[cat]}`} /></div>
                    <div className="al-entry-body">
                      <div className="al-entry-top">
                        <span className={`al-badge ${cat}`}>{LABELS[cat]}</span>
                        {variant.aircraftEntries ? (
                          <>
                            <span className="al-entry-title">{ac}</span>
                            {reg && <span className="al-entry-reg">{reg}</span>}
                          </>
                        ) : (
                          <span className="al-entry-title">{seeded ? l.entityLabel : variant.titleFor(cat)}</span>
                        )}
                      </div>
                      <div className="al-entry-detail">{seeded || variant.aircraftEntries ? l.details : `${l.entityLabel}: ${l.details}`}</div>
                      <div className="al-entry-meta">
                        <span className="al-meta-item"><i className="fas fa-user" />{l.user}</span>
                        <span className="al-meta-item"><i className="fas fa-clock" />{formatTimestamp(l.timestamp)}</span>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        <div className="al-footer">
          <span className="al-count-text">{`${shown.length} entr${shown.length === 1 ? 'y' : 'ies'}`}</span>
          <button type="button" className="al-export-btn" onClick={exportCsv}><i className="fas fa-download" /> Export Log</button>
        </div>
      </div>
    </div>
  )
}
