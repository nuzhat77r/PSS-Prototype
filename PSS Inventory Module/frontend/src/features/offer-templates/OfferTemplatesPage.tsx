import { useMemo, useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { cityPairsApi, referenceApi } from '@/api/endpoints'
import type { OfferTemplate, OfferTemplateInput } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SidePanel, SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'
import { OFFER_ENTITY, offerHooks, useDuplicateTemplate } from './hooks'
import { aircraftName, fmtPeriodDate, lc, parsePeriodDate, partnerName, restrictionTitle, splitPeriod, splitTokens } from './otUtils'
import './offer-templates.css'

const PAGE_SIZE = 15
const STATUS = { active: 'Active', inactive: 'Deactivated' } as const
const CODESHARE_OPTIONS = ['Code share marketing block seat', 'Code share marketing free flow', 'Code share operating block seat', 'Code share operating free flow', 'Wet Lease']
const AIRCRAFT_OPTIONS = ['Airbus A330-300', 'Boeing 737-800', 'Boeing 737 MAX 8', 'Boeing 737-900ER', 'ATR 72-600', 'ATR 42-600', 'Bombardier Q400', 'Airbus A320-200', 'Airbus A321-200', 'Boeing 787-8', 'Boeing 787-9', 'Embraer E190']
const CATEGORY_SUGGESTIONS = ['Eid Flight', 'Seasonal', 'Boeing 737-800', 'DHC-8 Q400', 'ATR72-600', 'DOH-DAC/CGP', 'SHJ-DAC', 'UAE', 'Festival Special', 'Promotional', 'Summer Holiday', 'Winter Schedule', 'Hajj & Umrah', 'Domestic Regular', 'International Regular', 'Corporate', 'Group Booking', 'Charter']

type Filters = {
  search: string; id: string; name: string; category: string; status: string; flights: string
  airlineCode: string; flightNumbers: string; lfFrom: string; lfTo: string; notUsed: boolean
  codeShare: string[]; aircraft: string[]; cityPairs: string[]
}
const EMPTY: Filters = { search: '', id: '', name: '', category: '', status: '', flights: '', airlineCode: '', flightNumbers: '', lfFrom: '', lfTo: '', notUsed: false, codeShare: [], aircraft: [], cityPairs: [] }
type Editing = { mode: 'add' } | { mode: 'edit'; row: OfferTemplate } | null

/** Multi-select dropdown (checklist with optional search and Select All / Clear). */
function MultiSelect({ label, items, selected, onChange, searchable, bulk, single }: { label: string; items: string[]; selected: string[]; onChange: (v: string[]) => void; searchable?: boolean; bulk?: boolean; single?: boolean }) {
  const [q, setQ] = useState('')
  const shown = items.filter((i) => !q || lc(i).includes(lc(q)))
  const toggle = (it: string) => onChange(selected.includes(it) ? selected.filter((x) => x !== it) : single ? [it] : [...selected, it])
  return (
    <Dropdown autoClose="outside">
      <Dropdown.Toggle as="button" type="button" className="input-app ot-multi" aria-label={label}>
        <span className={selected.length ? '' : 'text-muted'}>{selected.length === 0 ? 'Nothing selected' : selected.length === 1 ? selected[0] : `${selected.length} selected`}</span>
      </Dropdown.Toggle>
      <Dropdown.Menu className="ot-multi-menu">
        {bulk && (
          <div className="d-flex gap-3 px-3 py-1 small">
            <button type="button" className="link-btn" onClick={() => onChange([...items])}>Select All</button>
            <button type="button" className="link-btn" onClick={() => onChange([])}>Clear</button>
          </div>
        )}
        {searchable && <div className="px-3 pb-1"><input className="input-app" placeholder={`Search ${label.toLowerCase()}...`} value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        <div className="ot-multi-list">
          {shown.map((it) => (
            <label key={it} className="ot-multi-opt"><input type="checkbox" checked={selected.includes(it)} onChange={() => toggle(it)} /> {it}</label>
          ))}
          {shown.length === 0 && <div className="px-3 py-1 small text-muted">No matches</div>}
        </div>
      </Dropdown.Menu>
    </Dropdown>
  )
}

function periodCell(period: string) {
  const parts = splitPeriod(period)
  const f = parsePeriodDate(parts[0])
  const t = parsePeriodDate(parts[1])
  if (!f || !t) return <span className="text-muted">{period || '—'}</span>
  const dateTxt = (d: string) => `${d.slice(0, 2)} ${d.slice(2, 5)} 20${d.slice(5)}`
  const a = { date: parts[0].trim().split(' ')[0], time: f.split('T')[1] }
  const b = { date: parts[1].trim().split(' ')[0], time: t.split('T')[1] }
  const days = Math.max(1, Math.round((new Date(t).getTime() - new Date(f).getTime()) / 86400000))
  const dur = days >= 60 ? `${Math.round(days / 30)} months` : `${days} days`
  return (
    <div className="text-nowrap">
      <div>{dateTxt(a.date)} <span className="text-muted">to</span> {dateTxt(b.date)}</div>
      <div className="small text-muted">{a.time} – {b.time} · {dur}</div>
    </div>
  )
}

export function OfferTemplatesPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const all = offerHooks.useList({ page: 1, pageSize: 1000 })
  const rows: OfferTemplate[] = all.data?.items ?? []
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })
  const cityPairsQ = useQuery({ queryKey: ['city-pairs', 'list', { pageSize: 1000 }], queryFn: () => cityPairsApi.list({ pageSize: 1000 }), staleTime: 5 * 60_000 })
  const modelNames = useMemo(() => new Map((models.data ?? []).map((m) => [m.code, m.description])), [models.data])
  const cityPairOptions = useMemo(() => [...new Set((cityPairsQ.data?.items ?? []).map((c) => [c.origin, c.connection, c.destination].filter(Boolean).join(' - ')))], [cityPairsQ.data])

  const [f, setF] = useState<Filters>(EMPTY)
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [delRow, setDelRow] = useState<OfferTemplate | null>(null)
  const [dupRow, setDupRow] = useState<OfferTemplate | null>(null)
  const [statusRow, setStatusRow] = useState<OfferTemplate | null>(null)
  const [history, setHistory] = useState<OfferTemplate | null>(null)
  const [showLog, setShowLog] = useState(false)
  const remove = offerHooks.useRemove()
  const setStatus = offerHooks.useSetStatus()
  const duplicate = useDuplicateTemplate()
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => { setF((s) => ({ ...s, [k]: v })); setPage(1) }

  const categories = useMemo(() => [...new Set(rows.map((o) => o.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [rows])

  const filtered = useMemo(() => {
    let list = [...rows].sort((a, b) => a.id - b.id)
    if (f.status) list = list.filter((o) => o.status === f.status)
    if (f.category) list = list.filter((o) => (o.category || '') === f.category)
    const q = lc(f.search.trim())
    if (q) list = list.filter((o) => String(o.id).includes(q) || lc(o.name).includes(q) || lc(o.category).includes(q))
    const idTokens = splitTokens(f.id.replace(/\s+/g, ','))
    if (idTokens.length) list = list.filter((o) => idTokens.some((tok) => { const m = tok.match(/^(\d+)\s*-\s*(\d+)$/); return m ? o.id >= +m[1] && o.id <= +m[2] : String(o.id).includes(tok) }))
    const nameVal = lc(f.name.trim())
    if (nameVal) list = list.filter((o) => lc(o.name).includes(nameVal))
    const flights = splitTokens(f.flights).map(lc)
    if (flights.length) list = list.filter((o) => { const hay = [lc(o.name), ...o.restrictions.flightNumbers.map(lc)]; return flights.some((x) => hay.some((h) => h.includes(x))) })
    const code = lc(f.airlineCode.trim())
    const nums = splitTokens(f.flightNumbers).map(lc)
    if (code || nums.length) list = list.filter((o) => { const hay = [lc(o.name), ...o.restrictions.partners.map((p) => lc(partnerName(p))), ...o.restrictions.flightNumbers.map(lc)].join(' | '); return (!code || hay.includes(code)) && (!nums.length || nums.some((n) => hay.includes(n))) })
    const lfFrom = parseFloat(f.lfFrom)
    const lfTo = parseFloat(f.lfTo)
    if (!isNaN(lfFrom) || !isNaN(lfTo)) list = list.filter((o) => (isNaN(lfFrom) || (o.loadFactorTo ?? 100) >= lfFrom) && (isNaN(lfTo) || (o.loadFactorFrom ?? 0) <= lfTo))
    if (f.aircraft.length) {
      const sel = f.aircraft.map(lc)
      list = list.filter((o) => {
        const saved = o.restrictions.aircraftTypes.map((a) => lc(aircraftName(modelNames, a.aircraftCode)))
        if (saved.length) return sel.some((a) => saved.some((s) => s.includes(a) || a.includes(s)))
        const cat = lc(o.category)
        return sel.some((a) => cat && (cat.includes(a) || a.includes(cat)))
      })
    }
    if (f.cityPairs.length) {
      list = list.filter((o) => {
        const saved = o.restrictions.cityPairs.map((c) => [c.origin, c.connection, c.destination].filter(Boolean).join('-').toLowerCase())
        const sel = f.cityPairs.map((c) => c.replace(/\s/g, '').toLowerCase())
        if (saved.length) return sel.some((cp) => saved.some((s) => s === cp || s.includes(cp)))
        return sel.some((cp) => cp.split('-').some((pt) => lc(o.name).includes(pt)))
      })
    }
    if (f.codeShare.length) {
      const sel = f.codeShare.map(lc)
      list = list.filter((o) => { const saved = o.restrictions.codeshareTypes.map((c) => lc(c.type)); return saved.length ? sel.some((c) => saved.some((s) => s.includes(c) || c.includes(s))) : false })
    }
    if (f.notUsed) list = list.filter((o) => !o.used)
    return list
  }, [rows, f, modelNames])

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const cur = Math.min(page, pages)
  const pageRows = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE)
  const activeCount = (['search', 'id', 'name', 'flights', 'airlineCode', 'flightNumbers'] as const).filter((k) => f[k].trim()).length + (f.status ? 1 : 0) + (f.category ? 1 : 0) + (f.lfFrom.trim() || f.lfTo.trim() ? 1 : 0) + (f.codeShare.length ? 1 : 0) + (f.aircraft.length ? 1 : 0) + (f.cityPairs.length ? 1 : 0) + (f.notUsed ? 1 : 0)
  const nextId = rows.length ? Math.max(...rows.map((t) => t.id)) + 1 : 101

  const handleExport = () =>
    exportCsv(
      'offer_templates.csv',
      [
        { header: 'ID', value: (t: OfferTemplate) => t.id },
        { header: 'Name', value: (t) => t.name },
        { header: 'Category', value: (t) => t.category },
        { header: 'Period', value: (t) => t.period },
        { header: 'Status', value: (t) => STATUS[t.status] },
        { header: 'Cabins', value: (t) => t.allocation.cabins.map((c) => c.cabinCode + c.capacity).join(' ') },
        { header: 'RBDs', value: (t) => t.allocation.rbds.map((r) => r.rbdCode).join(' ') },
      ],
      filtered,
    )

  const compact = editing !== null
  const columns: Column<OfferTemplate>[] = [
    { key: 'id', header: 'ID', align: 'center', width: '64px', render: (t) => <span className="text-muted">{t.id}</span> },
    { key: 'name', header: 'Offer Name', render: (t) => <div><strong>{t.name}</strong>{t.category && <div className="text-muted small">{t.category}</div>}</div> },
    ...(compact ? [] : [{ key: 'period', header: 'Period - Time', render: (t: OfferTemplate) => periodCell(t.period) }]),
    { key: 'status', header: 'Status', align: 'center', render: (t) => <StatusBadge status={t.status} inactiveLabel="Deactivated" onClick={() => setStatusRow(t)} /> },
    {
      key: 'settings',
      header: 'Settings',
      align: 'center',
      render: (t) => (
        <Link to={`/aircraft/offer-templates/${t.id}/settings`} className="action-btn" title="Open settings (cabins, groups, RBDs)"><i className="fa-solid fa-gear" /></Link>
      ),
    },
    {
      key: 'restrictions',
      header: 'Restrictions',
      align: 'center',
      render: (t) => <Link to={`/aircraft/offer-templates/${t.id}/restrictions`} className="action-btn" title={restrictionTitle(t)}><i className="fa-solid fa-ban" /></Link>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '110px',
      render: (t) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing({ mode: 'edit', row: t })}><i className="fa-solid fa-pencil" /></button>
          <button className="action-btn" title="Duplicate" onClick={() => setDupRow(t)}><i className="fa-solid fa-copy" /></button>
          <Dropdown align="end">
            <Dropdown.Toggle as="button" className="action-btn no-caret" aria-label={`More actions for ${t.name}`}><i className="fa-solid fa-ellipsis-vertical" /></Dropdown.Toggle>
            <Dropdown.Menu className="small">
              <Dropdown.Item onClick={() => setHistory(t)}><i className="fa-solid fa-clock-rotate-left me-2" />History</Dropdown.Item>
              <Dropdown.Item as={Link} to={`/aircraft/offer-templates/${t.id}/restrictions-log`}><i className="fa-solid fa-list me-2" />Restrictions Log</Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item className="text-danger" onClick={() => setDelRow(t)}><i className="fa-solid fa-trash me-2" />Delete</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>
      ),
    },
  ]

  const field = (label: string, control: React.ReactNode) => <div className="filter-group"><label>{label}</label>{control}</div>
  const txt = (k: 'search' | 'id' | 'name' | 'flights', ph: string) => <input className="input-app" placeholder={ph} value={f[k]} onChange={(e) => set(k, e.target.value)} />

  return (
    <>
      <PageHeader
        icon="fa-solid fa-file-contract"
        title="Offer Templates"
        subtitle="Reusable seat-allocation bundles: cabins, groups and RBDs, plus where each template may be applied."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add Offer Template</button>
            <button className="btn-app btn-app-info" onClick={() => setShowFilters(!showFilters)}><i className="fa-solid fa-filter" /> Search by Filter{activeCount ? ` (${activeCount})` : ''}</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLog(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Log</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      {showFilters && (
        <section className="panel panel-body search-panel">
          <div className="d-flex align-items-center mb-2">
            <h2 className="panel-title mb-0">Quick Search &amp; Filters</h2>
            <button type="button" className="btn-app btn-app-outline ms-auto" disabled={activeCount === 0} onClick={() => { setF(EMPTY); setPage(1) }}><i className="fa-solid fa-rotate-left" /> Clear All</button>
          </div>
          <div className="ot-filter-grid">
            {field('Quick Search', txt('search', 'ID, name or category...'))}
            {field('Template ID', txt('id', 'e.g. 101, 105-110'))}
            {field('Template Name', txt('name', 'Offer template name...'))}
            {field('Template Category', <select className="input-app" value={f.category} onChange={(e) => set('category', e.target.value)}><option value="">All Categories</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>)}
            {field('Template Status', <select className="input-app" value={f.status} onChange={(e) => set('status', e.target.value)}><option value="">All Status</option><option value="active">Active</option><option value="inactive">Deactivated</option></select>)}
            {field('Flights List', txt('flights', 'Flight1, Flight2, Flight3...'))}
            {field('Code Share Type', <MultiSelect label="Code share" items={CODESHARE_OPTIONS} selected={f.codeShare} onChange={(v) => set('codeShare', v)} single />)}
            {field('Aircraft Types', <MultiSelect label="aircraft" items={AIRCRAFT_OPTIONS} selected={f.aircraft} onChange={(v) => set('aircraft', v)} searchable bulk />)}
            {field('City Pairs', <MultiSelect label="city pairs" items={cityPairOptions} selected={f.cityPairs} onChange={(v) => set('cityPairs', v)} searchable bulk />)}
            {field("Partner's Flight Number", (
              <div className="d-flex gap-2">
                <input className="input-app" style={{ maxWidth: 80 }} placeholder="BS" maxLength={4} value={f.airlineCode} onChange={(e) => set('airlineCode', e.target.value)} />
                <input className="input-app" placeholder="107, 108, 321..." value={f.flightNumbers} onChange={(e) => set('flightNumbers', e.target.value)} />
              </div>
            ))}
            {field('Load Factor (%)', (
              <div className="d-flex gap-2 align-items-center">
                <input className="input-app" placeholder="From" inputMode="numeric" value={f.lfFrom} onChange={(e) => set('lfFrom', e.target.value)} />
                <span className="small text-muted">to</span>
                <input className="input-app" placeholder="To" inputMode="numeric" value={f.lfTo} onChange={(e) => set('lfTo', e.target.value)} />
              </div>
            ))}
            {field('Usage', <label className="check-row mb-0" style={{ paddingTop: 8 }}><input type="checkbox" checked={f.notUsed} onChange={(e) => set('notUsed', e.target.checked)} /><span>Display only not used templates</span></label>)}
          </div>
        </section>
      )}

      <SplitLayout ratio="3fr 2fr" panel={editing && <TemplateForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} nextId={nextId} onClose={() => setEditing(null)} />}>
        <DataTable
          columns={columns}
          rows={all.isLoading ? undefined : pageRows}
          rowKey={(t) => t.id}
          loading={all.isFetching}
          error={all.error}
          emptyMessage="No offer templates match the current filters"
          isRowSelected={(t) => editing?.mode === 'edit' && editing.row.id === t.id}
          footer={<Pagination page={cur} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />}
        />
      </SplitLayout>

      <ConfirmModal
        show={statusRow !== null}
        title={statusRow?.status === 'active' ? 'Deactivate Offer Template?' : 'Activate Offer Template?'}
        confirmLabel={statusRow?.status === 'active' ? 'Deactivate' : 'Activate'}
        variant={statusRow?.status === 'active' ? 'danger' : 'primary'}
        busy={setStatus.isPending}
        onCancel={() => setStatusRow(null)}
        onConfirm={() =>
          statusRow &&
          setStatus.mutate({ id: statusRow.id, status: statusRow.status === 'active' ? 'inactive' : 'active' }, { onSuccess: (t) => { toast.success(`${t.name} is now ${STATUS[t.status].toLowerCase()}`); setStatusRow(null) }, onError: (e) => { toast.error(e.message); setStatusRow(null) } })
        }
      >
        {statusRow && (
          <>
            <p>You are about to set <strong>{statusRow.name}</strong> to {statusRow.status === 'active' ? 'Inactive' : 'Active'}.</p>
            <p className="small text-muted mb-1">ID {statusRow.id} · {statusRow.category || '-'}</p>
            <p className="mb-0 small text-muted"><i className="fa-solid fa-triangle-exclamation" /> {statusRow.status === 'active' ? 'Deactivating this template will make it unavailable for new offers until reactivated.' : 'Activating this template will make it available for use immediately.'}</p>
          </>
        )}
      </ConfirmModal>

      <ConfirmModal
        show={delRow !== null}
        title="Confirm Deletion"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDelRow(null)}
        onConfirm={() =>
          delRow &&
          remove.mutate(delRow.id, {
            onSuccess: () => {
              toast.success(`${delRow.name} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === delRow.id) setEditing(null)
              setDelRow(null)
            },
            onError: (e) => { toast.error(e.message); setDelRow(null) },
          })
        }
      >
        {delRow && (
          <>
            <p>Delete &quot;{delRow.name}&quot; with its settings and restrictions?</p>
            <p className="mb-0 small text-muted">This action is permanent. ID {delRow.id} · {STATUS[delRow.status].toLowerCase()}</p>
          </>
        )}
      </ConfirmModal>

      <ConfirmModal
        show={dupRow !== null}
        title="Confirm Duplication"
        confirmLabel="Duplicate"
        busy={duplicate.isPending}
        onCancel={() => setDupRow(null)}
        onConfirm={() =>
          dupRow &&
          duplicate.mutate(dupRow.id, {
            onSuccess: (c) => { toast.success(`Created ${c.id} “${c.name}” (deactivated)`); setDupRow(null); setPage(1); navigate(`/aircraft/offer-templates/${c.id}/settings`) },
            onError: (e) => { toast.error(e.message); setDupRow(null) },
          })
        }
      >
        {dupRow && (
          <>
            <p>Duplicate &quot;{dupRow.name}&quot;?</p>
            <dl className="restr-info mb-0">
              <div><dt>Original ID</dt><dd>{dupRow.id}</dd></div>
              <div><dt>New ID</dt><dd>{nextId}</dd></div>
              <div><dt>Original Name</dt><dd>{dupRow.name}</dd></div>
              <div><dt>New Name</dt><dd>{dupRow.name}-Copy</dd></div>
            </dl>
          </>
        )}
      </ConfirmModal>

      <ActivityLogModal show={showLog} onHide={() => setShowLog(false)} title="Offer Templates" entityType={OFFER_ENTITY} />
      <ActivityLogModal show={history !== null} onHide={() => setHistory(null)} title={`History ${history?.id ?? ''} ${history?.name ?? ''}`} entityType={OFFER_ENTITY} entityId={history?.id} />
    </>
  )
}

function TemplateForm({ row, nextId, onClose }: { row?: OfferTemplate; nextId: number; onClose: () => void }) {
  const toast = useToast()
  const navigate = useNavigate()
  const save = offerHooks.useSave()
  const [id, setId] = useState(String(row?.id ?? nextId))
  const [name, setName] = useState(row?.name ?? '')
  const [category, setCategory] = useState(row?.category ?? '')
  const [status, setStatus] = useState<'active' | 'inactive'>(row?.status ?? 'active')
  const [fromDate, setFromDate] = useState(() => parsePeriodDate(splitPeriod(row?.period ?? '')[0]).split('T')[0] ?? '')
  const [fromTime, setFromTime] = useState(() => parsePeriodDate(splitPeriod(row?.period ?? '')[0]).split('T')[1] || '00:00')
  const [toDate, setToDate] = useState(() => parsePeriodDate(splitPeriod(row?.period ?? '')[1]).split('T')[0] ?? '')
  const [toTime, setToTime] = useState(() => parsePeriodDate(splitPeriod(row?.period ?? '')[1]).split('T')[1] || '23:59')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const from = fromDate ? `${fromDate}T${fromTime || '00:00'}` : ''
  const to = toDate ? `${toDate}T${toTime || '23:59'}` : ''
  let summary = ''
  let bad = false
  if (from && to) {
    const days = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000)
    if (days < 0) { bad = true; summary = '"To" must be after "From"' } else {
      const m = Math.round(days / 30.4)
      summary = `${fmtPeriodDate(from)} → ${fmtPeriodDate(to)} · ${days} days (≈ ${m} month${m === 1 ? '' : 's'})`
    }
  }
  const quick = (m: number) => {
    const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
    // Without a start date, count from today.
    const start = fromDate || iso(new Date())
    if (!fromDate) setFromDate(start)
    const d = new Date(start + 'T00:00')
    d.setMonth(d.getMonth() + m)
    d.setDate(d.getDate() - 1)
    setToDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
    setToTime('23:59')
  }
  const submit = () => {
    if (!name.trim()) return setErrors({ name: 'Name is required' })
    if (from && to && to < from) return setErrors({ period: 'Period "To" must be after "From"' })
    const period = from && to ? `${fmtPeriodDate(from)} – ${fmtPeriodDate(to)}` : ''
    const input: OfferTemplateInput = { ...(row ? {} : { id: Number(id) }), name: name.trim(), category: category.trim(), status, period, days: row?.days }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: (t) => {
          toast.success(`${t.id} ${t.name} ${row ? 'updated' : 'created'}`)
          onClose()
          if (!row) navigate(`/aircraft/offer-templates/${t.id}/settings`)
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setErrors(fe)
          else setErrors({ form: e.message })
        },
      },
    )
  }
  const cls = (k: string) => `input-app${errors[k] ? ' is-invalid' : ''}`
  return (
    <SidePanel
      title={row ? 'Edit Offer Template' : 'Add New Offer Template'}
      subtitle={row ? row.name : 'You’ll set up cabins, groups and RBDs next'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} {row ? 'Update' : 'Create'}</button>
        </>
      }
    >
      {errors.form && <div className="alert alert-danger py-2 small"><i className="fa-solid fa-circle-exclamation me-2" />{errors.form}</div>}
      <div className="field-grid">
        <div className="field">
          <label htmlFor="otf-id">ID</label>
          <input id="otf-id" type="number" className={cls('id')} value={id} onChange={(e) => setId(e.target.value)} readOnly={!!row} />
          {errors.id ? <div className="field-error">{errors.id}</div> : row && <div className="field-hint">ID is permanent</div>}
        </div>
        <div className="field">
          <label htmlFor="otf-status">Status</label>
          <select id="otf-status" className="input-app" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="otf-name">Offer Name *</label>
        <input id="otf-name" className={cls('name')} value={name} onChange={(e) => { setName(e.target.value); setErrors({}) }} placeholder="e.g. BS321 INT DAC-CGP-MCT" />
        {errors.name && <div className="field-error">{errors.name}</div>}
      </div>
      <div className="field">
        <label htmlFor="otf-cat">Category</label>
        <input id="otf-cat" className={cls('category')} list="templateCategoryList" maxLength={120} placeholder="e.g. Eid Flight, Seasonal" value={category} onChange={(e) => setCategory(e.target.value)} />
        <datalist id="templateCategoryList">{CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
        {errors.category && <div className="field-error">{errors.category}</div>}
      </div>
      <h3 className="form-section-title">Period - Time</h3>
      <p className="field-hint mt-0">Validity window of this template</p>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="otf-from"><i className="fa-solid fa-plane-departure" /> Valid From</label>
          <input id="otf-from" type="date" className="input-app mb-1" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <input type="time" aria-label="From time" className="input-app" value={fromTime} onChange={(e) => setFromTime(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="otf-to"><i className="fa-solid fa-plane-arrival" /> Valid To</label>
          <input id="otf-to" type="date" className="input-app mb-1" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <input type="time" aria-label="To time" className="input-app" value={toTime} onChange={(e) => setToTime(e.target.value)} />
        </div>
      </div>
      <div className="d-flex gap-2 align-items-center flex-wrap mb-2">
        <span className="small text-muted"><i className="fa-solid fa-bolt" /> Quick set</span>
        {[6, 9, 12].map((m) => <button key={m} type="button" className="btn-app btn-app-outline btn-sm-app" onClick={() => quick(m)}>{m} months</button>)}
      </div>
      {summary && <div className={`small ${bad ? 'text-danger' : 'text-muted'}`}>{summary}</div>}
      {errors.period && <div className="field-error">{errors.period}</div>}
    </SidePanel>
  )
}
