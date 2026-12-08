import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { activityLogsApi } from '@/api/endpoints'
import type { ActivityAction } from '@/api/types'
import { PageHeader } from '@/components/PageHeader'
import { formatDateTime } from '@/utils/format'
import { OFFER_ENTITY, useTemplate } from './hooks'

/** Replaces the prototype's Restrictions Log (canned entries for four ids) with the real history. */
export function TemplateHistoryPage() {
  const { id } = useParams()
  const t = useTemplate(id)
  const [filter, setFilter] = useState<ActivityAction | ''>('')
  const logs = useQuery({ queryKey: ['activity-logs', OFFER_ENTITY, '', id], queryFn: () => activityLogsApi.list(OFFER_ENTITY, '', id), enabled: !!id })
  const rows = (logs.data ?? []).filter((l) => !filter || l.action === filter)

  return (
    <>
      <PageHeader
        icon="fa-solid fa-clock-rotate-left"
        title="Template History"
        subtitle={<><Link to="/aircraft/offer-templates">Offer Templates</Link> / {t.data ? `${t.data.id} ${t.data.name}` : id} · <Link to={`/aircraft/offer-templates/${id}/settings`}>Settings</Link> · <Link to={`/aircraft/offer-templates/${id}/restrictions`}>Restrictions</Link></>}
      />
      <section className="panel panel-body">
        <div className="d-flex gap-2 mb-3 flex-wrap" role="group" aria-label="Filter by type">
          {(['', 'create', 'update', 'status', 'delete'] as const).map((a) => (
            <button key={a || 'all'} type="button" className={`day-btn${filter === a ? ' on' : ''}`} style={{ width: 'auto', padding: '0 12px' }} onClick={() => setFilter(a)}>
              {a ? a[0].toUpperCase() + a.slice(1) : 'All'}
            </button>
          ))}
        </div>
        {logs.isLoading && <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>}
        {!logs.isLoading && rows.length === 0 && <div className="state-box"><i className="fa-solid fa-clipboard-list" />No history yet. Changes to settings, restrictions or status will appear here.</div>}
        <div className="log-list" style={{ maxHeight: 'none' }}>
          {rows.map((l) => (
            <div key={l.id} className="log-item">
              <div className="log-item-header">
                <span className={`log-type log-type-${l.action}`}>{l.action}</span>
                <span className="log-time">{formatDateTime(l.timestamp)}</span>
              </div>
              <div className="log-details">{l.details}</div>
              <div className="log-user"><i className="fa-solid fa-user" /> {l.user}</div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
