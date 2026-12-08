import { useState } from 'react'
import { Button, Form, InputGroup, Modal } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { activityLogsApi } from '@/api/endpoints'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { formatDateTime } from '@/utils/format'

interface ActivityLogModalProps {
  show: boolean
  onHide: () => void
  title: string
  /** Backend entity type, e.g. "aircraft-cabin". */
  entityType: string
  /** Limit to one record's history (e.g. a single schedule). */
  entityId?: string | number
}

/** Shared audit-trail viewer. Replaces the four different log UIs in the prototype. */
export function ActivityLogModal({ show, onHide, title, entityType, entityId }: ActivityLogModalProps) {
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search, 250)
  const id = entityId === undefined ? undefined : String(entityId)
  const { data, isLoading, error } = useQuery({
    queryKey: ['activity-logs', entityType, debounced, id],
    queryFn: () => activityLogsApi.list(entityType, debounced, id),
    enabled: show,
  })

  return (
    <Modal show={show} onHide={onHide} size="lg" centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>Activity Logs - {title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <InputGroup className="mb-3">
          <Form.Control placeholder="Search activity logs..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button variant="outline-secondary" onClick={() => setSearch('')} aria-label="Clear search">
            <i className="fa-solid fa-xmark" />
          </Button>
        </InputGroup>
        <div className="log-list">
          {isLoading && <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>}
          {error && <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{error.message}</div>}
          {data?.length === 0 && <div className="state-box"><i className="fa-solid fa-clipboard-list" />No activity logs found</div>}
          {data?.map((log) => (
            <div key={log.id} className="log-item">
              <div className="log-item-header">
                <span className={`log-type log-type-${log.action}`}>{log.action}</span>
                <span className="log-time">{formatDateTime(log.timestamp)}</span>
              </div>
              <div className="log-details">
                <strong>{log.entityLabel}</strong> — {log.details}
              </div>
              <div className="log-user">
                <i className="fa-solid fa-user" /> {log.user}
              </div>
            </div>
          ))}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>Close</Button>
      </Modal.Footer>
    </Modal>
  )
}
