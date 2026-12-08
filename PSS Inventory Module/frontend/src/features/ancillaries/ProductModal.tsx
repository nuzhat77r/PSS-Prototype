import { useMemo, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { cityPairsApi, uploadsApi } from '@/api/endpoints'
import type { ActiveStatus, Ancillary, AncillaryAttributes, AncillaryCategory, AncillaryInput } from '@/api/types'
import { CodeListInput } from '@/components/CodeListInput'
import { RoutePicker } from '@/components/RoutePicker'
import { TagInput } from '@/components/TagInput'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { CURRENCIES, KIND_FIELDS, KIND_META, LOYALTY_TIERS, MAX_TAGS, PASSENGER_TYPES, validateAncillary, type AttributeField } from '@/utils/ancillary'
import { fieldErrors } from '@/utils/apiErrors'
import { resizeImage } from '@/utils/image'
import { TAG_OPTIONS, pickerName } from './ancillaryMeta'
import { productHooks } from './hooks'

const ALL_TAGS = [...new Set(Object.values(TAG_OPTIONS).flat())]

/** What the form starts with for a kind (the first options of each list). */
const defaultAttributes = (kind: string): AncillaryAttributes => {
  switch (kind) {
    case 'baggage': return { maxPieces: 1, routeType: 'ALL' }
    case 'meal': return { mealType: 'HOT' }
    case 'retail': return { deliveryType: 'ONBOARD' }
    case 'priority': return { serviceType: 'CHECK_IN' }
    case 'wifi': return { wifiDuration: 'ONE_HOUR', speedTier: 'BASIC' }
    case 'lounge': return { loungeClass: 'ECONOMY', accessDuration: 'THREE_HOURS' }
    case 'insurance': return { coverageType: 'BASIC', coverageScope: 'DOMESTIC' }
    default: return {}
  }
}

const empty = (categoryId: number, kind?: string): AncillaryInput => ({
  categoryId,
  code: '',
  name: '',
  description: '',
  subcategory: null,
  tags: [],
  imageUrl: null,
  price: null,
  currency: 'BDT',
  status: 'inactive',
  featured: false,
  allowPartialBooking: false,
  bookingCutoffHours: null,
  attributes: defaultAttributes(kind ?? 'generic'),
  applicability: { cityPairIds: [], passengerType: '' },
  tierDiscount: { tier: '', pct: null },
})

const toInput = (p: Ancillary): AncillaryInput => {
  const { id: _id, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = p
  return structuredClone(rest)
}

const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s))

interface Props {
  product?: Ancillary
  /** Preselected category for a new product. */
  categoryId?: number
  categories: AncillaryCategory[]
  onClose: () => void
}

export function ProductModal({ product, categoryId, categories, onClose }: Props) {
  const firstActive = categories.find((c) => c.status === 'active')?.id ?? categories[0]?.id ?? 0
  const [v, setV] = useState<AncillaryInput>(() => (product ? toInput(product) : empty(categoryId ?? firstActive, categories.find((c) => c.id === (categoryId ?? firstActive))?.kind)))
  const [attempted, setAttempted] = useState<ActiveStatus | null>(null)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const save = productHooks.useSave()
  const toast = useToast()
  const airports = useAirportOptions()
  const cityPairs = useQuery({ queryKey: ['city-pair', 'list', { pageSize: 1000 }], queryFn: () => cityPairsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const activePairs = useMemo(() => (cityPairs.data?.items ?? []).filter((c) => c.status === 'active'), [cityPairs.data])

  const category = categories.find((c) => c.id === v.categoryId)
  const kind = category?.kind ?? 'generic'
  const fields = KIND_FIELDS[kind]

  // Live checks with the server's rules (uniqueness is left to the server), shown after the first save attempt.
  const liveErrors = useMemo(() => {
    if (!attempted) return {}
    return validateAncillary(
      // A blank code is fine: the server generates one.
      { ...v, code: v.code || 'AUTO', status: attempted },
      { category, others: [], airports: new Set(airports.options.filter((o) => !o.disabled).map((o) => o.value)), cityPairIds: new Set(activePairs.map((c) => c.id)) },
    )
  }, [attempted, v, category, airports.options, activePairs])
  const errors = { ...liveErrors, ...serverErrors }

  const set = <K extends keyof AncillaryInput>(k: K, val: AncillaryInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setServerErrors({})
  }
  const setAttr = (k: keyof AncillaryAttributes, val: unknown) => set('attributes', { ...v.attributes, [k]: val })
  const changeCategory = (id: number) => {
    // Attributes and subcategories don't carry across categories.
    setV((s) => ({ ...s, categoryId: id, subcategory: null, attributes: defaultAttributes(categories.find((c) => c.id === id)?.kind ?? 'generic') }))
    setServerErrors({})
  }

  const submit = (status: ActiveStatus) => {
    setAttempted(status)
    const input = { ...v, status }
    const local = validateAncillary({ ...input, code: input.code || 'AUTO' }, { category, others: [], airports: new Set(airports.options.filter((o) => !o.disabled).map((o) => o.value)), cityPairIds: new Set(activePairs.map((c) => c.id)) })
    if (Object.keys(local).length) return
    save.mutate(
      { id: product?.id, input },
      {
        onSuccess: (p) => {
          toast.success(`${p.name} ${product ? 'updated' : 'added'}${p.status === 'inactive' ? ' as a draft' : ''}`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setServerErrors(fe)
          else toast.error(e.message)
        },
      },
    )
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      const blob = await resizeImage(file)
      const r = await uploadsApi.upload(blob, file.name.replace(/\.\w+$/, '') + '.jpg')
      set('imageUrl', r.url)
    } catch (e) {
      toast.error(`Upload failed: ${(e as Error).message}`)
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cls = (k: string, base = 'input-app') => `${base}${errors[k] ? ' is-invalid' : ''}`
  const errorCount = Object.keys(errors).length

  const attrField = (f: AttributeField) => {
    const id = `anc-${f.key}`
    const key = `attributes.${f.key}`
    const val = v.attributes[f.key]
    const label = (
      <label htmlFor={id}>
        {f.label}
        {f.unit && ` (${f.unit})`}
        {f.required && <span className="req"> *</span>}
      </label>
    )
    if (f.type === 'select')
      return (
        <div className="field" key={f.key}>
          {label}
          <select id={id} className={cls(key)} value={(val as string) ?? ''} onChange={(e) => setAttr(f.key, e.target.value)}>
            <option value="">{f.required ? 'Select…' : 'Not specified'}</option>
            {f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {err(key)}
        </div>
      )
    if (f.type === 'airports')
      return (
        <div className="field field-wide" key={f.key}>
          {label}
          <CodeListInput id={id} value={(val as string[]) ?? []} onChange={(x) => setAttr(f.key, x)} suggestions={airports.options.filter((o) => !o.disabled)} allowUnknown={false} placeholder="Type an airport code" invalid={!!errors[key]} />
          {err(key)}
        </div>
      )
    return (
      <div className="field" key={f.key}>
        {label}
        <input
          id={id}
          className={cls(key)}
          type={f.type === 'int' ? 'number' : 'text'}
          min={f.min}
          max={f.max}
          step={f.type === 'int' ? 1 : undefined}
          maxLength={f.type === 'text' ? 80 : undefined}
          value={val === null || val === undefined ? '' : String(val)}
          onChange={(e) => setAttr(f.key, f.type === 'int' ? numOrNull(e.target.value) : e.target.value)}
        />
        {err(key)}
      </div>
    )
  }

  return (
    <Modal show onHide={onClose} size="lg" centered scrollable backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title as="h5">{product ? `Edit ${product.name}` : 'Add New Ancillary'}</Modal.Title>
      </Modal.Header>
      <Modal.Body className="anc-form">
        <section>
          <h6>Category</h6>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="anc-cat">Category <span className="req">*</span></label>
              <select id="anc-cat" className={cls('categoryId')} value={v.categoryId} onChange={(e) => changeCategory(Number(e.target.value))}>
                {categories.map((c) => <option key={c.id} value={c.id}>{pickerName(c)}{c.status === 'active' ? '' : ' (inactive)'}</option>)}
              </select>
              {err('categoryId')}
            </div>
            {category && category.subcategories.length > 0 && (
              <div className="field">
                <label htmlFor="anc-sub">{kind === 'meal' ? 'Meal category' : kind === 'retail' ? 'Gift sub-category' : 'Subcategory'} <span className="req">*</span></label>
                <select id="anc-sub" className={cls('subcategory')} value={v.subcategory ?? ''} onChange={(e) => set('subcategory', e.target.value || null)}>
                  <option value="">Select…</option>
                  {category.subcategories.map((s) => <option key={s.code} value={s.code}>{s.code} – {s.label}</option>)}
                </select>
                {err('subcategory')}
              </div>
            )}
          </div>
        </section>

        <section>
          <h6>Basic information</h6>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="anc-name">Product name <span className="req">*</span></label>
              <input id="anc-name" className={cls('name')} maxLength={80} value={v.name} onChange={(e) => set('name', e.target.value)} />
              {err('name')}
            </div>
            <div className="field">
              <label htmlFor="anc-code">Code / SKU</label>
              <input id="anc-code" className={cls('code')} maxLength={20} placeholder={product ? '' : 'Generated if left blank'} value={v.code} onChange={(e) => set('code', e.target.value.toUpperCase())} />
              {errors.code ? err('code') : <div className="field-hint">Capital letters, digits and hyphens</div>}
            </div>
          </div>
          <div className="field">
            <label htmlFor="anc-desc">Description</label>
            <textarea id="anc-desc" className={cls('description')} rows={2} maxLength={500} value={v.description} onChange={(e) => set('description', e.target.value)} />
            {err('description')}
          </div>
          <div className="field mb-0">
            <label htmlFor="anc-tags">Tags</label>
            <TagInput id="anc-tags" value={v.tags} onChange={(t) => set('tags', t)} suggestions={ALL_TAGS} max={MAX_TAGS} invalid={!!errors.tags} />
            {errors.tags ? err('tags') : <div className="field-hint">Keywords for search. Add “Halal” to show the Halal badge.</div>}
          </div>
        </section>

        {(fields.length > 0 || KIND_META[kind].needsCutoff) && (
          <section>
            <h6>{KIND_META[kind].label} details</h6>
            <div className="field-grid">
              {fields.map(attrField)}
              <div className="field">
                <label htmlFor="anc-cutoff">Booking cut-off (hours before departure){KIND_META[kind].needsCutoff && <span className="req"> *</span>}</label>
                <input id="anc-cutoff" type="number" min={1} max={720} step={1} className={cls('bookingCutoffHours')} value={v.bookingCutoffHours ?? ''} onChange={(e) => set('bookingCutoffHours', numOrNull(e.target.value))} />
                {errors.bookingCutoffHours ? err('bookingCutoffHours') : <div className="field-hint">Can be booked until this many hours before departure</div>}
              </div>
            </div>
          </section>
        )}

        <section>
          <h6>Price</h6>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="anc-price">Price <span className="req">*</span></label>
              <input id="anc-price" type="number" min={0} step="0.01" className={cls('price')} value={v.price ?? ''} onChange={(e) => set('price', numOrNull(e.target.value))} />
              {errors.price ? err('price') : <div className="field-hint">0 for a free product. Required before activating.</div>}
            </div>
            <div className="field">
              <label htmlFor="anc-cur">Currency</label>
              <select id="anc-cur" className={cls('currency')} value={v.currency} onChange={(e) => set('currency', e.target.value)}>
                {CURRENCIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              {err('currency')}
            </div>
            <div className="field">
              <label htmlFor="anc-tier">Loyalty tier discount</label>
              <div className="d-flex gap-2">
                <select id="anc-tier" className={cls('tierDiscount.tier')} value={v.tierDiscount.tier} onChange={(e) => set('tierDiscount', { ...v.tierDiscount, tier: e.target.value as AncillaryInput['tierDiscount']['tier'] })}>
                  <option value="">None</option>
                  {LOYALTY_TIERS.map((t) => <option key={t}>{t}</option>)}
                </select>
                <input aria-label="Discount %" type="number" min={1} max={100} step={1} placeholder="%" className={cls('tierDiscount.pct')} style={{ maxWidth: 90 }} value={v.tierDiscount.pct ?? ''} onChange={(e) => set('tierDiscount', { ...v.tierDiscount, pct: numOrNull(e.target.value) })} />
              </div>
              {err('tierDiscount.tier') || err('tierDiscount.pct')}
            </div>
          </div>
        </section>

        <section>
          <h6>Applicable city pairs and passengers</h6>
          <div className="field">
            <label htmlFor="anc-pax">Passenger type</label>
            <select id="anc-pax" className={cls('applicability.passengerType')} style={{ maxWidth: 260 }} value={v.applicability.passengerType} onChange={(e) => set('applicability', { ...v.applicability, passengerType: e.target.value as AncillaryInput['applicability']['passengerType'] })}>
              <option value="">All passengers</option>
              {PASSENGER_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <RoutePicker pairs={activePairs} value={v.applicability.cityPairIds} onChange={(ids) => set('applicability', { ...v.applicability, cityPairIds: ids })} />
          {err('applicability.cityPairIds')}
        </section>

        <section>
          <h6>Image</h6>
          <div className="anc-image-edit">
            <div className="anc-image-preview">
              {v.imageUrl ? <img src={v.imageUrl} alt="" /> : <i className={`fa-solid ${category?.icon ?? 'fa-cube'}`} />}
            </div>
            <div className="flex-grow-1">
              <div className="d-flex gap-2 flex-wrap mb-2">
                <button type="button" className="btn-app btn-app-outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  {uploading ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-upload" />} Upload image
                </button>
                {v.imageUrl && <button type="button" className="btn-app btn-app-outline" onClick={() => set('imageUrl', null)}><i className="fa-solid fa-trash" /> Remove</button>}
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => onFile(e.target.files?.[0])} />
              </div>
              <input aria-label="Image URL" className={cls('imageUrl')} placeholder="…or paste an https:// image URL" value={v.imageUrl?.startsWith('data:') ? '' : v.imageUrl ?? ''} onChange={(e) => set('imageUrl', e.target.value || null)} />
              {errors.imageUrl ? err('imageUrl') : <div className="field-hint">PNG, JPEG or WebP. Resized to 800 px before upload.</div>}
            </div>
          </div>
        </section>

        <section>
          <h6>Settings</h6>
          <label className="check-row"><input type="checkbox" checked={v.featured} onChange={(e) => set('featured', e.target.checked)} /><span>Featured<small>Highlighted in the catalogue and listed first</small></span></label>
          <label className="check-row"><input type="checkbox" checked={v.allowPartialBooking} onChange={(e) => set('allowPartialBooking', e.target.checked)} /><span>Allow partial booking<small>Passengers can book it for some segments of a journey</small></span></label>
        </section>
      </Modal.Body>
      <Modal.Footer>
        {attempted && errorCount > 0 && <span className="text-danger small me-auto"><i className="fa-solid fa-circle-exclamation" /> {errorCount} field{errorCount > 1 ? 's need' : ' needs'} attention</span>}
        <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
        <button type="button" className="btn-app btn-app-outline" onClick={() => submit('inactive')} disabled={save.isPending || uploading}>Save as draft</button>
        <button type="button" className="btn-app btn-app-primary" onClick={() => submit('active')} disabled={save.isPending || uploading}>
          {save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save as active
        </button>
      </Modal.Footer>
    </Modal>
  )
}
