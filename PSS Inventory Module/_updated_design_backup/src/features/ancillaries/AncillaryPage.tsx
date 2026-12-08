import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ancillariesApi, uploadsApi } from '@/api/endpoints'
import type { Ancillary, AncillaryCategory, AncillaryInput } from '@/api/types'
import { AlTimelineModal } from '@/components/AlTimelineModal'
import { exportCsv } from '@/utils/exportCsv'
import { resizeImage } from '@/utils/image'
import { specChips } from '@/utils/ancillary'
import { AddCategoryModal } from './AddCategoryModal'
import { ALL_SUBCAT, CURRENCY_SYMBOLS, HIDDEN_NAV_KINDS, SUBCAT_ICONS, isHalalCard } from './ancillaryMeta'
import { CategoriesModal } from './CategoriesModal'
import { PRODUCT_ENTITY, categoryHooks, productHooks } from './hooks'
import { ProductModal } from './ProductModal'
import { SeatPriceEditor } from './SeatPriceEditor'
import { SeatPricingOverview } from './SeatPricingOverview'
import './ancillaries.css'
import './ancillary-page.css'

type ToastItem = { id: number; msg: string; type: 'ok' | 'err' }

export function AncillaryPage() {
  const qc = useQueryClient()
  const [cat, setCat] = useState<number | 'all'>('all')
  const [sub, setSub] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'featured'>('all')
  const [list, setList] = useState(false)
  const [editing, setEditing] = useState<Ancillary | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Ancillary | null>(null)
  const [resetting, setResetting] = useState(false)
  const [showAddCat, setShowAddCat] = useState(false)
  const [showManage, setShowManage] = useState(false)
  const [showLogs, setShowLogs] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const fileInputs = useRef<Record<number, HTMLInputElement | null>>({})

  const productsQ = productHooks.useList({ pageSize: 1000 })
  const categoriesQ = categoryHooks.useList({ pageSize: 100 })
  const save = productHooks.useSave()
  const setProductStatus = productHooks.useSetStatus()
  const remove = productHooks.useRemove()

  const toast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3300)
  }

  const categories = categoriesQ.data?.items ?? []
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  // Products in the order they were created (the prototype lists them in insertion order).
  const products = useMemo(() => [...(productsQ.data?.items ?? [])].sort((a, b) => a.id - b.id), [productsQ.data])
  const navCats = categories.filter((c) => !HIDDEN_NAV_KINDS.includes(c.kind))
  const current: AncillaryCategory | undefined = cat === 'all' ? undefined : catById.get(cat)
  const isSeat = current?.kind === 'seat'
  const countOf = (id: number) => products.filter((p) => p.categoryId === id).length

  const items = useMemo(() => {
    let r = products
    if (cat !== 'all') r = r.filter((p) => p.categoryId === cat)
    if (sub) r = r.filter((p) => p.subcategory === sub)
    if (statusFilter === 'active') r = r.filter((p) => p.status === 'active' && !p.featured)
    if (statusFilter === 'featured') r = r.filter((p) => p.featured)
    const q = search.trim().toLowerCase()
    if (q) r = r.filter((p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q)))
    return r
  }, [products, cat, sub, statusFilter, search])

  const chooseCat = (c: number | 'all') => {
    setCat(c)
    setSub('')
  }

  const toggleStatus = (p: Ancillary) =>
    setProductStatus.mutate({ id: p.id, status: p.status === 'active' ? 'inactive' : 'active' }, { onError: (e) => toast(e.message, 'err') })

  const changeImage = async (p: Ancillary, file: File | undefined) => {
    if (!file) return
    try {
      const blob = await resizeImage(file)
      const r = await uploadsApi.upload(blob, file.name.replace(/\.\w+$/, '') + '.jpg')
      const { id: _id, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = p
      const input: AncillaryInput = { ...structuredClone(rest), imageUrl: r.url }
      save.mutate({ id: p.id, input }, { onSuccess: () => toast('Image updated'), onError: (e) => toast(e.message, 'err') })
    } catch (e) {
      toast(`Upload failed: ${(e as Error).message}`, 'err')
    }
  }

  const doExport = () =>
    exportCsv(
      'ancillaries.csv',
      [
        { header: 'Code', value: (p: Ancillary) => p.code },
        { header: 'Name', value: (p) => p.name },
        { header: 'Category', value: (p) => catById.get(p.categoryId)?.name ?? '' },
        { header: 'Subcategory', value: (p) => p.subcategory ?? '' },
        { header: 'Price', value: (p) => (p.price === null ? '' : p.price) },
        { header: 'Currency', value: (p) => p.currency },
        { header: 'Status', value: (p) => (p.status === 'active' ? 'Active' : 'Draft') },
        { header: 'Featured', value: (p) => (p.featured ? 'Yes' : 'No') },
        { header: 'Booking cut-off (h)', value: (p) => p.bookingCutoffHours ?? '' },
        { header: 'Details', value: (p) => specChips(catById.get(p.categoryId)?.kind ?? 'generic', p.attributes).map((c) => c.text).join('; ') },
        { header: 'Tags', value: (p) => p.tags.join('; ') },
      ],
      items,
    )

  const doReset = async () => {
    try {
      const r = await ancillariesApi.reset()
      qc.invalidateQueries({ queryKey: [PRODUCT_ENTITY] })
      qc.invalidateQueries({ queryKey: ['activity-logs', PRODUCT_ENTITY] })
      toast(`Data reset to defaults (${r.restored} restored, ${r.removed} removed${r.kept ? `, ${r.kept} kept: used by seat pricing` : ''})`)
    } catch (e) {
      toast((e as Error).message, 'err')
    } finally {
      setResetting(false)
    }
  }

  const eyebrow = current ? current.groupLabel || current.name : 'All Services'
  const title = current ? current.name : 'Ancillary Services'
  const subtitle = current ? current.description : 'Manage and configure all ancillary products for pricing'
  const subcats = current?.subcategories ?? []
  const allChip = (current && ALL_SUBCAT[current.kind]) || { label: 'All', icon: 'fa-border-all' }

  const card = (p: Ancillary, idx: number) => {
    const c = catById.get(p.categoryId)
    const kind = c?.kind ?? 'generic'
    const isActive = p.status === 'active'
    const badgeCls = p.featured ? 'badge-featured' : isActive ? 'badge-active' : 'badge-draft'
    const badgeTxt = p.featured ? 'Featured' : isActive ? 'Active' : 'Draft'
    const cal = kind === 'meal' ? p.attributes.calories : null
    return (
      <article className="p-card" key={p.id} style={{ animationDelay: `${idx * 0.04}s` }}>
        <div className="card-img-zone">
          {p.imageUrl ? <img src={p.imageUrl} alt={p.name} /> : <div className="card-no-img"><i className={`fa-solid ${c?.icon || 'fa-box'}`} /><span>No Image</span></div>}
          {isHalalCard(p, kind) && (
            <div className="halal-badge-overlay" title="Halal Certified">
              <div className="halal-icon-circle">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="10" stroke="#1a6b1a" strokeWidth="2" />
                  <path d="M12 4.5C12 4.5 7 7.5 7 12.5C7 15.5 9 18 12 18.5C15 18 17 15.5 17 12.5C17 7.5 12 4.5 12 4.5Z" fill="#1a6b1a" />
                  <path d="M14.5 8C15.5 9 16 10.2 16 11.5" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
                  <circle cx="16.5" cy="7.5" r="1.2" fill="#1a6b1a" />
                </svg>
              </div>
              <div className="halal-label"><span className="halal-text-main">Halal</span><span className="halal-text-sub">Certified</span></div>
            </div>
          )}
          <span className={`card-badge ${badgeCls}`}>{badgeTxt}</span>
          <button className="card-img-upload" type="button" onClick={(e) => { e.stopPropagation(); fileInputs.current[p.id]?.click() }}><i className="fa-solid fa-camera" /> Change Image</button>
          <input type="file" className="card-file-input" accept="image/*" ref={(el) => { fileInputs.current[p.id] = el }} onChange={(e) => { changeImage(p, e.target.files?.[0]); e.target.value = '' }} />
        </div>
        <div className="card-body">
          {list ? (
            <div className="list-info"><div className="card-title">{p.name}</div><div className="card-desc">{p.description || ''}</div></div>
          ) : (
            <>
              <div className="card-cat-row">
                <div className="card-cat-tag">{c?.name || ''}</div>
                {cal ? <span className="card-calorie"><i className="fa-solid fa-fire-flame-curved" style={{ fontSize: 9, marginRight: 2 }} />{cal} Cal</span> : null}
              </div>
              <div className="card-title">{p.name}</div>
              <div className="card-desc">{p.description || ''}</div>
            </>
          )}
          <div className="card-footer">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {p.price ? (
                <div className="card-price-badge">
                  <i className="fa-solid fa-tag" style={{ fontSize: 9, opacity: 0.7 }} />
                  <span>{(CURRENCY_SYMBOLS[p.currency] || '') + p.price.toFixed(2)}</span>
                  <span style={{ fontSize: 9, opacity: 0.75 }}>{p.currency}</span>
                </div>
              ) : (
                <div className="card-price-badge card-price-unset"><i className="fa-solid fa-tag" style={{ fontSize: 9, opacity: 0.7 }} /> Set Price</div>
              )}
              {p.bookingCutoffHours ? <div style={{ fontSize: 10, color: 'var(--amber)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}><i className="fa-solid fa-clock" style={{ fontSize: 9 }} />{p.bookingCutoffHours}h before dep.</div> : null}
            </div>
            <div className="card-actions">
              <button className="c-action" title={isActive ? 'Set Draft' : 'Set Active'} onClick={(e) => { e.stopPropagation(); toggleStatus(p) }}><i className={`fa-solid ${isActive ? 'fa-eye-slash' : 'fa-eye'}`} /></button>
              <button className="c-action" title="Edit" onClick={(e) => { e.stopPropagation(); setEditing(p) }}><i className="fa-solid fa-pen-to-square" /></button>
              <button className="c-action del" title="Delete" onClick={(e) => { e.stopPropagation(); setDeleting(p) }}><i className="fa-solid fa-trash" /></button>
            </div>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="anc-page">
      <div className="cat-nav-wrapper">
        <nav className="cat-nav" id="catNav">
          <button className={`cat-btn${cat === 'all' ? ' active' : ''}`} data-cat="all" onClick={() => chooseCat('all')}>
            <span className="cat-ic"><i className="fa-solid fa-grid-2" /></span>
            All Services
            <span className="cat-count" id="cc-all">{products.length}</span>
          </button>
          {navCats.map((c) => (
            <button key={c.id} className={`cat-btn${cat === c.id ? ' active' : ''}`} data-cat={c.code} onClick={() => chooseCat(c.id)}>
              <span className="cat-ic"><i className={`fa-solid ${c.icon}`} /></span>
              {c.name}
              <span className="cat-count" id={`cc-${c.code}`}>{countOf(c.id)}</span>
            </button>
          ))}
        </nav>
        <button className="add-cat-btn" id="addCategoryBtn" onClick={() => setShowAddCat(true)}><i className="fa-solid fa-plus" /> Add Category</button>
      </div>

      <main className="main">
        {!isSeat && (
          <div id="mainContentArea">
            <div className="page-header">
              <div className="page-header-left">
                <div className="page-eyebrow" id="pgEyebrow">{eyebrow}</div>
                <div className="page-title" id="pgTitle">{title}</div>
                <div className="page-title-underline" />
                <div className="page-subtitle" id="pgSub">{subtitle}</div>
              </div>
              <div className="page-controls">
                <div className="search-field">
                  <i className="fa-solid fa-magnifying-glass" />
                  <input type="text" id="searchInput" placeholder="Search ancillaries…" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <select className="f-select" id="statusFilter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} style={{ height: 38, width: 140, fontSize: 13, padding: '0 12px', borderRadius: 'var(--radius-sm)', border: '1.5px solid var(--border)', background: 'var(--white)', color: 'var(--navy)', cursor: 'pointer' }}>
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="featured">Featured</option>
                </select>
                <div className="view-toggle">
                  <button className={`view-btn${!list ? ' active' : ''}`} id="vGrid" title="Grid" onClick={() => setList(false)}><i className="fa-solid fa-grid-2" /></button>
                  <button className={`view-btn${list ? ' active' : ''}`} id="vList" title="List" onClick={() => setList(true)}><i className="fa-solid fa-list" /></button>
                </div>
                <div className="cat-nav-actions">
                  <button className="tb-btn" onClick={() => toast('Import is not available yet', 'err')}><i className="fa-solid fa-arrow-up-from-bracket" /> Import</button>
                  <button className="tb-btn" onClick={doExport}><i className="fa-solid fa-arrow-down-to-bracket" /> Export</button>
                  <button className="tb-btn" id="resetDataBtn" title="Reset to default data" onClick={() => setResetting(true)}><i className="fa-solid fa-rotate-left" /> Reset</button>
                  <button className="tb-btn" title="Manage categories" onClick={() => setShowManage(true)}><i className="fa-solid fa-layer-group" /> Categories</button>
                  <button className="tb-btn" title="Activity logs" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Logs</button>
                  <button className="tb-btn tb-btn-primary" id="openAddBtn" onClick={() => setEditing('new')}><i className="fa-solid fa-plus" /> Add Ancillary</button>
                </div>
              </div>
            </div>

            {subcats.length > 0 && (
              <div className="subcat-row" id="subcatRow" style={{ display: 'flex' }}>
                <button className={`subcat-chip${sub === '' ? ' active' : ''}`} onClick={() => setSub('')}><i className={`fa-solid ${allChip.icon}`} />{allChip.label}</button>
                {subcats.map((s) => (
                  <button key={s.code} className={`subcat-chip${sub === s.code ? ' active' : ''}`} onClick={() => setSub(s.code)}><i className={`fa-solid ${SUBCAT_ICONS[s.code] || 'fa-tag'}`} />{s.label}</button>
                ))}
              </div>
            )}

            <div className={`product-grid${list ? ' list-mode' : ''}`} id="productGrid">
              {items.length === 0 ? (
                <div className="empty-state">
                  <i className="fa-regular fa-folder-open" />
                  <h3>{productsQ.error ? 'Could not load ancillaries' : 'No ancillaries found'}</h3>
                  <p>{productsQ.error ? productsQ.error.message : 'Adjust your search or add a new ancillary product to get started.'}</p>
                </div>
              ) : items.map(card)}
            </div>
          </div>
        )}

        {isSeat && (
          <>
            <SeatPriceEditor />
            <SeatPricingOverview />
          </>
        )}
      </main>

      {editing && <ProductModal product={editing === 'new' ? undefined : editing} categories={categories.filter((c) => !HIDDEN_NAV_KINDS.includes(c.kind) || (editing !== 'new' && editing.categoryId === c.id))} initialCategoryId={current && !isSeat ? current.id : undefined} toast={toast} onClose={() => setEditing(null)} />}
      {showAddCat && <AddCategoryModal existing={categories} toast={toast} onClose={() => setShowAddCat(false)} />}

      {deleting && (
        <div className="modal-overlay show" onMouseDown={(e) => e.target === e.currentTarget && setDeleting(null)}>
          <div className="modal confirm-box">
            <div className="modal-head"><div><div className="modal-eyebrow">Ancillary Management</div><div className="modal-title">Delete Ancillary</div></div></div>
            <div className="modal-body"><p>Delete &quot;{deleting.name}&quot;?</p></div>
            <div className="modal-foot">
              <button className="m-btn" onClick={() => setDeleting(null)}>Cancel</button>
              <button
                className="m-btn m-btn-save"
                style={{ background: 'var(--red)', borderColor: 'var(--red)' }}
                disabled={remove.isPending}
                onClick={() => remove.mutate(deleting.id, { onSuccess: () => { toast('Ancillary removed', 'err'); setDeleting(null) }, onError: (e) => { toast(e.message, 'err'); setDeleting(null) } })}
              >
                <i className="fa-solid fa-trash" /> Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {resetting && (
        <div className="modal-overlay show" onMouseDown={(e) => e.target === e.currentTarget && setResetting(false)}>
          <div className="modal confirm-box">
            <div className="modal-head"><div><div className="modal-eyebrow">Ancillary Management</div><div className="modal-title">Reset to default data</div></div></div>
            <div className="modal-body"><p>Reset all data to factory defaults? This will remove all your saved changes.</p></div>
            <div className="modal-foot">
              <button className="m-btn" onClick={() => setResetting(false)}>Cancel</button>
              <button className="m-btn m-btn-save" onClick={doReset}><i className="fa-solid fa-rotate-left" /> Reset</button>
            </div>
          </div>
        </div>
      )}

      <CategoriesModal show={showManage} onHide={() => setShowManage(false)} categories={categories} counts={useCountsFrom(products, categories)} />
      <AlTimelineModal show={showLogs} onHide={() => setShowLogs(false)} subtitle="Track all ancillary changes" entityType={PRODUCT_ENTITY} csvName="ancillary_activity_log" />

      <div id="toastRoot">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.type}`}><i className={`fa-solid ${t.type === 'ok' ? 'fa-circle-check' : 'fa-circle-xmark'}`} />{t.msg}</div>)}
      </div>
    </div>
  )
}

/** Per-category counts for the category manager. */
function useCountsFrom(products: Ancillary[], categories: AncillaryCategory[]) {
  return useMemo(
    () =>
      categories.map((c) => {
        const mine = products.filter((p) => p.categoryId === c.id)
        return { categoryId: c.id, total: mine.length, active: mine.filter((p) => p.status === 'active').length, draft: mine.filter((p) => p.status !== 'active').length, featured: mine.filter((p) => p.featured).length }
      }),
    [products, categories],
  )
}
