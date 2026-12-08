import { useMemo, useState } from 'react'
import { metroCitiesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { Continent, MetroCity, MetroCityFilters, MetroCityInput } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { CodeListInput } from '@/components/CodeListInput'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SidePanel, SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'

const ENTITY = 'metro-city'
const hooks = crudHooks<MetroCity, MetroCityInput, MetroCityFilters>(ENTITY, metroCitiesApi)
const CONTINENTS: Continent[] = ['Africa', 'Americas', 'Asia', 'Europe', 'Oceania']
const PAGE_SIZE = 15
type Editing = { mode: 'add' } | { mode: 'edit'; row: MetroCity } | null

export function MetroCitiesPage() {
  const [search, setSearch] = useState('')
  const [continent, setContinent] = useState<MetroCityFilters['continent']>('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<MetroCity | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const airports = useAirportOptions()
  const operating = useMemo(() => new Set(airports.byCode.keys()), [airports.byCode])

  const debounced = useDebouncedValue(search, 250)
  const query: MetroCityFilters = { search: debounced, continent, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = hooks.useList(query)
  const remove = hooks.useRemove()
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const handleExport = async () => {
    try {
      const rows = await metroCitiesApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'metropolitan_cities.csv',
        [
          { header: 'Metro Code', value: (r: MetroCity) => r.code },
          { header: 'City', value: (r) => r.name },
          { header: 'Country', value: (r) => r.country },
          { header: 'Continent', value: (r) => r.continent },
          { header: 'Airports', value: (r) => r.airports.join(' ') },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const compact = editing !== null
  const columns: Column<MetroCity>[] = [
    { key: 'code', header: 'Metro Code', align: 'center', width: '110px', render: (r) => <span className="rbd-letter dcs-code">{r.code}</span> },
    { key: 'name', header: 'City', render: (r) => <strong>{r.name}</strong> },
    ...(compact ? [] : [
      { key: 'country', header: 'Country', render: (r: MetroCity) => r.country },
      { key: 'continent', header: 'Continent', render: (r: MetroCity) => r.continent },
    ]),
    {
      key: 'airports',
      header: 'Airports',
      render: (r) => (
        <span className="code-chips">
          {r.airports.map((a) => (
            <span key={a} className={`code-chip${operating.has(a) ? ' known' : ''}`} title={operating.has(a) ? `${a}: operating airport` : `${a}: not in Operating Airports`} style={{ paddingRight: 8 }}>
              {operating.has(a) && <i className="fa-solid fa-check" />}{a}
            </span>
          ))}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '100px',
      render: (r) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing({ mode: 'edit', row: r })}><i className="fa-solid fa-pencil" /></button>
          <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDeleting(r)}><i className="fa-solid fa-trash" /></button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-city"
        title="Metropolitan City"
        subtitle={<>IATA multi-airport city codes used in fare construction. <span className="code-chip known" style={{ paddingRight: 8 }}><i className="fa-solid fa-check" />XXX</span> = operating airport.</>}
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add Metro City</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="mc-search">Search</label>
            <input id="mc-search" className="input-app" placeholder="Metro code, city, country or airport" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group">
            <label htmlFor="mc-cont">Continent</label>
            <select id="mc-cont" className="input-app" value={continent} onChange={(e) => { setContinent(e.target.value as MetroCityFilters['continent']); setPage(1) }}>
              <option value="">All continents</option>
              {CONTINENTS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
      </section>

      <SplitLayout
        ratio="3fr 2fr"
        panel={editing && <MetroForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} operating={operating} onClose={() => setEditing(null)} />}
      >
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No metropolitan cities match the current filters"
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        />
      </SplitLayout>

      <ConfirmModal
        show={deleting !== null}
        title="Delete Metropolitan City"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.code} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p className="mb-0">Delete metro code <strong>{deleting?.code}</strong> ({deleting?.name})? Its airports stay as they are.</p>
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Metropolitan City" entityType={ENTITY} />
    </>
  )
}

function MetroForm({ row, operating, onClose }: { row?: MetroCity; operating: Set<string>; onClose: () => void }) {
  const [v, setV] = useState<MetroCityInput>(() => (row ? { code: row.code, name: row.name, country: row.country, continent: row.continent, airports: [...row.airports] } : { code: '', name: '', country: '', continent: 'Asia', airports: [] }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = hooks.useSave()
  const toast = useToast()
  const airports = useAirportOptions()
  const set = <K extends keyof MetroCityInput>(k: K, val: MetroCityInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }

  const submit = () =>
    save.mutate(
      { id: row?.id, input: v },
      {
        onSuccess: (saved) => {
          toast.success(`${saved.code} ${row ? 'updated' : 'created'}`)
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) setErrors(fe)
          else toast.error(err.message)
        },
      },
    )

  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cls = (k: string) => `input-app${errors[k] ? ' is-invalid' : ''}`

  return (
    <SidePanel
      title={row ? `Edit ${row.code}` : 'Add Metropolitan City'}
      subtitle="Group two or more airports under one IATA city code"
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save</button>
        </>
      }
    >
      <div className="field-grid">
        <div className="field">
          <label htmlFor="mc-code">Metro code *</label>
          <input id="mc-code" className={cls('code')} maxLength={3} placeholder="e.g. LON" value={v.code} onChange={(e) => set('code', e.target.value.toUpperCase())} />
          {err('code')}
        </div>
        <div className="field">
          <label htmlFor="mc-name">City name *</label>
          <input id="mc-name" className={cls('name')} placeholder="e.g. London" value={v.name} onChange={(e) => set('name', e.target.value)} />
          {err('name')}
        </div>
        <div className="field">
          <label htmlFor="mc-country">Country *</label>
          <input id="mc-country" className={cls('country')} value={v.country} onChange={(e) => set('country', e.target.value)} />
          {err('country')}
        </div>
        <div className="field">
          <label htmlFor="mc-continent">Continent *</label>
          <select id="mc-continent" className={cls('continent')} value={v.continent} onChange={(e) => set('continent', e.target.value as Continent)}>
            {CONTINENTS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="mc-airports">Airports *</label>
        <CodeListInput
          id="mc-airports"
          value={v.airports}
          onChange={(a) => set('airports', a)}
          suggestions={airports.options}
          known={operating}
          knownTitle="Operating airport"
          invalid={!!errors.airports}
          placeholder="Type an IATA code, e.g. LHR, and press Enter"
        />
        {errors.airports ? err('airports') : <div className="field-hint">At least 2 airports. Blue chips are operating airports; others are allowed for fare construction.</div>}
      </div>
    </SidePanel>
  )
}
