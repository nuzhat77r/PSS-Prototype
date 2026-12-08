import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { aircraftTypesApi, referenceApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { AircraftType, AircraftTypeFilters, AircraftTypeInput } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SidePanel, SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { noteExport } from '@/features/aircraft-shared/format'
import { paginate } from '@/features/aircraft-shared/GoToPager'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'

const ENTITY = 'aircraft-type'
const hooks = crudHooks<AircraftType, AircraftTypeInput, AircraftTypeFilters>(ENTITY, aircraftTypesApi)
const PAGE_SIZE = 15
const DEFAULT_WEIGHTS = { manWeight: '75', womanWeight: '70', childWeight: '35', infantWeight: '10' }

const WEIGHTS = [
  { key: 'manWeight', label: 'Man' },
  { key: 'womanWeight', label: 'Woman' },
  { key: 'childWeight', label: 'Child' },
  { key: 'infantWeight', label: 'Infant' },
] as const

type Editing = { mode: 'add' } | { mode: 'edit'; row: AircraftType } | null

export function AircraftTypesPage() {
  const [input, setInput] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<AircraftType | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const qc = useQueryClient()

  const { data, isFetching, error } = hooks.useList({ pageSize: 1000 })
  const remove = hooks.useRemove()
  // Newest first; the seeded ones (all created together) keep their original order.
  const sorted = useMemo(() => [...(data?.items ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id - b.id), [data])

  // Search by code or description; typing searches after a short pause, Enter / the Search button right away.
  useEffect(() => {
    const t = setTimeout(() => setTerm(input.trim().toLowerCase()), 300)
    return () => clearTimeout(t)
  }, [input])
  useEffect(() => setPage(1), [term])

  const filtered = useMemo(() => (term ? sorted.filter((r) => r.code.toLowerCase().includes(term) || r.description.toLowerCase().includes(term)) : sorted), [sorted, term])
  const { rows, page: current } = paginate(filtered, page, PAGE_SIZE)

  const handleExport = () => {
    exportCsv(
      'aircraft_types.csv',
      [
        { header: 'Aircraft Type Code', value: (r: AircraftType) => r.code },
        { header: 'Aircraft Type Description', value: (r) => r.description },
        ...WEIGHTS.map((w) => ({ header: `${w.label} Weight (kg)`, value: (r: AircraftType) => r[w.key] })),
      ],
      filtered,
    )
    void noteExport(ENTITY, 'Data Exported', `${filtered.length} aircraft types exported to CSV`).then(() => qc.invalidateQueries({ queryKey: ['activity-logs', ENTITY] }))
  }

  const compact = editing !== null
  const columns: Column<AircraftType>[] = [
    { key: 'desc', header: 'Aircraft Type', render: (r) => <strong>{r.description}</strong> },
    { key: 'code', header: 'Code', align: 'center', render: (r) => r.code },
    ...(compact ? [] : WEIGHTS.map((w) => ({ key: w.key, header: `${w.label} kg`, align: 'right' as const, render: (r: AircraftType) => r[w.key] }))),
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '100px',
      render: (r) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit" onClick={() => setEditing({ mode: 'edit', row: r })}>
            <i className="fa-solid fa-pencil" />
          </button>
          <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDeleting(r)}>
            <i className="fa-solid fa-trash" />
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-plane"
        title="Aircraft Types"
        subtitle="Standard passenger weights per aircraft model, used for weight & balance."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}>
              <i className="fa-solid fa-plus" /> Add Aircraft Type
            </button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}>
              <i className="fa-solid fa-clock-rotate-left" /> Activity Logs
            </button>
            <button className="btn-app btn-app-outline" onClick={handleExport}>
              <i className="fa-solid fa-download" /> Export
            </button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="at-search">Search</label>
            <input
              id="at-search"
              className="input-app"
              placeholder="Search by Code or Description..."
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyUp={(e) => e.key === 'Enter' && setTerm(input.trim().toLowerCase())}
            />
          </div>
          <button type="button" className="btn-app btn-app-primary" onClick={() => setTerm(input.trim().toLowerCase())}>
            <i className="fa-solid fa-magnifying-glass" /> Search
          </button>
          {(term || input) && (
            <button type="button" className="btn-app btn-app-outline" onClick={() => { setInput(''); setTerm('') }}>
              <i className="fa-solid fa-xmark" /> Clear
            </button>
          )}
        </div>
      </section>

      <SplitLayout
        panel={
          editing && (
            <AircraftTypeForm
              key={editing.mode === 'edit' ? editing.row.id : 'add'}
              row={editing.mode === 'edit' ? editing.row : undefined}
              onClose={() => setEditing(null)}
              onSaved={() => setPage(1)}
            />
          )
        }
      >
        <DataTable
          columns={columns}
          rows={data ? rows : undefined}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No aircraft types found matching your search criteria."
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          footer={<Pagination page={current} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />}
        />
      </SplitLayout>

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

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Aircraft Types" entityType={ENTITY} />
    </>
  )
}

interface FormProps {
  row?: AircraftType
  onClose: () => void
  onSaved: () => void
}

type FormValues = { code: string } & Record<(typeof WEIGHTS)[number]['key'], string>

function AircraftTypeForm({ row, onClose, onSaved }: FormProps) {
  const [values, setValues] = useState<FormValues>(() => ({
    code: row?.code ?? '',
    manWeight: row ? String(row.manWeight) : DEFAULT_WEIGHTS.manWeight,
    womanWeight: row ? String(row.womanWeight) : DEFAULT_WEIGHTS.womanWeight,
    childWeight: row ? String(row.childWeight) : DEFAULT_WEIGHTS.childWeight,
    infantWeight: row ? String(row.infantWeight) : DEFAULT_WEIGHTS.infantWeight,
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = hooks.useSave()
  const toast = useToast()
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })

  const options = useMemo(
    () => (models.data ?? []).map((m) => ({ value: m.code, label: m.code, hint: m.description })),
    [models.data],
  )

  const set = (key: keyof FormValues, v: string) => {
    setValues((s) => ({ ...s, [key]: v }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  const submit = () => {
    if (!values.code) {
      setErrors({ code: 'Please select an aircraft type' })
      toast.error('Please select an aircraft type')
      return
    }
    const bad = WEIGHTS.filter((w) => values[w.key].trim() === '' || Number.isNaN(Number(values[w.key])))
    if (bad.length) {
      setErrors(Object.fromEntries(bad.map((w) => [w.key, `${w.label} weight is required`])))
      toast.error('Please fill in all weight fields')
      return
    }

    const input: AircraftTypeInput = {
      code: values.code,
      manWeight: Number(values.manWeight),
      womanWeight: Number(values.womanWeight),
      childWeight: Number(values.childWeight),
      infantWeight: Number(values.infantWeight),
    }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: (saved) => {
          toast.success(`Aircraft Type ${row ? 'updated' : 'added'}: ${saved.code} - ${saved.description}`)
          if (!row) onSaved()
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (/already exist/i.test(Object.values(fe ?? {}).join(' ') + err.message)) toast.error('This aircraft type already exists! Use edit instead.')
          else if (fe) setErrors(fe)
          else toast.error(err.message)
        },
      },
    )
  }

  return (
    <SidePanel
      title={row ? 'Edit Aircraft Type' : 'Add Aircraft Type'}
      subtitle={row ? `${row.code} - ${row.description}` : 'Add / Modify an aircraft type'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>
            {save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save
          </button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="at-code">Aircraft type *</label>
        <SearchableSelect
          id="at-code"
          options={options}
          value={values.code}
          onChange={(v) => set('code', v)}
          placeholder={models.isLoading ? 'Loading catalogue…' : 'Select an aircraft type'}
          invalid={!!errors.code}
        />
        {errors.code && <div className="field-error">{errors.code}</div>}
      </div>

      <div className="field-label mb-2" style={{ fontWeight: 600, color: 'var(--primary)', fontSize: '0.85rem' }}>Average weight (Kg) *</div>
      <div className="field-grid">
        {WEIGHTS.map((w) => (
          <div className="field" key={w.key}>
            <label htmlFor={`at-${w.key}`}>{w.label}</label>
            <div className="input-unit">
              <input
                id={`at-${w.key}`}
                type="number"
                inputMode="decimal"
                min="0"
                max="200"
                step="0.1"
                className={`input-app${errors[w.key] ? ' is-invalid' : ''}`}
                value={values[w.key]}
                onChange={(e) => set(w.key, e.target.value)}
              />
              <span>kg</span>
            </div>
            {errors[w.key] && <div className="field-error">{errors[w.key]}</div>}
          </div>
        ))}
      </div>
    </SidePanel>
  )
}
