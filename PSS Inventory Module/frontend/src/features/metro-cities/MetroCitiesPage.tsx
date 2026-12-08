import { useMemo, useState, type ReactNode } from 'react'
import { Button, Modal } from 'react-bootstrap'
import { metroCitiesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { Continent, MetroCity, MetroCityFilters, MetroCityInput } from '@/api/types'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { useToast } from '@/components/Toast'
import { AirportActivityLog } from '@/features/operating-airports/AirportActivityLog'
import { fieldErrors } from '@/utils/apiErrors'
import { METRO_CATALOGUE } from './metroCatalogue'
import './metro-cities.css'

const ENTITY = 'metro-city'
const hooks = crudHooks<MetroCity, MetroCityInput, MetroCityFilters>(ENTITY, metroCitiesApi)
const ROWS_PER_PAGE = 15
const CONTINENT_FILTERS: { value: 'All' | Continent; label: string }[] = [
  { value: 'All', label: 'All' },
  { value: 'Europe', label: 'Europe' },
  { value: 'Asia', label: 'Asia' },
  { value: 'Americas', label: 'Americas' },
  { value: 'Africa', label: 'Africa' },
  { value: 'Oceania', label: 'Australia' },
]
const CONTINENTS: Continent[] = ['Africa', 'Americas', 'Asia', 'Europe', 'Oceania']
const CUSTOM = '__custom__'

/** What the New / Edit modal starts from. */
type Draft = { mode: 'add' | 'edit'; row?: MetroCity; seed?: MetroCity }

export function MetroCitiesPage() {
  const [search, setSearch] = useState('')
  const [continent, setContinent] = useState<'All' | Continent>('All')
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [confirm, setConfirm] = useState<{ kind: 'delete' | 'duplicate'; row: MetroCity } | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()

  // Searching, filtering and paging happen in the browser over the whole (small) list.
  const { data } = hooks.useList({ pageSize: 1000 })
  const remove = hooks.useRemove()
  const save = hooks.useSave()
  const all = useMemo(() => data?.items ?? [], [data])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return all.filter((c) => (continent === 'All' || c.continent === continent) && (!q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)))
  }, [all, search, continent])

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * ROWS_PER_PAGE, current * ROWS_PER_PAGE)

  const removeAirport = (city: MetroCity, code: string) => {
    const airports = city.airports.filter((a) => a !== code)
    if (airports.length === 0) return toast.error('A metropolitan city needs at least one airport')
    save.mutate(
      { id: city.id, input: { code: city.code, name: city.name, country: city.country, continent: city.continent, airports } },
      { onSuccess: () => toast.success(`${code} removed from ${city.code}`), onError: (e) => toast.error(e.message) },
    )
  }

  const columns: Column<MetroCity>[] = [
    { key: 'name', header: 'City Name', render: (c) => <strong>{c.name}</strong> },
    { key: 'country', header: 'Country/Region', render: (c) => c.country },
    { key: 'code', header: 'Metro Code', render: (c) => <span className="rbd-letter dcs-code">{c.code}</span> },
    {
      key: 'airports',
      header: 'Airports (IATA)',
      render: (c) => (
        <span className="code-chips">
          {c.airports.map((a) => (
            <span key={a} className="code-chip" style={{ paddingRight: 8 }}>
              {a} <i className="fa-regular fa-circle-xmark mc-remove" title="remove" onClick={() => removeAirport(c, a)} />
            </span>
          ))}
          <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setDraft({ mode: 'edit', row: c })}><i className="fa-solid fa-plus" /> add</button>
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '130px',
      render: (c) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setDraft({ mode: 'edit', row: c })}><i className="fa-solid fa-pencil" /></button>
          <button className="action-btn action-btn-delete" title="Delete" onClick={() => setConfirm({ kind: 'delete', row: c })}><i className="fa-solid fa-trash" /></button>
          <button className="action-btn action-btn-view" title="Duplicate" onClick={() => setConfirm({ kind: 'duplicate', row: c })}><i className="fa-regular fa-copy" /></button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-city"
        title="Metropolitan City"
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setDraft({ mode: 'add' })}><i className="fa-solid fa-plus" /> New Metropolitan City</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Log</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="mc-search">Search</label>
            <input id="mc-search" className="input-app" placeholder="Search by Metro Code, City, Country..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group">
            <label htmlFor="mc-cont">Continent</label>
            <select id="mc-cont" className="input-app" value={continent} onChange={(e) => { setContinent(e.target.value as 'All' | Continent); setPage(1) }}>
              {CONTINENT_FILTERS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
        </div>
      </section>

      <DataTable
        columns={columns}
        rows={data ? pageRows : undefined}
        rowKey={(c) => c.id}
        emptyMessage="No metropolitan cities match the current filters"
        footer={<Pagination page={current} pageSize={ROWS_PER_PAGE} total={filtered.length} onPageChange={setPage} />}
      />

      {draft && <MetroModal key={`${draft.mode}-${draft.row?.id ?? draft.seed?.id ?? 'new'}`} draft={draft} all={all} onClose={() => setDraft(null)} />}

      <ConfirmModal
        show={confirm !== null}
        title={confirm?.kind === 'delete' ? 'Are you sure?' : 'Duplicate City?'}
        confirmLabel={confirm?.kind === 'delete' ? 'Yes, delete it!' : 'Yes, duplicate it!'}
        variant={confirm?.kind === 'delete' ? 'danger' : 'primary'}
        busy={remove.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return
          const { kind, row } = confirm
          if (kind === 'delete') {
            remove.mutate(row.id, {
              onSuccess: () => {
                toast.success('Metro city has been deleted.')
                setConfirm(null)
              },
              onError: (e) => toast.error(e.message),
            })
          } else {
            // A metro code and an airport can only belong to one group, so the copy opens pre-filled for a new code.
            setConfirm(null)
            setDraft({ mode: 'add', seed: row })
          }
        }}
      >
        <p className="mb-0">{confirm?.kind === 'delete' ? "You won't be able to revert this!" : 'Create a copy of this metropolitan city?'}</p>
      </ConfirmModal>

      <AirportActivityLog
        show={showLogs}
        onHide={() => setShowLogs(false)}
        entityType={ENTITY}
        subtitle="Track all metropolitan city changes"
        tabs={['added', 'edited', 'deleted']}
        badges={{ create: 'CREATED', update: 'UPDATED', status: 'UPDATED', delete: 'DELETED' }}
        limit={10}
        maxWidth={760}
        exportFileName="metropolitan-city-activity-logs"
      />
    </>
  )
}

function MetroModal({ draft, all, onClose }: { draft: Draft; all: MetroCity[]; onClose: () => void }) {
  const editing = draft.mode === 'edit' ? draft.row : undefined
  const seed = draft.seed
  const toast = useToast()
  const save = hooks.useSave()
  const usedCodes = useMemo(() => new Set(all.map((c) => c.code)), [all])

  const initialCode = editing ? (METRO_CATALOGUE.some((m) => m.code === editing.code) ? editing.code : CUSTOM) : seed ? CUSTOM : ''
  const [select, setSelect] = useState(initialCode)
  const [custom, setCustom] = useState<MetroCityInput>({
    code: editing && initialCode === CUSTOM ? editing.code : '',
    name: seed?.name ?? (editing && initialCode === CUSTOM ? editing.name : ''),
    country: seed?.country ?? (editing && initialCode === CUSTOM ? editing.country : ''),
    continent: seed?.continent ?? (editing && initialCode === CUSTOM ? editing.continent : 'Europe'),
    airports: [],
  })
  const [customAirports, setCustomAirports] = useState((seed?.airports ?? (editing && initialCode === CUSTOM ? editing.airports : [])).join(' '))
  const [checked, setChecked] = useState<Set<string>>(() => new Set(editing ? editing.airports : seed ? seed.airports : []))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const entry = METRO_CATALOGUE.find((m) => m.code === select)
  const isCustom = select === CUSTOM
  // Member airports offered as checkboxes: the catalogue's, plus any the record already has.
  const offered = entry ? [...new Set([...entry.airports, ...(editing?.airports ?? [])])] : []

  const choose = (code: string) => {
    setSelect(code)
    setErrors({})
    const e = METRO_CATALOGUE.find((m) => m.code === code)
    setChecked(new Set(e ? e.airports : []))
  }
  const toggle = (a: string, on: boolean) =>
    setChecked((s) => {
      const n = new Set(s)
      if (on) n.add(a)
      else n.delete(a)
      return n
    })

  const name = entry?.name ?? (isCustom ? custom.name : '')
  const region = entry?.region ?? (isCustom ? custom.country : '')
  const cont = entry?.continent ?? (isCustom ? custom.continent : '')

  const submit = () => {
    if (!select) return toast.error('Please select a Metro Code.')
    const airports = isCustom ? customAirports.split(/[\s,]+/).filter(Boolean).map((a) => a.toUpperCase()) : offered.filter((a) => checked.has(a))
    if (airports.length === 0) return toast.error('Select at least one airport.')
    const input: MetroCityInput = isCustom
      ? { code: custom.code.trim().toUpperCase(), name: custom.name, country: custom.country, continent: custom.continent, airports }
      : { code: entry!.code, name: entry!.name, country: entry!.region, continent: entry!.continent, airports }
    save.mutate(
      { id: editing?.id, input },
      {
        onSuccess: (saved) => {
          toast.success(`${saved.code} ${editing ? 'updated' : 'created'}`)
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) {
            setErrors(fe)
            toast.error(Object.values(fe)[0] || err.message)
          } else toast.error(err.message)
        },
      },
    )
  }

  const field = (label: string, control: ReactNode, key?: string) => (
    <div className="field">
      <label>{label}</label>
      {control}
      {key && errors[key] && <div className="field-error">{errors[key]}</div>}
    </div>
  )

  return (
    <Modal show onHide={onClose} size="lg" centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>
          <i className={`${editing ? 'fa-regular fa-pen-to-square' : 'fa-solid fa-city'} me-2`} /> {editing ? 'Edit Metropolitan City' : 'Create Metropolitan City'}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <form onSubmit={(e) => { e.preventDefault(); submit() }}>
          <div className="field-grid">
            {field(
              'Metro Code *',
              <select className="input-app" required value={select} disabled={!!editing} onChange={(e) => choose(e.target.value)}>
                <option value="">-- Select Metro Code --</option>
                {METRO_CATALOGUE.map((m) => (
                  <option key={m.code} value={m.code} disabled={usedCodes.has(m.code) && m.code !== editing?.code}>
                    {m.code} - {m.name}{usedCodes.has(m.code) && m.code !== editing?.code ? ' (already added)' : ''}
                  </option>
                ))}
                {(!editing || initialCode === CUSTOM) && <option value={CUSTOM}>Other (enter manually)</option>}
              </select>,
              'code',
            )}
            {field(
              'City Name',
              isCustom ? <input type="text" className="input-app" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="e.g. Houston" /> : <input type="text" className="input-app" readOnly placeholder="Auto-filled" value={name} />,
              'name',
            )}
            {isCustom &&
              field('Metro Code (IATA)', <input type="text" className="input-app" maxLength={3} value={custom.code} disabled={!!editing} onChange={(e) => setCustom({ ...custom, code: e.target.value.toUpperCase() })} placeholder="e.g. HOU" />, 'code')}
            {field(
              'Region / Country',
              isCustom ? <input type="text" className="input-app" value={custom.country} onChange={(e) => setCustom({ ...custom, country: e.target.value })} /> : <input type="text" className="input-app" readOnly placeholder="Auto-filled" value={region} />,
              'country',
            )}
            {field(
              'Continent',
              isCustom ? (
                <select className="input-app" value={custom.continent} onChange={(e) => setCustom({ ...custom, continent: e.target.value as Continent })}>
                  {CONTINENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              ) : (
                <input type="text" className="input-app" readOnly placeholder="Auto-filled" value={cont} />
              ),
              'continent',
            )}
          </div>
          <div className="field">
            <label>Select Airports (IATA) to include</label>
            {isCustom ? (
              <input type="text" className="input-app" value={customAirports} onChange={(e) => setCustomAirports(e.target.value)} placeholder="IATA codes separated by spaces, e.g. IAH HOU" />
            ) : (
              <div className="mc-airport-checks">
                {entry ? (
                  offered.map((a) => (
                    <label className="check-row" key={a}>
                      <input type="checkbox" id={`airport_${a}`} checked={checked.has(a)} onChange={(e) => toggle(a, e.target.checked)} />
                      <span>{a}</span>
                    </label>
                  ))
                ) : (
                  <div className="text-muted">Select a metro code to see available airports</div>
                )}
              </div>
            )}
            {errors.airports && <div className="field-error">{errors.airports}</div>}
          </div>
        </form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button variant="primary" onClick={submit} disabled={save.isPending}><i className="fa-regular fa-floppy-disk me-2" /> {save.isPending ? 'Saving…' : 'Save City'}</Button>
      </Modal.Footer>
    </Modal>
  )
}
