import type { ReactNode } from 'react'
import { Button, Modal } from 'react-bootstrap'

interface FormModalProps {
  title: ReactNode
  onClose: () => void
  onSubmit: () => void
  busy?: boolean
  size?: 'sm' | 'lg' | 'xl'
  submitLabel?: string
  children: ReactNode
  /** Extra footer content on the left (e.g. a delete button). */
  footerLeft?: ReactNode
}

/** Add/edit dialog. Mounted fresh per open (keyed by the caller), so initial state can come straight from props. */
export function FormModal({ title, onClose, onSubmit, busy, size = 'lg', submitLabel = 'Save', children, footerLeft }: FormModalProps) {
  return (
    <Modal show onHide={onClose} size={size} centered scrollable className="modal-app" backdrop="static">
      <form
        noValidate
        className="d-flex flex-column"
        style={{ minHeight: 0, maxHeight: '100%' }}
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
      >
        <Modal.Header closeButton>
          <Modal.Title>{title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>{children}</Modal.Body>
        <Modal.Footer>
          {footerLeft && <div className="me-auto">{footerLeft}</div>}
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy && <i className="fa-solid fa-spinner fa-spin me-2" />}
            {submitLabel}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  )
}

/** Header + sticky save bar for full-page editors (fare class, rule, tax, penalty, tour code…). */
export function EditorShell({ title, icon, subtitle, onBack, onSave, busy, saveLabel = 'Save', children, actions }: { title: string; icon: string; subtitle?: ReactNode; onBack: () => void; onSave?: () => void; busy?: boolean; saveLabel?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        onSave?.()
      }}
    >
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <i className={icon} />
            {title}
          </h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
        <div className="action-buttons">
          {actions}
          <button type="button" className="btn-app btn-app-outline" onClick={onBack}>
            <i className="fa-solid fa-arrow-left" /> Back to list
          </button>
          {onSave && (
            <button type="submit" className="btn-app btn-app-primary" disabled={busy}>
              {busy ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-floppy-disk" />} {saveLabel}
            </button>
          )}
        </div>
      </div>
      {children}
    </form>
  )
}

export function Section({ title, icon, children, meta }: { title: ReactNode; icon?: string; children: ReactNode; meta?: ReactNode }) {
  return (
    <section className="panel panel-body mb-3">
      <h2 className="panel-title">
        {icon && <i className={icon} />} {title}
        {meta && <span className="panel-title-meta">{meta}</span>}
      </h2>
      {children}
    </section>
  )
}
