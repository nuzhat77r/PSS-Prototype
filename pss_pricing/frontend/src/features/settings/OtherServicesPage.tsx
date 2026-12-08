/** OthersServices.html: Language / Channel / Unit settings, Designation search, services table, New / Edit / View / History modals. */
import { useMemo, useState, type KeyboardEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { DesignPagination } from './DesignPagination'
import { downloadCsv, errorText, historyOf, listAll, type HistoryRow, type OtherServiceRow } from './miscApi'

/** Design values (lowercase) ↔ stored values. */
const LANGUAGES: [string, string][] = [['english', 'English'], ['french', 'French'], ['spanish', 'Spanish'], ['arabic', 'Arabic']]
const TYPES: [string, string][] = [['fo_bo_extranet', 'FO/BO/Extranet'], ['fo', 'FO'], ['bo', 'BO'], ['extranet', 'Extranet']]
const UNITS: [string, string][] = [['service_unit', 'Service unit'], ['percentage', 'Percentage'], ['fixed_amount', 'Fixed Amount']]
const CHANNEL_LABEL: Record<string, string> = { FO: 'FO', BO: 'BO', EXTRANET: 'Extranet' }

interface Form {
  name: string
  position: string
  type: string
  fo: boolean
  bo: boolean
  extranet: boolean
  linkedSSR: string
  unit: string
  exchangeable: string
  refundable: string
  baseFare: string
  taxes: string
  fareInclTax: string
}
const EMPTY: Form = { name: '', position: 'standard', type: 'fo_bo_extranet', fo: true, bo: true, extranet: true, linkedSSR: '', unit: 'service_unit', exchangeable: 'yes', refundable: 'yes', baseFare: '', taxes: '', fareInclTax: '' }

const money = (v: number | null) => (v === null || v === undefined ? '' : v.toFixed(2))
const typeText = (s: OtherServiceRow) => (s.serviceType === 'FO_BO_EXTRANET' ? 'FO/BO/Extranet' : s.serviceType.toUpperCase())
const channelText = (s: OtherServiceRow, sep = ', ') => s.channels.map((c) => CHANNEL_LABEL[c] ?? c).join(sep)
const unitText = (u: string) => (u === 'SERVICE_UNIT' ? 'Service unit' : u === 'PERCENTAGE' ? 'Percentage' : 'Fixed Amount')
const yesNo = (v: boolean) => (v ? <span className="yes_indicator">Yes</span> : <span className="no_indicator">No</span>)
const positionBadge = (s: OtherServiceRow) => (s.position === 'STANDARD' ? <span className="position_standard">Standard</span> : <span className="type_custom">Custom</span>)
const amount = (v: number | null) => (v !== null && v !== undefined ? `$${money(v)}` : <span className="empty_indicator">-</span>)

function toForm(s: OtherServiceRow): Form {
  return {
    name: s.name, position: s.position.toLowerCase(), type: s.serviceType.toLowerCase(), fo: s.channels.includes('FO'), bo: s.channels.includes('BO'),
    extranet: s.channels.includes('EXTRANET'), linkedSSR: s.linkedSsr ?? '', unit: s.unitOfService.toLowerCase(), exchangeable: s.exchangeable ? 'yes' : 'no',
    refundable: s.refundable ? 'yes' : 'no', baseFare: money(s.baseFare), taxes: money(s.taxes), fareInclTax: money(s.fareInclTax),
  }
}

function ServiceForm({ form, set, edit, onEnter }: { form: Form; set: (f: Form) => void; edit: boolean; onEnter: () => void }) {
  const id = (base: string, editBase: string) => (edit ? editBase : base)
  const upd = <K extends keyof Form>(k: K, v: Form[K]) => set({ ...form, [k]: v })
  const onKey = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      onEnter()
    }
  }
  return (
    <form className="modal-form" id={edit ? 'editServiceForm' : 'addServiceForm'} onKeyDown={onKey} onSubmit={(e) => e.preventDefault()}>
      <div className="form-group">
        <label className="modal-label">Service Name *</label>
        <input type="text" className="modal-input" id={id('serviceName', 'editServiceName')} placeholder={edit ? undefined : 'Enter service name'} required value={form.name}
          onChange={(e) => upd('name', e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="modal-label">Position *</label>
          <select className="modal-select" id={id('servicePosition', 'editServicePosition')} required value={form.position} onChange={(e) => upd('position', e.target.value)}>
            <option value="standard">Standard</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <div className="form-group">
          <label className="modal-label">Type *</label>
          <select className="modal-select" id={id('serviceType', 'editServiceType')} required value={form.type} onChange={(e) => upd('type', e.target.value)}>
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="form-group">
        <label className="modal-label">Channel</label>
        <div className="checkbox-group">
          {(['fo', 'bo', 'extranet'] as const).map((c) => {
            const cid = edit ? `editChannel${c === 'extranet' ? 'Extranet' : c.toUpperCase()}` : `channel${c === 'extranet' ? 'Extranet' : c.toUpperCase()}`
            return (
              <div className="checkbox-item" key={c}>
                <input type="checkbox" id={cid} value={c} checked={form[c]} onChange={(e) => upd(c, e.target.checked)} />
                <label className="checkbox-label" htmlFor={cid}>{c === 'extranet' ? 'Extranet' : c.toUpperCase()}</label>
              </div>
            )
          })}
        </div>
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="modal-label">Linked SSR</label>
          <input type="text" className="modal-input" id={id('serviceLinkedSSR', 'editServiceLinkedSSR')} placeholder={edit ? undefined : 'Optional'} value={form.linkedSSR}
            onChange={(e) => upd('linkedSSR', e.target.value)} />
        </div>
        <div className="form-group">
          <label className="modal-label">Unit of Service</label>
          <select className="modal-select" id={id('serviceUnit', 'editServiceUnit')} value={form.unit} onChange={(e) => upd('unit', e.target.value)}>
            {UNITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="modal-label">Exchangeable</label>
          <select className="modal-select" id={id('serviceExchangeable', 'editServiceExchangeable')} value={form.exchangeable} onChange={(e) => upd('exchangeable', e.target.value)}>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </div>
        <div className="form-group">
          <label className="modal-label">Refundable</label>
          <select className="modal-select" id={id('serviceRefundable', 'editServiceRefundable')} value={form.refundable} onChange={(e) => upd('refundable', e.target.value)}>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="modal-label">Base Fare</label>
          <input type="number" className="modal-input" id={id('serviceBaseFare', 'editServiceBaseFare')} placeholder="0.00" step="0.01" value={form.baseFare} onChange={(e) => upd('baseFare', e.target.value)} />
        </div>
        <div className="form-group">
          <label className="modal-label">Taxes</label>
          <input type="number" className="modal-input" id={id('serviceTaxes', 'editServiceTaxes')} placeholder="0.00" step="0.01" value={form.taxes} onChange={(e) => upd('taxes', e.target.value)} />
        </div>
        <div className="form-group">
          <label className="modal-label">Fare incl. Tax</label>
          <input type="number" className="modal-input" id={id('serviceFareInclTax', 'editServiceFareInclTax')} placeholder="0.00" step="0.01" value={form.fareInclTax}
            onChange={(e) => upd('fareInclTax', e.target.value)} />
        </div>
      </div>
    </form>
  )
}

interface Filters {
  search: string
  position: string
  type: string
}
const NO_FILTERS: Filters = { search: '', position: '', type: '' }

export function OtherServicesPage() {
  const qc = useQueryClient()
  const { data: services = [] } = useQuery({ queryKey: ['/other-services', 'design'], queryFn: () => listAll<OtherServiceRow>('/other-services') })
  const { data: history = [] } = useQuery({ queryKey: ['history', 'other-service'], queryFn: () => historyOf('other-service') })
  const [language, setLanguage] = useState('english')
  const [channel, setChannel] = useState('all')
  const [unit, setUnit] = useState('service_unit') // "would change the unit display" in the prototype: display only
  const [draft, setDraft] = useState<Filters>(NO_FILTERS)
  const [applied, setApplied] = useState<Filters>(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(25)
  const [addForm, setAddForm] = useState<Form | null>(null)
  const [edit, setEdit] = useState<{ row: OtherServiceRow; form: Form } | null>(null)
  const [view, setView] = useState<OtherServiceRow | null>(null)
  const [historyFor, setHistoryFor] = useState<OtherServiceRow | null>(null)

  const historyById = useMemo(() => {
    const m = new Map<string, HistoryRow[]>()
    for (const h of history) m.set(h.entityId, [...(m.get(h.entityId) ?? []), h])
    return m
  }, [history])
  /** The audit rows of a service; seeded rows have none, so their creation is shown from createdAt. */
  const historyOfRow = (s: OtherServiceRow): HistoryRow[] =>
    historyById.get(String(s.id)) ?? [{ id: -s.id, entity: 'other-service', entityId: String(s.id), label: s.name, action: 'create', details: '', user: s.updatedBy || 'System', at: s.createdAt }]

  const languageValue = LANGUAGES.find(([v]) => v === language)?.[1] ?? 'English'
  const filtered = useMemo(() => {
    const s = applied.search.toLowerCase()
    return services.filter((x) => {
      if (x.language !== languageValue) return false
      if (channel !== 'all' && !x.channels.includes(channel.toUpperCase())) return false
      if (applied.position && x.position.toLowerCase() !== applied.position) return false
      if (applied.type && x.serviceType.toLowerCase() !== applied.type) return false
      if (s && !x.name.toLowerCase().includes(s)) return false
      return true
    })
  }, [services, applied, languageValue, channel])
  const start = (page - 1) * rowsPerPage
  const pageRows = filtered.slice(start, start + rowsPerPage)

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['/other-services'] }), qc.invalidateQueries({ queryKey: ['history'] })])

  const search = () => {
    setApplied(draft)
    setPage(1)
  }
  const clear = () => {
    setDraft(NO_FILTERS)
    setApplied(NO_FILTERS)
    setPage(1)
  }

  const body = (f: Form, existing?: OtherServiceRow) => {
    const channels = [f.fo && 'FO', f.bo && 'BO', f.extranet && 'EXTRANET'].filter(Boolean) as string[]
    const num = (v: string) => (v === '' ? null : parseFloat(v))
    return {
      name: f.name.trim(), position: f.position.toUpperCase(), serviceType: f.type.toUpperCase(), language: existing?.language ?? languageValue, channels,
      linkedSsr: f.linkedSSR.trim() || null, unitOfService: f.unit.toUpperCase(), exchangeable: f.exchangeable === 'yes', refundable: f.refundable === 'yes',
      baseFare: num(f.baseFare), taxes: num(f.taxes), fareInclTax: num(f.fareInclTax), currency: existing?.currency ?? null, rfic: existing?.rfic ?? null,
      emdSubcode: existing?.emdSubcode ?? null, emdType: existing?.emdType ?? null, status: existing?.status ?? 'ACTIVE',
      effectiveFrom: existing?.effectiveFrom ?? null, effectiveTo: existing?.effectiveTo ?? null,
    }
  }
  const check = (f: Form): boolean => {
    if (!f.name.trim()) return alert('Please enter a service name.'), false
    if (!f.fo && !f.bo && !f.extranet) return alert('Please select at least one channel.'), false
    return true
  }

  const addNewService = async () => {
    if (!addForm || !check(addForm)) return
    const name = addForm.name.trim()
    if (services.some((s) => s.name.toLowerCase() === name.toLowerCase())) return alert(`Service name "${name}" already exists.`)
    try {
      await api.post('/other-services', body(addForm))
    } catch (e) {
      return alert(errorText(e))
    }
    await refresh()
    setPage(1)
    setAddForm(null)
    alert(`Service "${name}" has been added successfully.`)
  }
  const updateService = async () => {
    if (!edit || !check(edit.form)) return
    const oldName = edit.row.name
    try {
      await api.put(`/other-services/${edit.row.id}`, body(edit.form, edit.row))
    } catch (e) {
      return alert(errorText(e))
    }
    await refresh()
    setEdit(null)
    alert(`Service "${oldName}" has been updated.`)
  }

  const exportData = () => {
    let csv = 'Name,Position,Type,Channel,Linked SSR,Exchangeable,Refundable,Base Fare,Taxes,Fare incl. Tax,Unit\n'
    filtered.forEach((s) => {
      const d = (v: number | null) => (v !== null ? `$${money(v)}` : '')
      csv += `"${s.name}","${s.position.toLowerCase()}","${s.serviceType.toLowerCase()}","${channelText(s, ';')}","${s.linkedSsr || ''}","${s.exchangeable ? 'yes' : 'no'}","${s.refundable ? 'yes' : 'no'}","${d(s.baseFare)}","${d(s.taxes)}","${d(s.fareInclTax)}","${unitText(s.unitOfService)}"\n`
    })
    downloadCsv(csv, `services_${new Date().toISOString().split('T')[0]}.csv`)
    alert('Data exported successfully as CSV file.')
  }

  const hist = historyFor ? historyOfRow(historyFor) : []
  const actionText = (a: string) => (a === 'create' ? 'Created' : a === 'update' ? 'Updated' : a === 'status' ? 'Status changed' : a === 'delete' ? 'Deleted' : a)

  return (
    <>
      {/* Page Header */}
      <div className="page_header">
        <h1 className="page_title">Services</h1>
        <div className="header_actions">
          <button className="export_button" id="export_button" onClick={exportData}>
            <span className="mdi mdi-download"></span>
            Export
          </button>
          <button className="new_service_button" id="create_new_service" onClick={() => setAddForm(EMPTY)}>
            <span className="mdi mdi-plus"></span>
            New Service
          </button>
        </div>
      </div>

      {/* Language and Channel Settings */}
      <div className="page_settings">
        <div className="setting_item">
          <span className="setting_label">Language</span>
          <select className="setting_select" id="language_select" value={language} onChange={(e) => (setLanguage(e.target.value), setPage(1))}>
            {LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="setting_item">
          <span className="setting_label">Channel</span>
          <select className="setting_select" id="channel_select" value={channel} onChange={(e) => (setChannel(e.target.value), setPage(1))}>
            <option value="all">All</option>
            <option value="fo">FO</option>
            <option value="bo">BO</option>
            <option value="extranet">Extranet</option>
          </select>
        </div>
        <div className="setting_item">
          <span className="setting_label">Unit of service</span>
          <select className="setting_select" id="unit_select" value={unit} onChange={(e) => setUnit(e.target.value)}>
            {UNITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>

      {/* Search Card */}
      <div className="search_card">
        <div className="search_header">
          <div className="search_title">Designation</div>
        </div>
        <div className="search_row">
          <div className="search_group" style={{ flex: 2 }}>
            <label className="form_label">Search</label>
            <input type="text" className="form_input" id="search_value" placeholder="containing" value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && search()} />
          </div>
          <div className="search_group">
            <label className="form_label">Position</label>
            <select className="form_select" id="position_filter" value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value })}>
              <option value="">All Positions</option>
              <option value="standard">Standard</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div className="search_group">
            <label className="form_label">Type</label>
            <select className="form_select" id="type_filter" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
              <option value="">All Types</option>
              {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>

        <div className="search_row">
          <div className="search_group" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button className="search_button" id="search_button" onClick={search}>
              <span className="mdi mdi-magnify"></span>
              Search
            </button>
            <button className="clear_button" id="clear_button" onClick={clear}>
              <span className="mdi mdi-refresh"></span>
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Services Table Card */}
      <div className="services_card" id="services_table_card">
        <div className="services_card_header">
          <div className="services_card_title" id="table_title">Services List</div>
          <div className="rows_per_page">
            <span>Rows:</span>
            <select className="rows_select" id="rows_per_page" value={rowsPerPage} onChange={(e) => (setRowsPerPage(parseInt(e.target.value)), setPage(1))}>
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>
        </div>

        <div className="table_container">
          <table className="data_table">
            <thead className="table_header">
              <tr>
                <th className="col_name">Name</th>
                <th className="col_position">Position</th>
                <th className="col_type">Type</th>
                <th className="col_channel">Channel</th>
                <th className="col_linked_ssr">Linked SSR</th>
                <th className="col_exchangeable">Exchangeable</th>
                <th className="col_refundable">Refundable</th>
                <th className="col_base_fare">Base fare</th>
                <th className="col_taxes">Taxes</th>
                <th className="col_fare_incl_tax">Fare incl. Tax</th>
                <th className="col_history">History</th>
                <th className="col_actions">Actions</th>
              </tr>
            </thead>
            <tbody className="table_body" id="services_table_body">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="no_data_message">
                    <span className="mdi mdi-database-search" style={{ fontSize: 24, marginBottom: 8, display: 'block', color: '#94a3b8' }}></span>
                    No services found.
                  </td>
                </tr>
              ) : (
                pageRows.map((s) => (
                  <tr key={s.id}>
                    <td className="col_name">
                      <div style={{ fontWeight: 600 }}>{s.name}</div>
                    </td>
                    <td className="col_position">{positionBadge(s)}</td>
                    <td className="col_type"><span className="type_fo_bo_extranet">{typeText(s)}</span></td>
                    <td className="col_channel">{channelText(s)}</td>
                    <td className="col_linked_ssr">{s.linkedSsr || <span className="empty_indicator">-</span>}</td>
                    <td className="col_exchangeable">{yesNo(s.exchangeable)}</td>
                    <td className="col_refundable">{yesNo(s.refundable)}</td>
                    <td className="col_base_fare">{amount(s.baseFare)}</td>
                    <td className="col_taxes">{amount(s.taxes)}</td>
                    <td className="col_fare_incl_tax">{amount(s.fareInclTax)}</td>
                    <td className="col_history">
                      <a href="#" className="action_link view-history" onClick={(e) => (e.preventDefault(), setHistoryFor(s))}>
                        <span className="mdi mdi-history"></span>
                        View ({historyOfRow(s).length})
                      </a>
                    </td>
                    <td className="col_actions">
                      <a href="#" className="view_link view-service" title="View Details" onClick={(e) => (e.preventDefault(), setView(s))}>
                        <span className="mdi mdi-eye"></span>
                        View
                      </a>{' '}
                      <a href="#" className="edit_link edit-service" title="Edit Service" onClick={(e) => (e.preventDefault(), setEdit({ row: s, form: toForm(s) }))}>
                        <span className="mdi mdi-pencil"></span>
                        Edit
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <DesignPagination page={page} rows={rowsPerPage} total={filtered.length} onPage={setPage} />
      </div>

      {/* Add Service Modal */}
      <div className={`modal-overlay${addForm ? ' active' : ''}`} id="addServiceModal" onClick={(e) => e.target === e.currentTarget && setAddForm(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">
              <span className="mdi mdi-plus"></span>
              New Service
            </div>
            <button className="modal-close" id="closeAddModal" onClick={() => setAddForm(null)}>
              <span className="mdi mdi-close"></span>
            </button>
          </div>
          <div className="modal-body">{addForm && <ServiceForm form={addForm} set={setAddForm} edit={false} onEnter={() => void addNewService()} />}</div>
          <div className="modal-footer">
            <button className="modal-button secondary" id="cancelAddService" onClick={() => setAddForm(null)}>Cancel</button>
            <button className="modal-button green" id="saveService" onClick={() => void addNewService()}>
              <span className="mdi mdi-content-save"></span>
              Save Service
            </button>
          </div>
        </div>
      </div>

      {/* Edit Service Modal */}
      <div className={`modal-overlay${edit ? ' active' : ''}`} id="editServiceModal" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">
              <span className="mdi mdi-pencil"></span>
              Edit Service
            </div>
            <button className="modal-close" id="closeEditModal" onClick={() => setEdit(null)}>
              <span className="mdi mdi-close"></span>
            </button>
          </div>
          <div className="modal-body">
            {edit && <ServiceForm form={edit.form} set={(form) => setEdit({ ...edit, form })} edit onEnter={() => void updateService()} />}
          </div>
          <div className="modal-footer">
            <button className="modal-button secondary" id="cancelEditService" onClick={() => setEdit(null)}>Cancel</button>
            <button className="modal-button green" id="updateService" onClick={() => void updateService()}>
              <span className="mdi mdi-content-save"></span>
              Update Service
            </button>
          </div>
        </div>
      </div>

      {/* View Details Modal */}
      <div className={`modal-overlay view-details${view ? ' active' : ''}`} id="viewDetailsModal" onClick={(e) => e.target === e.currentTarget && setView(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">
              <span className="mdi mdi-eye"></span>
              Service Details
            </div>
            <button className="modal-close" id="closeViewModal" onClick={() => setView(null)}>
              <span className="mdi mdi-close"></span>
            </button>
          </div>
          <div className="modal-body">
            <div className="details-grid">
              <div className="detail-item">
                <div className="detail-label">Service Name</div>
                <div className="detail-value" id="viewServiceName">{view?.name}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Position</div>
                <div className="detail-value badge" id="viewPosition">{view && positionBadge(view)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Type</div>
                <div className="detail-value badge" id="viewType">{view && <span className="type_fo_bo_extranet">{typeText(view)}</span>}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Channel</div>
                <div className="detail-value" id="viewChannel">{view && channelText(view)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Linked SSR</div>
                <div className="detail-value" id="viewLinkedSSR">{view && (view.linkedSsr || '-')}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Unit of Service</div>
                <div className="detail-value" id="viewUnit">{view && unitText(view.unitOfService)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Exchangeable</div>
                <div className="detail-value badge" id="viewExchangeable">{view && yesNo(view.exchangeable)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Refundable</div>
                <div className="detail-value badge" id="viewRefundable">{view && yesNo(view.refundable)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Base Fare</div>
                <div className="detail-value" id="viewBaseFare">{view && (view.baseFare !== null ? `$${money(view.baseFare)}` : '-')}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Taxes</div>
                <div className="detail-value" id="viewTaxes">{view && (view.taxes !== null ? `$${money(view.taxes)}` : '-')}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Fare incl. Tax</div>
                <div className="detail-value" id="viewFareInclTax">{view && (view.fareInclTax !== null ? `$${money(view.fareInclTax)}` : '-')}</div>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="modal-button" id="closeViewDetails" onClick={() => setView(null)}>Close</button>
          </div>
        </div>
      </div>

      {/* History Modal */}
      <div className={`modal-overlay view-details${historyFor ? ' active' : ''}`} id="historyModal" onClick={(e) => e.target === e.currentTarget && setHistoryFor(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">
              <span className="mdi mdi-history"></span>
              Service History
            </div>
            <button className="modal-close" id="closeHistoryModal" onClick={() => setHistoryFor(null)}>
              <span className="mdi mdi-close"></span>
            </button>
          </div>
          <div className="modal-body">
            <div id="historyContent">
              {historyFor && hist.length === 0 && <div style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>No history available for this service.</div>}
              {hist.length > 0 && (
                <>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>Showing {hist.length} history entries</div>
                  <div style={{ background: '#f8fafc', borderRadius: 6, overflow: 'hidden' }}>
                    {hist.map((h, i) => (
                      <div key={h.id} style={{ padding: '12px 15px', borderBottom: i < hist.length - 1 ? '1px solid #e2e8f0' : 'none' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                          <div style={{ fontWeight: 600, color: '#1a5276' }}>{actionText(h.action)}</div>
                          <div style={{ color: '#64748b', fontSize: 11 }}>{new Date(h.at).toLocaleString('en-GB')}</div>
                        </div>
                        <div style={{ color: '#475569', fontSize: 12 }}>By: {h.user}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="modal-footer">
            <button className="modal-button" id="closeHistory" onClick={() => setHistoryFor(null)}>Close</button>
          </div>
        </div>
      </div>
    </>
  )
}
