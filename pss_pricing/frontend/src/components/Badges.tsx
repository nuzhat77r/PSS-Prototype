import type { ReactNode } from 'react'

const STATUS_CLASS: Record<string, string> = {
  ACTIVE: 'status-active',
  INACTIVE: 'status-inactive',
  DRAFT: 'status-warning',
  PENDING: 'status-neutral',
  PROCESSING: 'status-info',
  SUCCEEDED: 'status-active',
  FAILED: 'status-inactive',
  APPLIED: 'status-active',
  SCHEDULED: 'status-info',
  CANCELLED: 'status-neutral',
  PASS: 'status-active',
  WARNING: 'status-warning',
  ERROR: 'status-inactive',
}

/** DRAFT | ACTIVE | INACTIVE (and job / check states). Clickable when `onClick` is given. */
export function StatusBadge({ status, onClick }: { status: string; onClick?: () => void }) {
  const s = (status || '').toUpperCase()
  const className = `status-badge ${STATUS_CLASS[s] ?? 'status-neutral'}`
  const label = s.charAt(0) + s.slice(1).toLowerCase()
  return onClick ? (
    <button type="button" className={className} onClick={onClick} title="Change status">
      {label}
    </button>
  ) : (
    <span className={className}>{label}</span>
  )
}

export function YesNo({ value }: { value: boolean | null | undefined }) {
  return <span className={`indicator ${value ? 'indicator-yes' : 'indicator-no'}`}>{value ? 'Yes' : 'No'}</span>
}

export function Chips({ items, empty = '—', max = 6 }: { items: readonly string[] | null | undefined; empty?: ReactNode; max?: number }) {
  if (!items?.length) return <span className="text-muted">{empty}</span>
  return (
    <span className="code-chips">
      {items.slice(0, max).map((c) => (
        <span key={c} className="code-chip known">
          {c}
        </span>
      ))}
      {items.length > max && <span className="code-chip">+{items.length - max}</span>}
    </span>
  )
}

/** "Indicative fare" marker for DUMMY_V1 fallback prices (as Sales shows it). */
export function FallbackBadge({ title }: { title?: string }) {
  return (
    <span className="status-badge status-warning" title={title ?? 'No fare filed: priced with the DUMMY_V1 fallback formula'}>
      <i className="fa-solid fa-flask me-1" />
      Indicative fare
    </span>
  )
}
