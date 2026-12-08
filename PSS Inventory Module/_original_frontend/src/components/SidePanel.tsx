import type { ReactNode } from 'react'

interface SidePanelProps {
  title: ReactNode
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** Render the body as a <form> so Enter submits. */
  onSubmit?: () => void
}

/** Right-hand panel for split views (detail or add/edit form beside a table). */
export function SidePanel({ title, subtitle, onClose, children, footer, onSubmit }: SidePanelProps) {
  const inner = (
    <>
      <header className="sp-header">
        <div>
          <h2 className="sp-title">{title}</h2>
          {subtitle && <p className="sp-subtitle">{subtitle}</p>}
        </div>
        <button type="button" className="action-btn sp-close" onClick={onClose} aria-label="Close panel" title="Close">
          <i className="fa-solid fa-xmark" />
        </button>
      </header>
      <div className="sp-body">{children}</div>
      {footer && <footer className="sp-footer">{footer}</footer>}
    </>
  )
  return onSubmit ? (
    <form
      className="panel side-panel"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      {inner}
    </form>
  ) : (
    <aside className="panel side-panel">{inner}</aside>
  )
}

/** Table + optional side panel, stacking on narrow screens. */
export function SplitLayout({ panel, children, ratio = '3fr 2fr' }: { panel?: ReactNode; children: ReactNode; ratio?: string }) {
  return (
    <div className="split-layout" style={panel ? { gridTemplateColumns: ratio.split(' ').map((r) => `minmax(0, ${r})`).join(' ') } : undefined}>
      {children}
      {panel}
    </div>
  )
}
