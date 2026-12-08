import { useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '@/api/client'
import type { InvAncillary } from '@/api/inventory'
import { ancillaryPrices, type AncillaryPriceIn, type CurrencyRef, type PaxTypeRef } from './api'
import { attrText, FOOD_SUBCATS, GIFT_SUBCATS, MODAL_CATS, TAG_OPTIONS, TIERS } from './meta'
import type { CityPairOpt, Item } from './model'

/** Read-only note for catalogue fields (owned by Inventory). */
const InvNote = ({ children }: { children: React.ReactNode }) => (
  <div style={{ fontSize: 11, color: 'var(--navy-muted)', margin: '-4px 0 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
    <i className="fa-solid fa-lock" style={{ fontSize: 10 }} />
    {children}
  </div>
)

/** A disabled select showing an Inventory value (the value is added as an option when the design's list lacks it). */
function RoSelect({ id, value, options, placeholder }: { id: string; value: string; options: (string | { value: string; label: string })[]; placeholder?: string }) {
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  if (value && !opts.some((o) => o.value === value)) opts.push({ value, label: value })
  return (
    <select className="f-select" id={id} value={value} disabled>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {opts.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

interface Props {
  item: Item | null
  /** true = "Add New Ancillary" (pick an Inventory item), false = "Edit Ancillary". */
  adding: boolean
  catalogue: { inv: InvAncillary; cat: string; catLabel: string }[]
  cityPairs: CityPairOpt[]
  paxTypes: PaxTypeRef[]
  currencies: CurrencyRef[]
  onClose: () => void
  toast: (msg: string, type?: 'ok' | 'err') => void
}

export function AncillaryModal({ item, adding, catalogue, cityPairs, paxTypes, currencies, onClose, toast }: Props) {
  const save = ancillaryPrices.useSave()
  const [cat, setCat] = useState(item?.cat ?? '')
  const [code, setCode] = useState(item?.code ?? '')
  const p = item?.priceRow ?? null
  const [price, setPrice] = useState(p && typeof p.basePrices.ADT === 'number' ? String(p.basePrices.ADT) : '')
  const [currency, setCurrency] = useState(p?.currency ?? '')
  const [featured, setFeatured] = useState(!!p?.featured)
  const [active, setActive] = useState(p ? p.status === 'ACTIVE' : true)
  const [paxType, setPaxType] = useState(p?.passengerType ?? '')
  const [tier, setTier] = useState(p?.tierDiscount?.tier ?? '')
  const [pct, setPct] = useState(p?.tierDiscount ? String(p.tierDiscount.pct) : '')
  const [cps, setCps] = useState<string[]>(p?.cityPairs ?? [])
  const [cpSearch, setCpSearch] = useState('')
  const [tagsOpen, setTagsOpen] = useState(false)
  const tagsRef = useRef<HTMLDivElement>(null)

  // In Add mode the Short Code / SKU picks an Inventory catalogue item; its details then show read-only.
  const picked = useMemo(() => {
    if (!adding) return item
    const c = catalogue.find((x) => x.inv.code === code.trim().toUpperCase())
    return c ? ({ inv: c.inv, cat: c.cat } as Partial<Item>) : null
  }, [adding, item, catalogue, code])
  const inv = picked?.inv ?? null
  const name = adding ? (inv?.name ?? '') : (item?.name ?? '')
  const desc = adding ? (inv?.description ?? '') : (item?.desc ?? '')
  const tags = (adding ? inv?.tags : item?.tags) ?? []
  const attrs = (inv?.attributes ?? {}) as Record<string, unknown>
  const dynCat = adding ? (inv ? (picked?.cat ?? cat) : cat) : (item?.cat ?? '')

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onDoc = (e: MouseEvent) => {
      if (tagsRef.current && !tagsRef.current.contains(e.target as Node)) setTagsOpen(false)
    }
    document.addEventListener('click', onDoc)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('click', onDoc)
    }
  }, [])

  const skuOptions = catalogue.filter((c) => !dynCat || c.cat === dynCat)

  async function saveItem(status: 'active' | 'draft') {
    if (adding && code.trim() && !inv) return toast('Short Code / SKU must be an Inventory ancillary code', 'err')
    if (!name) return toast('Please enter a product name', 'err')
    if (!dynCat && item?.priceRow?.kind !== 'SSR') return toast('Please select a category', 'err')
    if (price === '' || !currency) return toast('Please enter a price and select a currency', 'err')
    const value = parseFloat(price)
    if (isNaN(value) || value < 0) return toast('Please enter a valid price', 'err')
    const ex = p
    const input: AncillaryPriceIn = {
      code: inv?.code ?? item!.code,
      kind: ex?.kind ?? 'ANCILLARY',
      name,
      currency,
      pricingUnit: ex?.pricingUnit ?? 'PER_SEGMENT',
      taxHandling: ex?.taxHandling ?? 'INCLUSIVE',
      taxPercent: ex?.taxPercent ?? 0,
      basePrices: { ...(ex?.basePrices ?? {}), ADT: value },
      routePrices: ex?.routePrices ?? [],
      channels: ex?.channels ?? [],
      fareClasses: ex?.fareClasses ?? [],
      maxQtyPerBooking: ex?.maxQtyPerBooking ?? 5,
      exchangeable: ex?.exchangeable ?? false,
      refundable: ex?.refundable ?? false,
      emdSubcode: ex?.emdSubcode ?? null,
      emdType: ex?.emdType ?? 'A',
      notes: ex?.notes ?? '',
      featured,
      passengerType: paxType,
      cityPairs: ['baggage', 'food', 'gift'].includes(dynCat) ? cps : (ex?.cityPairs ?? []),
      tierDiscount: ['baggage', 'food', 'gift'].includes(dynCat) ? (tier && pct !== '' ? { tier, pct: parseFloat(pct) } : null) : (ex?.tierDiscount ?? null),
      status: status === 'active' ? 'ACTIVE' : 'INACTIVE',
      effectiveFrom: ex?.effectiveFrom ?? null,
      effectiveTo: ex?.effectiveTo ?? null,
    }
    try {
      await save.mutateAsync({ id: ex?.id ?? null, input })
      onClose()
      toast(ex ? `"${name}" updated` : `"${name}" added`)
    } catch (e) {
      const errs = e instanceof ApiError ? e.body?.errors : null
      toast(errs ? Object.values(errs)[0] : (e as Error).message, 'err')
    }
  }

  const cityPairsGrid = (
    <div className="modal-section">
      <div className="m-sec-title">
        <i className="fa-solid fa-routes" /> Applicable City Pairs
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
        <input type="text" id="d-cp-search" className="f-input" placeholder="Search city pairs..." style={{ flex: 1, margin: 0 }} value={cpSearch} onChange={(e) => setCpSearch(e.target.value)} />
        <span className="cp_select_all" style={{ whiteSpace: 'nowrap' }} onClick={() => setCps(cityPairs.every((c) => cps.includes(c.id)) ? [] : cityPairs.map((c) => c.id))}>
          Select / Deselect All
        </span>
      </div>
      <div
        id="d-city-pairs-grid"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 8, maxHeight: 200, overflowY: 'auto', border: '1.5px solid #e2e8f0', borderRadius: 8, padding: 12, background: '#f8fafc' }}
      >
        {cityPairs.map((cp) => {
          const hidden = cpSearch !== '' && !`${cp.route}${cp.name}`.toLowerCase().includes(cpSearch.toLowerCase())
          return (
            <label
              key={cp.id}
              className="d-cp-item"
              data-cp-id={cp.id}
              style={{ display: hidden ? 'none' : 'flex', alignItems: 'center', gap: 8, padding: 8, border: '1.5px solid #e2e8f0', borderRadius: 6, background: '#fff', cursor: 'pointer', transition: 'all 0.15s' }}
            >
              <input
                type="checkbox"
                className="d-cp-check"
                value={cp.id}
                style={{ accentColor: '#1a5276' }}
                checked={cps.includes(cp.id)}
                onChange={(e) => setCps((s) => (e.target.checked ? [...s, cp.id] : s.filter((x) => x !== cp.id)))}
              />
              <div style={{ fontSize: 12 }}>
                <div style={{ fontWeight: 600, color: '#1a5276' }}>{cp.route}</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>{cp.name}</div>
              </div>
            </label>
          )
        })}
      </div>
    </div>
  )

  const passengerTypesSection = (
    <div className="modal-section">
      <div className="m-sec-title">
        <i className="fa-solid fa-person" /> Passenger Types
      </div>
      <div className="f-field">
        <label className="f-label">Applicable Passenger Type</label>
        <select className="f-select" id="d-passenger-type" value={paxType} onChange={(e) => setPaxType(e.target.value)}>
          <option value="">All Passengers</option>
          {paxTypes
            .filter((t) => t.status === 'ACTIVE' || t.code === paxType)
            .map((t) => (
              <option key={t.code} value={t.code}>
                {t.designation || t.code}
              </option>
            ))}
        </select>
      </div>
    </div>
  )

  const tierDiscountSection = (
    <div className="modal-section">
      <div className="m-sec-title">
        <i className="fa-solid fa-layer-group" /> Tier Discount
      </div>
      <div className="fg-2">
        <div className="f-field">
          <label className="f-label">Loyalty Tier</label>
          <select className="f-select" id="d-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="">None</option>
            {TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="f-field">
          <label className="f-label">Discount %</label>
          <input className="f-input" id="d-discount-pct" type="number" placeholder="e.g. 10" min={0} max={100} step={1} value={pct} onChange={(e) => setPct(e.target.value)} />
        </div>
      </div>
    </div>
  )

  const a = (k: string) => attrText(k, attrs[k])
  const pricing = (
    <>
      {cityPairsGrid}
      {passengerTypesSection}
      {tierDiscountSection}
    </>
  )

  let dyn: React.ReactNode = null
  if (dynCat === 'baggage')
    dyn = (
      <>
        <div className="modal-section">
          <div className="m-sec-title">
            <i className="fa-solid fa-suitcase-rolling" /> Baggage Configuration
          </div>
          <div className="fg-3">
            <div className="f-field">
              <label className="f-label">
                Weight (kg) <span className="req">*</span>
              </label>
              <RoSelect id="d-weight" value={attrs.weightKg ? `${attrs.weightKg} kg` : ''} options={[5, 10, 15, 20, 25].map((w) => `${w} kg`)} placeholder="Select" />
            </div>
            <div className="f-field">
              <label className="f-label">Max Pieces / Pax</label>
              <RoSelect id="d-pieces" value={attrs.maxPieces ? `${attrs.maxPieces} piece${Number(attrs.maxPieces) > 1 ? 's' : ''}` : '1 piece'} options={[1, 2, 3, 4, 5].map((n) => `${n} piece${n > 1 ? 's' : ''}`)} />
            </div>
            <div className="f-field">
              <label className="f-label">Route Type</label>
              <RoSelect id="d-route" value={a('routeType') || 'All Routes'} options={['All Routes', 'Domestic', 'International']} />
            </div>
          </div>
        </div>
        {pricing}
      </>
    )
  else if (dynCat === 'food')
    dyn = (
      <>
        <div className="modal-section">
          <div className="m-sec-title">
            <i className="fa-solid fa-utensils" /> Meal Configuration
          </div>
          <div className="fg-2">
            <div className="f-field">
              <label className="f-label">
                Meal Category <span className="req">*</span>
              </label>
              <RoSelect id="d-mcat" value={inv?.subcategory ?? ''} placeholder="Select Category" options={FOOD_SUBCATS.filter((f) => f.code !== 'ALL').map((f) => ({ value: f.code, label: `${f.code} — ${f.label}` }))} />
            </div>
            <div className="f-field">
              <label className="f-label">Meal Type</label>
              <RoSelect id="d-mtype" value={a('mealType') || 'Hot Meal'} options={['Hot Meal', 'Cold Meal', 'Snack', 'Beverage']} />
            </div>
          </div>
          <div className="fg-3" style={{ marginTop: 12 }}>
            <div className="f-field">
              <label className="f-label">Allergens</label>
              <input className="f-input" id="d-allerg" type="text" placeholder="e.g. Gluten, Nuts" value={String(attrs.allergens ?? '')} disabled />
            </div>
            <div className="f-field">
              <label className="f-label">Calories (kcal)</label>
              <input className="f-input" id="d-cal" type="number" placeholder="e.g. 650" value={attrs.calories ? String(attrs.calories) : ''} disabled />
            </div>
            <div className="f-field">
              <label className="f-label">Pre-order Lead Time</label>
              <RoSelect
                id="d-lead"
                value={inv?.bookingCutoffHours ? `${inv.bookingCutoffHours} hours before` : '24 hours before'}
                options={['24 hours before', '48 hours before', '72 hours before']}
              />
            </div>
          </div>
        </div>
        {pricing}
      </>
    )
  else if (dynCat === 'gift')
    dyn = (
      <>
        <div className="modal-section">
          <div className="m-sec-title">
            <i className="fa-solid fa-gift" /> Gift Sub-Category
          </div>
          <div className="fg-2">
            <div className="f-field">
              <label className="f-label">
                Sub-Category <span className="req">*</span>
              </label>
              <RoSelect id="d-gsub" value={inv?.subcategory ?? ''} placeholder="Select Sub-Category" options={GIFT_SUBCATS.filter((g) => g.code !== 'ALL').map((g) => ({ value: g.code, label: g.label }))} />
            </div>
            <div className="f-field">
              <label className="f-label">Delivery Type</label>
              <RoSelect id="d-gdel" value={a('deliveryType') || 'Onboard Delivery'} options={['Onboard Delivery', 'Pre-order', 'Counter Pick-up']} />
            </div>
          </div>
        </div>
        {pricing}
      </>
    )
  else if (dynCat === 'priority')
    dyn = (
      <div className="modal-section">
        <div className="m-sec-title">
          <i className="fa-solid fa-crown" /> Priority Service Type
        </div>
        <div className="fg-2">
          <div className="f-field">
            <label className="f-label">
              Service Type <span className="req">*</span>
            </label>
            <RoSelect id="d-pritype" value={a('serviceType') || 'Priority Check-in'} options={['Priority Check-in', 'Priority Boarding', 'Fast-Track Immigration', 'Fast-Track Security', 'Full Bundle']} />
          </div>
          <div className="f-field">
            <label className="f-label">Applicable Airports</label>
            <input className="f-input" id="d-airports" type="text" placeholder="e.g. DAC, CGP, DXB" value={((attrs.airports as string[]) ?? []).join(', ')} disabled />
          </div>
        </div>
      </div>
    )
  else if (dynCat === 'wifi')
    dyn = (
      <div className="modal-section">
        <div className="m-sec-title">
          <i className="fa-solid fa-wifi" /> Wi-Fi Plan
        </div>
        <div className="fg-3">
          <div className="f-field">
            <label className="f-label">Duration</label>
            <RoSelect id="d-wdur" value={a('wifiDuration') || '1 Hour'} options={['1 Hour', '3 Hours', 'Full Flight']} />
          </div>
          <div className="f-field">
            <label className="f-label">Data Limit</label>
            <input className="f-input" id="d-wdata" type="text" placeholder="e.g. 500MB or Unlimited" value={String(attrs.dataLimit ?? '')} disabled />
          </div>
          <div className="f-field">
            <label className="f-label">Speed Tier</label>
            <RoSelect id="d-wspeed" value={a('speedTier') || 'Basic Browsing'} options={['Basic Browsing', 'Standard', 'Premium / Streaming']} />
          </div>
        </div>
      </div>
    )
  else if (dynCat === 'lounge')
    dyn = (
      <div className="modal-section">
        <div className="m-sec-title">
          <i className="fa-solid fa-martini-glass" /> Lounge Configuration
        </div>
        <div className="fg-2">
          <div className="f-field">
            <label className="f-label">Lounge Class</label>
            <RoSelect id="d-lclass" value={a('loungeClass') || 'Economy Lounge'} options={['Economy Lounge', 'Business Lounge', 'First Class', 'VIP Exclusive']} />
          </div>
          <div className="f-field">
            <label className="f-label">Access Duration</label>
            <RoSelect id="d-ldur" value={a('accessDuration') || 'Up to 3 Hours'} options={['Up to 3 Hours', 'Until Departure', 'Full Day']} />
          </div>
        </div>
      </div>
    )
  else if (dynCat === 'insurance')
    dyn = (
      <div className="modal-section">
        <div className="m-sec-title">
          <i className="fa-solid fa-shield-halved" /> Insurance Plan
        </div>
        <div className="fg-2">
          <div className="f-field">
            <label className="f-label">Coverage Type</label>
            <RoSelect id="d-itype" value={a('coverageType') || 'Basic'} options={['Basic', 'Standard', 'Comprehensive', 'Premium']} />
          </div>
          <div className="f-field">
            <label className="f-label">Coverage Scope</label>
            <RoSelect id="d-iscope" value={a('coverageScope') || 'Domestic'} options={['Domestic', 'Regional', 'Worldwide']} />
          </div>
        </div>
      </div>
    )

  const image = adding ? inv?.imageUrl : item?.image

  return (
    <div className="modal-overlay show" id="addModal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div>
            <div className="modal-eyebrow">Ancillary Management</div>
            <div className="modal-title" id="modalTitle">
              {adding ? 'Add New Ancillary' : 'Edit Ancillary'}
            </div>
          </div>
          <button className="modal-x" id="closeModal" onClick={onClose}>
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="modal-body">
          {/* Category */}
          <div className="modal-section">
            <div className="m-sec-title">
              <i className="fa-solid fa-grid-2" /> Service Category <span style={{ color: 'var(--red)', fontWeight: 700, marginLeft: 2 }}>*</span>
            </div>
            <div className="modal-cat-grid" id="modalCatGrid">
              {MODAL_CATS.map((c) => (
                <div
                  key={c.cat}
                  className={`m-cat-opt${dynCat === c.cat ? ' sel' : ''}`}
                  data-cat={c.cat}
                  style={adding ? undefined : { cursor: 'default' }}
                  onClick={() => {
                    if (!adding) return
                    setCat(c.cat)
                    if (inv && picked?.cat !== c.cat) setCode('')
                  }}
                >
                  <div className="mc-icon">
                    <i className={`fa-solid ${c.icon}`} />
                  </div>
                  <div className="mc-name">{c.name}</div>
                </div>
              ))}
            </div>
            <input type="hidden" id="f-cat" value={dynCat} />
          </div>

          {/* Basic Info */}
          <div className="modal-section">
            <div className="m-sec-title">
              <i className="fa-solid fa-info-circle" /> Basic Information
            </div>
            <InvNote>
              {adding
                ? 'Pick the Inventory product by its Short Code / SKU. Product details, tags, images and attributes are managed in Inventory.'
                : 'Product details, tags, images and attributes are managed in Inventory (read only here); prices are set in Pricing.'}
            </InvNote>
            <div className="fg-2" style={{ marginBottom: 12 }}>
              <div className="f-field">
                <label className="f-label">
                  Product Name <span className="req">*</span>
                </label>
                <input className="f-input" id="f-name" type="text" placeholder="e.g. Extra 20kg Baggage" value={name} disabled />
              </div>
              <div className="f-field">
                <label className="f-label">Short Code / SKU</label>
                <input
                  className="f-input"
                  id="f-code"
                  type="text"
                  placeholder="e.g. XBAG20"
                  list={adding ? 'f-code-options' : undefined}
                  value={code}
                  disabled={!adding}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                {adding && (
                  <datalist id="f-code-options">
                    {skuOptions.map((c) => (
                      <option key={c.inv.code} value={c.inv.code}>
                        {c.inv.name}
                      </option>
                    ))}
                  </datalist>
                )}
              </div>
            </div>
            <div className="f-field">
              <label className="f-label">Description</label>
              <textarea className="f-textarea" id="f-desc" placeholder="Describe this ancillary product…" value={desc} disabled />
            </div>
          </div>

          {/* Dynamic fields */}
          <div id="dynFields">{dyn}</div>

          {/* Tags */}
          <div className="modal-section">
            <div className="m-sec-title">
              <i className="fa-solid fa-tags" /> Tags <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--navy-muted)', marginLeft: 4 }}>(select one or more)</span>
            </div>
            <div className="tags-dropdown-wrap" id="tagsDropWrap" ref={tagsRef}>
              <div className={`tags-dropdown-trigger${tagsOpen ? ' open' : ''}`} id="tagsDropTrigger" onClick={() => setTagsOpen((o) => !o)} title="Tags are managed in Inventory">
                <div id="tagsBox">
                  {tags.map((t) => (
                    <span key={t} className="tag-pill">
                      {t}
                    </span>
                  ))}
                </div>
                <span className="tags-placeholder" id="tagsPlaceholder" style={tags.length ? { display: 'none' } : undefined}>
                  Select tags…
                </span>
              </div>
              <div className={`tags-dropdown-menu${tagsOpen ? ' open' : ''}`} id="tagsDropMenu">
                {Object.entries(TAG_OPTIONS).map(([group, opts]) => (
                  <div key={group}>
                    <div className="tag-opt-group">{group}</div>
                    {opts.map((t) => (
                      <label key={t} className={`tag-opt${tags.includes(t) ? ' selected' : ''}`} data-tag={t}>
                        <input type="checkbox" checked={tags.includes(t)} data-tag={t} disabled readOnly /> {t}
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Price */}
          <div className="modal-section">
            <div className="m-sec-title">
              <i className="fa-solid fa-tag" /> Price
            </div>
            <div className="fg-2">
              <div className="f-field">
                <label className="f-label">Price</label>
                <input className="f-input" id="f-price" type="number" placeholder="0" min={0} step={0.01} value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
              <div className="f-field">
                <label className="f-label">Currency</label>
                <select className="f-select" id="f-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="">Select Currency</option>
                  {currencies
                    .filter((c) => c.status === 'ACTIVE' || c.code === currency)
                    .map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} - {c.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          {/* Images */}
          <div className="modal-section">
            <div className="m-sec-title">
              <i className="fa-solid fa-image" /> Product Images <span style={{ fontSize: 10, color: 'var(--navy-muted)', fontWeight: 400, marginLeft: 6 }}>(saved from Ancillary/images/)</span>
            </div>
            <div className="upload-zone" id="uploadZone" style={{ cursor: 'not-allowed', opacity: 0.6 }} title="Images are managed in Inventory">
              <i className="fa-solid fa-cloud-arrow-up" />
              <p>Click to upload or drag &amp; drop images here</p>
              <span>
                PNG, JPG, WEBP · Max 5 MB per file · Saved to <strong>Ancillary/images/</strong>
              </span>
            </div>
            <InvNote>Images are managed in Inventory.</InvNote>
            <div className="img-prev-row" id="imgPrevRow">
              {image && (
                <div className="img-prev-item">
                  <img src={image} alt={name} />
                </div>
              )}
            </div>
          </div>

          {/* Settings */}
          <div className="modal-section">
            <div className="m-sec-title">
              <i className="fa-solid fa-sliders" /> Settings
            </div>
            <div className="toggle-list">
              <div className="toggle-row">
                <div className="toggle-info">
                  <div className="toggle-label">Active</div>
                  <div className="toggle-sub">Make this product available for the pricing module</div>
                </div>
                <button className={`t-switch${active ? ' on' : ''}`} id="sw-active" onClick={() => setActive((v) => !v)} />
              </div>
              <div className="toggle-row">
                <div className="toggle-info">
                  <div className="toggle-label">Featured</div>
                  <div className="toggle-sub">Highlight this product in the catalog</div>
                </div>
                <button className={`t-switch${featured ? ' on' : ''}`} id="sw-featured" onClick={() => setFeatured((v) => !v)} />
              </div>
              <div className="toggle-row">
                <div className="toggle-info">
                  <div className="toggle-label">Allow Partial Booking</div>
                  <div className="toggle-sub">Passengers can book individual sub-options</div>
                </div>
                <button className={`t-switch${inv?.allowPartialBooking ? ' on' : ''}`} id="sw-partial" disabled title="Managed in Inventory" style={{ cursor: 'not-allowed' }} />
              </div>
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <button className="m-btn" id="cancelBtn" onClick={onClose}>
            Cancel
          </button>
          <button className="m-btn m-btn-draft" id="draftBtn" disabled={save.isPending} onClick={() => saveItem('draft')}>
            <i className="fa-regular fa-floppy-disk" /> Save Draft
          </button>
          <button className="m-btn m-btn-save" id="saveBtn" disabled={save.isPending} onClick={() => saveItem('active')}>
            <i className="fa-solid fa-check" /> Save Ancillary
          </button>
        </div>
      </div>
    </div>
  )
}
