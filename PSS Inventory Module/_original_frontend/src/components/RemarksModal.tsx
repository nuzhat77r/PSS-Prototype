import { useState, type ReactNode } from 'react'
import { Button, Form, Modal } from 'react-bootstrap'

interface RemarksModalProps {
  title: string
  children?: ReactNode
  confirmLabel?: string
  variant?: 'primary' | 'danger' | 'warning'
  busy?: boolean
  /** Server error to show under the field (e.g. "passengers still booked"). */
  error?: string | null
  onConfirm: (remarks: string) => void
  onClose: () => void
}

/** Confirmation that requires a reason; mount it only while open (key it per target). */
export function RemarksModal({ title, children, confirmLabel = 'Confirm', variant = 'primary', busy, error, onConfirm, onClose }: RemarksModalProps) {
  const [remarks, setRemarks] = useState('')
  const [local, setLocal] = useState('')
  const shown = local || error
  return (
    <Modal show onHide={onClose} centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {children}
        <Form.Group controlId="remarks-input" className="mt-3">
          <Form.Label>Remarks *</Form.Label>
          <Form.Control
            as="textarea"
            rows={2}
            autoFocus
            value={remarks}
            isInvalid={!!shown}
            placeholder="Reason for this change (kept in the history)"
            onChange={(e) => {
              setRemarks(e.target.value)
              setLocal('')
            }}
          />
          <Form.Control.Feedback type="invalid">{shown}</Form.Control.Feedback>
        </Form.Group>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant={variant} disabled={busy} onClick={() => (remarks.trim() ? onConfirm(remarks.trim()) : setLocal('Remarks are required'))}>
          {busy && <i className="fa-solid fa-spinner fa-spin me-2" />}
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
