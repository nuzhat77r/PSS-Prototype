import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { useAncillaryCatalogue, useReference } from '@/api/inventory'
import { designHref } from '@/design/shell'
import { ancillaryPrices, useCurrencies, usePaxTypes, type AncillaryPrice, type AncillaryPriceIn } from './api'
import { AncillaryModal } from './AncillaryModal'
import { CAT_META, CAT_TABS, CURRENCY_SYMBOLS, FOOD_SUBCATS, GIFT_SUBCATS } from './meta'
import { buildItems, cityPairOptions, type Item } from './model'
import { SeatSelection } from './SeatSelection'

interface Toast {
  id: number
  msg: string
  type: 'ok' | 'err'
}
interface Notice {
  id: number
  msg: string
  type: 'success' | 'info' | 'error'
}
const NOTICE = {
  success: ['#dcfce7', '#86efac', '#22543d', 'mdi-check-circle'],
  info: ['#dbeafe', '#93c5fd', '#1e3a8a', 'mdi-information'],
  error: ['#fee2e2', '#fca5a5', '#742a2a', 'mdi-alert-circle'],
} as const

const IMPORT_KEYS: (keyof AncillaryPriceIn)[] = [
  'code', 'kind', 'name', 'currency', 'pricingUnit', 'taxHandling', 'taxPercent', 'basePrices', 'routePrices', 'channels', 'fareClasses', 'maxQtyPerBooking', 'exchangeable',
  'refundable', 'emdSubcode', 'emdType', 'notes', 'featured', 'passengerType', 'cityPairs', 'tierDiscount', 'status', 'effectiveFrom', 'effectiveTo',
]
const toInput = (p: Partial<AncillaryPrice>) => Object.fromEntries(IMPORT_KEYS.filter((k) => k in p).map((k) => [k, p[k]])) as AncillaryPriceIn

/** Ancillaries.html: the Inventory ancillary catalogue with Pricing's prices, plus the Seat Selection seat-map price editor. */
export function AncillariesScreen() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { data: catalogue, isLoading: catLoading, error: catError } = useAncillaryCatalogue()
  const { data: ref } = useReference()
  const { data: prices } = ancillaryPrices.useAll()
  const { data: paxTypes } = usePaxTypes()
  const { data: currencies } = useCurrencies()
  const setStatus = ancillaryPrices.useSetStatus()
  const remove = ancillaryPrices.useRemove()

  const [activeCat, setActiveCat] = useState<string>('all')
  const [foodSub, setFoodSub] = useState('ALL')
  const [giftSub, setGiftSub] = useState('ALL')
  const [listView, setListView] = useState(false)
  const [searchQ, setSearchQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modal, setModal] = useState<{ item: Item | null; adding: boolean } | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [notices, setNotices] = useState<Notice[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const seq = useRef(0)

  const toast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    const id = ++seq.current
    setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3300)
  }
  const notify = (msg: string, type: Notice['type']) => {
    const id = ++seq.current
    setNotices((t) => [...t, { id, msg, type }])
    setTimeout(() => setNotices((t) => t.filter((x) => x.id !== id)), 3800)
  }

  const items = useMemo(() => buildItems(catalogue?.categories ?? [], catalogue?.items ?? [], prices?.items ?? []), [catalogue, prices])
  const cityPairs = useMemo(() => cityPairOptions(ref?.cityPairs ?? [], ref?.airports ?? []), [ref])
  const pickList = useMemo(() => items.filter((i) => i.inv).map((i) => ({ inv: i.inv!, cat: i.cat, catLabel: i.catLabel })), [items])

  // CreateNewAncillary.html's "Edit Ancillary" opens the edit modal here (?editId=<price id>).
  const editId = params.get('editId')
  if (editId && items.length && !modal) {
    const it = items.find((i) => i.priceRow?.id === Number(editId))
    setParams({}, { replace: true })
    if (it) setModal({ item: it, adding: false })
  }

  const count = (c: string) => items.filter((d) => d.cat === c).length
  const filtered = items.filter((d) => {
    if (activeCat !== 'all' && d.cat !== activeCat) return false
    if (activeCat === 'food' && foodSub !== 'ALL' && d.foodSub !== foodSub) return false
    if (activeCat === 'gift' && giftSub !== 'ALL' && d.giftSub !== giftSub) return false
    if (statusFilter === 'active' && !(d.status === 'active' && !d.featured)) return false
    if (statusFilter === 'featured' && !d.featured) return false
    if (searchQ) {
      const q = searchQ.toLowerCase()
      return d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q) || d.desc.toLowerCase().includes(q) || d.tags.some((t) => t.toLowerCase().includes(q))
    }
    return true
  })
  const meta = CAT_META[activeCat]
  const isSeat = activeCat === 'seat'

  async function toggleStatus(item: Item) {
    if (!item.priceRow) return toast(`"${item.name}" has no price yet: use Edit to price it`, 'err')
    try {
      await setStatus.mutateAsync({ id: item.priceRow.id, status: item.status === 'active' ? 'INACTIVE' : 'ACTIVE' })
    } catch (e) {
      toast((e as Error).message, 'err')
    }
  }

  async function del(item: Item) {
    if (!item.priceRow) return toast(`"${item.name}" has no price to remove (the product itself is managed in Inventory)`, 'err')
    if (!confirm(`Delete "${item.name}"?`)) return
    try {
      await remove.mutateAsync(item.priceRow.id)
      toast('Ancillary removed', 'err')
    } catch (e) {
      toast((e as Error).message, 'err')
    }
  }

  function exportPrices() {
    const rows = (prices?.items ?? []).map((p) => toInput(p))
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'ancillary-prices.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function importPrices(file: File) {
    let rows: Partial<AncillaryPrice>[]
    try {
      rows = JSON.parse(await file.text())
      if (!Array.isArray(rows)) throw new Error('not a list')
    } catch {
      return toast('Import file must be a JSON list of ancillary prices (as exported)', 'err')
    }
    let ok = 0
    const failed: string[] = []
    for (const r of rows) {
      const existing = (prices?.items ?? []).find((p) => p.code === r.code && p.kind === (r.kind ?? 'ANCILLARY'))
      try {
        if (existing) await ancillaryPrices.client.update(existing.id, { ...toInput(existing), ...toInput(r) })
        else await ancillaryPrices.client.create(toInput(r))
        ok++
      } catch (e) {
        failed.push(`${r.code}: ${e instanceof ApiError ? (Object.values(e.body?.errors ?? {})[0] ?? e.message) : (e as Error).message}`)
      }
    }
    qc.invalidateQueries({ queryKey: [ancillaryPrices.key] })
    toast(failed.length ? `${ok} imported, ${failed.length} failed (${failed[0]})` : `${ok} ancillary prices imported`, failed.length ? 'err' : 'ok')
  }

  function reset() {
    if (!confirm('Reset all data to factory defaults? This will remove all your saved changes.')) return
    setActiveCat('all')
    setFoodSub('ALL')
    setGiftSub('ALL')
    setSearchQ('')
    setStatusFilter('all')
    setListView(false)
    qc.invalidateQueries({ queryKey: ['inventory'] })
    qc.invalidateQueries({ queryKey: [ancillaryPrices.key] })
    qc.invalidateQueries({ queryKey: ['/seat-map-prices'] })
  }

  return (
    <>
      {/* CATEGORY NAV */}
      <div className="cat-nav-wrapper">
        <nav className="cat-nav" id="catNav">
          {CAT_TABS.map((t) => (
            <button
              key={t.cat}
              className={`cat-btn${activeCat === t.cat ? ' active' : ''}`}
              data-cat={t.cat}
              onClick={() => {
                setActiveCat(t.cat)
                setFoodSub('ALL')
                setGiftSub('ALL')
              }}
            >
              <span className="cat-ic">
                <i className={`fa-solid ${t.icon}`} />
              </span>
              {t.label}
              <span className="cat-count" id={`cc-${t.cat}`}>
                {t.cat === 'all' ? items.length : count(t.cat)}
              </span>
            </button>
          ))}
        </nav>
        <div className="cat-nav-actions">
          <button className="tb-btn" title="Import ancillary prices (JSON)" onClick={() => fileRef.current?.click()}>
            <i className="fa-solid fa-arrow-up-from-bracket" /> Import
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void importPrices(f)
            }}
          />
          <button className="tb-btn" title="Export ancillary prices (JSON)" onClick={exportPrices}>
            <i className="fa-solid fa-arrow-down-to-bracket" /> Export
          </button>
          <button className="tb-btn" id="resetDataBtn" title="Reset to default data" onClick={reset}>
            <i className="fa-solid fa-rotate-left" /> Reset
          </button>
          <button className="tb-btn tb-btn-primary" id="openAddBtn" onClick={() => setModal({ item: null, adding: true })}>
            <i className="fa-solid fa-plus" /> Add Ancillary
          </button>
        </div>
      </div>

      <main className="main">
        {!isSeat ? (
          <div id="mainContentArea">
            <div className="page-header">
              <div className="page-header-left">
                <div className="page-eyebrow" id="pgEyebrow">
                  {meta ? meta.eyebrow : 'All Services'}
                </div>
                <div className="page-title" id="pgTitle">
                  {meta ? meta.label : 'Ancillary Services'}
                </div>
                <div className="page-title-underline" />
                <div className="page-subtitle" id="pgSub">
                  {meta ? meta.sub : 'Manage and configure all ancillary products for pricing'}
                </div>
              </div>
              <div className="page-controls">
                <div className="search-field">
                  <i className="fa-solid fa-magnifying-glass" />
                  <input type="text" id="searchInput" placeholder="Search ancillaries…" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
                </div>
                <select
                  className="f-select"
                  id="statusFilter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ height: 38, width: 140, fontSize: 13, padding: '0 12px', borderRadius: 'var(--radius-sm)', border: '1.5px solid var(--border)', background: 'var(--white)', color: 'var(--navy)', cursor: 'pointer' }}
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="featured">Featured</option>
                </select>
                <div className="view-toggle">
                  <button className={`view-btn${!listView ? ' active' : ''}`} id="vGrid" title="Grid" onClick={() => setListView(false)}>
                    <i className="fa-solid fa-grid-2" />
                  </button>
                  <button className={`view-btn${listView ? ' active' : ''}`} id="vList" title="List" onClick={() => setListView(true)}>
                    <i className="fa-solid fa-list" />
                  </button>
                </div>
              </div>
            </div>

            {(activeCat === 'food' || activeCat === 'gift') && (
              <div className="subcat-row" id="subcatRow" style={{ display: 'flex' }}>
                {(activeCat === 'food' ? FOOD_SUBCATS : GIFT_SUBCATS).map((s) => {
                  const cur = activeCat === 'food' ? foodSub : giftSub
                  return (
                    <button key={s.code} className={`subcat-chip ${cur === s.code ? 'active' : ''}`} onClick={() => (activeCat === 'food' ? setFoodSub(s.code) : setGiftSub(s.code))}>
                      <i className={`fa-solid ${s.icon}`} />
                      {s.label}
                    </button>
                  )
                })}
              </div>
            )}

            <div className={`product-grid${listView ? ' list-mode' : ''}`} id="productGrid">
              {catLoading ? (
                <div className="empty-state">
                  <i className="fa-solid fa-spinner fa-spin" />
                  <h3>Loading ancillaries…</h3>
                  <p>Reading the catalogue from Inventory.</p>
                </div>
              ) : !filtered.length ? (
                <div className="empty-state">
                  <i className="fa-regular fa-folder-open" />
                  <h3>No ancillaries found</h3>
                  <p>{catError ? `Inventory did not answer (${(catError as Error).message}).` : 'Adjust your search or add a new ancillary product to get started.'}</p>
                </div>
              ) : (
                filtered.map((item, idx) => <Card key={item.key} item={item} idx={idx} listView={listView} onEdit={() => setModal({ item, adding: false })} onToggle={() => toggleStatus(item)} onDelete={() => del(item)} onView={() => item.priceRow && navigate(designHref('CreateNewAncillary', { id: item.priceRow.id }))} />)
              )}
            </div>
          </div>
        ) : (
          <div id="seatMapArea" style={{ display: 'block' }}>
            <SeatSelection cityPairs={cityPairs} paxTypes={paxTypes ?? []} currencies={currencies ?? []} notify={notify} />
          </div>
        )}
      </main>

      {modal && (
        <AncillaryModal
          item={modal.item}
          adding={modal.adding}
          catalogue={pickList}
          cityPairs={cityPairs}
          paxTypes={paxTypes ?? []}
          currencies={currencies ?? []}
          onClose={() => setModal(null)}
          toast={toast}
        />
      )}

      <div id="toastRoot">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <i className={`fa-solid ${t.type === 'ok' ? 'fa-circle-check' : 'fa-circle-xmark'}`} />
            {t.msg}
          </div>
        ))}
      </div>
      {notices.map((n, i) => {
        const m = NOTICE[n.type]
        return (
          <div
            key={n.id}
            style={{
              position: 'fixed', top: 75 + i * 52, right: 20, background: m[0], border: `1px solid ${m[1]}`, color: m[2], padding: '12px 20px', borderRadius: 6, fontSize: 12, fontWeight: 600,
              zIndex: 9999, boxShadow: '0 4px 14px rgba(0,0,0,0.12)', animation: 'dz-Ancillaries-seat_slideIn 0.3s ease', display: 'flex', alignItems: 'center', gap: 8,
            }}
          >
            <span className={`mdi ${m[3]}`} />
            {n.msg}
          </div>
        )
      })}
    </>
  )
}

function Card({ item, idx, listView, onEdit, onToggle, onDelete, onView }: { item: Item; idx: number; listView: boolean; onEdit: () => void; onToggle: () => void; onDelete: () => void; onView: () => void }) {
  const m = CAT_META[item.cat]
  const isActive = item.status === 'active'
  const badgeCls = item.featured ? 'badge-featured' : isActive ? 'badge-active' : 'badge-draft'
  const badgeTxt = item.featured ? 'Featured' : isActive ? 'Active' : 'Draft'
  const title = (
    <div className="card-title" style={item.priceRow ? { cursor: 'pointer' } : undefined} title={item.priceRow ? 'View ancillary' : undefined} onClick={onView}>
      {item.name}
    </div>
  )
  return (
    <article className="p-card" style={{ animationDelay: `${idx * 0.04}s` }}>
      <div className="card-img-zone">
        {item.image ? (
          <img src={item.image} alt={item.name} />
        ) : (
          <div className="card-no-img">
            <i className={`fa-solid ${m?.icon || item.category?.icon || 'fa-box'}`} />
            <span>No Image</span>
          </div>
        )}
        <span className={`card-badge ${badgeCls}`}>{badgeTxt}</span>
        <button className="card-img-upload" type="button" disabled title="Images are managed in Inventory" style={{ cursor: 'not-allowed' }}>
          <i className="fa-solid fa-camera" /> Change Image
        </button>
      </div>
      <div className="card-body">
        {listView ? (
          <div className="list-info">
            {title}
            <div className="card-desc">{item.desc}</div>
          </div>
        ) : (
          <>
            <div className="card-cat-row">
              <div className="card-cat-tag">{m?.label || item.catLabel}</div>
              {item.cat === 'food' && item.calories && (
                <span className="card-calorie">
                  <i className="fa-solid fa-fire-flame-curved" style={{ fontSize: 9, marginRight: 2 }} />
                  {item.calories} Cal
                </span>
              )}
            </div>
            {title}
            <div className="card-desc">{item.desc}</div>
          </>
        )}
        <div className="card-footer">
          <div className="card-code" style={{ fontWeight: 600, color: '#1a5276' }}>
            {item.price !== null && item.currency ? (CURRENCY_SYMBOLS[item.currency] || '$') + item.price.toFixed(2) : <span style={{ color: 'var(--navy-muted)' }}>—</span>}
          </div>
          <div className="card-actions">
            <button className="c-action" title={isActive ? 'Set Draft' : 'Set Active'} onClick={(e) => (e.stopPropagation(), onToggle())}>
              <i className={`fa-solid ${isActive ? 'fa-eye-slash' : 'fa-eye'}`} />
            </button>
            <button className="c-action" title="Edit" onClick={(e) => (e.stopPropagation(), onEdit())}>
              <i className="fa-solid fa-pen-to-square" />
            </button>
            <button className="c-action del" title="Delete" onClick={(e) => (e.stopPropagation(), onDelete())}>
              <i className="fa-solid fa-trash" />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
