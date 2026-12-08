import { useState } from 'react'
import { Modal } from 'react-bootstrap'
import type { AncillaryCategory } from '@/api/types'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { categoryHooks } from './hooks'

const slug = (s: string) => {
  let v = s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/, '')
  if (!v) v = 'category'
  if (!/^[a-z]/.test(v)) v = `c-${v}`.slice(0, 24)
  return v.length < 2 ? `${v}x` : v
}

/** "Add New Category": name, icon, group label and description. */
export function AddCategoryModal({ existing, onClose }: { existing: AncillaryCategory[]; onClose: () => void }) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('')
  const [eyebrow, setEyebrow] = useState('')
  const [desc, setDesc] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = categoryHooks.useSave()
  const toast = useToast()

  const submit = () => {
    const n = name.trim()
    if (!n) return setErrors({ name: 'Enter a category name' })
    let ic = icon.trim().replace(/^fa-solid\s+/, '')
    if (!ic) ic = 'fa-tag'
    if (!ic.startsWith('fa-')) ic = `fa-${ic}`
    const base = slug(n)
    let code = base
    let k = 2
    const used = new Set(existing.map((c) => c.code))
    while (used.has(code)) code = `${base.slice(0, 21)}-${k++}`
    save.mutate(
      { input: { code, name: n, icon: ic, groupLabel: (eyebrow.trim() || n).slice(0, 40), description: desc.trim(), kind: 'generic', subcategories: [], status: 'active', sortOrder: Math.min(999, Math.max(0, ...existing.map((c) => c.sortOrder)) + 1) } },
      {
        onSuccess: () => {
          toast.success(`Category "${n}" added`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setErrors(fe)
          else toast.error(e.message)
        },
      },
    )
  }

  return (
    <Modal show onHide={onClose} centered backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title as="h5">Add New Category</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="field">
          <label htmlFor="cat-name">Category name <span className="req">*</span></label>
          <input id="cat-name" className={`input-app${errors.name ? ' is-invalid' : ''}`} placeholder="e.g. Lounge Access" maxLength={40} autoFocus value={name} onChange={(e) => { setName(e.target.value); setErrors({}) }} />
          {errors.name && <div className="field-error">{errors.name}</div>}
        </div>
        <div className="field-grid">
          <div className="field">
            <label htmlFor="cat-icon">Icon</label>
            <input id="cat-icon" className={`input-app${errors.icon ? ' is-invalid' : ''}`} placeholder="fa-couch" value={icon} onChange={(e) => setIcon(e.target.value)} />
            {errors.icon ? <div className="field-error">{errors.icon}</div> : <div className="field-hint">Font Awesome name, e.g. fa-couch</div>}
          </div>
          <div className="field">
            <label htmlFor="cat-eyebrow">Group label</label>
            <input id="cat-eyebrow" className="input-app" placeholder="e.g. Premium Services" maxLength={40} value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} />
          </div>
        </div>
        <div className="field mb-0">
          <label htmlFor="cat-desc">Description</label>
          <textarea id="cat-desc" className="input-app" rows={2} maxLength={200} placeholder="Short description shown under the category title" value={desc} onChange={(e) => setDesc(e.target.value)} />
          {errors.description && <div className="field-error">{errors.description}</div>}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
        <button type="button" className="btn-app btn-app-primary" onClick={submit} disabled={save.isPending}><i className="fa-solid fa-check" /> Add Category</button>
      </Modal.Footer>
    </Modal>
  )
}
