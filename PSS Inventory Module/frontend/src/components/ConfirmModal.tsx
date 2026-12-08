import type { ReactNode } from 'react'
import { Button, Modal } from 'react-bootstrap'

interface ConfirmModalProps {
  show: boolean
  title: string
  children: ReactNode
  confirmLabel?: string
  variant?: 'primary' | 'danger'
  busy?: boolean
  size?: 'sm' | 'lg' | 'xl'
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({ show, title, children, confirmLabel = 'Confirm', variant = 'primary', busy, size, onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <Modal show={show} onHide={onCancel} centered size={size} className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{children}</Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant={variant} onClick={onConfirm} disabled={busy}>
          {busy && <i className="fa-solid fa-spinner fa-spin me-2" />}
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
