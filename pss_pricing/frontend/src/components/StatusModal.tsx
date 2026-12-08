import { useState } from 'react'
import { ConfirmModal } from './ConfirmModal'
import { StatusBadge } from './Badges'

interface StatusModalProps {
  label: string
  current: string
  /** Allowed target statuses (default DRAFT/ACTIVE/INACTIVE). */
  statuses?: readonly string[]
  busy?: boolean
  error?: string | null
  onConfirm: (status: string) => void
  onCancel: () => void
}

/** PATCH /x/{id}/status: pick the new status. Mounted per record (keyed by the caller). */
export function StatusModal({ label, current, statuses = ['DRAFT', 'ACTIVE', 'INACTIVE'], busy, error, onConfirm, onCancel }: StatusModalProps) {
  const [next, setNext] = useState(() => statuses.find((s) => s !== current) ?? current)
  return (
    <ConfirmModal show title="Change Status" confirmLabel="Update Status" busy={busy} onCancel={onCancel} onConfirm={() => onConfirm(next)}>
      <p>
        <strong>{label}</strong>
      </p>
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <StatusBadge status={current} />
        <i className="fa-solid fa-arrow-right mx-1" />
        {statuses.map((s) => (
          <label key={s} className="check-pill">
            <input type="radio" name="next-status" checked={next === s} onChange={() => setNext(s)} disabled={s === current} />
            <StatusBadge status={s} />
          </label>
        ))}
      </div>
      <p className="small text-muted mt-3 mb-0">The pricing engine only reads ACTIVE records effective at the sale / travel date.</p>
      {error && <div className="alert alert-danger py-2 px-3 small mt-3 mb-0">{error}</div>}
    </ConfirmModal>
  )
}
