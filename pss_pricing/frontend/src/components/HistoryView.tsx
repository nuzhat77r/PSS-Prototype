import { useState } from 'react'
import { Button, Modal } from 'react-bootstrap'
import { HISTORY_ENTITIES } from '@/api/resources'
import { useHistory } from '@/api/ops'
import type { HistoryOut } from '@/api/schema'
import { formatDateTime } from '@/utils/format'
import { Pagination } from './Pagination'

const ACTION_CLASS: Record<string, string> = { create: 'log-type-create', update: 'log-type-update', delete: 'log-type-delete', status: 'log-type-status' }

/** Changed keys between two snapshots (audit fields ignored). */
function diff(before: unknown, after: unknown): { key: string; from: unknown; to: unknown }[] {
  const b = (before ?? {}) as Record<string, unknown>
  const a = (after ?? {}) as Record<string, unknown>
  const skip = new Set(['id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'version', 'warnings'])
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => !skip.has(k))
  return keys.filter((k) => JSON.stringify(b[k]) !== JSON.stringify(a[k])).map((k) => ({ key: k, from: b[k], to: a[k] }))
}

const show = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))

export function HistoryEntry({ h, showEntity }: { h: HistoryOut; showEntity?: boolean }) {
  const [open, setOpen] = useState(false)
  const changes = h.action === 'update' || h.action === 'status' ? diff(h.before, h.after) : []
  return (
    <div className="log-item">
      <div className="log-item-header">
        <span className={`log-type ${ACTION_CLASS[h.action] ?? ''}`}>{h.action}</span>
        {showEntity && <span className="code-chip known">{HISTORY_ENTITIES[h.entity] ?? h.entity}</span>}
        <span className="log-time">{formatDateTime(h.at)}</span>
      </div>
      <div className="log-details">
        <strong>{h.label}</strong> — {h.details}
      </div>
      <div className="log-user d-flex gap-3 flex-wrap">
        <span>
          <i className="fa-solid fa-user" /> {h.user}
        </span>
        <span title="pricingDataVersion after this change">
          <i className="fa-solid fa-code-branch" /> v{h.pricingDataVersion}
        </span>
        {h.jobId && (
          <span>
            <i className="fa-solid fa-gears" /> job #{h.jobId}
          </span>
        )}
        {(h.before !== null || h.after !== null) && (
          <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setOpen((o) => !o)}>
            {open ? 'Hide details' : changes.length ? `Show ${changes.length} change(s)` : 'Show snapshot'}
          </button>
        )}
      </div>
      {open &&
        (changes.length ? (
          <table className="tl-table mt-2">
            <thead>
              <tr>
                <th>Field</th>
                <th>Before</th>
                <th>After</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((c) => (
                <tr key={c.key}>
                  <td>
                    <code>{c.key}</code>
                  </td>
                  <td className="text-break">{show(c.from)}</td>
                  <td className="text-break">{show(c.to)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <pre className="json-box mt-2">{JSON.stringify(h.after ?? h.before, null, 2)}</pre>
        ))}
    </div>
  )
}

/** Paged history list for an entity (and optionally one record). */
export function HistoryList({ entity, id, action, user, pageSize = 20 }: { entity?: string; id?: string | number; action?: string; user?: string; pageSize?: number }) {
  const [page, setPage] = useState(1)
  const { data, isLoading, error } = useHistory({ entity, id, action, user, page, pageSize })
  return (
    <div>
      <div className="log-list">
        {isLoading && (
          <div className="state-box">
            <i className="fa-solid fa-spinner fa-spin" />
            Loading…
          </div>
        )}
        {error && (
          <div className="state-box error">
            <i className="fa-solid fa-triangle-exclamation" />
            {error.message}
          </div>
        )}
        {data?.items.length === 0 && (
          <div className="state-box">
            <i className="fa-solid fa-clipboard-list" />
            No history yet
          </div>
        )}
        {data?.items.map((h) => <HistoryEntry key={h.id} h={h} showEntity={!entity} />)}
      </div>
      {data && data.total > pageSize && <Pagination page={page} pageSize={pageSize} total={data.total} onPageChange={setPage} />}
    </div>
  )
}

export function HistoryModal({ show, onHide, title, entity, id }: { show: boolean; onHide: () => void; title: string; entity: string; id?: string | number }) {
  return (
    <Modal show={show} onHide={onHide} size="lg" centered scrollable className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>History - {title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{show && <HistoryList entity={entity} id={id} />}</Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
