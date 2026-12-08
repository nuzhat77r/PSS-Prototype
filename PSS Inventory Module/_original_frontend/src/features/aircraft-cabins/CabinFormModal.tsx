import { useState, type FormEvent } from 'react'
import { Button, Form, Modal } from 'react-bootstrap'
import { ApiError } from '@/api/client'
import type { AircraftCabin, AircraftCabinInput, YesNo } from '@/api/types'
import { useToast } from '@/components/Toast'
import { useSaveCabin } from './queries'

const CODES = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))

const CHANNELS: { key: 'showBO' | 'showFO' | 'showAgency'; label: string; hint: string }[] = [
  { key: 'showBO', label: 'Show in Back Office', hint: 'Display this cabin in the back office interface' },
  { key: 'showFO', label: 'Show in Front Office', hint: 'Display this cabin in the front office interface' },
  { key: 'showAgency', label: 'Show in Agency', hint: 'Display this cabin in the agency interface' },
]

const EMPTY: AircraftCabinInput = { name: '', code: '', status: 'active', showBO: 'no', showFO: 'no', showAgency: 'no' }

interface CabinFormModalProps {
  /** Cabin to edit; undefined for "add". */
  cabin?: AircraftCabin
  /** Codes already taken by other cabins, disabled in the picker. */
  usedCodes: string[]
  onClose: () => void
}

/** Mounted fresh for each open (keyed by the parent), so initial state comes straight from props. */
export function CabinFormModal({ cabin, usedCodes, onClose }: CabinFormModalProps) {
  const [values, setValues] = useState<AircraftCabinInput>(() =>
    cabin ? { name: cabin.name, code: cabin.code, status: cabin.status, showBO: cabin.showBO, showFO: cabin.showFO, showAgency: cabin.showAgency } : EMPTY,
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useSaveCabin()
  const toast = useToast()

  const set = <K extends keyof AircraftCabinInput>(key: K, value: AircraftCabinInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const local: Record<string, string> = {}
    if (!values.name.trim()) local.name = 'Cabin name is required'
    if (!values.code) local.code = 'Cabin code is required'
    if (Object.keys(local).length) return setErrors(local)

    save.mutate(
      { id: cabin?.id, input: { ...values, name: values.name.trim() } },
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
    <Modal show onHide={onClose} centered className="modal-app">
      <Form onSubmit={submit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title>{cabin ? 'Edit Cabin' : 'Add Cabin'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted mb-4">Add cabin details for display in the BO, FO, and Agency.</p>

          <Form.Group className="mb-3" controlId="cabinName">
            <Form.Label>Cabin Name</Form.Label>
            <Form.Control value={values.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Business Class" isInvalid={!!errors.name} autoFocus />
            <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
          </Form.Group>

          <div className="row">
            <Form.Group className="mb-3 col-6" controlId="cabinCode">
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

            <Form.Group className="mb-3 col-6" controlId="cabinStatus">
              <Form.Label>Status</Form.Label>
              <Form.Select value={values.status} onChange={(e) => set('status', e.target.value as AircraftCabinInput['status'])}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Form.Select>
            </Form.Group>
          </div>

          {CHANNELS.map((ch) => (
            <fieldset key={ch.key} className="mb-3">
              <legend className="form-label mb-0" style={{ fontSize: '0.9rem' }}>{ch.label}</legend>
              <p className="form-hint">{ch.hint}</p>
              <div className="radio-row">
                {(['no', 'yes'] as YesNo[]).map((v) => (
                  <Form.Check
                    key={v}
                    type="radio"
                    id={`${ch.key}-${v}`}
                    name={ch.key}
                    label={v === 'yes' ? 'Yes' : 'No'}
                    checked={values[ch.key] === v}
                    onChange={() => set(ch.key, v)}
                  />
                ))}
              </div>
            </fieldset>
          ))}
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
