import { useState, type FormEvent } from 'react'
import { Button, Form, Modal } from 'react-bootstrap'
import { ApiError } from '@/api/client'
import type { AircraftCabin, AircraftCabinInput, ActiveStatus } from '@/api/types'
import { useToast } from '@/components/Toast'
import { useSaveCabin } from './queries'

const CODES = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))

type Values = { name: string; code: string; position: string; status: ActiveStatus | ''; showBO: boolean; showFO: boolean; showAgency: boolean }
const EMPTY: Values = { name: '', code: '', position: '', status: '', showBO: false, showFO: false, showAgency: false }

interface CabinFormModalProps {
  /** Cabin to edit; undefined for "add". */
  cabin?: AircraftCabin
  /** Codes already taken by other cabins, disabled in the picker. */
  usedCodes: string[]
  onClose: () => void
}

/** Mounted fresh for each open (keyed by the parent), so initial state comes straight from props. */
export function CabinFormModal({ cabin, usedCodes, onClose }: CabinFormModalProps) {
  const [values, setValues] = useState<Values>(() =>
    cabin
      ? { name: cabin.name, code: cabin.code, position: cabin.position ? String(cabin.position) : '', status: cabin.status, showBO: cabin.showBO === 'yes', showFO: cabin.showFO === 'yes', showAgency: cabin.showAgency === 'yes' }
      : EMPTY,
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useSaveCabin()
  const toast = useToast()

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = values.name.trim()
    if (!name || !values.code || !values.status) {
      setErrors({ name: name ? '' : 'Cabin name is required', code: values.code ? '' : 'Cabin code is required', status: values.status ? '' : 'Status is required' })
      toast.error('Please fill in all required fields')
      return
    }
    const position = parseInt(values.position, 10)
    const input: AircraftCabinInput = {
      name,
      code: values.code,
      position: Number.isNaN(position) ? null : position,
      status: values.status,
      showBO: values.showBO ? 'yes' : 'no',
      showFO: values.showFO ? 'yes' : 'no',
      showAgency: values.showAgency ? 'yes' : 'no',
    }
    save.mutate(
      { id: cabin?.id, input },
      {
        onSuccess: (saved) => {
          toast.success(cabin ? `Cabin ${saved.name} updated` : `Cabin ${saved.name} created`)
          onClose()
        },
        onError: (err) => {
          if (err instanceof ApiError && err.body?.errors) setErrors(err.body.errors)
          else toast.error(err.message)
        },
      },
    )
  }

  return (
    <Modal show onHide={onClose} centered className="modal-app cabin-modal">
      <Form onSubmit={submit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title>{cabin ? 'Edit Cabin' : 'Add Cabin'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted mb-4">Add cabin details for display in the BO, FO, and Agency.</p>
          <div className="form-grid-2">
            <Form.Group className="mb-3" controlId="cabinName">
              <Form.Label>Cabin Name</Form.Label>
              <Form.Control value={values.name} onChange={(e) => set('name', e.target.value)} placeholder="Write here" isInvalid={!!errors.name} autoFocus />
              <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="cabinCode">
              <Form.Label>Cabin Code</Form.Label>
              <Form.Select value={values.code} onChange={(e) => set('code', e.target.value)} isInvalid={!!errors.code}>
                <option value="">Select</option>
                {CODES.map((c) => (
                  <option key={c} value={c} disabled={usedCodes.includes(c)}>
                    {c}
                    {usedCodes.includes(c) ? ' (in use)' : ''}
                  </option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">{errors.code}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="cabinPosition">
              <Form.Label>Position</Form.Label>
              <Form.Control type="number" min={1} step={1} value={values.position} onChange={(e) => set('position', e.target.value)} placeholder="e.g. 1" isInvalid={!!errors.position} />
              <Form.Control.Feedback type="invalid">{errors.position}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="cabinStatus">
              <Form.Label>Status</Form.Label>
              <Form.Select value={values.status} onChange={(e) => set('status', e.target.value as Values['status'])} isInvalid={!!errors.status}>
                <option value="">Select</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Form.Select>
              <Form.Control.Feedback type="invalid">{errors.status}</Form.Control.Feedback>
            </Form.Group>
          </div>

          <div className="check-row">
            {([['showBO', 'Show BO'], ['showFO', 'Show FO'], ['showAgency', 'Show Agency']] as const).map(([key, label]) => (
              <label className="check-item" key={key}>
                <input type="checkbox" className="show-check" checked={values[key]} onChange={(e) => set(key, e.target.checked)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {save.isPending && <i className="fa-solid fa-spinner fa-spin me-2" />}
            Save
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
