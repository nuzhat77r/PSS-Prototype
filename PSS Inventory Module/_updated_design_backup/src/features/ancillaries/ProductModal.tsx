import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { airportsApi, cityPairsApi, uploadsApi } from '@/api/endpoints'
import type { Ancillary, AncillaryAttributes, AncillaryCategory, AncillaryInput, CityPair, LoyaltyTier, PassengerTypeCode } from '@/api/types'
import { fieldErrors } from '@/utils/apiErrors'
import { resizeImage } from '@/utils/image'
import { BAGGAGE_WEIGHTS, TAG_OPTIONS, pickerName } from './ancillaryMeta'
import { productHooks } from './hooks'

type Toast = (msg: string, type?: 'ok' | 'err') => void
const CURRENCIES: [string, string][] = [
  ['USD', 'USD - United States Dollar'], ['BDT', 'BDT - Bangladeshi Taka'], ['AED', 'AED - United Arab Emirates Dirham'], ['SAR', 'SAR - Saudi Arabian Riyal'],
  ['KWD', 'KWD - Kuwaiti Dinar'], ['QAR', 'QAR - Qatari Riyal'], ['THB', 'THB - Thai Baht'], ['MYR', 'MYR - Malaysian Ringgit'], ['INR', 'INR - Indian Rupee'],
  ['PKR', 'PKR - Pakistani Rupee'], ['GBP', 'GBP - British Pound'], ['TRY', 'TRY - Turkish Lira'],
]
const PAX: [PassengerTypeCode | '', string][] = [['', 'All Passengers'], ['ADT', 'Adult'], ['CHD', 'Child'], ['INF', 'Infant'], ['HAJ', 'Hajj Passenger'], ['MLD', 'Maldivian Citizen']]
const TIERS: LoyaltyTier[] = ['Silver', 'Gold', 'Platinum', 'Titanium']
const MAX_TAGS = 12
const PERIOD_HINT: Record<string, string> = {
  baggage: 'this product can be booked',
  meal: 'this meal can be pre-ordered',
  retail: 'this gift/retail item can be ordered',
  priority: 'this priority service can be purchased',
}

type Opt = [string, string]
const SELECTS: Record<string, { key: keyof AncillaryAttributes; label: string; options: Opt[]; req?: boolean }[]> = {
  wifi: [
    { key: 'wifiDuration', label: 'Duration', options: [['ONE_HOUR', '1 Hour'], ['THREE_HOURS', '3 Hours'], ['FULL_FLIGHT', 'Full Flight']] },
    { key: 'speedTier', label: 'Speed Tier', options: [['BASIC', 'Basic Browsing'], ['STANDARD', 'Standard'], ['PREMIUM', 'Premium / Streaming']] },
  ],
  lounge: [
    { key: 'loungeClass', label: 'Lounge Class', options: [['ECONOMY', 'Economy Lounge'], ['BUSINESS', 'Business Lounge'], ['FIRST', 'First Class'], ['VIP', 'VIP Exclusive']] },
    { key: 'accessDuration', label: 'Access Duration', options: [['THREE_HOURS', 'Up to 3 Hours'], ['UNTIL_DEPARTURE', 'Until Departure'], ['FULL_DAY', 'Full Day']] },
  ],
  insurance: [
    { key: 'coverageType', label: 'Coverage Type', options: [['BASIC', 'Basic'], ['STANDARD', 'Standard'], ['COMPREHENSIVE', 'Comprehensive'], ['PREMIUM', 'Premium']] },
    { key: 'coverageScope', label: 'Coverage Scope', options: [['DOMESTIC', 'Domestic'], ['REGIONAL', 'Regional'], ['WORLDWIDE', 'Worldwide']] },
  ],
}

/** What the form starts with for a kind (the prototype's first options). */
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

const toInput = (p: Ancillary): AncillaryInput => {
  const { id: _id, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = p
  return structuredClone(rest)
}

interface Props {
  product?: Ancillary
  /** Categories offered in the picker (the current product's own is always included). */
  categories: AncillaryCategory[]
  initialCategoryId?: number
  toast: Toast
  onClose: () => void
}

export function ProductModal({ product, categories, initialCategoryId, toast, onClose }: Props) {
  const [catId, setCatId] = useState<number | null>(product?.categoryId ?? initialCategoryId ?? null)
  const [name, setName] = useState(product?.name ?? '')
  const [code, setCode] = useState(product?.code ?? '')
  const [desc, setDesc] = useState(product?.description ?? '')
  const [sub, setSub] = useState(product?.subcategory ?? '')
  const [attrs, setAttrs] = useState<AncillaryAttributes>(product ? structuredClone(product.attributes) : {})
  const [period, setPeriod] = useState(product?.bookingCutoffHours != null ? String(product.bookingCutoffHours) : '')
  const [pairIds, setPairIds] = useState<number[]>(product?.applicability.cityPairIds ?? [])
  const [pax, setPax] = useState<PassengerTypeCode | ''>(product?.applicability.passengerType ?? '')
  const [tier, setTier] = useState<LoyaltyTier | ''>(product?.tierDiscount.tier ?? '')
  const [discount, setDiscount] = useState(product?.tierDiscount.pct != null ? String(product.tierDiscount.pct) : '')
  const [tags, setTags] = useState<string[]>(product?.tags ?? [])
  const [price, setPrice] = useState(product?.price != null ? String(product.price) : '')
  const [currency, setCurrency] = useState(product?.price != null ? product.currency : '')
  const [imageUrl] = useState<string | null>(product?.imageUrl ?? null)
  const [uploaded, setUploaded] = useState<{ src: string; name: string }[]>([])
  const [uploading, setUploading] = useState(0)
  const [isActive, setIsActive] = useState(product ? product.status === 'active' : true)
  const [featured, setFeatured] = useState(product?.featured ?? false)
  const [partial, setPartial] = useState(product?.allowPartialBooking ?? false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [tagsOpen, setTagsOpen] = useState(false)
  const [airportsText, setAirportsText] = useState((product?.attributes.airports ?? []).join(', '))
  const [cpSearch, setCpSearch] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const tagsWrap = useRef<HTMLDivElement>(null)
  const save = productHooks.useSave()

  const cityPairsQ = useQuery({ queryKey: ['city-pair', 'list', { pageSize: 1000 }], queryFn: () => cityPairsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const airportsQ = useQuery({ queryKey: ['operating-airports', 'list', { pageSize: 1000 }], queryFn: () => airportsApi.list({ pageSize: 1000 }), staleTime: 5 * 60_000 })
  const cityOf = (c: string | null) => airportsQ.data?.items.find((a) => a.iataCode === c)?.city ?? c ?? ''
  const pairs = useMemo(
    () =>
      (cityPairsQ.data?.items ?? [])
        .filter((c: CityPair) => c.status === 'active' || pairIds.includes(c.id))
        .map((c) => {
          const codes = [c.origin, c.connection, c.destination].filter(Boolean) as string[]
          return { id: c.id, route: codes.join(' → '), name: codes.map(cityOf).join(' – ') }
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cityPairsQ.data, airportsQ.data],
  )

  const pickable = categories
  const category = pickable.find((c) => c.id === catId)
  const kind = category?.kind ?? 'generic'

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (tagsWrap.current && !tagsWrap.current.contains(e.target as Node)) setTagsOpen(false)
    }
    document.addEventListener('click', h)
    return () => document.removeEventListener('click', h)
  }, [])

  const chooseCategory = (c: AncillaryCategory) => {
    if (c.id === catId) return
    setCatId(c.id)
    setSub('')
    setAttrs(defaultAttributes(c.kind))
    setAirportsText('')
    setErrors({})
  }
  const setAttr = (k: keyof AncillaryAttributes, v: unknown) => setAttrs((a) => ({ ...a, [k]: v }))
  const toggleTag = (t: string) => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : s.length >= MAX_TAGS ? s : [...s, t]))

  const handleFiles = async (files: File[]) => {
    for (const f of files) {
      setUploading((n) => n + 1)
      try {
        const blob = await resizeImage(f)
        const r = await uploadsApi.upload(blob, f.name.replace(/\.\w+$/, '') + '.jpg')
        setUploaded((u) => [...u, { src: r.url, name: f.name }])
      } catch (e) {
        toast(`Upload failed: ${(e as Error).message}`, 'err')
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const submit = (draft: boolean) => {
    if (!name.trim()) return toast('Please enter a product name', 'err')
    if (!category) return toast('Please select a category', 'err')
    const base: AncillaryInput = product
      ? toInput(product)
      : { categoryId: category.id, code: '', name: '', description: '', subcategory: null, tags: [], imageUrl: null, price: null, currency: 'BDT', status: 'inactive', featured: false, allowPartialBooking: false, bookingCutoffHours: null, attributes: {}, applicability: { cityPairIds: [], passengerType: '' }, tierDiscount: { tier: '', pct: null } }
    const withPairs = kind === 'baggage' || kind === 'meal' || kind === 'retail'
    const attributes: AncillaryAttributes = { ...attrs }
    if (kind === 'priority') attributes.airports = airportsText.split(/[\s,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean)
    for (const k of ['weightKg', 'maxPieces', 'calories'] as const) if (attributes[k] === ('' as unknown)) attributes[k] = null
    const input: AncillaryInput = {
      ...base,
      categoryId: category.id,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: desc.trim(),
      subcategory: category.subcategories.length ? sub || null : null,
      tags,
      imageUrl: uploaded.length ? uploaded[0].src : imageUrl,
      price: price === '' ? null : parseFloat(price),
      currency: currency || 'BDT',
      status: draft || !isActive ? 'inactive' : 'active',
      featured,
      allowPartialBooking: partial,
      bookingCutoffHours: period === '' ? null : parseInt(period),
      attributes,
      applicability: withPairs ? { cityPairIds: pairIds, passengerType: pax } : base.applicability,
      tierDiscount: withPairs ? { tier, pct: tier && discount !== '' ? parseFloat(discount) : null } : base.tierDiscount,
    }
    save.mutate(
      { id: product?.id, input },
      {
        onSuccess: (p) => {
          toast(`"${p.name}" ${product ? 'updated' : 'added'}`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) {
            setErrors(fe)
            toast(Object.values(fe)[0], 'err')
          } else toast(e.message, 'err')
        },
      },
    )
  }

  const err = (k: string) => errors[k] && <div className="f-err" style={{ color: 'var(--red)', fontSize: 11 }}>{errors[k]}</div>
  const isOpt = (opts: Opt[], v: unknown) => opts.some(([x]) => x === v)

  const periodField = (
    <div style={{ marginTop: 12 }}>
      <div className="f-field">
        <label className="f-label"><i className="fa-solid fa-clock" style={{ color: 'var(--gold)', marginRight: 4 }} /> Booking Period Before Departure (hours) <span className="req">*</span></label>
        <div><input className="f-input" id="d-booking-period" type="number" placeholder="e.g. 24" min={1} step={1} style={{ maxWidth: 160 }} value={period} onChange={(e) => setPeriod(e.target.value)} /></div>
        <div style={{ fontSize: 11, color: 'var(--navy-muted)', marginTop: 4 }}><i className="fa-solid fa-circle-info" style={{ marginRight: 3 }} />Number of hours before departure within which {PERIOD_HINT[kind]}.</div>
        {err('bookingCutoffHours')}
      </div>
    </div>
  )

  const cpLower = cpSearch.toLowerCase()
  const cityPairsGrid = (
    <div className="modal-section">
      <div className="m-sec-title"><i className="fa-solid fa-routes" /> Applicable City Pairs</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
        <input type="text" id="d-cp-search" className="f-input" placeholder="Search city pairs..." style={{ flex: 1, margin: 0 }} value={cpSearch} onChange={(e) => setCpSearch(e.target.value)} />
        <span className="cp_select_all" onClick={() => setPairIds(pairIds.length === pairs.length ? [] : pairs.map((p) => p.id))} style={{ whiteSpace: 'nowrap' }}>Select / Deselect All</span>
      </div>
      <div id="d-city-pairs-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 8, maxHeight: 200, overflowY: 'auto', border: '1.5px solid #e2e8f0', borderRadius: 8, padding: 12, background: '#f8fafc' }}>
        {pairs.filter((p) => !cpLower || `${p.route} ${p.name}`.toLowerCase().includes(cpLower)).map((p) => (
          <label key={p.id} className="d-cp-item" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 8, border: '1.5px solid #e2e8f0', borderRadius: 6, background: '#fff', cursor: 'pointer' }}>
            <input type="checkbox" className="d-cp-check" checked={pairIds.includes(p.id)} onChange={() => setPairIds((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} style={{ accentColor: '#1a5276' }} />
            <div style={{ fontSize: 12 }}>
              <div style={{ fontWeight: 600, color: '#1a5276' }}>{p.route}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>{p.name}</div>
            </div>
          </label>
        ))}
      </div>
      {err('applicability.cityPairIds')}
    </div>
  )
  const passengerSection = (
    <div className="modal-section">
      <div className="m-sec-title"><i className="fa-solid fa-person" /> Passenger Types</div>
      <div className="f-field">
        <label className="f-label">Applicable Passenger Type</label>
        <select className="f-select" id="d-passenger-type" value={pax} onChange={(e) => setPax(e.target.value as PassengerTypeCode | '')}>
          {PAX.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {err('applicability.passengerType')}
      </div>
    </div>
  )
  const tierSection = (
    <div className="modal-section">
      <div className="m-sec-title"><i className="fa-solid fa-layer-group" /> Tier Discount</div>
      <div className="fg-2">
        <div className="f-field">
          <label className="f-label">Loyalty Tier</label>
          <select className="f-select" id="d-tier" value={tier} onChange={(e) => setTier(e.target.value as LoyaltyTier | '')}>
            <option value="">None</option>
            {TIERS.map((t) => <option key={t}>{t}</option>)}
          </select>
          {err('tierDiscount.tier')}
        </div>
        <div className="f-field">
          <label className="f-label">Discount %</label>
          <input className="f-input" id="d-discount-pct" type="number" placeholder="e.g. 10" min={0} max={100} step={1} value={discount} onChange={(e) => setDiscount(e.target.value)} />
          {err('tierDiscount.pct')}
        </div>
      </div>
    </div>
  )
  const shared = <>{cityPairsGrid}{passengerSection}{tierSection}</>

  const weightOptions = BAGGAGE_WEIGHTS.includes(attrs.weightKg as number) || attrs.weightKg == null ? BAGGAGE_WEIGHTS : [...BAGGAGE_WEIGHTS, attrs.weightKg as number].sort((a, b) => a - b)

  const dyn = () => {
    if (kind === 'baggage')
      return (
        <>
          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-suitcase-rolling" /> Baggage Configuration</div>
            <div className="fg-3">
              <div className="f-field">
                <label className="f-label">Weight (kg) <span className="req">*</span></label>
                <select className="f-select" id="d-weight" value={attrs.weightKg ?? ''} onChange={(e) => setAttr('weightKg', e.target.value === '' ? null : Number(e.target.value))}>
                  <option value="">Select</option>
                  {weightOptions.map((w) => <option key={w} value={w}>{w} kg</option>)}
                </select>
                {err('attributes.weightKg')}
              </div>
              <div className="f-field">
                <label className="f-label">Max Pieces / Pax</label>
                <select className="f-select" id="d-pieces" value={attrs.maxPieces ?? 1} onChange={(e) => setAttr('maxPieces', Number(e.target.value))}>
                  {[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p} piece{p > 1 ? 's' : ''}</option>)}
                </select>
              </div>
              <div className="f-field">
                <label className="f-label">Route Type</label>
                <select className="f-select" id="d-route" value={attrs.routeType ?? 'ALL'} onChange={(e) => setAttr('routeType', e.target.value)}>
                  <option value="ALL">All Routes</option><option value="DOMESTIC">Domestic</option><option value="INTERNATIONAL">International</option>
                </select>
              </div>
            </div>
            {periodField}
          </div>
          {shared}
        </>
      )
    if (kind === 'meal')
      return (
        <>
          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-utensils" /> Meal Configuration</div>
            <div className="fg-2">
              <div className="f-field">
                <label className="f-label">Meal Category <span className="req">*</span></label>
                <select className="f-select" id="d-mcat" value={sub} onChange={(e) => setSub(e.target.value)}>
                  <option value="">Select Category</option>
                  {category!.subcategories.map((s) => <option key={s.code} value={s.code}>{s.code} — {s.label}</option>)}
                </select>
                {err('subcategory')}
              </div>
              <div className="f-field">
                <label className="f-label">Meal Type</label>
                <select className="f-select" id="d-mtype" value={attrs.mealType ?? 'HOT'} onChange={(e) => setAttr('mealType', e.target.value)}>
                  <option value="HOT">Hot Meal</option><option value="COLD">Cold Meal</option><option value="SNACK">Snack</option><option value="BEVERAGE">Beverage</option>
                </select>
              </div>
            </div>
            <div className="fg-2" style={{ marginTop: 12 }}>
              <div className="f-field">
                <label className="f-label">Allergens</label>
                <input className="f-input" id="d-allerg" type="text" placeholder="e.g. Gluten, Nuts" value={attrs.allergens ?? ''} onChange={(e) => setAttr('allergens', e.target.value)} />
                {err('attributes.allergens')}
              </div>
              <div className="f-field">
                <label className="f-label">Calories (kcal)</label>
                <input className="f-input" id="d-cal" type="number" placeholder="e.g. 650" value={attrs.calories ?? ''} onChange={(e) => setAttr('calories', e.target.value === '' ? null : Number(e.target.value))} />
                {err('attributes.calories')}
              </div>
            </div>
            {periodField}
          </div>
          {shared}
        </>
      )
    if (kind === 'retail')
      return (
        <>
          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-gift" /> Gift Sub-Category</div>
            <div className="fg-2">
              <div className="f-field">
                <label className="f-label">Sub-Category <span className="req">*</span></label>
                <select className="f-select" id="d-gsub" value={sub} onChange={(e) => setSub(e.target.value)}>
                  <option value="">Select Sub-Category</option>
                  {category!.subcategories.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
                </select>
                {err('subcategory')}
              </div>
              <div className="f-field">
                <label className="f-label">Delivery Type</label>
                <select className="f-select" id="d-gdel" value={attrs.deliveryType ?? 'ONBOARD'} onChange={(e) => setAttr('deliveryType', e.target.value)}>
                  <option value="ONBOARD">Onboard Delivery</option><option value="PRE_ORDER">Pre-order</option><option value="COUNTER">Counter Pick-up</option>
                </select>
              </div>
            </div>
            {periodField}
          </div>
          {shared}
        </>
      )
    if (kind === 'priority')
      return (
        <div className="modal-section">
          <div className="m-sec-title"><i className="fa-solid fa-crown" /> Priority Service Type</div>
          <div className="fg-2">
            <div className="f-field">
              <label className="f-label">Service Type <span className="req">*</span></label>
              <select className="f-select" id="d-pritype" value={attrs.serviceType ?? 'CHECK_IN'} onChange={(e) => setAttr('serviceType', e.target.value)}>
                <option value="CHECK_IN">Priority Check-in</option><option value="BOARDING">Priority Boarding</option><option value="FAST_TRACK_IMMIGRATION">Fast-Track Immigration</option>
                <option value="FAST_TRACK_SECURITY">Fast-Track Security</option><option value="BUNDLE">Full Bundle</option>
              </select>
            </div>
            <div className="f-field">
              <label className="f-label">Applicable Airports</label>
              <input className="f-input" id="d-airports" type="text" placeholder="e.g. DAC, CGP, DXB" value={airportsText} onChange={(e) => setAirportsText(e.target.value)} />
              {err('attributes.airports')}
            </div>
          </div>
          {periodField}
        </div>
      )
    if (SELECTS[kind])
      return (
        <div className="modal-section">
          <div className="m-sec-title">
            <i className={`fa-solid ${kind === 'wifi' ? 'fa-wifi' : kind === 'lounge' ? 'fa-martini-glass' : 'fa-shield-halved'}`} /> {kind === 'wifi' ? 'Wi-Fi Plan' : kind === 'lounge' ? 'Lounge Configuration' : 'Insurance Plan'}
          </div>
          <div className={kind === 'wifi' ? 'fg-3' : 'fg-2'}>
            {SELECTS[kind].slice(0, 1).map((s) => (
              <div className="f-field" key={s.key}>
                <label className="f-label">{s.label}</label>
                <select className="f-select" value={(attrs[s.key] as string) ?? s.options[0][0]} onChange={(e) => setAttr(s.key, e.target.value)}>
                  {(isOpt(s.options, attrs[s.key]) || !attrs[s.key] ? s.options : [[String(attrs[s.key]), String(attrs[s.key])] as Opt, ...s.options]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                {err(`attributes.${s.key}`)}
              </div>
            ))}
            {kind === 'wifi' && (
              <div className="f-field">
                <label className="f-label">Data Limit</label>
                <input className="f-input" id="d-wdata" type="text" placeholder="e.g. 500MB or Unlimited" value={attrs.dataLimit ?? ''} onChange={(e) => setAttr('dataLimit', e.target.value)} />
                {err('attributes.dataLimit')}
              </div>
            )}
            {SELECTS[kind].slice(1).map((s) => (
              <div className="f-field" key={s.key}>
                <label className="f-label">{s.label}</label>
                <select className="f-select" value={(attrs[s.key] as string) ?? s.options[0][0]} onChange={(e) => setAttr(s.key, e.target.value)}>
                  {(isOpt(s.options, attrs[s.key]) || !attrs[s.key] ? s.options : [[String(attrs[s.key]), String(attrs[s.key])] as Opt, ...s.options]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                {err(`attributes.${s.key}`)}
              </div>
            ))}
          </div>
        </div>
      )
    return null
  }

  return (
    <div className="modal-overlay show" id="addModal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div>
            <div className="modal-eyebrow">Ancillary Management</div>
            <div className="modal-title" id="modalTitle">{product ? 'Edit Ancillary' : 'Add New Ancillary'}</div>
          </div>
          <button className="modal-x" id="closeModal" onClick={onClose}><i className="fa-solid fa-xmark" /></button>
        </div>

        <div className="modal-body">
          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-grid-2" /> Service Category <span style={{ color: 'var(--red)', fontWeight: 700, marginLeft: 2 }}>*</span></div>
            <div className="modal-cat-grid" id="modalCatGrid">
              {pickable.map((c) => (
                <div key={c.id} className={`m-cat-opt${c.id === catId ? ' sel' : ''}`} data-cat={c.code} onClick={() => chooseCategory(c)}>
                  <div className="mc-icon"><i className={`fa-solid ${c.icon}`} /></div>
                  <div className="mc-name">{pickerName(c)}</div>
                </div>
              ))}
            </div>
            {err('categoryId')}
          </div>

          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-info-circle" /> Basic Information</div>
            <div className="fg-2" style={{ marginBottom: 12 }}>
              <div className="f-field">
                <label className="f-label">Product Name <span className="req">*</span></label>
                <input className="f-input" id="f-name" type="text" placeholder="e.g. Extra 20kg Baggage" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
                {err('name')}
              </div>
              <div className="f-field">
                <label className="f-label">Short Code / SKU</label>
                <input className="f-input" id="f-code" type="text" placeholder="e.g. XBAG20" maxLength={20} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
                {err('code')}
              </div>
            </div>
            <div className="f-field">
              <label className="f-label">Description</label>
              <textarea className="f-textarea" id="f-desc" placeholder="Describe this ancillary product…" maxLength={500} value={desc} onChange={(e) => setDesc(e.target.value)} />
              {err('description')}
            </div>
          </div>

          <div id="dynFields">{dyn()}</div>

          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-tags" /> Tags <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--navy-muted)', marginLeft: 4 }}>(select one or more)</span></div>
            <div className="tags-dropdown-wrap" id="tagsDropWrap" ref={tagsWrap}>
              <div className={`tags-dropdown-trigger${tagsOpen ? ' open' : ''}`} id="tagsDropTrigger" onClick={() => setTagsOpen((o) => !o)}>
                <div id="tagsBox">
                  {tags.map((t) => (
                    <span className="tag-pill" key={t}>{t}<button className="tag-pill-x" onClick={(e) => { e.stopPropagation(); setTags((s) => s.filter((x) => x !== t)) }}>✕</button></span>
                  ))}
                </div>
                <span className="tags-placeholder" id="tagsPlaceholder" style={{ display: tags.length ? 'none' : '' }}>Select tags…</span>
              </div>
              <div className={`tags-dropdown-menu${tagsOpen ? ' open' : ''}`} id="tagsDropMenu">
                {Object.entries(TAG_OPTIONS).map(([group, opts]) => (
                  <div key={group}>
                    <div className="tag-opt-group">{group}</div>
                    {opts.map((t) => (
                      <label key={`${group}-${t}`} className={`tag-opt${tags.includes(t) ? ' selected' : ''}`}>
                        <input type="checkbox" checked={tags.includes(t)} onChange={() => toggleTag(t)} /> {t}
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            {err('tags')}
          </div>

          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-tag" /> Price</div>
            <div className="fg-2">
              <div className="f-field">
                <label className="f-label">Price</label>
                <input className="f-input" id="f-price" type="number" placeholder="0" min={0} step={0.01} value={price} onChange={(e) => setPrice(e.target.value)} />
                {err('price')}
              </div>
              <div className="f-field">
                <label className="f-label">Currency</label>
                <select className="f-select" id="f-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="">Select Currency</option>
                  {CURRENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                {err('currency')}
              </div>
            </div>
          </div>

          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-image" /> Product Images <span style={{ fontSize: 10, color: 'var(--navy-muted)', fontWeight: 400, marginLeft: 6 }}>(saved from Ancillary/images/)</span></div>
            <div
              className="upload-zone"
              id="uploadZone"
              style={dragOver ? { borderColor: 'var(--gold)' } : undefined}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))) }}
            >
              <input type="file" id="fileIn" accept="image/*" multiple onChange={(e) => { handleFiles(Array.from(e.target.files ?? [])); e.target.value = '' }} />
              <i className="fa-solid fa-cloud-arrow-up" />
              <p>Click to upload or drag &amp; drop images here</p>
              <span>PNG, JPG, WEBP · Max 5 MB per file · Saved to <strong>Ancillary/images/</strong></span>
            </div>
            <div className="img-prev-row" id="imgPrevRow">
              {uploading > 0 && <div className="img-prev-item" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}><i className="fa-solid fa-spinner fa-spin" /></div>}
              {uploaded.map((img, i) => (
                <div className="img-prev-item" key={img.src}>
                  <img src={img.src} alt={img.name} />
                  <button className="img-prev-del" onClick={() => setUploaded((u) => u.filter((_, j) => j !== i))}>✕</button>
                </div>
              ))}
            </div>
            {err('imageUrl')}
          </div>

          <div className="modal-section">
            <div className="m-sec-title"><i className="fa-solid fa-sliders" /> Settings</div>
            <div className="toggle-list">
              {([
                ['Active', 'Make this product available for the pricing module', isActive, setIsActive, 'sw-active'],
                ['Featured', 'Highlight this product in the catalog', featured, setFeatured, 'sw-featured'],
                ['Allow Partial Booking', 'Passengers can book individual sub-options', partial, setPartial, 'sw-partial'],
              ] as const).map(([label, sub2, on, set, id]) => (
                <div className="toggle-row" key={id}>
                  <div className="toggle-info">
                    <div className="toggle-label">{label}</div>
                    <div className="toggle-sub">{sub2}</div>
                  </div>
                  <button type="button" className={`t-switch${on ? ' on' : ''}`} id={id} onClick={() => set(!on)} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-foot">
          <button className="m-btn" id="cancelBtn" onClick={onClose}>Cancel</button>
          <button className="m-btn m-btn-draft" id="draftBtn" onClick={() => submit(true)} disabled={save.isPending || uploading > 0}><i className="fa-regular fa-floppy-disk" /> Save Draft</button>
          <button className="m-btn m-btn-save" id="saveBtn" onClick={() => submit(false)} disabled={save.isPending || uploading > 0}><i className="fa-solid fa-check" /> Save Ancillary</button>
        </div>
      </div>
    </div>
  )
}
