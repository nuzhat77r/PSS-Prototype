import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { offerTemplatesApi } from '@/api/endpoints'
import { useTemplate } from './hooks'
import './ot-common.css'
import './ot-list.css'
import './ot-overrides.css'

const BADGE: Record<string, string> = { CREATED: 'rl-badge-created', MODIFIED: 'rl-badge-modified', ACTIVATED: 'rl-badge-activated', RESTRICTION: 'rl-badge-restriction', DEACTIVATED: 'rl-badge-deactivated' }

/** Restrictions Log of one template (the prototype opens it from the History popup). */
export function TemplateHistoryPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const t = useTemplate(id)
  const log = useQuery({ queryKey: ['offer-template', 'restriction-log', id], queryFn: () => offerTemplatesApi.restrictionLog(Number(id)), enabled: !!id })
  const [action, setAction] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [text, setText] = useState('')
  const rows = useMemo(() => {
    const s = text.toLowerCase()
    return (log.data ?? []).filter((l) => {
      if (action && l.action.toLowerCase() !== action.toLowerCase()) return false
      const d = l.date.split(' ')[0]
      if (from && d < from) return false
      if (to && d > to) return false
      if (s && !`${l.description} ${l.user} ${l.pos}`.toLowerCase().includes(s)) return false
      return true
    })
  }, [log.data, action, from, to, text])
  const today = new Date()
  const last = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  return (
    <div className="ot-page ot-list">
      <div className="ot-inner rl-page">
        <div id="restrictionsLogView">
          <div className="rl-card">
            <div className="rl-header">
              <div className="rl-title-section">
                <div className="rl-title">
                  <span>Restrictions Log</span>
                  <span className="rl-flight-badge"><i className="fa-solid fa-tag" /> {t.data ? `${t.data.id} - ${t.data.name}` : id}</span>
                </div>
              </div>
              <button className="rl-back-button" onClick={() => navigate('/aircraft/offer-templates')}><i className="fa-solid fa-arrow-left" /> Back to Templates</button>
            </div>
            <div className="rl-filter-bar">
              <div className="rl-filter-item">
                <i className="fa-solid fa-filter" />
                <select value={action} onChange={(e) => setAction(e.target.value)}>
                  <option value="">All actions</option>
                  {['CREATED', 'MODIFIED', 'ACTIVATED', 'RESTRICTION', 'DEACTIVATED'].map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div className="rl-date-range">
                <i className="fa-regular fa-calendar" /><span>From</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                <span>To</span><input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
              <div className="rl-filter-item rl-filter-search">
                <i className="fa-solid fa-magnifying-glass" /><input type="text" placeholder="Search description, user, POS..." value={text} onChange={(e) => setText(e.target.value)} />
              </div>
            </div>
            <div className="rl-table-container">
              <table className="rl-log-table">
                <thead><tr><th>Action</th><th>Description</th><th>Date</th><th>User</th><th>Point of Sales</th></tr></thead>
                <tbody>
                  {rows.map((l, i) => (
                    <tr key={i}>
                      <td><span className={`rl-action-badge ${BADGE[l.action] ?? 'rl-badge-modified'}`}>{l.action}</span></td>
                      <td>{l.description}</td>
                      <td>{l.date}</td>
                      <td><i className="fa-regular fa-user me-1" /> {l.user}</td>
                      <td>{l.pos}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!log.isLoading && rows.length === 0 && (
                <div className="rl-no-results" style={{ display: 'block' }}>
                  <i className="fa-solid fa-search" style={{ fontSize: 48, marginBottom: 15, color: '#999' }} />
                  <h4>No restriction logs found</h4>
                  <p>Try adjusting your filters or check back later.</p>
                </div>
              )}
            </div>
            <hr />
            <div className="text-muted mt-0 small d-flex justify-content-end rl-footer-hint"><i className="fa-regular fa-clock me-1" /> last updated <span>{last}</span></div>
          </div>
        </div>
      </div>
    </div>
  )
}
