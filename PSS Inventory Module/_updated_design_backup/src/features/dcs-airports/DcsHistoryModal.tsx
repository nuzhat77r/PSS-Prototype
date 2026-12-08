import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi } from '@/api/endpoints'
import type { ActivityAction, DcsAirport } from '@/api/types'
import { categoryOf } from '@/features/operating-airports/AirportActivityLog'
import '@/features/operating-airports/airport-activity-log.css'
import { DCS_ENTITY } from './dcsMeta'

const ICONS = { added: 'fa-plus-circle', edited: 'fa-pen', deleted: 'fa-trash', export: 'fa-download', view: 'fa-eye' } as const
const BADGE: Record<ActivityAction, string> = { create: 'CREATED', update: 'UPDATED', status: 'UPDATED', delete: 'DELETED', export: 'EXPORT', view: 'VIEW' }

const stamp = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** "Airport History": the change log of one DCS configuration (the prototype's history modal, fed by the activity log). */
export function DcsHistoryModal({ row, name, onClose }: { row: DcsAirport | null; name: string; onClose: () => void }) {
  const { data = [] } = useQuery({ queryKey: ['activity-logs', DCS_ENTITY, '', String(row?.id)], queryFn: () => activityLogsApi.list(DCS_ENTITY, '', String(row!.id)), enabled: row !== null })
  if (!row) return null
  return createPortal(
    <div className="pal-root">
      <div className="pal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="pal-modal" role="dialog" aria-label="Airport History">
          <div className="pal-header">
            <div className="pal-header-top">
              <div className="pal-header-left">
                <div className="pal-header-icon"><i className="fas fa-history" /></div>
                <div className="pal-header-text">
                  <h2>{`History - ${row.airportCode}`}</h2>
                  <p>Showing history for <span>{`${name} (${row.airportCode})`}</span></p>
                </div>
              </div>
              <button type="button" className="pal-close-btn" onClick={onClose} aria-label="Close"><i className="fas fa-times" style={{ pointerEvents: 'none' }} /></button>
            </div>
          </div>
          <div className="pal-body">
            <div className="pal-timeline">
              {data.length === 0 && <div className="pal-empty"><i className="fas fa-inbox" /><p>No history found</p></div>}
              {data.map((e, i) => {
                const cat = categoryOf(e.action)
                return (
                  <div key={e.id} className="pal-entry" style={{ animationDelay: `${i * 0.04}s` }}>
                    <div className={`pal-entry-icon ${cat}`}><i className={`fas ${ICONS[cat]}`} /></div>
                    <div className="pal-entry-body">
                      <div className="pal-entry-top">
                        <span className={`pal-badge ${cat}`}>{BADGE[e.action]}</span>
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
            <span className="pal-count-text">{data.length} entr{data.length === 1 ? 'y' : 'ies'}</span>
            <button type="button" className="pal-export-btn" onClick={onClose}><i className="fas fa-check" /> Close</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
