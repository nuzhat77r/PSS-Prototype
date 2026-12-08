import { useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { ancillariesApi } from '@/api/endpoints'
import type { ActiveStatus, Ancillary, AncillaryCategory, AncillaryFilters } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { formatPrice, isHalal, specChips } from '@/utils/ancillary'
import { exportCsv } from '@/utils/exportCsv'
import { CategoriesModal } from './CategoriesModal'
import { CATEGORY_ENTITY, PRODUCT_ENTITY, categoryHooks, productHooks, useAncillaryCounts } from './hooks'
import { ProductModal } from './ProductModal'
import { SeatPricingOverview } from './SeatPricingOverview'
import './ancillaries.css'

type View = 'grid' | 'list'
const VIEW_KEY = 'ancillary-view'
const readView = (): View => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
}

export function AncillaryPage() {
  const [categoryId, setCategoryId] = useState<number | ''>('')
  const [subcategory, setSubcategory] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ActiveStatus | ''>('')
  const [featuredOnly, setFeaturedOnly] = useState(false)
  const [sort, setSort] = useState<NonNullable<AncillaryFilters['sort']> | ''>('')
  const [page, setPage] = useState(1)
  const [view, setView] = useState<View>(readView)
  const [editing, setEditing] = useState<Ancillary | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Ancillary | null>(null)
  const [history, setHistory] = useState<Ancillary | null>(null)
  const [showCategories, setShowCategories] = useState(false)
  const [showLogs, setShowLogs] = useState<string | null>(null)
  const toast = useToast()

  const pageSize = view === 'grid' ? 24 : 20
  const q = useDebouncedValue(search, 250)
  const filters: AncillaryFilters = { categoryId, subcategory, status, featured: featuredOnly || '', search: q, sort: sort || undefined, page, pageSize }
  const { data, isFetching, error } = productHooks.useList(filters)
  const categoriesQ = categoryHooks.useList({ pageSize: 100 })
  const counts = useAncillaryCounts().data ?? []
  const setProductStatus = productHooks.useSetStatus()
  const remove = productHooks.useRemove()

  const categories = categoriesQ.data?.items ?? []
  const catById = new Map(categories.map((c) => [c.id, c]))
  const current = categoryId ? catById.get(categoryId) : undefined
  const totalAll = counts.reduce((n, c) => n + c.total, 0)
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / pageSize))

  const reset = (fn: () => void) => {
    fn()
    setPage(1)
  }
  const chooseView = (v: View) => {
    setView(v)
    setPage(1)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* preference only */
    }
  }
  const toggleStatus = (p: Ancillary) =>
    setProductStatus.mutate(
      { id: p.id, status: p.status === 'active' ? 'inactive' : 'active' },
      { onSuccess: (x) => toast.success(`${x.name} is now ${x.status === 'active' ? 'active' : 'a draft'}`), onError: (e) => toast.error(e.message) },
    )

  const handleExport = async () => {
    try {
      const all = await ancillariesApi.list({ ...filters, page: 1, pageSize: 1000 })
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
          { header: 'Routes', value: (p) => (p.applicability.cityPairIds.length ? p.applicability.cityPairIds.length : 'All') },
          { header: 'Passenger type', value: (p) => p.applicability.passengerType || 'All' },
          { header: 'Tags', value: (p) => p.tags.join('; ') },
        ],
        all.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const actions = (p: Ancillary) => (
    <div className="action-cell">
      <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing(p)}><i className="fa-solid fa-pencil" /></button>
      <Dropdown align="end">
        <Dropdown.Toggle as="button" className="action-btn no-caret" aria-label={`More actions for ${p.name}`}><i className="fa-solid fa-ellipsis-vertical" /></Dropdown.Toggle>
        <Dropdown.Menu className="small">
          <Dropdown.Item onClick={() => toggleStatus(p)}><i className={`fa-solid ${p.status === 'active' ? 'fa-file-pen' : 'fa-circle-check'} me-2`} />{p.status === 'active' ? 'Move to draft' : 'Activate'}</Dropdown.Item>
          <Dropdown.Item onClick={() => setHistory(p)}><i className="fa-solid fa-clock-rotate-left me-2" />History</Dropdown.Item>
          <Dropdown.Divider />
          <Dropdown.Item className="text-danger" onClick={() => setDeleting(p)}><i className="fa-solid fa-trash me-2" />Delete</Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown>
    </div>
  )

  const columns: Column<Ancillary>[] = [
    {
      key: 'name',
      header: 'Product',
      render: (p) => (
        <div className="d-flex align-items-center gap-2">
          <Thumb p={p} category={catById.get(p.categoryId)} small />
          <div>
            <strong>{p.name}</strong> <Badges p={p} />
            <div className="small text-muted">{p.code} · {catById.get(p.categoryId)?.name}{p.subcategory ? ` · ${p.subcategory}` : ''}</div>
          </div>
        </div>
      ),
    },
    { key: 'details', header: 'Details', render: (p) => <span className="small">{specChips(catById.get(p.categoryId)?.kind ?? 'generic', p.attributes).map((c) => c.text).join(' · ') || '—'}</span> },
    { key: 'price', header: 'Price', align: 'right', render: (p) => <strong className={p.price === null ? 'text-muted' : ''}>{formatPrice(p.price, p.currency)}</strong> },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (p) => (
        <button type="button" className={`flag-toggle ${p.status === 'active' ? 'on' : 'off'}`} onClick={() => toggleStatus(p)} disabled={setProductStatus.isPending}>
          <i className={`fa-solid ${p.status === 'active' ? 'fa-circle-check' : 'fa-file-pen'}`} /> {p.status === 'active' ? 'Active' : 'Draft'}
        </button>
      ),
    },
    { key: 'actions', header: 'Actions', align: 'center', width: '90px', render: actions },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-cube"
        title="Ancillary Management"
        subtitle="Paid extras sold with a ticket: baggage, meals, retail, priority services and more."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing('new')} disabled={!categories.length}><i className="fa-solid fa-plus" /> Add Ancillary</button>
            <button className="btn-app btn-app-info" onClick={() => setShowCategories(true)}><i className="fa-solid fa-layer-group" /> Categories</button>
            <Dropdown>
              <Dropdown.Toggle as="button" className="btn-app btn-app-info"><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</Dropdown.Toggle>
              <Dropdown.Menu className="small">
                <Dropdown.Item onClick={() => setShowLogs(PRODUCT_ENTITY)}>Products</Dropdown.Item>
                <Dropdown.Item onClick={() => setShowLogs(CATEGORY_ENTITY)}>Categories</Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <nav className="anc-cat-nav" aria-label="Categories">
        <button type="button" className={`anc-cat${categoryId === '' ? ' active' : ''}`} aria-pressed={categoryId === ''} onClick={() => reset(() => { setCategoryId(''); setSubcategory('') })}>
          <i className="fa-solid fa-border-all" /> All <span className="anc-count">{totalAll}</span>
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`anc-cat${categoryId === c.id ? ' active' : ''}${c.status === 'active' ? '' : ' inactive'}`}
            aria-pressed={categoryId === c.id}
            title={c.status === 'active' ? c.description : `${c.name} is inactive`}
            onClick={() => reset(() => { setCategoryId(c.id); setSubcategory('') })}
          >
            <i className={`fa-solid ${c.icon}`} /> {c.name} <span className="anc-count">{counts.find((x) => x.categoryId === c.id)?.total ?? 0}</span>
          </button>
        ))}
      </nav>

      <section className="panel panel-body search-panel">
        <div className="anc-toolbar">
          <div className="filter-group flex-grow-1">
            <label htmlFor="anc-search">Search</label>
            <input id="anc-search" className="input-app" placeholder="Name, code, tag or description" value={search} onChange={(e) => reset(() => setSearch(e.target.value))} />
          </div>
          <div className="filter-group">
            <label htmlFor="anc-status">Status</label>
            <select id="anc-status" className="input-app" value={status} onChange={(e) => reset(() => setStatus(e.target.value as ActiveStatus | ''))}>
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="inactive">Draft</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="anc-sort">Sort</label>
            <select id="anc-sort" className="input-app" value={sort} onChange={(e) => reset(() => setSort(e.target.value as typeof sort))}>
              <option value="">Featured first</option>
              <option value="name">Name</option>
              <option value="price">Price (low → high)</option>
              <option value="updated">Recently updated</option>
            </select>
          </div>
          <label className="anc-check"><input type="checkbox" checked={featuredOnly} onChange={(e) => reset(() => setFeaturedOnly(e.target.checked))} /> Featured only</label>
          <div className="anc-view" role="group" aria-label="View">
            <button type="button" className={view === 'grid' ? 'on' : ''} aria-pressed={view === 'grid'} title="Grid" onClick={() => chooseView('grid')}><i className="fa-solid fa-grip" /></button>
            <button type="button" className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} title="List" onClick={() => chooseView('list')}><i className="fa-solid fa-list" /></button>
          </div>
        </div>
        {current && current.subcategories.length > 0 && (
          <div className="anc-subcats" role="group" aria-label={`${current.name} subcategories`}>
            <button type="button" className={subcategory === '' ? 'on' : ''} onClick={() => reset(() => setSubcategory(''))}>All</button>
            {current.subcategories.map((s) => (
              <button key={s.code} type="button" className={subcategory === s.code ? 'on' : ''} onClick={() => reset(() => setSubcategory(s.code))}>{s.label}</button>
            ))}
          </div>
        )}
      </section>

      {current?.kind === 'seat' && <SeatPricingOverview />}

      {view === 'list' ? (
        <DataTable columns={columns} rows={data?.items} rowKey={(p) => p.id} loading={isFetching} error={error} emptyMessage="No products match the filters" footer={<Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onPageChange={setPage} />} />
      ) : (
        <>
          {error && <div className="alert alert-danger">{error.message}</div>}
          {data && data.items.length === 0 && <div className="panel panel-body text-center text-muted">No products match the filters</div>}
          <div className={`anc-grid${isFetching ? ' loading' : ''}`}>
            {data?.items.map((p) => {
              const cat = catById.get(p.categoryId)
              return (
                <article key={p.id} className={`anc-card${p.status === 'active' ? '' : ' draft'}`}>
                  <div className="anc-card-img">
                    <Thumb p={p} category={cat} />
                    <div className="anc-card-badges"><Badges p={p} /></div>
                  </div>
                  <div className="anc-card-body">
                    <div className="anc-card-meta">{cat?.name}{p.subcategory ? ` · ${cat?.subcategories.find((s) => s.code === p.subcategory)?.label ?? p.subcategory}` : ''}</div>
                    <h3 className="anc-card-title">{p.name}</h3>
                    <div className="anc-card-code">{p.code}</div>
                    <div className="anc-specs">
                      {specChips(cat?.kind ?? 'generic', p.attributes).slice(0, 3).map((c) => <span key={c.text}><i className={`fa-solid ${c.icon}`} /> {c.text}</span>)}
                    </div>
                  </div>
                  <footer className="anc-card-foot">
                    <strong className={p.price === null ? 'text-muted' : ''}>{formatPrice(p.price, p.currency)}</strong>
                    <button type="button" className={`flag-toggle ${p.status === 'active' ? 'on' : 'off'}`} onClick={() => toggleStatus(p)} disabled={setProductStatus.isPending}>
                      <i className={`fa-solid ${p.status === 'active' ? 'fa-circle-check' : 'fa-file-pen'}`} /> {p.status === 'active' ? 'Active' : 'Draft'}
                    </button>
                    {actions(p)}
                  </footer>
                </article>
              )
            })}
          </div>
          {data && data.total > 0 && <div className="panel mt-3"><Pagination page={page} pageSize={pageSize} total={data.total} onPageChange={setPage} /></div>}
        </>
      )}

      {editing && categories.length > 0 && <ProductModal product={editing === 'new' ? undefined : editing} categoryId={categoryId || undefined} categories={categories} onClose={() => setEditing(null)} />}
      <CategoriesModal show={showCategories} onHide={() => setShowCategories(false)} categories={categories} counts={counts} />
      <ConfirmModal
        show={deleting !== null}
        title="Delete Ancillary"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => { toast.success(`${deleting.name} deleted`); setDeleting(null) }, onError: (e) => toast.error(e.message) })}
      >
        <p className="mb-0">Delete <strong>{deleting?.name}</strong> ({deleting?.code})? To take it off sale but keep it, move it to draft instead.</p>
      </ConfirmModal>
      <ActivityLogModal show={showLogs !== null} onHide={() => setShowLogs(null)} title={showLogs === CATEGORY_ENTITY ? 'Ancillary Categories' : 'Ancillaries'} entityType={showLogs ?? PRODUCT_ENTITY} />
      <ActivityLogModal show={history !== null} onHide={() => setHistory(null)} title={`History ${history?.name ?? ''}`} entityType={PRODUCT_ENTITY} entityId={history?.id} />
    </>
  )
}

function Thumb({ p, category, small }: { p: Ancillary; category?: AncillaryCategory; small?: boolean }) {
  const [broken, setBroken] = useState(false)
  const cls = small ? 'anc-thumb sm' : 'anc-thumb'
  if (!p.imageUrl || broken) return <div className={`${cls} placeholder-img`}><i className={`fa-solid ${category?.icon ?? 'fa-cube'}`} /></div>
  return <img className={cls} src={p.imageUrl} alt="" loading="lazy" onError={() => setBroken(true)} />
}

function Badges({ p }: { p: Ancillary }) {
  return (
    <>
      {p.status !== 'active' && <span className="anc-badge draft">Draft</span>}
      {p.featured && <span className="anc-badge featured"><i className="fa-solid fa-star" /> Featured</span>}
      {isHalal(p) && <span className="anc-badge halal">Halal</span>}
    </>
  )
}
