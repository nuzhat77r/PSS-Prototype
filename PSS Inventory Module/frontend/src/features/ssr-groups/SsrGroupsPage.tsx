import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { referenceApi, ssrGroupsApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { SsrGroup, SsrGroupFilters, SsrGroupInput } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { CodeListInput } from '@/components/CodeListInput'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SidePanel, SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import './ssr-groups.css'
import { exportCsv } from '@/utils/exportCsv'

const ENTITY = 'ssr-group'
const hooks = crudHooks<SsrGroup, SsrGroupInput, SsrGroupFilters>(ENTITY, ssrGroupsApi)
const PAGE_SIZE = 15
const MAX_CHIPS = 8
type Editing = { mode: 'add' } | { mode: 'edit'; row: SsrGroup } | null

function useSsrCatalog() {
  const q = useQuery({ queryKey: ['reference', 'ssr-codes'], queryFn: referenceApi.ssrCodes, staleTime: Infinity })
  const byCode = useMemo(() => new Map((q.data ?? []).map((s) => [s.code, s.description])), [q.data])
  const options = useMemo(() => (q.data ?? []).map((s) => ({ value: s.code, label: s.code, hint: s.description })), [q.data])
  return { byCode, options }
}

export function SsrGroupsPage() {
  const [search, setSearch] = useState('')
  const [codes, setCodes] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<SsrGroup | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const catalog = useSsrCatalog()

  const debounced = useDebouncedValue(search, 250)
  const query: SsrGroupFilters = { search: debounced, codes: codes.join(','), page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = hooks.useList(query)
  const remove = hooks.useRemove()
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const handleExport = async () => {
    try {
      const rows = await ssrGroupsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'ssr_groups.csv',
        [
          { header: 'Group', value: (r: SsrGroup) => r.name },
          { header: 'Description', value: (r) => r.description },
          { header: 'SSR Codes', value: (r) => r.codes.join(' ') },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const columns: Column<SsrGroup>[] = [
    {
      key: 'name',
      header: 'SSR Group',
      render: (r) => (
        <div>
          <strong className="text-capitalize">{r.name}</strong>
          <div className="text-muted small">{r.description || `${r.codes.length} code${r.codes.length !== 1 ? 's' : ''}`}</div>
        </div>
      ),
    },
    {
      key: 'codes',
      header: 'SSR Codes',
      render: (r) => (
        <span className="code-chips">
          {r.codes.slice(0, MAX_CHIPS).map((c) => (
            <span key={c} className={`code-chip${codes.includes(c) ? ' known' : ''}`} style={{ paddingRight: 8 }} title={catalog.byCode.get(c)}>{c}</span>
          ))}
          {r.codes.length > MAX_CHIPS && <span className="code-chip" style={{ paddingRight: 8 }} title={r.codes.slice(MAX_CHIPS).join(', ')}>+{r.codes.length - MAX_CHIPS}</span>}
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
        icon="fa-solid fa-layer-group"
        title="SSR Stock Control"
        subtitle="Manage SSR (Special Service Request) groups for inventory control"
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> New SSR Group</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar ssr-toolbar">
          <div className="filter-group grow">
            <label htmlFor="ssr-search">SSR Group Name</label>
            <input id="ssr-search" className="input-app" placeholder="Enter SSR group name" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group grow">
            <label htmlFor="ssr-fcodes">SSR Code(s)</label>
            <CodeListInput id="ssr-fcodes" value={codes} onChange={(c) => { setCodes(c); setPage(1) }} suggestions={catalog.options} maxLength={4} allowUnknown={false} placeholder="Click to select SSR codes" />
            <div className="ssr-bulk">
              <button type="button" className="link-btn" onClick={() => { setCodes(catalog.options.map((o) => o.value)); setPage(1) }}>Select All</button>
              <button type="button" className="link-btn" onClick={() => { setCodes([]); setPage(1) }}>Deselect All</button>
            </div>
          </div>
        </div>
      </section>

      <SplitLayout ratio="3fr 2fr" panel={editing && <SsrGroupForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} />}>
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage={codes.length || search ? 'No SSR groups match the current filters' : 'No SSR groups found. Click "New SSR Group" to create one.'}
          isRowSelected={(r) => editing?.mode === 'edit' && editing.row.id === r.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        />
      </SplitLayout>

      <ConfirmModal
        show={deleting !== null}
        title="Delete SSR Group"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`Group "${deleting.name}" deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p className="mb-1">Are you sure you want to delete this SSR group?</p>
        <p className="mb-0 small text-muted">{deleting ? `Group: ${deleting.name} (${deleting.codes.join(', ')}). The SSR codes themselves are not affected.` : ''}</p>
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="SSR Management" entityType={ENTITY} />
    </>
  )
}

function SsrGroupForm({ row, onClose }: { row?: SsrGroup; onClose: () => void }) {
  const [v, setV] = useState<SsrGroupInput>(() => ({ name: row?.name ?? '', description: row?.description ?? '', codes: [...(row?.codes ?? [])] }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = hooks.useSave()
  const toast = useToast()
  const catalog = useSsrCatalog()
  const known = useMemo(() => new Set(catalog.byCode.keys()), [catalog.byCode])
  const set = <K extends keyof SsrGroupInput>(k: K, val: SsrGroupInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }

  const submit = () =>
    save.mutate(
      { id: row?.id, input: v },
      {
        onSuccess: (saved) => {
          toast.success(`Group "${saved.name}" ${row ? 'updated' : 'created'}`)
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) setErrors(fe)
          else toast.error(err.message)
        },
      },
    )

  return (
    <SidePanel
      title={row ? 'Edit SSR Group' : 'New SSR Group'}
      subtitle="Bundle SSR codes that are offered or handled together"
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save</button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="sg-name">SSR Group Name *</label>
        <input id="sg-name" className={`input-app${errors.name ? ' is-invalid' : ''}`} maxLength={60} placeholder="Enter SSR group name" value={v.name} onChange={(e) => set('name', e.target.value)} />
        {errors.name && <div className="field-error">{errors.name}</div>}
      </div>
      <div className="field">
        <label htmlFor="sg-desc">Description</label>
        <input id="sg-desc" placeholder="Enter description (optional)" className={`input-app${errors.description ? ' is-invalid' : ''}`} maxLength={200} value={v.description} onChange={(e) => set('description', e.target.value)} />
        {errors.description && <div className="field-error">{errors.description}</div>}
      </div>
      <div className="field">
        <label htmlFor="sg-codes">SSR Code(s) *</label>
        <CodeListInput id="sg-codes" value={v.codes} onChange={(c) => set('codes', c)} suggestions={catalog.options} known={known} knownTitle="Known SSR code" maxLength={4} allowUnknown={false} invalid={!!errors.codes} placeholder="Click to select SSR codes" />
        <div className="ssr-bulk">
          <button type="button" className="link-btn" onClick={() => set('codes', catalog.options.map((o) => o.value))}>Select All</button>
          <button type="button" className="link-btn" onClick={() => set('codes', [])}>Deselect All</button>
        </div>
        {errors.codes ? <div className="field-error">{errors.codes}</div> : <div className="field-hint">{v.codes.length} selected. Type part of a code or its description to search.</div>}
      </div>
      {v.codes.length > 0 && (
        <ul className="ssr-list">
          {v.codes.map((c) => (
            <li key={c}><strong>{c}</strong> {catalog.byCode.get(c) ?? <span className="text-danger">unknown code</span>}</li>
          ))}
        </ul>
      )}
    </SidePanel>
  )
}
