import { useEffect } from 'react'
import type { DatedFlight } from '@/api/types'
import { routeText, useFlightHistory } from './hooks'

const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (iso: string) => {
  const d = new Date(iso)
  return `${pad(d.getDate())} ${d.toLocaleString('en-GB', { month: 'short' })} ${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** al-* category of a history entry, from its type text (as the prototype maps the action). */
function category(type: string): 'added' | 'edited' | 'deleted' {
  const a = type.toLowerCase()
  if (a.includes('open') || a.includes('creat') || a.includes('add') || a.includes('unlock')) return 'added'
  if (a.includes('close') || a.includes('lock') || a.includes('delet') || a.includes('remov')) return 'deleted'
  return 'edited'
}
const ICONS = { added: 'fa-plus-circle', edited: 'fa-pen', deleted: 'fa-trash' }
const MAX = 40

/** Per-flight History modal of the Flight List (al-* timeline design) fed by the flight's real history. */
export function FlightHistoryModal({ flight, onClose }: { flight: DatedFlight | null; onClose: () => void }) {
  const { data } = useFlightHistory(flight?.id)
  useEffect(() => {
    if (!flight) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [flight, onClose])
  const entries = (data ?? []).slice(0, MAX)
  return (
    <div className={`history-modal-overlay${flight ? ' active' : ''}`} id="historyModal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="history-modal-card al-modal-content">
        <div className="al-header">
          <div className="al-header-top">
            <div className="al-header-left">
              <div className="al-header-icon"><i className="fa-solid fa-clock-rotate-left" /></div>
              <div className="al-header-text">
                <h3>{flight ? `History · ${flight.flightNumber}` : 'Flight History'}</h3>
                <p>{flight ? `${flight.flightNumber} · ${routeText(flight)}` : ''}</p>
              </div>
            </div>
            <button className="al-close-btn" onClick={onClose}><i className="fa-solid fa-times" style={{ pointerEvents: 'none' }} /></button>
          </div>
        </div>
        <div className="al-body">
          <div className="al-timeline">
            {flight && entries.length === 0 ? (
              <div className="al-empty"><i className="fa-regular fa-folder-open" /><p>No history records found.</p></div>
            ) : (
              entries.map((e, i) => {
                const cat = category(e.type)
                return (
                  <div className="al-entry" key={i} style={{ animationDelay: `${i * 0.04}s` }}>
                    <div className={`al-entry-icon ${cat}`}><i className={`fa-solid ${ICONS[cat]}`} /></div>
                    <div className="al-entry-body">
                      <div className="al-entry-top">
                        <span className={`al-badge ${cat}`}>{cat.toUpperCase()}</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>{e.type}</span>
                      </div>
                      <div className="al-entry-detail">
                        {e.description.split('\n').map((l, k) => <div key={k}>{l}</div>)}
                        {flight && (
                          <span style={{ color: '#16a34a' }}><i className="fa-regular fa-message" style={{ fontSize: 10 }} /> Load factor {flight.loadFactorPct}% · Cap {flight.capacity} · Avail {flight.available}</span>
                        )}
                      </div>
                      <div className="al-entry-meta">
                        <span className="al-meta-item"><i className="fa-solid fa-user" />{e.by}</span>
                        <span className="al-meta-item"><i className="fa-solid fa-clock" />{stamp(e.at)}</span>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
        <div className="al-footer">
          <span className="al-count-text">{entries.length} entr{entries.length === 1 ? 'y' : 'ies'}</span>
          <button className="al-export-btn" onClick={onClose}><i className="fa-solid fa-check" /> Got it</button>
        </div>
      </div>
    </div>
  )
}
