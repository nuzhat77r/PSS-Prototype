import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { offerTemplatesApi } from '@/api/endpoints'
import { PageHeader } from '@/components/PageHeader'
import { useTemplate } from './hooks'
import './offer-templates.css'

const BADGE: Record<string, string> = { CREATED: 'tier-public', MODIFIED: 'tier-vendor', ACTIVATED: 'status-active', RESTRICTION: 'tier-company', DEACTIVATED: 'tier-user' }

/** Restrictions Log of one template. */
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
    <>
      <PageHeader
        icon="fa-solid fa-clock-rotate-left"
        title="Restrictions Log"
        subtitle={<><Link to="/aircraft/offer-templates">Offer Templates</Link> / {t.data ? `${t.data.id} - ${t.data.name}` : id} · <Link to={`/aircraft/offer-templates/${id}/restrictions`}>Restrictions</Link></>}
        actions={<button className="btn-app btn-app-outline" onClick={() => navigate('/aircraft/offer-templates')}><i className="fa-solid fa-arrow-left" /> Back to Templates</button>}
      />
      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group">
            <label htmlFor="rl-action">Action</label>
            <select id="rl-action" className="input-app" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">All actions</option>
              {['CREATED', 'MODIFIED', 'ACTIVATED', 'RESTRICTION', 'DEACTIVATED'].map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div className="filter-group"><label htmlFor="rl-from">From</label><input id="rl-from" type="date" className="input-app" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="filter-group"><label htmlFor="rl-to">To</label><input id="rl-to" type="date" className="input-app" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div className="filter-group grow"><label htmlFor="rl-text">Search</label><input id="rl-text" className="input-app" placeholder="Search description, user, POS..." value={text} onChange={(e) => setText(e.target.value)} /></div>
        </div>
      </section>
      <div className="table-wrap panel">
        <div className="table-responsive">
          <table className="table-app">
            <thead><tr><th>Action</th><th>Description</th><th>Date</th><th>User</th><th>Point of Sales</th></tr></thead>
            <tbody>
              {rows.map((l, i) => (
                <tr key={i}>
                  <td><span className={`tier-chip ${BADGE[l.action] ?? 'tier-vendor'}`}>{l.action}</span></td>
                  <td>{l.description}</td>
                  <td className="text-nowrap">{l.date}</td>
                  <td className="text-nowrap"><i className="fa-regular fa-user me-1" /> {l.user}</td>
                  <td>{l.pos}</td>
                </tr>
              ))}
              {!log.isLoading && rows.length === 0 && (
                <tr><td colSpan={5} className="table-empty"><i className="fa-solid fa-magnifying-glass" />No restriction logs found. Try adjusting your filters or check back later.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="small text-muted p-2 text-end"><i className="fa-regular fa-clock me-1" /> last updated {last}</div>
      </div>
    </>
  )
}
