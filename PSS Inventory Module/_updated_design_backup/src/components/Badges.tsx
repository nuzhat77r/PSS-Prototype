import type { ActiveStatus, YesNo } from '@/api/types'

export function YesNoIndicator({ value }: { value: YesNo }) {
  return <span className={`indicator ${value === 'yes' ? 'indicator-yes' : 'indicator-no'}`}>{value === 'yes' ? 'Yes' : 'No'}</span>
}

interface StatusBadgeProps {
  status: ActiveStatus
  /** When given, the badge becomes a button (e.g. to open a status-change confirm). */
  onClick?: () => void
  /** Wording for the inactive state; some screens say "Deactivated". */
  inactiveLabel?: string
}

export function StatusBadge({ status, onClick, inactiveLabel = 'Inactive' }: StatusBadgeProps) {
  const className = `status-badge ${status === 'active' ? 'status-active' : 'status-inactive'}`
  const label = status === 'active' ? 'Active' : inactiveLabel
  return onClick ? (
    <button type="button" className={className} onClick={onClick} title="Change status">
      {label}
    </button>
  ) : (
    <span className={className}>{label}</span>
  )
}
