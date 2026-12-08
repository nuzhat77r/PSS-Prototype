import type { ReactNode } from 'react'

/** Banner for prototype screens whose backend is out of scope in this phase (ATPCO, export files). */
export function NotAvailableNotice({ children }: { children?: ReactNode }) {
  return (
    <div className="phase-notice" role="note">
      <i className="fa-solid fa-circle-info" />
      <div>
        <strong>Not available in this phase.</strong> {children ?? 'This screen shows the prototype layout only; the Pricing API has no endpoint for it yet (DESIGN.md §6, phase 4).'}
      </div>
    </div>
  )
}

export function StateBox({ icon = 'fa-spinner fa-spin', children, error }: { icon?: string; children: ReactNode; error?: boolean }) {
  return (
    <div className={`state-box${error ? ' error' : ''}`}>
      <i className={`fa-solid ${icon}`} />
      {children}
    </div>
  )
}
