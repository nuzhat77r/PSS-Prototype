import { useMemo, useState, type ReactNode } from 'react'
import { metroCitiesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { Continent, MetroCity, MetroCityFilters, MetroCityInput } from '@/api/types'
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

  // The prototype searches, filters and pages the whole list in the browser (25 rows).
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
  const start = (current - 1) * ROWS_PER_PAGE + 1
  const end = Math.min(current * ROWS_PER_PAGE, filtered.length)

  // Page numbers: up to 5 around the current page.
  const numbers = (() => {
    if (totalPages < 1) return []
    let s = Math.max(1, current - 2)
    let e = Math.min(totalPages, current + 2)
    if (current <= 3) e = Math.min(5, totalPages)
    if (current > totalPages - 3) s = Math.max(1, totalPages - 4)
    return Array.from({ length: e - s + 1 }, (_, i) => s + i)
  })()

  const removeAirport = (city: MetroCity, code: string) => {
    const airports = city.airports.filter((a) => a !== code)
    if (airports.length === 0) return toast.error('A metropolitan city needs at least one airport')
    save.mutate(
      { id: city.id, input: { code: city.code, name: city.name, country: city.country, continent: city.continent, airports } },
      { onSuccess: () => toast.success(`${code} removed from ${city.code}`), onError: (e) => toast.error(e.message) },
    )
  }

  return (
    <div className="ua-mc">
      <div className="metro-header">
        <h2><i className="fa-solid fa-city" /> Metropolitan City</h2>
        <div>
          <button className="btn btn-primary-custom" onClick={() => setDraft({ mode: 'add' })}><i className="fa-solid fa-plus" /> New Metropolitan City</button>
          <button className="btn btn-activity-log ms-2" onClick={() => setShowLogs(true)}><i className="fa-regular fa-clock me-2" /> Activity Log</button>
        </div>
      </div>

      <div className="metro-card">
        <div className="search-section">
          <div className="search-box">
            <i className="fa-solid fa-magnifying-glass" />
            <input type="text" placeholder="Search by Metro Code, City, Country..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="d-flex gap-2 flex-wrap">
            {CONTINENT_FILTERS.map((c) => (
              <span key={c.value} className={`filter-badge${continent === c.value ? ' active' : ''}`} onClick={() => { setContinent(c.value); setPage(1) }}>{c.label}</span>
            ))}
          </div>
        </div>

        <div className="table-wrapper">
          <table className="table-metro">
            <thead>
              <tr>
                <th>City Name</th>
                <th>Country/Region</th>
                <th>Metro Code</th>
                <th>Airports (IATA)</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((city) => (
                <tr key={city.id}>
                  <td>{city.name}</td>
                  <td>{city.country}</td>
                  <td><span className="metro-code-badge">{city.code}</span></td>
                  <td>
                    {city.airports.map((a) => (
                      <span key={a}>
                        <span className="airport-tag">{a} <i className="fa-regular fa-circle-xmark" title="remove" onClick={() => removeAirport(city, a)} /></span>{' '}
                      </span>
                    ))}
                    <a href="#" className="add-airport-link" onClick={(e) => { e.preventDefault(); setDraft({ mode: 'edit', row: city }) }}><i className="fa-solid fa-plus" /> add</a>
                  </td>
                  <td className="action-icons">
                    <span className="action-icon-btn edit" title="edit" onClick={() => setDraft({ mode: 'edit', row: city })}><i className="fa-regular fa-pen-to-square" /></span>
                    <span className="action-icon-btn delete" title="delete" onClick={() => setConfirm({ kind: 'delete', row: city })}><i className="fa-regular fa-trash-can" /></span>
                    <span className="action-icon-btn duplicate" title="duplicate" onClick={() => setConfirm({ kind: 'duplicate', row: city })}><i className="fa-regular fa-copy" /></span>
                  </td>
                </tr>
              ))}
              {data && pageRows.length === 0 && (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24, color: '#94a3b8' }}>No metropolitan cities match the current filters</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination-advanced">
          <div className="pagination-info">{filtered.length > 0 ? `Showing ${start}–${end} of ${filtered.length}` : 'No entries'}</div>
          <div className="pagination-metro">
            <div className="page-item"><span className="page-link" title="First" onClick={() => setPage(1)}><i className="fa-solid fa-angles-left" /></span></div>
            <div className="page-item"><span className="page-link" title="Previous" onClick={() => setPage(Math.max(1, current - 1))}><i className="fa-solid fa-chevron-left" /></span></div>
            {numbers.map((n) => (
              <div className="page-item" key={n}><span className={`page-link${n === current ? ' active' : ''}`} onClick={() => setPage(n)}>{n}</span></div>
            ))}
            <div className="page-item"><span className="page-link" title="Next" onClick={() => setPage(Math.min(totalPages, current + 1))}><i className="fa-solid fa-chevron-right" /></span></div>
            <div className="page-item"><span className="page-link" title="Last" onClick={() => setPage(totalPages)}><i className="fa-solid fa-angles-right" /></span></div>
          </div>
        </div>
      </div>

      {draft && <MetroModal key={`${draft.mode}-${draft.row?.id ?? draft.seed?.id ?? 'new'}`} draft={draft} all={all} onClose={() => setDraft(null)} />}

      {confirm && (
        <Swal
          icon={confirm.kind === 'delete' ? 'warning' : 'question'}
          title={confirm.kind === 'delete' ? 'Are you sure?' : 'Duplicate City?'}
          text={confirm.kind === 'delete' ? "You won't be able to revert this!" : 'Create a copy of this metropolitan city?'}
          confirmText={confirm.kind === 'delete' ? 'Yes, delete it!' : 'Yes, duplicate it!'}
          confirmColor={confirm.kind === 'delete' ? '#d33' : '#2d7a4b'}
          busy={remove.isPending}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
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
        />
      )}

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
    </div>
  )
}

/** SweetAlert-style confirmation (the prototype uses SweetAlert2). */
function Swal({ icon, title, text, confirmText, confirmColor, busy, onConfirm, onCancel }: { icon: 'warning' | 'question'; title: string; text: string; confirmText: string; confirmColor: string; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="swal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="swal-popup" role="alertdialog" aria-label={title}>
        <div className={`swal-icon ${icon}`}>{icon === 'warning' ? '!' : '?'}</div>
        <h2 className="swal-title">{title}</h2>
        <div className="swal-text">{text}</div>
        <div className="swal-actions">
          <button className="swal-btn" style={{ background: confirmColor }} onClick={onConfirm} disabled={busy}>{confirmText}</button>
          <button className="swal-btn" style={{ background: '#3085d6' }} onClick={onCancel} disabled={busy}>Cancel</button>
        </div>
      </div>
    </div>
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
    <div className="col-md-6">
      <label className="form-label">{label}</label>
      {control}
      {key && errors[key] && <div className="ua-err">{errors[key]}</div>}
    </div>
  )

  return (
    <>
      <div className="modal fade show" style={{ display: 'block' }} tabIndex={-1} role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-dialog modal-dialog-centered modal-lg">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">
                <i className={`${editing ? 'fa-regular fa-pen-to-square' : 'fa-solid fa-city'} me-2`} /> {editing ? 'Edit Metropolitan City' : 'Create Metropolitan City'}
              </h5>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">
              <form onSubmit={(e) => { e.preventDefault(); submit() }}>
                <div className="row g-4">
                  {field(
                    'Metro Code *',
                    <select className="form-select" required value={select} disabled={!!editing} onChange={(e) => choose(e.target.value)}>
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
                    isCustom ? <input type="text" className="form-control" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="e.g. Houston" /> : <input type="text" className="form-control" readOnly placeholder="Auto-filled" value={name} />,
                    'name',
                  )}
                  {isCustom &&
                    field('Metro Code (IATA)', <input type="text" className="form-control" maxLength={3} value={custom.code} disabled={!!editing} onChange={(e) => setCustom({ ...custom, code: e.target.value.toUpperCase() })} placeholder="e.g. HOU" />, 'code')}
                  {field(
                    'Region / Country',
                    isCustom ? <input type="text" className="form-control" value={custom.country} onChange={(e) => setCustom({ ...custom, country: e.target.value })} /> : <input type="text" className="form-control" readOnly placeholder="Auto-filled" value={region} />,
                    'country',
                  )}
                  {field(
                    'Continent',
                    isCustom ? (
                      <select className="form-select" value={custom.continent} onChange={(e) => setCustom({ ...custom, continent: e.target.value as Continent })}>
                        {CONTINENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    ) : (
                      <input type="text" className="form-control" readOnly placeholder="Auto-filled" value={cont} />
                    ),
                    'continent',
                  )}
                  <div className="col-12">
                    <label className="form-label">Select Airports (IATA) to include</label>
                    {isCustom ? (
                      <input type="text" className="form-control" value={customAirports} onChange={(e) => setCustomAirports(e.target.value)} placeholder="IATA codes separated by spaces, e.g. IAH HOU" />
                    ) : (
                      <div className="airport-checkbox-group">
                        {entry ? (
                          offered.map((a) => (
                            <div className="form-check airport-check-item" key={a}>
                              <input className="form-check-input" type="checkbox" id={`airport_${a}`} checked={checked.has(a)} onChange={(e) => toggle(a, e.target.checked)} />
                              <label className="form-check-label" htmlFor={`airport_${a}`}>{a}</label>
                            </div>
                          ))
                        ) : (
                          <div className="text-muted">Select a metro code to see available airports</div>
                        )}
                      </div>
                    )}
                    {errors.airports && <div className="ua-err">{errors.airports}</div>}
                  </div>
                </div>
              </form>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-smart-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
              <button type="button" className="btn btn-smart" onClick={submit} disabled={save.isPending}><i className="fa-regular fa-floppy-disk me-2" /> {save.isPending ? 'Saving…' : 'Save City'}</button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show" />
    </>
  )
}
