import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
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
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'

const ENTITY = 'aircraft-type'
const hooks = crudHooks<AircraftType, AircraftTypeInput, AircraftTypeFilters>(ENTITY, aircraftTypesApi)
const PAGE_SIZE = 15

const WEIGHTS = [
  { key: 'manWeight', label: 'Man' },
  { key: 'womanWeight', label: 'Woman' },
  { key: 'childWeight', label: 'Child' },
  { key: 'infantWeight', label: 'Infant' },
] as const

type Editing = { mode: 'add' } | { mode: 'edit'; row: AircraftType } | null

export function AircraftTypesPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<AircraftType | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()

  const debounced = useDebouncedValue(search, 250)
  const query: AircraftTypeFilters = { search: debounced, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = hooks.useList(query)
  const { data: all } = hooks.useList({ pageSize: 1000 })
  const remove = hooks.useRemove()

  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const handleExport = async () => {
    try {
      const rows = await aircraftTypesApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'aircraft_types.csv',
        [
          { header: 'Code', value: (r: AircraftType) => r.code },
          { header: 'Description', value: (r) => r.description },
          ...WEIGHTS.map((w) => ({ header: `${w.label} (kg)`, value: (r: AircraftType) => r[w.key] })),
          { header: 'Updated By', value: (r) => r.updatedBy },
          { header: 'Updated At', value: (r) => r.updatedAt },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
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
            <input id="at-search" className="input-app" placeholder="Aircraft type code or description" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
        </div>
      </section>

      <SplitLayout
        panel={
          editing && (
            <AircraftTypeForm
              key={editing.mode === 'edit' ? editing.row.id : 'add'}
              row={editing.mode === 'edit' ? editing.row : undefined}
              takenCodes={(all?.items ?? []).filter((r) => editing.mode !== 'edit' || r.id !== editing.row.id).map((r) => r.code)}
              onClose={() => setEditing(null)}
            />
          )
        }
      >
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No aircraft types match your search"
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        />
      </SplitLayout>

      <ConfirmModal
        show={deleting !== null}
        title="Delete Aircraft Type"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.code} - ${deleting.description} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p className="mb-0">
          Delete the weight configuration for <strong>{deleting?.code} - {deleting?.description}</strong>? This cannot be undone.
        </p>
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Aircraft Types" entityType={ENTITY} />
    </>
  )
}

interface FormProps {
  row?: AircraftType
  takenCodes: string[]
  onClose: () => void
}

type FormValues = { code: string } & Record<(typeof WEIGHTS)[number]['key'], string>

function AircraftTypeForm({ row, takenCodes, onClose }: FormProps) {
  const [values, setValues] = useState<FormValues>(() => ({
    code: row?.code ?? '',
    manWeight: row ? String(row.manWeight) : '',
    womanWeight: row ? String(row.womanWeight) : '',
    childWeight: row ? String(row.childWeight) : '',
    infantWeight: row ? String(row.infantWeight) : '',
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = hooks.useSave()
  const toast = useToast()
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })

  const options = useMemo(
    () => (models.data ?? []).map((m) => ({ value: m.code, label: m.code, hint: m.description, disabled: takenCodes.includes(m.code) })),
    [models.data, takenCodes],
  )

  const set = (key: keyof FormValues, v: string) => {
    setValues((s) => ({ ...s, [key]: v }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  const submit = () => {
    const local: Record<string, string> = {}
    if (!values.code) local.code = 'Select an aircraft type'
    for (const w of WEIGHTS) if (values[w.key] === '') local[w.key] = `${w.label} weight is required`
    if (Object.keys(local).length) return setErrors(local)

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
          toast.success(`${saved.code} - ${saved.description} ${row ? 'updated' : 'added'}`)
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) setErrors(fe)
          else toast.error(err.message)
        },
      },
    )
  }

  return (
    <SidePanel
      title={row ? 'Edit Aircraft Type' : 'Add Aircraft Type'}
      subtitle={row ? `${row.code} - ${row.description}` : 'One weight configuration per aircraft model'}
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
          placeholder={models.isLoading ? 'Loading catalogue…' : 'Search by IATA code or model name'}
          invalid={!!errors.code}
        />
        {errors.code ? <div className="field-error">{errors.code}</div> : <div className="field-hint">Models that already have weights are disabled.</div>}
      </div>

      <div className="field-label mb-2" style={{ fontWeight: 600, color: 'var(--primary)', fontSize: '0.85rem' }}>Average passenger weight *</div>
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
