import { useState } from 'react'
import { Modal } from 'react-bootstrap'
import type { AncillaryCategory, AncillaryCategoryInput, AncillaryCount, AncillaryKind } from '@/api/types'
import { useToast } from '@/components/Toast'
import { KIND_META } from '@/utils/ancillary'
import { fieldErrors } from '@/utils/apiErrors'
import { categoryHooks } from './hooks'

const KINDS = Object.keys(KIND_META) as AncillaryKind[]

const blank = (sortOrder: number): AncillaryCategoryInput => ({ code: '', name: '', icon: 'fa-cube', groupLabel: '', description: '', kind: 'generic', subcategories: [], status: 'active', sortOrder })

const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24)

interface Props {
  show: boolean
  onHide: () => void
  categories: AncillaryCategory[]
  counts: AncillaryCount[]
}

export function CategoriesModal({ show, onHide, categories, counts }: Props) {
  const [editing, setEditing] = useState<AncillaryCategory | 'new' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<AncillaryCategory | null>(null)
  const toast = useToast()
  const setStatus = categoryHooks.useSetStatus()
  const remove = categoryHooks.useRemove()
  const countOf = (id: number) => counts.find((c) => c.categoryId === id)?.total ?? 0

  const close = () => {
    setEditing(null)
    setConfirmDelete(null)
    onHide()
  }

  return (
    <Modal show={show} onHide={close} size="lg" centered scrollable>
      <Modal.Header closeButton>
        <Modal.Title as="h5">{editing === 'new' ? 'Add Category' : editing ? `Edit ${editing.name}` : 'Categories'}</Modal.Title>
      </Modal.Header>
      {editing ? (
        <CategoryForm key={editing === 'new' ? 'new' : editing.id} category={editing === 'new' ? undefined : editing} productCount={editing === 'new' ? 0 : countOf(editing.id)} nextOrder={Math.max(0, ...categories.map((c) => c.sortOrder)) + 1} onDone={() => setEditing(null)} />
      ) : (
        <>
          <Modal.Body>
            <table className="tl-table">
              <thead>
                <tr><th>Category</th><th>Kind</th><th className="text-center">Products</th><th className="text-center">Status</th><th /></tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <i className={`fa-solid ${c.icon} me-2 text-muted`} />
                      <strong>{c.name}</strong>
                      {c.system && <span className="state-tag cancelled">Built-in</span>}
                      {c.subcategories.length > 0 && <div className="small text-muted">{c.subcategories.length} subcategories</div>}
                    </td>
                    <td className="small">{KIND_META[c.kind].label}</td>
                    <td className="text-center">{countOf(c.id)}</td>
                    <td className="text-center">
                      <button
                        type="button"
                        className={`flag-toggle ${c.status === 'active' ? 'on' : 'off'}`}
                        disabled={setStatus.isPending}
                        onClick={() => setStatus.mutate({ id: c.id, status: c.status === 'active' ? 'inactive' : 'active' }, { onSuccess: (x) => toast.success(`${x.name} ${x.status === 'active' ? 'activated' : 'deactivated'}`), onError: (e) => toast.error(e.message) })}
                      >
                        <i className={`fa-solid ${c.status === 'active' ? 'fa-circle-check' : 'fa-circle-xmark'}`} /> {c.status === 'active' ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="text-end text-nowrap">
                      <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing(c)}><i className="fa-solid fa-pencil" /></button>
                      {!c.system && (
                        <button className="action-btn text-danger" title={countOf(c.id) ? 'Delete or move its products first' : 'Delete'} disabled={countOf(c.id) > 0} onClick={() => setConfirmDelete(c)}>
                          <i className="fa-solid fa-trash" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {confirmDelete && (
              <div className="alert alert-danger d-flex align-items-center gap-2 mt-3 mb-0">
                <span className="me-auto">Delete the category <strong>{confirmDelete.name}</strong>?</span>
                <button className="btn-app btn-app-outline" onClick={() => setConfirmDelete(null)}>Cancel</button>
                <button
                  className="btn-app btn-app-danger"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(confirmDelete.id, { onSuccess: () => { toast.success(`${confirmDelete.name} deleted`); setConfirmDelete(null) }, onError: (e) => toast.error(e.message) })}
                >
                  Delete
                </button>
              </div>
            )}
            <p className="small text-muted mt-3 mb-0">Products in an inactive category stay in the catalogue but can only be saved as drafts. Built-in categories can’t be deleted.</p>
          </Modal.Body>
          <Modal.Footer>
            <button className="btn-app btn-app-outline" onClick={close}>Close</button>
            <button className="btn-app btn-app-primary" onClick={() => setEditing('new')}><i className="fa-solid fa-plus" /> Add Category</button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  )
}

function CategoryForm({ category, productCount, nextOrder, onDone }: { category?: AncillaryCategory; productCount: number; nextOrder: number; onDone: () => void }) {
  const [v, setV] = useState<AncillaryCategoryInput>(() => {
    if (!category) return blank(nextOrder)
    const { id: _i, system: _s, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = category
    return structuredClone(rest)
  })
  const [codeTouched, setCodeTouched] = useState(!!category)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = categoryHooks.useSave()
  const toast = useToast()
  const set = <K extends keyof AncillaryCategoryInput>(k: K, val: AncillaryCategoryInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors({})
  }
  const setSub = (i: number, patch: Partial<AncillaryCategoryInput['subcategories'][number]>) => set('subcategories', v.subcategories.map((s, j) => (j === i ? { ...s, ...patch } : s)))

  const submit = () =>
    save.mutate(
      { id: category?.id, input: v },
      {
        onSuccess: (c) => {
          toast.success(`${c.name} ${category ? 'updated' : 'added'}`)
          onDone()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setErrors(fe)
          else toast.error(e.message)
        },
      },
    )
  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cls = (k: string) => `input-app${errors[k] ? ' is-invalid' : ''}`

  return (
    <>
      <Modal.Body>
        <div className="field-grid">
          <div className="field">
            <label htmlFor="cat-name">Name <span className="req">*</span></label>
            <input id="cat-name" className={cls('name')} maxLength={40} value={v.name} onChange={(e) => { set('name', e.target.value); if (!codeTouched) setV((s) => ({ ...s, name: e.target.value, code: slug(e.target.value) })) }} />
            {err('name')}
          </div>
          <div className="field">
            <label htmlFor="cat-code">Code <span className="req">*</span></label>
            <input id="cat-code" className={cls('code')} maxLength={24} value={v.code} disabled={!!category} onChange={(e) => { setCodeTouched(true); set('code', e.target.value.toLowerCase()) }} />
            {errors.code ? err('code') : <div className="field-hint">{category ? 'Fixed after creation' : 'Lowercase slug, e.g. spa-services'}</div>}
          </div>
          <div className="field">
            <label htmlFor="cat-kind">Kind <span className="req">*</span></label>
            <select id="cat-kind" className={cls('kind')} value={v.kind} disabled={productCount > 0} onChange={(e) => set('kind', e.target.value as AncillaryKind)}>
              {KINDS.map((k) => <option key={k} value={k}>{KIND_META[k].label}</option>)}
            </select>
            {errors.kind ? err('kind') : <div className="field-hint">{productCount > 0 ? `Locked: ${productCount} products use it` : 'Decides which details its products have'}</div>}
          </div>
          <div className="field">
            <label htmlFor="cat-icon">Icon</label>
            <div className="d-flex align-items-center gap-2">
              <span className="cat-icon-preview"><i className={`fa-solid ${v.icon}`} /></span>
              <input id="cat-icon" className={cls('icon')} value={v.icon} onChange={(e) => set('icon', e.target.value.trim())} />
            </div>
            {errors.icon ? err('icon') : <div className="field-hint">Font Awesome name, e.g. fa-couch</div>}
          </div>
          <div className="field">
            <label htmlFor="cat-group">Group label</label>
            <input id="cat-group" className={cls('groupLabel')} maxLength={40} value={v.groupLabel} onChange={(e) => set('groupLabel', e.target.value)} />
            {err('groupLabel')}
          </div>
          <div className="field">
            <label htmlFor="cat-order">Order</label>
            <input id="cat-order" type="number" min={0} max={999} className={cls('sortOrder')} value={v.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value))} />
            {err('sortOrder')}
          </div>
        </div>
        <div className="field">
          <label htmlFor="cat-desc">Description</label>
          <input id="cat-desc" className={cls('description')} maxLength={200} value={v.description} onChange={(e) => set('description', e.target.value)} />
          {err('description')}
        </div>
        <div className="field mb-0">
          <div className="d-flex align-items-center mb-1">
            <span className="field-label mb-0">Subcategories</span>
            <button type="button" className="btn btn-link btn-sm ms-auto p-0" onClick={() => set('subcategories', [...v.subcategories, { code: '', label: '' }])}><i className="fa-solid fa-plus" /> Add subcategory</button>
          </div>
          {v.subcategories.length === 0 && <div className="small text-muted">None. Products won’t need a subcategory.</div>}
          {v.subcategories.map((s, i) => (
            <div key={i} className="d-flex gap-2 mb-2">
              <input aria-label={`Subcategory ${i + 1} code`} className="input-app" style={{ maxWidth: 140 }} placeholder="CODE" maxLength={12} value={s.code} onChange={(e) => setSub(i, { code: e.target.value.toUpperCase() })} />
              <input aria-label={`Subcategory ${i + 1} label`} className="input-app" placeholder="Label" maxLength={40} value={s.label} onChange={(e) => setSub(i, { label: e.target.value })} />
              <button type="button" className="action-btn text-danger" aria-label={`Remove subcategory ${s.code || i + 1}`} onClick={() => set('subcategories', v.subcategories.filter((_, j) => j !== i))}><i className="fa-solid fa-xmark" /></button>
            </div>
          ))}
          {err('subcategories')}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <button className="btn-app btn-app-outline" onClick={onDone} disabled={save.isPending}>Back</button>
        <button className="btn-app btn-app-primary" onClick={submit} disabled={save.isPending}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save Category</button>
      </Modal.Footer>
    </>
  )
}
