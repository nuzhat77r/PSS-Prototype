import { useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { Link, useNavigate } from 'react-router-dom'
import { offerTemplatesApi } from '@/api/endpoints'
import type { OfferTemplate, OfferTemplateFilters, OfferTemplateInput } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { StatusBadge } from '@/components/Badges'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SidePanel, SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'
import { OFFER_ENTITY, offerHooks, useDuplicateTemplate } from './hooks'
import '../flight-schedules/flight-schedules.css'

const PAGE_SIZE = 15
const STATUS = { active: 'Active', inactive: 'Deactivated' } as const
type Editing = { mode: 'add' } | { mode: 'edit'; row: OfferTemplate } | null

const restrictionsSummary = (t: OfferTemplate) => {
  const r = t.restrictions
  const ac = r.aircraftTypes.filter((a) => a.status === 'authorized').map((a) => a.aircraftCode)
  const cp = r.cityPairs.filter((c) => c.status === 'authorized').map((c) => [c.origin, c.connection, c.destination].filter(Boolean).join('-'))
  return [ac.length ? ac.join(', ') : 'any aircraft', cp.length ? cp.join(', ') : 'any route', r.flightNumbers.length ? r.flightNumbers.join(', ') : 'any flight'].join(' · ')
}

export function OfferTemplatesPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<OfferTemplateFilters['status']>('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Editing>(null)
  const [deleting, setDeleting] = useState<OfferTemplate | null>(null)
  const [toggling, setToggling] = useState<OfferTemplate | null>(null)
  const [history, setHistory] = useState<OfferTemplate | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()

  const debounced = useDebouncedValue(search, 250)
  const query: OfferTemplateFilters = { search: debounced, status, page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = offerHooks.useList(query)
  const remove = offerHooks.useRemove()
  const setStatusMut = offerHooks.useSetStatus()
  const duplicate = useDuplicateTemplate()
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))

  const handleExport = async () => {
    try {
      const rows = await offerTemplatesApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'offer_templates.csv',
        [
          { header: 'ID', value: (t: OfferTemplate) => t.id },
          { header: 'Name', value: (t) => t.name },
          { header: 'Category', value: (t) => t.category },
          { header: 'Status', value: (t) => STATUS[t.status] },
          { header: 'Cabins', value: (t) => t.allocation.cabins.map((c) => c.cabinCode + c.capacity).join(' ') },
          { header: 'RBDs', value: (t) => t.allocation.rbds.map((r) => r.rbdCode).join(' ') },
          { header: 'Applies to', value: (t) => restrictionsSummary(t) },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const compact = editing !== null
  const columns: Column<OfferTemplate>[] = [
    { key: 'id', header: 'ID', align: 'center', width: '64px', render: (t) => <span className="text-muted">{t.id}</span> },
    { key: 'name', header: 'Offer Name', render: (t) => <div><strong>{t.name}</strong>{t.category && <div className="text-muted small">{t.category}</div>}</div> },
    ...(compact
      ? []
      : [
          {
            key: 'alloc',
            header: 'Settings',
            render: (t: OfferTemplate) =>
              t.allocation.cabins.length ? (
                <Link to={`/aircraft/offer-templates/${t.id}/settings`} className="text-decoration-none" title="Open settings">
                  <span className="cabin-chips">{t.allocation.cabins.map((c) => <span key={c.cabinCode} className="cabin-chip">{c.cabinCode}<b>{c.capacity}</b></span>)}</span>
                  <span className="small text-muted ms-2">{t.allocation.rbds.length} RBDs</span>
                </Link>
              ) : (
                <Link to={`/aircraft/offer-templates/${t.id}/settings`} className="small">Not configured</Link>
              ),
          },
          { key: 'applies', header: 'Applies to', render: (t: OfferTemplate) => <Link to={`/aircraft/offer-templates/${t.id}/restrictions`} className="small text-decoration-none text-body">{restrictionsSummary(t)}</Link> },
        ]),
    { key: 'status', header: 'Status', align: 'center', render: (t) => <StatusBadge status={t.status} inactiveLabel="Deactivated" onClick={() => setToggling(t)} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '90px',
      render: (t) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title="Edit name, category, status" onClick={() => setEditing({ mode: 'edit', row: t })}><i className="fa-solid fa-pencil" /></button>
          <Dropdown align="end">
            <Dropdown.Toggle as="button" className="action-btn no-caret" aria-label={`More actions for ${t.name}`}><i className="fa-solid fa-ellipsis-vertical" /></Dropdown.Toggle>
            <Dropdown.Menu className="small">
              <Dropdown.Item as={Link} to={`/aircraft/offer-templates/${t.id}/settings`}><i className="fa-solid fa-sliders me-2" />Settings (allocation)</Dropdown.Item>
              <Dropdown.Item as={Link} to={`/aircraft/offer-templates/${t.id}/restrictions`}><i className="fa-solid fa-ban me-2" />Restrictions</Dropdown.Item>
              <Dropdown.Item onClick={() => setHistory(t)}><i className="fa-solid fa-clock-rotate-left me-2" />History</Dropdown.Item>
              <Dropdown.Item
                onClick={() =>
                  duplicate.mutate(t.id, {
                    onSuccess: (c) => {
                      toast.success(`Created ${c.id} “${c.name}” (inactive)`)
                      navigate(`/aircraft/offer-templates/${c.id}/settings`)
                    },
                    onError: (e) => toast.error(e.message),
                  })
                }
              >
                <i className="fa-solid fa-copy me-2" />Duplicate
              </Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item className="text-danger" onClick={() => setDeleting(t)}><i className="fa-solid fa-trash me-2" />Delete</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-file-contract"
        title="Offer Templates"
        subtitle="Reusable seat-allocation bundles: cabins → groups → RBDs, plus where each template may be applied."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setEditing({ mode: 'add' })}><i className="fa-solid fa-plus" /> Add Template</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="toolbar">
          <div className="filter-group grow">
            <label htmlFor="ot-search">Search</label>
            <input id="ot-search" className="input-app" placeholder="ID, name or category" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <div className="filter-group">
            <label htmlFor="ot-status">Status</label>
            <select id="ot-status" className="input-app" value={status} onChange={(e) => { setStatus(e.target.value as OfferTemplateFilters['status']); setPage(1) }}>
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
        </div>
      </section>

      <SplitLayout ratio="3fr 2fr" panel={editing && <TemplateForm key={editing.mode === 'edit' ? editing.row.id : 'add'} row={editing.mode === 'edit' ? editing.row : undefined} onClose={() => setEditing(null)} />}>
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(t) => t.id}
          loading={isFetching}
          error={error}
          emptyMessage="No offer templates match the current filters"
          isRowSelected={(t) => editing?.mode === 'edit' && editing.row.id === t.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        />
      </SplitLayout>

      <ConfirmModal
        show={toggling !== null}
        title="Confirm Status Change"
        confirmLabel="Update Status"
        busy={setStatusMut.isPending}
        onCancel={() => setToggling(null)}
        onConfirm={() =>
          toggling &&
          setStatusMut.mutate(
            { id: toggling.id, status: toggling.status === 'active' ? 'inactive' : 'active' },
            { onSuccess: (t) => { toast.success(`${t.name} is now ${STATUS[t.status].toLowerCase()}`); setToggling(null) }, onError: (e) => toast.error(e.message) },
          )
        }
      >
        {toggling && <p className="mb-0">Change <strong>{toggling.name}</strong> to <StatusBadge status={toggling.status === 'active' ? 'inactive' : 'active'} inactiveLabel="Deactivated" />?</p>}
      </ConfirmModal>

      <ConfirmModal
        show={deleting !== null}
        title="Delete Offer Template"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.name} deleted`)
              if (editing?.mode === 'edit' && editing.row.id === deleting.id) setEditing(null)
              setDeleting(null)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        <p className="mb-0">Delete <strong>{deleting?.id} {deleting?.name}</strong> with its settings and restrictions? Other templates keep their ids and data.</p>
      </ConfirmModal>

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Offer Templates" entityType={OFFER_ENTITY} />
      <ActivityLogModal show={history !== null} onHide={() => setHistory(null)} title={`History ${history?.id ?? ''} ${history?.name ?? ''}`} entityType={OFFER_ENTITY} entityId={history?.id} />
    </>
  )
}

function TemplateForm({ row, onClose }: { row?: OfferTemplate; onClose: () => void }) {
  const [v, setV] = useState<OfferTemplateInput>(() => ({ name: row?.name ?? '', category: row?.category ?? '', status: row?.status ?? 'active' }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = offerHooks.useSave()
  const toast = useToast()
  const navigate = useNavigate()
  const submit = () =>
    save.mutate(
      { id: row?.id, input: v },
      {
        onSuccess: (t) => {
          toast.success(`${t.id} ${t.name} ${row ? 'updated' : 'created'}`)
          onClose()
          if (!row) navigate(`/aircraft/offer-templates/${t.id}/settings`)
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setErrors(fe)
          else toast.error(e.message)
        },
      },
    )
  return (
    <SidePanel
      title={row ? `Edit ${row.id}` : 'Add Offer Template'}
      subtitle={row ? row.name : 'You’ll set up cabins, groups and RBDs next'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} {row ? 'Save' : 'Create & configure'}</button>
        </>
      }
    >
      {row && <p className="field-hint mt-0">ID {row.id} is permanent. Settings and restrictions stay attached to it.</p>}
      <div className="field">
        <label htmlFor="otf-name">Name *</label>
        <input id="otf-name" className={`input-app${errors.name ? ' is-invalid' : ''}`} value={v.name} onChange={(e) => { setV({ ...v, name: e.target.value }); setErrors({}) }} placeholder="e.g. BS321 INT DAC-CGP-MCT" />
        {errors.name && <div className="field-error">{errors.name}</div>}
      </div>
      <div className="field">
        <label htmlFor="otf-cat">Category</label>
        <input id="otf-cat" className={`input-app${errors.category ? ' is-invalid' : ''}`} maxLength={120} value={v.category} onChange={(e) => { setV({ ...v, category: e.target.value }); setErrors(({ category: _c, ...rest }) => rest) }} placeholder="e.g. Boeing 737-800" />
        {errors.category && <div className="field-error">{errors.category}</div>}
      </div>
      <div className="field">
        <label htmlFor="otf-status">Status</label>
        <select id="otf-status" className="input-app" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as OfferTemplateInput['status'] })}>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </select>
        {errors.status && <div className="field-error">{errors.status}</div>}
      </div>
    </SidePanel>
  )
}
