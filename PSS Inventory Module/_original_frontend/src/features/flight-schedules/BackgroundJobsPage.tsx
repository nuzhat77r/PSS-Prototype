import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { jobsApi } from '@/api/endpoints'
import type { BackgroundJob, JobStatus } from '@/api/types'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { formatDateTime } from '@/utils/format'
import './flight-schedules.css'

const PAGE_SIZE = 15
const STATUS: Record<JobStatus, { label: string; icon: string; cls: string }> = {
  queued: { label: 'Queued', icon: 'fa-regular fa-clock', cls: 'status-neutral' },
  processing: { label: 'Processing', icon: 'fa-solid fa-spinner fa-spin', cls: 'status-info' },
  succeeded: { label: 'Succeeded', icon: 'fa-solid fa-circle-check', cls: 'status-active' },
  partial: { label: 'Partly applied', icon: 'fa-solid fa-circle-half-stroke', cls: 'status-warning' },
  failed: { label: 'Failed', icon: 'fa-solid fa-circle-xmark', cls: 'status-inactive' },
}

export function BackgroundJobsPage() {
  const [params, setParams] = useSearchParams()
  const scheduleId = params.get('scheduleId') ? Number(params.get('scheduleId')) : ''
  const [status, setStatus] = useState<JobStatus | ''>('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<number | null>(null)
  // A job queued by a save/split/extend may not be listed yet when we arrive, so poll for a while after mount.
  const [warmup, setWarmup] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setWarmup(false), 30_000)
    return () => clearTimeout(t)
  }, [])
  const q = useQuery({
    queryKey: ['background-jobs', { status, scheduleId, page }],
    queryFn: () => jobsApi.list({ status, scheduleId, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    // Poll during the first 30s, and for as long as anything is queued or running.
    refetchInterval: (query) => (query.state.data?.items.some((j) => j.status === 'queued' || j.status === 'processing') ? 1000 : warmup ? 3000 : false),
  })

  const columns: Column<BackgroundJob>[] = [
    { key: 'id', header: 'Job', width: '70px', render: (j) => <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setOpen(open === j.id ? null : j.id)} aria-expanded={open === j.id}>#{j.id}</button> },
    {
      key: 'what',
      header: 'Task',
      render: (j) => (
        <div className="small">
          Apply <Link to={`/aircraft/offer-templates/${j.templateId}/settings`}>{j.templateId} {j.templateName}</Link> to{' '}
          <Link to={`/flights/schedules/${j.scheduleId}/edit`}>{j.flightNumber}</Link>
          <div className="text-muted">{formatDateTime(j.createdAt)} · {j.createdBy}</div>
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
          {j.error && <div className="job-error small text-danger" title={j.error}><i className="fa-solid fa-circle-exclamation me-1" />{j.error}</div>}
        </div>
      ),
    },
    { key: 'total', header: 'Flights', align: 'right', render: (j) => j.total },
    { key: 'applied', header: 'Applied', align: 'right', render: (j) => (j.status === 'queued' || j.status === 'processing' ? '…' : <span className="text-success">{j.applied}</span>) },
    { key: 'skipped', header: 'Skipped', align: 'right', render: (j) => (j.status === 'queued' || j.status === 'processing' ? '…' : j.skipped) },
    { key: 'failed', header: 'Failed', align: 'right', render: (j) => (j.status === 'queued' || j.status === 'processing' ? '…' : <span className={j.failed ? 'text-danger fw-bold' : undefined}>{j.failed}</span>) },
  ]

  const opened = q.data?.items.find((j) => j.id === open)

  return (
    <>
      <PageHeader
        icon="fa-solid fa-gears"
        title="Background Jobs"
        subtitle={<><Link to="/flights/schedules">Flight Schedules</Link> / Offer template applications{scheduleId ? <> for schedule #{scheduleId} · <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => setParams({})}>show all</button></> : ''}</>}
      />
      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group">
            <label htmlFor="job-status">Status</label>
            <select id="job-status" className="input-app" value={status} onChange={(e) => { setStatus(e.target.value as JobStatus | ''); setPage(1) }}>
              <option value="">All</option>
              {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </div>
        </div>
      </section>
      <DataTable columns={columns} rows={q.data?.items} rowKey={(j) => j.id} loading={q.isFetching && !q.data} error={q.error} emptyMessage="No jobs yet. Assign an offer template to a schedule to start one." footer={<Pagination page={page} pageSize={PAGE_SIZE} total={q.data?.total ?? 0} onPageChange={setPage} />} />
      {opened && (
        <section className="panel panel-body mt-3">
          <h2 className="panel-title">
            <i className="fa-solid fa-list-check" /> Job #{opened.id} results{' '}
            <span className="panel-title-meta">
              {opened.total} flights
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
