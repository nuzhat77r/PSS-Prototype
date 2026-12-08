/** PassengerTypes.html: search card, table with paging, the "New / Edit Passenger Type" modal, toast and confirmation dialog. */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { useReference } from '@/api/inventory'
import { DesignPagination } from './DesignPagination'
import { downloadCsv, errorText, gbDateTime, listAll, type PassengerTypeInput, type PassengerTypeRow } from './miscApi'

const KEY = ['/passenger-types', 'design']
const LANGUAGES = ['English', 'Bengali', 'Arabic']
/** Design "Type" values ↔ stored engine kinds. */
const TYPES: [string, string, string][] = [
  ['Passenger', 'PASSENGER', 'Passenger'], ['Infant', 'INFANT', 'Infant'], ['Child', 'CHILD', 'Child'], ['Student', 'STUDENT', 'Student'],
  ['Senior', 'SENIOR', 'Senior Citizen'], ['Military', 'MILITARY', 'Military'], ['Corporate', 'CORPORATE', 'Corporate'],
]
const typeLabel = (kind: string) => TYPES.find((t) => t[1] === kind)?.[0] ?? kind
const typeKind = (label: string) => TYPES.find((t) => t[0] === label)?.[1] ?? label.toUpperCase()
const REPORT_CODES: [string, string][] = [['AD', 'AD - Adult'], ['CH', 'CH - Child'], ['INF', 'INF - Infant'], ['STU', 'STU - Student'], ['SNR', 'SNR - Senior'], ['MIL', 'MIL - Military'], ['COR', 'COR - Corporate']]

interface Form {
  id: string
  language: string
  iataCode: string
  designation: string
  passengerType: string
  ticketCount: string
  displayFrontOffice: boolean
  displayBackOffice: boolean
  displayExtranet: boolean
  title: string
  exportATPCO: boolean
  minAge: string
  maxAge: string
  birthDateRequired: boolean
  includeFareBasis: boolean
  pricePercentage: string
  seatsOccupied: string
  reportCode: string
  ssrCode: string
  note: string
  mileageRate: string
  webCheckin: boolean
  gdsEligible: boolean
}

const EMPTY: Form = {
  id: '-1', language: 'English', iataCode: '', designation: '', passengerType: 'Passenger', ticketCount: '1', displayFrontOffice: false, displayBackOffice: false,
  displayExtranet: false, title: 'Mr.', exportATPCO: true, minAge: '', maxAge: '', birthDateRequired: false, includeFareBasis: true, pricePercentage: '100',
  seatsOccupied: '1', reportCode: 'AD', ssrCode: '', note: '', mileageRate: '100', webCheckin: false, gdsEligible: false,
}

function toForm(p: PassengerTypeRow): Form {
  return {
    id: String(p.id), language: p.language, iataCode: p.code, designation: p.designation, passengerType: typeLabel(p.type), title: p.title,
    ticketCount: String(p.ticketCount || 1), displayFrontOffice: p.displayFrontOffice, displayBackOffice: p.displayBackOffice, displayExtranet: p.displayExtranet,
    exportATPCO: p.exportToAtpco !== false, minAge: p.minAge ? String(p.minAge) : '', maxAge: p.maxAge ? String(p.maxAge) : '', birthDateRequired: p.birthDateRequired,
    includeFareBasis: p.includeByDefault !== false, pricePercentage: String(p.pricePercentage ?? 100), seatsOccupied: String(p.seatsOccupied ?? 1),
    reportCode: p.regroupmentCode || 'AD', ssrCode: p.ssrCode || '', note: p.note || '', mileageRate: String(p.mileageRate ?? 100), webCheckin: p.webCheckin, gdsEligible: p.gdsEligible,
  }
}

interface Toast {
  title: string
  message: string
  type: 'success' | 'error' | 'warning' | 'info'
}
interface Pending {
  kind: 'delete' | 'toggleStatus'
  row: PassengerTypeRow
  newStatus?: 'active' | 'inactive'
}
interface Filters {
  search: string
  language: string
  type: string
  status: string
}
const NO_FILTERS: Filters = { search: '', language: '', type: '', status: '' }

const designStatus = (s: string) => (s === 'ACTIVE' ? 'active' : 'inactive')

export function PassengerTypesPage() {
  const qc = useQueryClient()
  const { data: rows = [] } = useQuery({ queryKey: KEY, queryFn: () => listAll<PassengerTypeRow>('/passenger-types', { sort: 'id' }) })
  const { data: ref } = useReference()
  const [draft, setDraft] = useState<Filters>(NO_FILTERS)
  const [applied, setApplied] = useState<Filters>(NO_FILTERS)
  const [page, setPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(25)
  const [modal, setModal] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [toast, setToast] = useState<Toast | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const showToast = useCallback((title: string, message: string, type: Toast['type'] = 'info') => {
    setToast({ title, message, type })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 5000)
  }, [])
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const filtered = useMemo(() => {
    const s = applied.search.toLowerCase()
    return rows.filter((p) => {
      if (applied.language && p.language !== applied.language) return false
      if (applied.type && typeLabel(p.type) !== applied.type) return false
      if (applied.status && designStatus(p.status) !== applied.status) return false
      if (s && ![p.code, p.designation, p.description, typeLabel(p.type)].some((v) => v.toLowerCase().includes(s))) return false
      return true
    })
  }, [rows, applied])
  const start = (page - 1) * rowsPerPage
  const pageRows = filtered.slice(start, start + rowsPerPage)
  const refresh = () => qc.invalidateQueries({ queryKey: ['/passenger-types'] })

  const search = () => {
    const s = draft.search.toLowerCase()
    const n = rows.filter((p) =>
      (!draft.language || p.language === draft.language) && (!draft.type || typeLabel(p.type) === draft.type) && (!draft.status || designStatus(p.status) === draft.status) &&
      (!s || [p.code, p.designation, p.description, typeLabel(p.type)].some((v) => v.toLowerCase().includes(s))),
    ).length
    setApplied(draft)
    setPage(1)
    showToast('Search Results', `${n} passenger types found`, 'success')
  }
  const clear = () => {
    setDraft(NO_FILTERS)
    setApplied(NO_FILTERS)
    setPage(1)
    showToast('Filters Cleared', 'All filters have been cleared', 'success')
  }

  const showAddModal = () => {
    setEditId(null)
    setForm(EMPTY)
    setModal(true)
  }
  const showEditModal = (p: PassengerTypeRow) => {
    setEditId(p.id)
    setForm(toForm(p))
    setModal(true)
  }
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const validate = (): boolean => {
    const iata = form.iataCode.trim()
    if (!iata || iata.length !== 3) return showToast('Validation Error', 'IATA Code must be exactly 3 characters', 'error'), false
    if (!form.designation.trim()) return showToast('Validation Error', 'Designation is required', 'error'), false
    if (!form.language) return showToast('Validation Error', 'Language is required', 'error'), false
    if (!form.passengerType) return showToast('Validation Error', 'Passenger Type is required', 'error'), false
    if (!editId && rows.some((p) => p.code === iata.toUpperCase() && p.language === form.language)) {
      showToast('Validation Error', `IATA Code "${iata}" already exists for ${form.language} language`, 'error')
      return false
    }
    return true
  }

  /** savePassengerType(): returns true when saved. */
  const save = async (): Promise<boolean> => {
    if (!validate()) return false
    const existing = editId ? rows.find((r) => r.id === editId) : undefined
    const designation = form.designation.trim()
    const body: PassengerTypeInput = {
      code: form.iataCode.trim().toUpperCase(),
      designation,
      description: designation,
      type: typeKind(form.passengerType),
      language: form.language,
      title: form.title,
      ticketCount: parseInt(form.ticketCount) || 1,
      displayFrontOffice: form.displayFrontOffice,
      displayBackOffice: form.displayBackOffice,
      displayExtranet: form.displayExtranet,
      exportToAtpco: form.exportATPCO,
      minAge: form.minAge ? parseInt(form.minAge) : null,
      maxAge: form.maxAge ? parseInt(form.maxAge) : null,
      birthDateRequired: form.birthDateRequired,
      includeByDefault: form.includeFareBasis,
      pricePercentage: parseFloat(form.pricePercentage) || 100,
      seatsOccupied: form.seatsOccupied === '' ? 1 : parseInt(form.seatsOccupied) || 0,
      regroupmentCode: form.reportCode,
      ssrCode: form.ssrCode || null,
      mileageRate: parseFloat(form.mileageRate) || 100,
      webCheckin: form.webCheckin,
      gdsEligible: form.gdsEligible,
      note: form.note,
      status: existing?.status ?? 'ACTIVE',
      effectiveFrom: existing?.effectiveFrom ?? null,
      effectiveTo: existing?.effectiveTo ?? null,
    }
    try {
      if (editId) await api.put(`/passenger-types/${editId}`, body)
      else await api.post('/passenger-types', body)
    } catch (e) {
      showToast('Validation Error', errorText(e), 'error')
      return false
    }
    showToast('Success', editId ? 'Passenger type updated successfully!' : 'Passenger type created successfully!', 'success')
    await refresh()
    return true
  }
  const saveAndClose = async () => {
    if (await save()) setModal(false)
  }
  /** Add Another: save, then a fresh "New Passenger Type" form in the same modal. */
  const addAnother = async () => {
    if (!(await save())) return
    setEditId(null)
    setForm(EMPTY)
  }
  const viewHistory = () => {
    const p = rows.find((r) => r.id === editId)
    if (p) showToast('History', `Created/Modified: ${gbDateTime(p.updatedAt)} by ${p.updatedBy}`, 'warning')
  }

  const confirmDelete = (p: PassengerTypeRow) => setPending({ kind: 'delete', row: p })
  const toggleStatus = (p: PassengerTypeRow) => setPending({ kind: 'toggleStatus', row: p, newStatus: p.status === 'ACTIVE' ? 'inactive' : 'active' })
  const execute = async () => {
    if (!pending) return
    const { kind, row, newStatus } = pending
    setPending(null)
    try {
      if (kind === 'delete') {
        await api.delete(`/passenger-types/${row.id}`)
        setModal(false)
        showToast('Deleted', `Passenger type "${row.designation}" deleted successfully`, 'success')
      } else {
        await api.patch(`/passenger-types/${row.id}/status`, { status: newStatus === 'active' ? 'ACTIVE' : 'INACTIVE' })
        showToast('Status Updated', `Passenger type "${row.designation}" is now ${newStatus}`, 'success')
      }
    } catch (e) {
      showToast('Error', errorText(e), 'error')
    }
    await refresh()
  }

  const exportData = () => {
    let csv = 'ID,Language,Description,Type,IATA Code,Designation,Status,Last Modified,Modified By\n'
    filtered.forEach((p) => {
      csv += `"${p.id}","${p.language}","${p.description}","${typeLabel(p.type)}","${p.code}","${p.designation}","${designStatus(p.status)}","${gbDateTime(p.updatedAt)}","${p.updatedBy}"\n`
    })
    downloadCsv(csv, `passenger_types_${new Date().toISOString().split('T')[0]}.csv`)
    showToast('Export Successful', 'Data exported successfully as CSV file', 'success')
  }

  const onFormKey = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
      e.preventDefault()
      void saveAndClose()
    }
  }
  const ssrCodes = (ref?.ssrCodes ?? []).slice().sort((a, b) => a.code.localeCompare(b.code))
  const pendingTitle = pending?.kind === 'delete' ? ['mdi-delete-alert', 'Delete Passenger Type'] : ['mdi-alert-circle', 'Change Status']
  const pendingMessage = !pending
    ? 'Are you sure you want to perform this action?'
    : pending.kind === 'delete'
      ? `Are you sure you want to delete passenger type "${pending.row.designation}" (${pending.row.code})? This action cannot be undone.`
      : `Are you sure you want to change the status of "${pending.row.designation}" (${pending.row.code}) from ${designStatus(pending.row.status)} to ${pending.newStatus}?`

  return (
    <>
      {/* Page Header */}
      <div className="page_header">
        <h1 className="page_title">Passenger Types Management</h1>
        <div className="header_actions">
          <button className="export_button" id="export_button" onClick={exportData}>
            <span className="mdi mdi-download"></span>
            Export
          </button>
          <button className="create_button" id="create_new_passenger" onClick={showAddModal}>
            <span className="mdi mdi-plus-circle"></span>
            New Passenger Type
          </button>
        </div>
      </div>

      {/* Simple Search Card with minimal parameters */}
      <div className="search_card">
        <div className="search_row">
          <div className="search_group" style={{ flex: 2 }}>
            <label className="form_label">Search</label>
            <input type="text" className="form_input" id="search_value" placeholder="Search by IATA code, designation, or description..." value={draft.search}
              onChange={(e) => setDraft({ ...draft, search: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && search()} />
          </div>
          <div className="search_group">
            <label className="form_label">Language</label>
            <select className="form_select" id="language_select" value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.target.value })}>
              <option value="">All Languages</option>
              {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div className="search_group">
            <label className="form_label">Type</label>
            <select className="form_select" id="type_filter" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
              <option value="">All Types</option>
              {TYPES.map(([v, , l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="search_group">
            <label className="form_label">Status</label>
            <select className="form_select" id="status_filter" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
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

      {/* Passenger Types Table Card */}
      <div className="passenger_card" id="passenger_table_card">
        <div className="passenger_card_header">
          <div className="passenger_card_title" id="table_title">Passenger Types</div>
          <div className="rows_per_page">
            <span>Rows:</span>
            <select className="rows_select" id="rows_per_page" value={rowsPerPage} onChange={(e) => (setRowsPerPage(parseInt(e.target.value)), setPage(1))}>
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
            </select>
          </div>
        </div>

        <div className="table_container">
          <table className="data_table">
            <thead className="table_header">
              <tr>
                <th className="col_serial">#</th>
                <th className="col_language">Language</th>
                <th className="col_description">Description</th>
                <th className="col_type">Type</th>
                <th className="col_iata">IATA Code</th>
                <th className="col_designation">Designation</th>
                <th className="col_status">Status</th>
                <th className="col_actions">Actions</th>
              </tr>
            </thead>
            <tbody className="table_body" id="passenger_table_body">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="no_data_message">
                    <span className="mdi mdi-account-group" style={{ fontSize: 24, marginBottom: 8, display: 'block', color: '#94a3b8' }}></span>
                    No passenger types found.
                  </td>
                </tr>
              ) : (
                pageRows.map((p, i) => (
                  <tr key={p.id}>
                    <td className="col_serial">{start + i + 1}</td>
                    <td className="col_language">{p.language}</td>
                    <td className="col_description">{p.description}</td>
                    <td className="col_type">{typeLabel(p.type)}</td>
                    <td className="col_iata">
                      <div style={{ fontWeight: 800 }}>{p.code}</div>
                    </td>
                    <td className="col_designation">{p.designation}</td>
                    <td className="col_status">
                      {p.status === 'ACTIVE' ? (
                        <span className="status_active" onClick={() => toggleStatus(p)}>Active</span>
                      ) : (
                        <span className="status_inactive" onClick={() => toggleStatus(p)}>Inactive</span>
                      )}
                    </td>
                    <td className="col_actions">
                      <a href="#" className="edit_link edit-passenger" title="Edit Passenger Type" onClick={(e) => (e.preventDefault(), showEditModal(p))}>
                        <span className="mdi mdi-pencil"></span>
                        Edit
                      </a>{' '}
                      <a href="#" className="delete_link delete-passenger" title="Delete Passenger Type" onClick={(e) => (e.preventDefault(), confirmDelete(p))}>
                        <span className="mdi mdi-delete"></span>
                        Delete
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

      {/* Add/Edit Passenger Type Modal */}
      <div className={`modal-overlay${modal ? ' active' : ''}`} id="passengerModal" onClick={(e) => e.target === e.currentTarget && setModal(false)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title" id="modal_title">
              <span className={`mdi ${editId ? 'mdi-pencil' : 'mdi-plus-circle'}`}></span>
              {editId ? 'Edit Passenger Type' : 'New Passenger Type'}
            </div>
            <button className="modal-close" id="closePassengerModal" onClick={() => setModal(false)}>
              <span className="mdi mdi-close"></span>
            </button>
          </div>
          <div className="modal-body">
            <form id="passengerForm" onKeyDown={onFormKey} onSubmit={(e) => e.preventDefault()}>
              {/* Basic Information Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-information"></span>
                  Basic Information
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">ID</label>
                    <input type="text" className="form-control" id="passengerId" value={form.id} readOnly />
                    <div className="field-hint">Auto-generated ID</div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Company</label>
                    <input type="text" className="form-control" id="company" value="US Bangla" readOnly />
                  </div>
                  <div className="form-group">
                    <label className="form-label required">Language<span className="required-indicator">*</span></label>
                    <select className="form-control" id="language" required value={form.language} onChange={(e) => set('language', e.target.value)}>
                      {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label required">IATA Code<span className="required-indicator">*</span></label>
                    <input type="text" className="form-control" id="iataCode" required maxLength={3} placeholder="e.g., ADT" value={form.iataCode}
                      onChange={(e) => set('iataCode', e.target.value.toUpperCase())} />
                    <div className="field-hint">3-letter IATA code (e.g., ADT, CHD, INF)</div>
                  </div>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}>
                    <label className="form-label required">Designation<span className="required-indicator">*</span></label>
                    <input type="text" className="form-control" id="designation" required placeholder="e.g., Adult, Child, Infant" value={form.designation}
                      onChange={(e) => set('designation', e.target.value)} />
                  </div>
                </div>
              </div>

              {/* Passenger Details Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-account"></span>
                  Passenger Details
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label required">Passenger Type<span className="required-indicator">*</span></label>
                    <select className="form-control" id="passengerType" required value={form.passengerType} onChange={(e) => set('passengerType', e.target.value)}>
                      {TYPES.map(([v, , l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Number of tickets</label>
                    <input type="number" className="form-control" id="ticketCount" min={1} max={10} value={form.ticketCount} onChange={(e) => set('ticketCount', e.target.value)} />
                    <div className="field-hint">Default: 1</div>
                  </div>
                </div>
                <div className="checkbox-group">
                  <input type="checkbox" id="displayFrontOffice" checked={form.displayFrontOffice} onChange={(e) => set('displayFrontOffice', e.target.checked)} />
                  <label htmlFor="displayFrontOffice">Display in the engine front office</label>
                </div>
                <div className="checkbox-group">
                  <input type="checkbox" id="displayBackOffice" checked={form.displayBackOffice} onChange={(e) => set('displayBackOffice', e.target.checked)} />
                  <label htmlFor="displayBackOffice">Display by default in the back office engine</label>
                </div>
                <div className="checkbox-group">
                  <input type="checkbox" id="displayExtranet" checked={form.displayExtranet} onChange={(e) => set('displayExtranet', e.target.checked)} />
                  <label htmlFor="displayExtranet">Display in the Extranet booking engine</label>
                </div>
              </div>

              {/* Title & Export Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-tag"></span>
                  Title &amp; Export
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Title</label>
                    <select className="form-control" id="title" value={form.title} onChange={(e) => set('title', e.target.value)}>
                      <option value="Mr.">Mr.</option>
                      <option value="Ms.">Ms.</option>
                      <option value="Mrs.">Mrs.</option>
                      <option value="Dr.">Dr.</option>
                      <option value="Prof.">Prof.</option>
                      <option value="">None</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Export to ATPCO</label>
                    <div className="checkbox-group" style={{ marginTop: 8 }}>
                      <input type="checkbox" id="exportATPCO" checked={form.exportATPCO} onChange={(e) => set('exportATPCO', e.target.checked)} />
                      <label htmlFor="exportATPCO">Export to ATPCO</label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Age & Birth Date Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-cake"></span>
                  Age &amp; Birth Date
                </div>
                <div className="inline-fields">
                  <div className="form-group">
                    <label className="form-label">Min. age</label>
                    <input type="number" className="form-control" id="minAge" min={0} max={120} placeholder="0" value={form.minAge} onChange={(e) => set('minAge', e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Max. age</label>
                    <input type="number" className="form-control" id="maxAge" min={0} max={120} placeholder="120" value={form.maxAge} onChange={(e) => set('maxAge', e.target.value)} />
                  </div>
                </div>
                <div className="checkbox-group">
                  <input type="checkbox" id="birthDateRequired" checked={form.birthDateRequired} onChange={(e) => set('birthDateRequired', e.target.checked)} />
                  <label htmlFor="birthDateRequired">Birth date required</label>
                </div>
              </div>

              {/* Fare Basis Settings Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-cash"></span>
                  Fare Basis Settings
                </div>
                <div className="field-with-checkbox">
                  <div className="checkbox-group">
                    <input type="checkbox" id="includeFareBasis" checked={form.includeFareBasis} onChange={(e) => set('includeFareBasis', e.target.checked)} />
                    <label htmlFor="includeFareBasis">Include by default on the fare basis</label>
                  </div>
                  <input type="number" className="form-control" id="pricePercentage" min={0} max={1000} step={0.01} style={{ width: 100 }} value={form.pricePercentage}
                    onChange={(e) => set('pricePercentage', e.target.value)} />
                  <span>% of base price</span>
                </div>
                <div className="form-group" style={{ marginTop: 15 }}>
                  <label className="form-label">Number of seats occupied</label>
                  <input type="number" className="form-control" id="seatsOccupied" min={0} max={10} value={form.seatsOccupied} onChange={(e) => set('seatsOccupied', e.target.value)} />
                  <div className="field-hint">Set to 0 for infants who don't occupy a seat</div>
                </div>
              </div>

              {/* Reporting Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-chart-bar"></span>
                  Reporting
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Regroupment code for the weight breakdown report</label>
                    <select className="form-control" id="reportCode" value={form.reportCode} onChange={(e) => set('reportCode', e.target.value)}>
                      {REPORT_CODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <div className="field-hint">Used in weight and balance reports (AD,CH,INF)</div>
                  </div>
                </div>
              </div>

              {/* Special Services Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-bell"></span>
                  Special Services
                </div>
                <div className="form-group">
                  <label className="form-label">Special service related to this passenger type</label>
                  <select className="form-control" id="ssrCode" value={form.ssrCode} onChange={(e) => set('ssrCode', e.target.value)}>
                    <option value="">-- SSR code --</option>
                    {form.ssrCode && !ssrCodes.some((s) => s.code === form.ssrCode) && <option value={form.ssrCode}>{form.ssrCode}</option>}
                    {ssrCodes.map((s) => <option key={s.code} value={s.code}>{`${s.code} - ${s.description}`}</option>)}
                  </select>
                  <div className="field-hint">Special Service Request (SSR) code</div>
                </div>
              </div>

              {/* Note Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-note"></span>
                  Note
                </div>
                <div className="form-group">
                  <textarea className="form-control" id="note" rows={3} placeholder="Add any additional notes or comments..." value={form.note} onChange={(e) => set('note', e.target.value)}></textarea>
                </div>
              </div>

              {/* Mileage & Eligibility Section */}
              <div className="form-section">
                <div className="section-title">
                  <span className="mdi mdi-road"></span>
                  Mileage &amp; Eligibility
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Mileage accrual rate</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input type="number" className="form-control" id="mileageRate" min={0} max={1000} step={0.01} value={form.mileageRate} onChange={(e) => set('mileageRate', e.target.value)} />
                      <span>%</span>
                    </div>
                    <div className="field-hint">Percentage of miles earned for this passenger type</div>
                  </div>
                </div>
                <div className="checkbox-group">
                  <input type="checkbox" id="webCheckin" checked={form.webCheckin} onChange={(e) => set('webCheckin', e.target.checked)} />
                  <label htmlFor="webCheckin">Eligible for web checkin</label>
                </div>
                <div className="checkbox-group">
                  <input type="checkbox" id="gdsEligible" checked={form.gdsEligible} onChange={(e) => set('gdsEligible', e.target.checked)} />
                  <label htmlFor="gdsEligible">GDS Eligible</label>
                </div>
              </div>
            </form>
          </div>
          <div className="modal-footer">
            <button className="modal-button secondary" id="add_another" onClick={() => void addAnother()}>
              <span className="mdi mdi-plus"></span>
              Add Another
            </button>
            <button className="modal-button" id="save_passenger" onClick={() => void saveAndClose()}>
              <span className="mdi mdi-content-save"></span>
              Save
            </button>
            <button className="modal-button secondary" id="new_passenger" onClick={showAddModal}>
              <span className="mdi mdi-file"></span>
              New
            </button>
            <button className="modal-button secondary" id="history_button" style={{ display: editId ? 'flex' : 'none' }} onClick={viewHistory}>
              <span className="mdi mdi-history"></span>
              History
            </button>
            <button className="modal-button delete" id="delete_button" style={{ display: editId ? 'flex' : 'none' }}
              onClick={() => { const p = rows.find((r) => r.id === editId); if (p) confirmDelete(p) }}>
              <span className="mdi mdi-delete"></span>
              Delete
            </button>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      <div className={`toast${toast ? ` ${toast.type} show` : ''}`} id="toast">
        <span className={`toast-icon mdi ${toast?.type === 'success' ? 'mdi-check-circle' : toast?.type === 'error' ? 'mdi-alert-circle' : toast?.type === 'warning' ? 'mdi-alert' : 'mdi-information'}`} id="toastIcon"></span>
        <div className="toast-content">
          <div className="toast-title" id="toastTitle">{toast?.title}</div>
          <div className="toast-message" id="toastMessage">{toast?.message}</div>
        </div>
        <button className="toast-close" id="closeToast" onClick={() => setToast(null)}>
          <span className="mdi mdi-close"></span>
        </button>
      </div>

      {/* Confirmation Dialog */}
      <div className={`confirmation-dialog${pending ? ' active' : ''}`} id="confirmationDialog">
        <div className="confirmation-content">
          <div className="confirmation-header">
            <div className="confirmation-title" id="confirmationTitle">
              <span className={`mdi ${pending ? pendingTitle[0] : 'mdi-alert'}`}></span>
              {pending ? pendingTitle[1] : 'Confirm Action'}
            </div>
          </div>
          <div className="confirmation-body" id="confirmationMessage">{pendingMessage}</div>
          <div className="confirmation-footer">
            <button className="modal-button secondary" id="cancelConfirmation" onClick={() => setPending(null)}>
              Cancel
            </button>
            <button className="modal-button" id="confirmActionBtn" onClick={() => void execute()}>
              <span className={`mdi ${pending?.kind === 'delete' ? 'mdi-delete' : 'mdi-check'}`}></span>
              {pending?.kind === 'delete' ? 'Delete' : 'Confirm'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
