import { useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import { JOB_TYPES, useJobs, useRetryJob } from '@/api/ops'
import type { JobOut } from '@/api/schema'
import { StatusBadge } from '@/components/Badges'
import { DataTable } from '@/components/DataTable'
import { JobDetails } from '@/components/JobPanel'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { useToast } from '@/components/Toast'
import { formatDateTime } from '@/utils/format'

const PAGE_SIZE = 20

/** Background jobs (global modifications, penalty copy): GET /jobs, /jobs/{id}, POST /jobs/{id}/retry. */
export function JobsPage() {
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<JobOut | null>(null)
  const { data, isFetching, error, refetch } = useJobs({ type, status, page, pageSize: PAGE_SIZE })
  const retry = useRetryJob()
  const toast = useToast()

  return (
    <>
      <PageHeader
        icon="fa-solid fa-gears"
        title="Background Jobs"
        subtitle="Bulk operations run as jobs: PENDING → PROCESSING → SUCCEEDED | FAILED. Running jobs refresh automatically."
        actions={
          <button className="btn-app btn-app-outline" onClick={() => refetch()}>
            <i className="fa-solid fa-rotate" /> Refresh
          </button>
        }
      />
      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group">
            <label>Type</label>
            <select className="input-app" value={type} onChange={(e) => { setType(e.target.value); setPage(1) }}>
              <option value="">All types</option>
              {JOB_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label>Status</label>
            <select className="input-app" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
              <option value="">All status</option>
              {['PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </section>
      <DataTable
        rows={data?.items}
        rowKey={(j) => j.id}
        loading={isFetching}
        error={error}
        emptyMessage="No background jobs yet"
        onRowClick={setOpen}
        columns={[
          { key: 'id', header: '#', render: (j) => j.id },
          { key: 'type', header: 'Type', render: (j) => j.type },
          { key: 'desc', header: 'Description', render: (j) => j.description },
          { key: 'status', header: 'Status', align: 'center', render: (j) => <StatusBadge status={j.status} /> },
          { key: 'progress', header: 'Progress', align: 'center', render: (j) => `${j.processed}/${j.total}` },
          { key: 'by', header: 'Created by', render: (j) => j.createdBy },
          { key: 'created', header: 'Created', render: (j) => formatDateTime(j.createdAt) },
          { key: 'finished', header: 'Finished', render: (j) => formatDateTime(j.finishedAt) },
          {
            key: 'actions',
            header: 'Actions',
            align: 'center',
            render: (j) =>
              j.status === 'FAILED' ? (
                <button
                  className="action-btn action-btn-edit"
                  title="Retry"
                  onClick={(e) => {
                    e.stopPropagation()
                    retry.mutate(j.id, { onSuccess: () => toast.success(`Job #${j.id} queued again`), onError: (er) => toast.error(er.message) })
                  }}
                >
                  <i className="fa-solid fa-rotate-right" />
                </button>
              ) : (
                <i className="fa-solid fa-eye text-muted" />
              ),
          },
        ]}
        footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
      />
      <Modal show={!!open} onHide={() => setOpen(null)} size="lg" centered scrollable className="modal-app">
        <Modal.Header closeButton>
          <Modal.Title>Job #{open?.id}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {open && (
            <>
              <JobDetails job={data?.items.find((j) => j.id === open.id) ?? open} />
              <div className="form-section-title">Parameters</div>
              <pre className="json-box">{JSON.stringify(open.params, null, 2)}</pre>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setOpen(null)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
