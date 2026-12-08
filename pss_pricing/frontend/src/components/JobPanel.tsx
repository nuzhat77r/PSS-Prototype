import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useJob, useRetryJob } from '@/api/ops'
import type { JobOut } from '@/api/schema'
import { formatDateTime } from '@/utils/format'
import { StatusBadge } from './Badges'

/** Result / log of a background job (any shape the API returns). */
export function JobDetails({ job }: { job: JobOut }) {
  const pct = job.total ? Math.round((job.processed / job.total) * 100) : job.status === 'SUCCEEDED' ? 100 : 0
  const log = Array.isArray(job.log) ? (job.log as unknown[]) : job.log ? [job.log] : []
  return (
    <div>
      <div className="d-flex align-items-center gap-2 flex-wrap mb-2">
        <strong>Job #{job.id}</strong>
        <StatusBadge status={job.status} />
        <span className="text-muted small">{job.type}</span>
        <span className="text-muted small ms-auto">
          {job.createdBy} · {formatDateTime(job.createdAt)}
          {job.finishedAt && ` → ${formatDateTime(job.finishedAt)}`}
        </span>
      </div>
      <div className="small mb-2">{job.description}</div>
      <div className="progress mb-2" style={{ height: 8 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className={`progress-bar ${job.status === 'FAILED' ? 'bg-danger' : job.status === 'SUCCEEDED' ? 'bg-success' : 'progress-bar-striped progress-bar-animated'}`} style={{ width: `${Math.max(pct, 5)}%` }} />
      </div>
      <div className="small text-muted mb-2">
        {job.processed} / {job.total} processed
      </div>
      {job.error && <div className="alert alert-danger py-2 px-3 small">{job.error}</div>}
      {job.result != null && (
        <>
          <div className="form-section-title">Result</div>
          <pre className="json-box">{JSON.stringify(job.result, null, 2)}</pre>
        </>
      )}
      {log.length > 0 && (
        <>
          <div className="form-section-title">Log</div>
          <pre className="json-box">{log.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n')}</pre>
        </>
      )}
    </div>
  )
}

/** Polls a job until it finishes, then refreshes every cached query (the job changed master data). */
export function JobPanel({ jobId, onClose }: { jobId: number; onClose?: () => void }) {
  const { data: job, error } = useJob(jobId)
  const retry = useRetryJob()
  const qc = useQueryClient()
  const done = useRef(false)

  useEffect(() => {
    if (!done.current && (job?.status === 'SUCCEEDED' || job?.status === 'FAILED')) {
      done.current = true
      qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'jobs' })
    }
  }, [job?.status, qc])

  return (
    <section className="panel panel-body mb-3 job-panel">
      <h2 className="panel-title">
        <i className="fa-solid fa-gears" /> Background job
        <span className="panel-title-meta d-flex gap-2">
          <Link to="/jobs">All jobs</Link>
          {onClose && (
            <button type="button" className="btn btn-link btn-sm p-0" onClick={onClose}>
              Dismiss
            </button>
          )}
        </span>
      </h2>
      {error && <div className="alert alert-danger py-2 px-3 small">{error.message}</div>}
      {!job && !error && (
        <div className="state-box">
          <i className="fa-solid fa-spinner fa-spin" />
          Queued…
        </div>
      )}
      {job && <JobDetails job={job} />}
      {job?.status === 'FAILED' && (
        <button
          className="btn-app btn-app-outline btn-sm-app"
          disabled={retry.isPending}
          onClick={() =>
            retry.mutate(job.id, {
              onSuccess: () => {
                done.current = false
              },
            })
          }
        >
          <i className="fa-solid fa-rotate-right" /> Retry
        </button>
      )}
    </section>
  )
}
