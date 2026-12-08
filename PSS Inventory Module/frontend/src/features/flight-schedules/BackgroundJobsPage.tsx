import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { jobsApi } from '@/api/endpoints'
import type { BackgroundJob, JobStatus } from '@/api/types'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { formatDateTime } from '@/utils/format'
import { fmtSlash, pad2 } from './fsUtils'
import './flight-schedules.css'

const PAGE_SIZE = 15
const STATUS: Record<JobStatus, { cls: string; icon: string; label: string }> = {
  queued: { cls: 'status-neutral', icon: 'fa-regular fa-clock', label: 'Created' },
  processing: { cls: 'status-info', icon: 'fa-solid fa-spinner fa-spin', label: 'Processing' },
  succeeded: { cls: 'status-active', icon: 'fa-solid fa-circle-check', label: 'Succeeded' },
  partial: { cls: 'status-warning', icon: 'fa-solid fa-circle-half-stroke', label: 'Partly applied' },
  failed: { cls: 'status-inactive', icon: 'fa-solid fa-circle-xmark', label: 'Failed' },
}

/** GMT date / time of an ISO instant ("2026/09/17" and "06:45:02"). */
const gmt = (iso?: string | null) => {
  if (!iso) return null
  const d = new Date(iso)
  return { date: `${d.getUTCFullYear()}/${pad2(d.getUTCMonth() + 1)}/${pad2(d.getUTCDate())}`, time: `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}` }
}
const duration = (j: BackgroundJob) => {
  if (!j.startedAt) return '—'
  const ms = (j.finishedAt ? new Date(j.finishedAt).getTime() : Date.now()) - new Date(j.startedAt).getTime()
  const s = Math.max(0, Math.round(ms / 1000))
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`
}
const dt = (v: { date: string; time: string } | null) => (v ? <div className="small"><div>{v.date}</div><div className="text-muted">{v.time}</div></div> : <span className="text-muted">—</span>)

export function BackgroundJobsPage() {
  const [params, setParams] = useSearchParams()
  const scheduleId = params.get('scheduleId') ? Number(params.get('scheduleId')) : ''
  const [status, setStatus] = useState<JobStatus | ''>('')
  const [date, setDate] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<number | null>(null)
  // A job queued by a save/split/extend may not be listed yet when we arrive, so poll for a while after mount.
  const [warmup, setWarmup] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setWarmup(false), 30_000)
    return () => clearTimeout(t)
  }, [])
  const q = useQuery({
    queryKey: ['background-jobs', { status, scheduleId, page: 1, pageSize: 500 }],
    queryFn: () => jobsApi.list({ status, scheduleId, page: 1, pageSize: 500 }),
    placeholderData: keepPreviousData,
    // Poll during the first 30s, and for as long as anything is queued or running.
    refetchInterval: (query) => (query.state.data?.items.some((j) => j.status === 'queued' || j.status === 'processing') ? 1000 : warmup ? 3000 : false),
  })
  const all = (q.data?.items ?? []).filter((j) => !date || gmt(j.createdAt)?.date === date.replace(/-/g, '/'))
  const total = all.length
  const rows = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const label = (j: BackgroundJob) => `${j.flightNumber}(${j.scheduleStart ? fmtSlash(j.scheduleStart) : '—'}-${j.scheduleEnd ? fmtSlash(j.scheduleEnd) : '—'})`

  const columns: Column<BackgroundJob>[] = [
    { key: 'id', header: 'Id', width: '70px', render: (j) => <button type="button" className="btn btn-link btn-sm p-0" title="View job details" onClick={() => setOpen(open === j.id ? null : j.id)} aria-expanded={open === j.id}>#{j.id}</button> },
    {
      key: 'what',
      header: 'Description',
      render: (j) => (
        <div className="small">
          Apply nesting template on schedule <Link to={`/flights/schedules/${j.scheduleId}/edit`}>{label(j)}</Link>
          <div className="text-muted"><i className="fa-solid fa-plane-up me-1" />{j.flightNumber}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (j) => (
        <div>
          <span className={`status-badge ${STATUS[j.status].cls}`}><i className={`${STATUS[j.status].icon} me-1`} />{STATUS[j.status].label}</span>
          {(j.status === 'processing' || j.status === 'queued') && <div className="job-progress" role="progressbar" aria-valuenow={j.progressPct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${j.progressPct}%` }} /></div>}
        </div>
      ),
    },
    { key: 'created', header: <>Creation Date<br /><small>(GMT)</small></>, render: (j) => dt(gmt(j.createdAt)) },
    { key: 'start', header: <>Start Processing<br /><small>(GMT)</small></>, render: (j) => dt(gmt(j.startedAt)) },
    { key: 'end', header: <>End Processing<br /><small>(GMT)</small></>, render: (j) => dt(gmt(j.finishedAt)) },
    { key: 'dur', header: <>Processing<br />Duration</>, render: (j) => <span className="state-tag"><i className="fa-regular fa-clock me-1" />{duration(j)}</span> },
    {
      key: 'err',
      header: 'Error Message',
      render: (j) => {
        const fails = j.results.filter((r) => r.outcome === 'failed')
        const firstFail = fails[0]
        const failDate = firstFail?.flightId.match(/(\d{4})-(\d{2})-(\d{2})$/)
        if (!j.error && !firstFail) return <span className="text-muted">—</span>
        return (
          <div className="small text-danger">
            {firstFail && <div>Flight: <strong>{firstFail.flightId}</strong>{failDate ? <> Flight date: {failDate[3]}/{failDate[2]}/{failDate[1]} 00:00:00</> : null}{fails.length > 1 ? ` (+${fails.length - 1} more)` : ''}</div>}
            <div className="job-error" title={j.error || firstFail?.message}><i className="fa-solid fa-triangle-exclamation me-1" />{j.error || firstFail?.message}</div>
          </div>
        )
      },
    },
  ]

  const opened = q.data?.items.find((j) => j.id === open)

  return (
    <>
      <PageHeader
        icon="fa-solid fa-gears"
        title="Background Job List"
        subtitle={<><Link to="/flights/schedules">Flight Schedules</Link> / Monitor and track asynchronous processing tasks{scheduleId ? <> · schedule #{scheduleId} · <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => setParams({})}>show all</button></> : ''}</>}
      />
      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="job-status">Status</label>
            <select id="job-status" className="input-app" value={status} onChange={(e) => { setStatus(e.target.value as JobStatus | ''); setPage(1) }}>
              <option value="">All</option>
              <option value="queued">Created</option>
              <option value="processing">Processing</option>
              <option value="succeeded">Succeeded</option>
              <option value="partial">Partly applied</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="job-date">Creation Date (GMT)</label>
            <input id="job-date" type="date" className="input-app" value={date} onChange={(e) => { setDate(e.target.value); setPage(1) }} />
          </div>
        </div>
      </section>
      <DataTable columns={columns} rows={rows} rowKey={(j) => j.id} loading={q.isFetching && !q.data} error={q.error} emptyMessage="No background jobs match the current filter." footer={<Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />} />
      {opened && (
        <section className="panel panel-body mt-3">
          <h2 className="panel-title">
            <i className="fa-solid fa-list-check" /> Job #{opened.id} results{' '}
            <span className="panel-title-meta">
              {opened.total} flights · applied {opened.applied} · skipped {opened.skipped} · failed {opened.failed}
              {opened.startedAt && <> · started {formatDateTime(opened.startedAt)}</>}
              {opened.finishedAt && <> · finished {formatDateTime(opened.finishedAt)}</>}
            </span>
          </h2>
          {opened.error && <div className="alert alert-danger py-2 small mb-2"><i className="fa-solid fa-circle-exclamation me-2" /><strong>Job {opened.status === 'failed' ? 'failed' : 'error'}:</strong> {opened.error}</div>}
          {opened.results.length === 0 ? (
            <p className="field-hint mb-0">{opened.status === 'queued' || opened.status === 'processing' ? 'No flights processed yet.' : 'No per-flight results were recorded.'}</p>
          ) : (
            <table className="tl-table">
              <thead><tr><th>Flight</th><th>Outcome</th><th>Details</th></tr></thead>
              <tbody>
                {opened.results.map((r) => {
                  const warnings = [...(r.outcome === 'applied' && r.message && r.message !== 'Applied' ? [r.message] : []), ...(r.warnings ?? [])]
                  return (
                    <tr key={r.flightId} className={r.outcome === 'failed' ? 'has-error' : undefined}>
                      <td><Link to={`/flights/list/${encodeURIComponent(r.flightId)}/rbd-offer`}>{r.flightId}</Link></td>
                      <td>
                        {r.outcome === 'applied' ? (
                          warnings.length ? <span className="text-warning-emphasis"><i className="fa-solid fa-triangle-exclamation me-1" />Applied with warnings</span> : <span className="text-success"><i className="fa-solid fa-check me-1" />Applied</span>
                        ) : r.outcome === 'skipped' ? <span className="text-muted">Skipped</span> : <span className="text-danger"><i className="fa-solid fa-xmark me-1" />Failed</span>}
                      </td>
                      <td className="small">{r.outcome === 'applied' ? (warnings.length ? warnings.join(' · ') : r.message) : r.message || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>
      )}
    </>
  )
}
