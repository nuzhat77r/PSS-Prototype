import { useState } from 'react'
import { HISTORY_ENTITIES } from '@/api/resources'
import { useVersion } from '@/api/ops'
import { HistoryList } from '@/components/HistoryView'
import { PageHeader } from '@/components/PageHeader'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { formatDateTime } from '@/utils/format'

/** Every master-data write (GET /history), newest first, with before/after diffs. */
export function HistoryPage() {
  const [entity, setEntity] = useState('')
  const [id, setId] = useState('')
  const [action, setAction] = useState('')
  const [user, setUser] = useState('')
  const debounced = useDebouncedValue({ id, user }, 300)
  const { data: version } = useVersion()
  return (
    <>
      <PageHeader
        icon="fa-solid fa-clock-rotate-left"
        title="History"
        subtitle={
          <>
            Each change bumps pricingDataVersion; quotes store the version they used. Current version: <strong>{version?.pricingDataVersion ?? '…'}</strong>
            {version?.updatedAt && ` (${formatDateTime(version.updatedAt)})`}
          </>
        }
      />
      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group">
            <label>Entity</label>
            <select className="input-app" value={entity} onChange={(e) => setEntity(e.target.value)}>
              <option value="">All entities</option>
              {Object.entries(HISTORY_ENTITIES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label>Record id</label>
            <input className="input-app" value={id} onChange={(e) => setId(e.target.value)} placeholder="e.g. 12" />
          </div>
          <div className="filter-group">
            <label>Action</label>
            <select className="input-app" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">All actions</option>
              {['create', 'update', 'status', 'delete'].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label>User</label>
            <input className="input-app" value={user} onChange={(e) => setUser(e.target.value)} placeholder="e.g. Admin User" />
          </div>
        </div>
      </section>
      <section className="panel panel-body">
        <HistoryList key={`${entity}|${debounced.id}|${action}|${debounced.user}`} entity={entity || undefined} id={debounced.id || undefined} action={action || undefined} user={debounced.user || undefined} pageSize={25} />
      </section>
    </>
  )
}
