import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { jobsApi } from '@/api/endpoints'
import type { BackgroundJob, JobStatus } from '@/api/types'
import { fmtSlash, pad2 } from './protoUi'
import './fs-proto.css'
import './fs-page.css'

const PAGE_SIZE = 15
const STATUS: Record<JobStatus, { cls: string; icon: string; label: string }> = {
  queued: { cls: 'created', icon: 'fa-circle-plus', label: 'Created' },
  processing: { cls: 'running', icon: 'fa-circle-notch fa-spin', label: 'Processing' },
  succeeded: { cls: 'success', icon: 'fa-circle-check', label: 'Succeeded' },
  partial: { cls: 'failed', icon: 'fa-circle-half-stroke', label: 'Partly applied' },
  failed: { cls: 'failed', icon: 'fa-circle-xmark', label: 'Failed' },
}

/** GMT date / time of an ISO instant, as in the prototype's job table ("2026/09/17" and "06:45:02"). */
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

export function BackgroundJobsPage() {
  const [params, setParams] = useSearchParams()
  const scheduleId = params.get('scheduleId') ? Number(params.get('scheduleId')) : ''
  const [status, setStatus] = useState<JobStatus | ''>('')
  const [date, setDate] = useState('')
  const [applied, setApplied] = useState<{ status: JobStatus | ''; date: string }>({ status: '', date: '' })
  const [page, setPage] = useState(1)
  const [warmup, setWarmup] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setWarmup(false), 30_000)
    return () => clearTimeout(t)
  }, [])
  const q = useQuery({
    queryKey: ['background-jobs', { status: applied.status, scheduleId, page: 1, pageSize: 500 }],
    queryFn: () => jobsApi.list({ status: applied.status, scheduleId, page: 1, pageSize: 500 }),
    placeholderData: keepPreviousData,
    // Poll during the first 30s (a job queued by a save may not be listed yet) and while anything is queued or running.
    refetchInterval: (query) => (query.state.data?.items.some((j) => j.status === 'queued' || j.status === 'processing') ? 1000 : warmup ? 3000 : false),
  })
  const all = (q.data?.items ?? []).filter((j) => !applied.date || gmt(j.createdAt)?.date === applied.date.replace(/-/g, '/'))
  const total = all.length
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const cur = Math.min(page, pages)
  const rows = all.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE)
  const label = (j: BackgroundJob) => `${j.flightNumber}(${j.scheduleStart ? fmtSlash(j.scheduleStart) : '—'}-${j.scheduleEnd ? fmtSlash(j.scheduleEnd) : '—'})`

  return (
    <div className="fs-proto">
      <div id="bgJobView">
        <div className="breadcrumb-bar">
          <i className="fa-solid fa-house" />
          <a href="/">Inventory</a>
          <i className="fa-solid fa-chevron-right" style={{ fontSize: 10 }} />
          <Link to="/flights/schedules">Flight Schedules</Link>
          <i className="fa-solid fa-chevron-right" style={{ fontSize: 10 }} />
          <span>Background Job List</span>
        </div>

        <div className="page-header">
          <div className="page-header-inner">
            <div className="page-title-group">
              <div className="page-title-icon"><i className="fa-solid fa-gears" /></div>
              <div>
                <h1 className="page-title">Background Job List</h1>
                <div className="page-subtitle">
                  Monitor and track asynchronous processing tasks
                  {scheduleId ? <> · schedule #{scheduleId} · <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => setParams({})}>show all</button></> : ''}
                </div>
              </div>
            </div>
            <div className="filter-row" style={{ flexWrap: 'nowrap', alignItems: 'flex-end', gap: 12 }}>
              <div className="filter-group" style={{ minWidth: 150 }}>
                <label className="filter-label">Status</label>
                <select className="filter-control" id="filterStatus" value={status} onChange={(e) => setStatus(e.target.value as JobStatus | '')}>
                  <option value="">Nothing selected</option>
                  <option value="queued">Created</option>
                  <option value="processing">Processing</option>
                  <option value="succeeded">Succeeded</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              <div className="filter-group" style={{ minWidth: 160 }}>
                <label className="filter-label">Creation Date (GMT)</label>
                <input type="date" className="filter-control" id="filterDate" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button className="filter-btn" id="filterBtn" onClick={() => { setApplied({ status, date }); setPage(1) }}><i className="fa-solid fa-magnifying-glass" /> Filter</button>
              </div>
            </div>
          </div>
        </div>

        <div className="table-card">
          <div className="table-card-header">
            <div className="table-card-title"><i className="fa-solid fa-table-list" />Job Execution Log</div>
            <div className="table-meta" id="tableMetaText">{q.data ? `${total} record${total === 1 ? '' : 's'} found` : 'Showing all records'}</div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="job-table" id="jobTable">
              <thead>
                <tr>
                  <th style={{ width: 70 }}>Id</th>
                  <th style={{ minWidth: 220 }}>Description</th>
                  <th style={{ width: 100 }}>Status</th>
                  <th style={{ width: 140 }}>Creation Date<br /><span style={{ fontWeight: 400, fontSize: 10, opacity: 0.8 }}>(GMT)</span></th>
                  <th style={{ width: 140 }}>Start Processing<br /><span style={{ fontWeight: 400, fontSize: 10, opacity: 0.8 }}>(GMT)</span></th>
                  <th style={{ width: 140 }}>End Processing<br /><span style={{ fontWeight: 400, fontSize: 10, opacity: 0.8 }}>(GMT)</span></th>
                  <th style={{ width: 110 }}>Processing Duration</th>
                  <th style={{ minWidth: 300 }}>Error Message</th>
                </tr>
              </thead>
              <tbody id="jobTableBody">
                {rows.length === 0 && (
                  <tr><td colSpan={8}><div className="table-empty"><i className="fa-solid fa-box-open" /><p>{q.isLoading ? 'Loading…' : q.error ? q.error.message : 'No background jobs match the current filter.'}</p></div></td></tr>
                )}
                {rows.map((j) => {
                  const s = STATUS[j.status]
                  const c = gmt(j.createdAt), st = gmt(j.startedAt), en = gmt(j.finishedAt)
                  const fails = j.results.filter((r) => r.outcome === 'failed')
                  const firstFail = fails[0]
                  const failDate = firstFail?.flightId.match(/(\d{4})-(\d{2})-(\d{2})$/)
                  return (
                    <tr key={j.id}>
                      <td><a href="#" className="job-id-link" title="View job details" onClick={(e) => e.preventDefault()}>{j.id}</a></td>
                      <td>
                        <div className="job-desc">Apply nesting template on schedule {label(j)}</div>
                        <div className="job-desc-flight"><i className="fa-solid fa-plane-up" style={{ fontSize: 10 }} />{j.flightNumber}</div>
                      </td>
                      <td>
                        <span className={`status-badge ${s.cls}`}><span className="status-dot-anim" /><i className={`fa-solid ${s.icon}`} style={{ fontSize: 11 }} /> {s.label}</span>
                        {(j.status === 'processing' || j.status === 'queued') && <div className="job-progress" role="progressbar" aria-valuenow={j.progressPct}><span style={{ width: `${j.progressPct}%` }} /></div>}
                      </td>
                      <td><div className="datetime-main">{c?.date}</div><div className="datetime-sub">{c?.time}</div></td>
                      <td>{st ? <><div className="datetime-main">{st.date}</div><div className="datetime-sub">{st.time}</div></> : <span style={{ color: '#bbb', fontSize: 13 }}>—</span>}</td>
                      <td>{en ? <><div className="datetime-main">{en.date}</div><div className="datetime-sub">{en.time}</div></> : <span style={{ color: '#bbb', fontSize: 13 }}>—</span>}</td>
                      <td><span className="duration-pill"><i className="fa-regular fa-clock" />{duration(j)}</span></td>
                      <td className="error-cell">
                        {j.error || firstFail ? (
                          <div className="error-tag">
                            {firstFail && <div>Flight: <strong>{firstFail.flightId}</strong>{failDate ? <> Flight date: {failDate[3]}/{failDate[2]}/{failDate[1]} 00:00:00</> : null}{fails.length > 1 ? ` (+${fails.length - 1} more)` : ''}</div>}
                            <div className="error-msg"><i className="fa-solid fa-triangle-exclamation" style={{ color: '#e53935', fontSize: 11, marginRight: 4 }} />{j.error || firstFail?.message}</div>
                          </div>
                        ) : (
                          <span style={{ color: '#bbb', fontSize: 12 }}>—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="table-footer">
            <div className="page-info" id="bgPageInfo">{total ? `Showing ${(cur - 1) * PAGE_SIZE + 1}–${Math.min(cur * PAGE_SIZE, total)} of ${total} job${total === 1 ? '' : 's'}` : 'No records found'}</div>
            <div className="pagination">
              <button className="page-btn" disabled={cur <= 1} onClick={() => setPage(cur - 1)}><i className="fa-solid fa-chevron-left" style={{ fontSize: 11 }} /></button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <button key={n} className={`page-btn${n === cur ? ' active' : ''}`} onClick={() => setPage(n)}>{n}</button>)}
              <button className="page-btn" disabled={cur >= pages} onClick={() => setPage(cur + 1)}><i className="fa-solid fa-chevron-right" style={{ fontSize: 11 }} /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
