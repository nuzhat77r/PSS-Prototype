import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { aircraftTypesApi, referenceApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { AircraftModel, AircraftType, AircraftTypeFilters, AircraftTypeInput } from '@/api/types'
import { ConfirmModal } from '@/components/ConfirmModal'
import { useToast } from '@/components/Toast'
import { GoToPager } from '@/features/aircraft-shared/GoToPager'
import { noteExport } from '@/features/aircraft-shared/format'
import { TimelineLogModal, type TimelineVariant } from '@/features/aircraft-shared/TimelineLogModal'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'
import './aircraft-types.css'

const ENTITY = 'aircraft-type'
const hooks = crudHooks<AircraftType, AircraftTypeInput, AircraftTypeFilters>(ENTITY, aircraftTypesApi)
const FULL_ROWS = 15
const DEFAULT_WEIGHTS = { manWeight: '75', womanWeight: '70', childWeight: '35', infantWeight: '10' }

const LOG_VARIANT: TimelineVariant = {
  subtitle: 'Track all aircraft type configuration changes',
  searchPlaceholder: 'Search logs…',
  categories: [
    { key: 'added', stat: 'Added', tab: 'Added' },
    { key: 'edited', stat: 'Edited', tab: 'Edited' },
    { key: 'deleted', stat: 'Deleted', tab: 'Deleted' },
    { key: 'export', stat: 'Exports', tab: 'Export' },
  ],
  titleFor: (c) => ({ added: 'Aircraft Type Added', edited: 'Aircraft Type Edited', deleted: 'Aircraft Type Deleted', export: 'Data Exported' })[c],
  exportFileName: 'ActivityLog',
}

type Editing = { mode: 'add' } | { mode: 'edit'; row: AircraftType } | null

export function AircraftTypesPage() {
  const [input, setInput] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<AircraftType | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [splitRows, setSplitRows] = useState(11)
  const dataRef = useRef<HTMLDivElement>(null)
  const toast = useToast()
  const qc = useQueryClient()

  const { data, isFetching, error } = hooks.useList({ pageSize: 1000 })
  const remove = hooks.useRemove()
  // Newest first; the seeded ones (all created together) keep their original order, like the prototype.
  const rows = useMemo(() => [...(data?.items ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id - b.id), [data])

  // Search by code or description; typing searches after a short pause, Enter / the Search button right away.
  useEffect(() => {
    const t = setTimeout(() => setTerm(input.trim().toLowerCase()), 300)
    return () => clearTimeout(t)
  }, [input])
  useEffect(() => setPage(1), [term])

  const filtered = useMemo(() => (term ? rows.filter((r) => r.code.toLowerCase().includes(term) || r.description.toLowerCase().includes(term)) : rows), [rows, term])

  const split = editing !== null
  const perPage = split ? splitRows : FULL_ROWS
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * perPage, current * perPage)

  // In the split view, show as many rows as fit the table area (row ~49px, header ~46px), like the prototype.
  useEffect(() => {
    if (!split || !dataRef.current) return
    const el = dataRef.current
    const fit = () => {
      const header = el.querySelector('thead')
      const headerH = header ? (header as HTMLElement).offsetHeight : 46
      const fitted = Math.max(5, Math.floor((el.clientHeight - headerH) / 49) + 1)
      setSplitRows((prev) => (prev === fitted ? prev : fitted))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [split])

  const handleExport = () => {
    exportCsv(
      'aircraft_types.csv',
      [
        { header: 'Aircraft Type Code', value: (r: AircraftType) => r.code },
        { header: 'Aircraft Type Description', value: (r) => r.description },
        { header: 'Man Weight (kg)', value: (r) => r.manWeight },
        { header: 'Woman Weight (kg)', value: (r) => r.womanWeight },
        { header: 'Child Weight (kg)', value: (r) => r.childWeight },
        { header: 'Infant Weight (kg)', value: (r) => r.infantWeight },
      ],
      filtered,
    )
    void noteExport(ENTITY, 'Data Exported', `${filtered.length} aircraft types exported to CSV`).then(() => qc.invalidateQueries({ queryKey: ['activity-logs', ENTITY] }))
  }

  const titleBar = (
    <div className="at-titlebar">
      <h2 className="at-title">Aircraft Types</h2>
      <div className="at-search">
        <button type="button" className="at-btn" onClick={() => setEditing({ mode: 'add' })}>
          <i className="fa-solid fa-plus" />
          Add Aircraft Type
        </button>
        <input
          type="text"
          className="at-search-input"
          placeholder="Search by Code or Description..."
          autoComplete="off"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyUp={(e) => e.key === 'Enter' && setTerm(input.trim().toLowerCase())}
        />
        <button type="button" className="at-search-btn" onClick={() => setTerm(input.trim().toLowerCase())}>
          <i className="fa-solid fa-search" />
          Search
        </button>
        {term && (
          <button
            type="button"
            className="at-clear-btn"
            onClick={() => {
              setInput('')
              setTerm('')
            }}
          >
            <i className="fa-solid fa-times" />
            Clear
          </button>
        )}
        <button type="button" className="at-btn secondary" onClick={() => setShowLogs(true)}>
          <i className="fa-solid fa-history" />
          Activity Logs
        </button>
        <button type="button" className="at-btn secondary" onClick={handleExport}>
          <i className="fa-solid fa-download" />
          Export
        </button>
      </div>
    </div>
  )

  const table = (
    <>
      <div className="at-data" ref={dataRef} style={{ opacity: isFetching && data ? 0.6 : 1 }}>
        <table className="at-table">
          <thead>
            <tr>
              <th>Aircraft Type Description</th>
              <th>Aircraft Type Code</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r) => (
              <tr key={r.id}>
                <td>
                  <span className="at-desc" title={r.description}>{r.description}</span>
                </td>
                <td>
                  <span className="at-code">{r.code}</span>
                </td>
                <td>
                  <div className="at-row-btns">
                    <button type="button" className="at-row-btn edit" onClick={() => setEditing({ mode: 'edit', row: r })}>
                      <i className="fa-solid fa-edit" /> Edit
                    </button>
                    <button type="button" className="at-row-btn delete" onClick={() => setDeleting(r)}>
                      <i className="fa-solid fa-trash" /> Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {split && pageRows.length > 0 && pageRows.length < perPage &&
              Array.from({ length: perPage - pageRows.length }, (_, i) => (
                <tr key={`pad-${i}`}>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                </tr>
              ))}
          </tbody>
        </table>
        {error ? (
          <div className="at-empty" style={{ color: '#b91c1c' }}><i className="fa-solid fa-triangle-exclamation" />{error.message}</div>
        ) : data && filtered.length === 0 ? (
          <div className="at-empty">
            <i className="fa-solid fa-plane-slash" />
            <p>No aircraft types found matching your search criteria.</p>
          </div>
        ) : null}
      </div>
      <GoToPager page={current} pageSize={perPage} total={filtered.length} onPageChange={setPage} emptyText="No results found" />
    </>
  )

  return (
    <div className="at-page">
      {split ? (
        <div className="at-split">
          <div className="at-table-card">
            {titleBar}
            {table}
          </div>
          <AircraftTypeForm
            key={editing.mode === 'edit' ? editing.row.id : 'add'}
            row={editing.mode === 'edit' ? editing.row : undefined}
            onClose={() => setEditing(null)}
            onSaved={() => setPage(1)}
          />
        </div>
      ) : (
        <div className="at-full">
          {titleBar}
          {table}
        </div>
      )}

      <ConfirmModal
        show={deleting !== null}
        title="Confirm Delete"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`Aircraft Type deleted: ${deleting.code} - ${deleting.description}`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p>Are you sure you want to delete this aircraft type? This action cannot be undone.</p>
        {deleting && (
          <>
            <p><strong>Aircraft Type Code:</strong> {deleting.code}</p>
            <p className="mb-0"><strong>Aircraft Type Description:</strong> {deleting.description}</p>
          </>
        )}
      </ConfirmModal>

      <TimelineLogModal show={showLogs} onHide={() => setShowLogs(false)} entityType={ENTITY} variant={LOG_VARIANT} />
    </div>
  )
}

interface FormProps {
  row?: AircraftType
  onClose: () => void
  onSaved: () => void
}

type Weights = typeof DEFAULT_WEIGHTS
const WEIGHT_FIELDS = [
  { key: 'manWeight', label: 'Man weight' },
  { key: 'childWeight', label: 'Child weight' },
  { key: 'womanWeight', label: 'Woman weight' },
  { key: 'infantWeight', label: 'Infant weight' },
] as const

function AircraftTypeForm({ row, onClose, onSaved }: FormProps) {
  const [code, setCode] = useState(row?.code ?? '')
  const [weights, setWeights] = useState<Weights>(
    row
      ? { manWeight: String(row.manWeight), womanWeight: String(row.womanWeight), childWeight: String(row.childWeight), infantWeight: String(row.infantWeight) }
      : DEFAULT_WEIGHTS,
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = hooks.useSave()
  const toast = useToast()
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })

  const submit = () => {
    if (!code) {
      setErrors({ code: 'Please select an aircraft type' })
      toast.error('Please select an aircraft type')
      return
    }
    if (WEIGHT_FIELDS.some((w) => weights[w.key].trim() === '' || Number.isNaN(parseFloat(weights[w.key])))) {
      setErrors(Object.fromEntries(WEIGHT_FIELDS.filter((w) => weights[w.key].trim() === '' || Number.isNaN(parseFloat(weights[w.key]))).map((w) => [w.key, 'Required'])))
      toast.error('Please fill in all weight fields')
      return
    }
    const body: AircraftTypeInput = {
      code,
      manWeight: parseFloat(weights.manWeight),
      womanWeight: parseFloat(weights.womanWeight),
      childWeight: parseFloat(weights.childWeight),
      infantWeight: parseFloat(weights.infantWeight),
    }
    save.mutate(
      { id: row?.id, input: body },
      {
        onSuccess: (saved) => {
          toast.success(`Aircraft Type ${row ? 'updated' : 'added'}: ${saved.code} - ${saved.description}`)
          if (!row) onSaved()
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (err.message && /already exist/i.test(Object.values(fe ?? {}).join(' ') + err.message)) toast.error('This aircraft type already exists! Use edit instead.')
          else if (fe) setErrors(fe)
          else toast.error(err.message)
        },
      },
    )
  }

  return (
    <div className="at-form-card">
      <div className="at-form-head">
        <h3 className="at-form-title">Add / Modify an aircraft type</h3>
        <button type="button" className="at-close" onClick={onClose} aria-label="Close form">
          <i className="fa-solid fa-times" />
        </button>
      </div>
      <div className="at-form-body">
        <div className="at-form-group">
          <label className="at-label required">Aircraft type</label>
          <AircraftTypeSelect models={models.data ?? []} value={code} onChange={(v) => { setCode(v); setErrors((e) => ({ ...e, code: '' })) }} invalid={!!errors.code} />
          {errors.code && <div className="at-error">{errors.code}</div>}
        </div>
        <div className="at-form-group">
          <label className="at-label required">Average weight (Kg)</label>
          <div className="at-weights">
            {WEIGHT_FIELDS.map((w) => (
              <div className="at-weight" key={w.key}>
                <label htmlFor={`at-${w.key}`}>{w.label} *</label>
                <input
                  id={`at-${w.key}`}
                  type="number"
                  min={0}
                  step={0.1}
                  className={errors[w.key] ? 'invalid' : ''}
                  value={weights[w.key]}
                  onChange={(e) => {
                    setWeights((s) => ({ ...s, [w.key]: e.target.value }))
                    setErrors((er) => ({ ...er, [w.key]: '' }))
                  }}
                />
                <span className="at-weight-unit">Kg</span>
              </div>
            ))}
          </div>
          {Object.entries(errors).filter(([k, v]) => v && k !== 'code').map(([k, v]) => (
            <div className="at-error" key={k}>{v}</div>
          ))}
        </div>
      </div>
      <div className="at-form-foot">
        <button type="button" className="at-form-btn secondary" onClick={onClose} disabled={save.isPending}>Cancel</button>
        <button type="button" className="at-form-btn primary" onClick={submit} disabled={save.isPending}>Save</button>
      </div>
    </div>
  )
}

/** The prototype's searchable dropdown: "CODE - Description" options with a search box. */
function AircraftTypeSelect({ models, value, onChange, invalid }: { models: AircraftModel[]; value: string; onChange: (code: string) => void; invalid: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const wrap = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const selected = models.find((m) => m.code === value)

  useEffect(() => {
    const onDoc = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('click', onDoc)
    return () => document.removeEventListener('click', onDoc)
  }, [])
  useEffect(() => {
    if (open) {
      setQ('')
      search.current?.focus()
    }
  }, [open])

  const needle = q.toLowerCase()
  const filtered = models.filter((m) => m.code.toLowerCase().includes(needle) || m.description.toLowerCase().includes(needle))
  return (
    <div ref={wrap} className={`at-select${open ? ' open' : ''}${invalid ? ' invalid' : ''}`}>
      <div
        className="at-select-trigger"
        tabIndex={0}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen(true)
          }
          if (e.key === 'Escape') setOpen(false)
        }}
      >
        <span className={`at-select-text${selected ? '' : ' placeholder'}`}>{selected ? `${selected.code} - ${selected.description}` : 'Select an aircraft type'}</span>
        <i className="fas fa-chevron-down at-select-arrow" />
      </div>
      <div className="at-select-dropdown">
        <div className="at-select-search">
          <i className="fas fa-search" />
          <input ref={search} type="text" placeholder="Search aircraft type..." autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="at-options">
          {filtered.length === 0 ? (
            <div className="at-no-results"><i className="fas fa-search" />No aircraft found</div>
          ) : (
            filtered.map((m) => (
              <div
                key={m.code}
                className={`at-option${m.code === value ? ' selected' : ''}`}
                onClick={() => {
                  onChange(m.code)
                  setOpen(false)
                }}
              >
                <span className="at-opt-code">{m.code}</span>
                <span>{m.description}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
