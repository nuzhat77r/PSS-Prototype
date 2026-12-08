import { useEffect, useRef, useState } from 'react'
import type { AncillaryCategory } from '@/api/types'
import { fieldErrors } from '@/utils/apiErrors'
import { categoryHooks } from './hooks'

type Toast = (msg: string, type?: 'ok' | 'err') => void

const slug = (s: string) => {
  let v = s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/, '')
  if (!v) v = 'category'
  if (!/^[a-z]/.test(v)) v = `c-${v}`.slice(0, 24)
  return v.length < 2 ? `${v}x` : v
}

/** "Add New Category" dialog of the prototype: name, icon, group label and description. */
export function AddCategoryModal({ existing, toast, onClose }: { existing: AncillaryCategory[]; toast: Toast; onClose: () => void }) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('')
  const [eyebrow, setEyebrow] = useState('')
  const [desc, setDesc] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const save = categoryHooks.useSave()
  useEffect(() => nameRef.current?.focus(), [])

  const submit = () => {
    const n = name.trim()
    if (!n) return nameRef.current?.focus()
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
          toast(`Category "${n}" added`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          toast(fe ? Object.values(fe)[0] : e.message, 'err')
        },
      },
    )
  }

  return (
    <div className="modal-overlay show" id="addCatModal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 520 }}>
        <div className="modal-head">
          <div>
            <div className="modal-eyebrow">Category Management</div>
            <div className="modal-title">Add New Category</div>
          </div>
          <button className="modal-x" id="closeAddCatModal" onClick={onClose}><i className="fa-solid fa-xmark" /></button>
        </div>
        <div className="modal-body">
          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-info-circle" /> Basic Information</div>
            <div className="f-field" style={{ marginBottom: 12 }}>
              <label className="f-label">Category Name <span className="req">*</span></label>
              <input ref={nameRef} className="f-input" id="cat-name" type="text" placeholder="e.g. Lounge Access" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="fg-2" style={{ marginBottom: 12 }}>
              <div className="f-field">
                <label className="f-label">Icon <span style={{ fontWeight: 400, color: 'var(--navy-muted)', fontSize: 10 }}>(Font Awesome, e.g. fa-couch)</span></label>
                <input className="f-input" id="cat-icon" type="text" placeholder="fa-couch" value={icon} onChange={(e) => setIcon(e.target.value)} />
              </div>
              <div className="f-field">
                <label className="f-label">Group Label</label>
                <input className="f-input" id="cat-eyebrow" type="text" placeholder="e.g. Premium Services" maxLength={40} value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} />
              </div>
            </div>
            <div className="f-field">
              <label className="f-label">Description</label>
              <textarea className="f-textarea" id="cat-desc" placeholder="Short description shown under the category title…" maxLength={200} value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="modal-foot">
          <button className="m-btn" id="cancelAddCatBtn" onClick={onClose}>Cancel</button>
          <button className="m-btn m-btn-save" id="saveAddCatBtn" onClick={submit} disabled={save.isPending}><i className="fa-solid fa-check" /> Add Category</button>
        </div>
      </div>
    </div>
  )
}
