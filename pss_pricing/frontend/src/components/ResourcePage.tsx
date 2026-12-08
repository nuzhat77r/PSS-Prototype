import { useState, type ReactNode } from 'react'
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import type { ListFilters, MasterStatus, Paginated } from '@/api/crud'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import type { SelectOption } from './SearchableSelect'
import { StatusBadge } from './Badges'
import { ConfirmModal } from './ConfirmModal'
import { DataTable, type Column } from './DataTable'
import { HistoryModal } from './HistoryView'
import { PageHeader } from './PageHeader'
import { Pagination } from './Pagination'
import { StatusModal } from './StatusModal'
import { useToast } from './Toast'

export interface FilterDef {
  key: string
  label: string
  type?: 'text' | 'select'
  options?: readonly (string | SelectOption)[]
  placeholder?: string
  upper?: boolean
}

// oxlint-disable-next-line react/only-export-components
export const STATUS_FILTER: FilterDef = { key: 'status', label: 'Status', type: 'select', options: ['DRAFT', 'ACTIVE', 'INACTIVE'], placeholder: 'All status' }
// oxlint-disable-next-line react/only-export-components
export const ACTIVE_FILTER: FilterDef = { key: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'INACTIVE'], placeholder: 'All status' }

/** The parts of crudHooks() the page needs (structural, so any resource fits). */
interface ResourceLike<T> {
  client: { list: (f: ListFilters) => Promise<Paginated<T>> }
  useList: (f: ListFilters, enabled?: boolean) => UseQueryResult<Paginated<T>>
  useSetStatus: () => UseMutationResult<T, Error, { id: number; status: MasterStatus }>
  useRemove: () => UseMutationResult<void, Error, number>
}

interface Row {
  id: number
  status?: string
}

export interface ResourcePageProps<T extends Row> {
  title: string
  icon: string
  subtitle?: ReactNode
  resource: ResourceLike<T>
  /** History entity name (GET /history?entity=…). */
  entity: string
  label: (row: T) => string
  columns: Column<T>[]
  filters?: FilterDef[]
  newLabel?: string
  onNew?: () => void
  onEdit?: (row: T) => void
  /** Status values for PATCH /status; null hides the status column (collections without status). */
  statuses?: readonly string[] | null
  canDelete?: boolean | ((row: T) => boolean)
  rowActions?: (row: T) => ReactNode
  headerActions?: ReactNode
  /** Rendered between the filters and the table. */
  children?: ReactNode
  pageSize?: number
  exportName?: string
  /** Fixed query parameters (e.g. kind=SSR). */
  baseQuery?: ListFilters
  /** Initial filter values (e.g. from the URL). */
  initialValues?: Record<string, string>
}

type Dialog<T> = { kind: 'status'; row: T } | { kind: 'delete'; row: T } | { kind: 'history'; row?: T } | null

const csvValue = (v: unknown): string | number => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : typeof v === 'number' ? v : String(v))

/** Standard list screen: filters, paged table, status change, delete, history, CSV export. */
export function ResourcePage<T extends Row>(props: ResourcePageProps<T>) {
  const { title, icon, subtitle, resource, entity, label, columns, filters = [], newLabel, onNew, onEdit, statuses = ['DRAFT', 'ACTIVE', 'INACTIVE'], canDelete = true, rowActions, headerActions, children, pageSize = 15, exportName, baseQuery, initialValues } = props
  const [values, setValues] = useState<Record<string, string>>(() => initialValues ?? {})
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<Dialog<T>>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const toast = useToast()

  const debounced = useDebouncedValue(values, 250)
  const query: ListFilters = { ...baseQuery, ...debounced, page, pageSize }
  const { data, isFetching, error } = resource.useList(query)
  const setStatus = resource.useSetStatus()
  const remove = resource.useRemove()

  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / pageSize))

  const update = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    setPage(1)
  }

  const handleExport = async () => {
    try {
      const all = await resource.client.list({ ...baseQuery, ...debounced, page: 1, pageSize: 1000 })
      const keys = [...new Set(all.items.flatMap((r) => Object.keys(r as object)))]
      exportCsv(
        `${exportName ?? entity}.csv`,
        keys.map((k) => ({ header: k, value: (r: T) => csvValue((r as Record<string, unknown>)[k]) })),
        all.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const allColumns: Column<T>[] = [
    ...columns,
    ...(statuses
      ? [
          {
            key: 'status',
            header: 'Status',
            align: 'center' as const,
            render: (r: T) => (
              <StatusBadge
                status={r.status ?? ''}
                onClick={() => {
                  setStatusError(null)
                  setDialog({ kind: 'status', row: r })
                }}
              />
            ),
          },
        ]
      : []),
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '150px',
      render: (r) => (
        <div className="action-cell">
          {rowActions?.(r)}
          {onEdit && (
            <button className="action-btn action-btn-edit" title="Edit" onClick={() => onEdit(r)}>
              <i className="fa-solid fa-pencil" />
            </button>
          )}
          <button className="action-btn action-btn-view" title="History" onClick={() => setDialog({ kind: 'history', row: r })}>
            <i className="fa-solid fa-clock-rotate-left" />
          </button>
          {(typeof canDelete === 'function' ? canDelete(r) : canDelete) && (
            <button className="action-btn action-btn-delete" title="Delete" onClick={() => setDialog({ kind: 'delete', row: r })}>
              <i className="fa-solid fa-trash" />
            </button>
          )}
        </div>
      ),
    },
  ]

  const active = Object.values(values).some(Boolean)

  return (
    <>
      <PageHeader
        icon={icon}
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {onNew && (
              <button className="btn-app btn-app-primary" onClick={onNew}>
                <i className="fa-solid fa-plus" /> {newLabel ?? 'New'}
              </button>
            )}
            {headerActions}
            <button className="btn-app btn-app-info" onClick={() => setDialog({ kind: 'history' })}>
              <i className="fa-solid fa-clock-rotate-left" /> History
            </button>
            <button className="btn-app btn-app-outline" onClick={handleExport}>
              <i className="fa-solid fa-download" /> Export
            </button>
          </>
        }
      />

      {filters.length > 0 && (
        <section className="panel panel-body search-panel">
          <h2 className="panel-title">
            <i className="fa-solid fa-magnifying-glass" /> Search &amp; Filter
            {active && (
              <button
                className="btn btn-link btn-sm ms-auto p-0"
                onClick={() => {
                  setValues({})
                  setPage(1)
                }}
              >
                Clear filters
              </button>
            )}
          </h2>
          <div className="filter-grid">
            {filters.map((f) => (
              <div className="filter-group" key={f.key}>
                <label htmlFor={`f-${f.key}`}>{f.label}</label>
                {f.type === 'select' ? (
                  <select id={`f-${f.key}`} className="input-app" value={values[f.key] ?? ''} onChange={(e) => update(f.key, e.target.value)}>
                    <option value="">{f.placeholder ?? 'All'}</option>
                    {f.options?.map((o) => {
                      const v = typeof o === 'string' ? o : o.value
                      const l = typeof o === 'string' ? o.charAt(0) + o.slice(1).toLowerCase() : o.hint ? `${o.label} - ${o.hint}` : o.label
                      return (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      )
                    })}
                  </select>
                ) : (
                  <input
                    id={`f-${f.key}`}
                    className="input-app"
                    placeholder={f.placeholder}
                    value={values[f.key] ?? ''}
                    onChange={(e) => update(f.key, f.upper ? e.target.value.toUpperCase() : e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {children}

      <DataTable
        columns={allColumns}
        rows={data?.items}
        rowKey={(r) => r.id}
        loading={isFetching}
        error={error}
        emptyMessage={active ? 'No records match the current filters' : 'No records yet'}
        footer={<Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onPageChange={setPage} />}
      />

      {dialog?.kind === 'status' && statuses && (
        <StatusModal
          key={dialog.row.id}
          label={label(dialog.row)}
          current={dialog.row.status ?? ''}
          statuses={statuses}
          busy={setStatus.isPending}
          error={statusError}
          onCancel={() => setDialog(null)}
          onConfirm={(status) =>
            setStatus.mutate(
              { id: dialog.row.id, status: status as MasterStatus },
              {
                onSuccess: () => {
                  toast.success(`${label(dialog.row)} is now ${status}`)
                  setDialog(null)
                },
                onError: (e) => setStatusError(e.message),
              },
            )
          }
        />
      )}

      <ConfirmModal
        show={dialog?.kind === 'delete'}
        title="Confirm Delete"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.kind !== 'delete') return
          const row = dialog.row
          remove.mutate(row.id, {
            onSuccess: () => {
              toast.success(`${label(row)} deleted`)
              setDialog(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }}
      >
        <p className="mb-0">
          Delete <strong>{dialog?.kind === 'delete' ? label(dialog.row) : ''}</strong>? This cannot be undone (history is kept). Consider making it INACTIVE instead.
        </p>
      </ConfirmModal>

      <HistoryModal
        show={dialog?.kind === 'history'}
        onHide={() => setDialog(null)}
        title={dialog?.kind === 'history' && dialog.row ? label(dialog.row) : title}
        entity={entity}
        id={dialog?.kind === 'history' ? dialog.row?.id : undefined}
      />
    </>
  )
}
