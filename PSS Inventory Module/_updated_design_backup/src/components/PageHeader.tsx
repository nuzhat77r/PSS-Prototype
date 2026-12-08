import type { ReactNode } from 'react'

interface PageHeaderProps {
  icon: string
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
}

export function PageHeader({ icon, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="page-header">
      <div>
        <h1 className="page-title">
          <i className={icon} />
          {title}
        </h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="action-buttons">{actions}</div>}
    </div>
  )
}
