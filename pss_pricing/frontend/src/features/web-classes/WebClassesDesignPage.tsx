/**
 * Web Class Management (pricing_design_v3/WebClasses.html) on /web-classes.
 *
 * Fields the screen does not show (brand code, fare classes, status, extranet display, baggage / seat / meal, change and
 * refund texts) are kept as they are on edit; the API makes the brand code from the heading on create. The promotional code
 * is one code of the promo-code master (the engine's promo logic) with its validity for this web class.
 */
import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/api/client'
import { promoCodes } from '@/api/resources'

interface InfoLine {
  icon: string | null
  description: string
  customText: string
  order?: number
}
interface WebClass {
  id: number
  brandCode: string
  language: string
  heading: string
  position: number
  backgroundColor: string
  fontColor: string
  passengerTypes: string[]
  displayInFrontOffice: boolean
  displayInBackOffice: boolean
  displayInExtranet: boolean
  displayBanner: boolean
  warningMessage: string | null
  dcsText: string | null
  includedBaggageKg: number | null
  seatIncluded: boolean
  mealIncluded: boolean
  changeText: string
  refundText: string
  additionalInfoTitle: string
  additionalInfo: InfoLine[]
  fareClassCodes: string[]
  promoCodes: string[]
  promoValidFrom: string | null
  promoValidTo: string | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
}
interface Form {
  language: string
  heading: string
  position: string
  pax: string
  bg: string
  font: string
  frontOffice: boolean
  backOffice: boolean
  banner: boolean
  warning: string
  dcs: string
  promo: string
  validityStart: string
  validityEnd: string
  infoTitle: string
  rows: { key: number; icon: string; desc: string; custom: string }[]
}
type Note = { id: number; message: string; type: 'success' | 'error' | 'info' }

const PAX: Record<string, string> = { Adult: 'ADT', Child: 'CHD', Infant: 'INF', Senior: 'SNR', Student: 'STU' }
const PAX_LABEL: Record<string, string> = { ADT: 'Adult', CHD: 'Child', INF: 'Infant', SNR: 'Senior', SRC: 'Senior', STU: 'Student' }
const ICONS: [string, string][] = [
  ['baggage', '🛄 Baggage'],
  ['meal', '🍽️ Meal'],
  ['wifi', '📶 WiFi'],
  ['seat', '💺 Seat'],
  ['cancel', '❌ Cancellation'],
]
let rowKey = 1
const blankRow = () => ({ key: rowKey++, icon: '', desc: '', custom: '' })
const emptyForm = (): Form => ({
  language: 'English', heading: '', position: '', pax: 'Adult', bg: '#ffffff', font: '#000000', frontOffice: true, backOffice: false, banner: false,
  warning: '', dcs: '', promo: '', validityStart: '', validityEnd: '', infoTitle: '', rows: [blankRow()],
})
const formOf = (w: WebClass): Form => ({
  language: w.language, heading: w.heading, position: String(w.position), pax: PAX_LABEL[w.passengerTypes[0]] ?? 'Adult', bg: w.backgroundColor, font: w.fontColor,
  frontOffice: w.displayInFrontOffice, backOffice: w.displayInBackOffice, banner: w.displayBanner, warning: w.warningMessage ?? '', dcs: w.dcsText ?? '',
  promo: w.promoCodes[0] ?? '', validityStart: w.promoValidFrom ?? '', validityEnd: w.promoValidTo ?? '', infoTitle: w.additionalInfoTitle,
  rows: w.additionalInfo.map((l) => ({ key: rowKey++, icon: l.icon ?? '', desc: l.description ?? '', custom: l.customText ?? '' })),
})

const errorText = (e: unknown) => (e instanceof ApiError && e.body?.errors ? Object.values(e.body.errors).join(' · ') : (e as Error).message)

export function WebClassesDesignPage() {
  const qc = useQueryClient()
  const { data } = useQuery({ queryKey: ['/web-classes', 'all', {}], queryFn: () => api.get<{ items: WebClass[] }>('/web-classes', { pageSize: 1000 }) })
  const { data: promos } = promoCodes.useAll()
  const all = useMemo(() => (data?.items ?? []).slice().sort((a, b) => a.position - b.position || a.id - b.id), [data])

  const [language, setLanguage] = useState('English')
  const [filterType, setFilterType] = useState('containing')
  const [searchValue, setSearchValue] = useState('')
  const [rowsValue, setRowsValue] = useState('15')
  const [applied, setApplied] = useState({ language: 'English', filterType: 'containing', value: '' })
  const [pageSize, setPageSize] = useState(15)
  const [currentPage, setCurrentPage] = useState(1)
  const [editingPos, setEditingPos] = useState<number | null>(null)
  const [posValue, setPosValue] = useState('')
  const [modal, setModal] = useState<{ id: number | null } | null>(null)
  const [form, setForm] = useState<Form>(emptyForm)
  const [notes, setNotes] = useState<Note[]>([])

  const webClassesData = useMemo(() => {
    const v = applied.value.toLowerCase()
    return all.filter((item) => {
      if (item.language !== applied.language) return false
      if (!v) return true
      const name = item.heading.toLowerCase()
      if (applied.filterType === 'containing') return name.includes(v)
      if (applied.filterType === 'starts with') return name.startsWith(v)
      if (applied.filterType === 'exact') return name === v
      return true
    })
  }, [all, applied])

  useEffect(() => {
    if (!modal) return
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = 'auto'
    }
  }, [modal])

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['/web-classes'] })
    qc.invalidateQueries({ queryKey: ['history'] })
    qc.invalidateQueries({ queryKey: ['version'] })
  }
  const showNotification = (message: string, type: Note['type']) => {
    const id = Date.now() + Math.random()
    setNotes((n) => [...n, { id, message, type }])
    setTimeout(() => setNotes((n) => n.filter((x) => x.id !== id)), 4300)
  }

  const searchWebClasses = () => {
    setApplied({ language, filterType, value: searchValue })
    setCurrentPage(1)
    setPageSize(parseInt(rowsValue))
    showNotification('Search completed', 'info')
  }
  const clearSearch = () => {
    setSearchValue('')
    setFilterType('containing')
    setLanguage('English')
    setApplied({ language: 'English', filterType: 'containing', value: '' })
    setCurrentPage(1)
    setPageSize(parseInt(rowsValue))
    showNotification('Filters cleared', 'info')
  }

  const editPosition = (item: WebClass) => {
    setEditingPos(item.id)
    setPosValue(String(item.position))
  }
  const savePosition = async (item: WebClass) => {
    if (editingPos !== item.id) return
    const position = parseInt(posValue)
    if (isNaN(position) || position < 1) {
      alert('Please enter a valid position number')
      return
    }
    setEditingPos(null)
    if (position === item.position) return
    try {
      await api.patch(`/web-classes/${item.id}/position`, { position })
      refresh()
      showNotification('Position updated successfully', 'success')
    } catch (e) {
      showNotification(errorText(e), 'error')
    }
  }

  const modifyWebClass = (item: WebClass) => {
    setForm(formOf(item))
    setModal({ id: item.id })
  }
  const deleteWebClass = async (item: WebClass) => {
    if (!confirm(`Are you sure you want to delete "${item.heading}"?`)) return
    try {
      await api.delete(`/web-classes/${item.id}`)
      refresh()
      showNotification(`"${item.heading}" deleted successfully`, 'success')
    } catch (e) {
      showNotification(errorText(e), 'error')
    }
  }
  const showNewWebClassForm = () => {
    setForm(emptyForm())
    setModal({ id: null })
  }
  const closeModal = () => setModal(null)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const setRow = (key: number, field: 'icon' | 'desc' | 'custom', v: string) => setForm((f) => ({ ...f, rows: f.rows.map((r) => (r.key === key ? { ...r, [field]: v } : r)) }))

  const submitWebClassForm = async () => {
    const missing = [!form.heading.trim() && 'Heading', !(parseInt(form.position) > 0) && 'Order of display in the list'].filter(Boolean)
    if (missing.length) {
      showNotification(`Please fill in the required fields: ${missing.join(', ')}`, 'error')
      return
    }
    const current = modal?.id != null ? all.find((w) => w.id === modal.id) : undefined
    const paxCode = PAX[form.pax]
    const promo = form.promo.trim().toUpperCase()
    const body = {
      ...(current
        ? {
            brandCode: current.brandCode,
            displayInExtranet: current.displayInExtranet,
            includedBaggageKg: current.includedBaggageKg,
            seatIncluded: current.seatIncluded,
            mealIncluded: current.mealIncluded,
            changeText: current.changeText,
            refundText: current.refundText,
            status: current.status === 'INACTIVE' || current.status === 'DRAFT' ? 'INACTIVE' : 'ACTIVE',
            effectiveFrom: current.effectiveFrom,
            effectiveTo: current.effectiveTo,
          }
        : { status: 'ACTIVE' }),
      language: form.language,
      heading: form.heading.trim(),
      position: parseInt(form.position),
      backgroundColor: form.bg,
      fontColor: form.font,
      passengerTypes: current && current.passengerTypes[0] === paxCode ? current.passengerTypes : [paxCode],
      displayInFrontOffice: form.frontOffice,
      displayInBackOffice: form.backOffice,
      displayBanner: form.banner,
      warningMessage: form.warning.trim() || null,
      dcsText: form.dcs.trim() || null,
      promoCodes: promo ? [promo] : [],
      promoValidFrom: form.validityStart || null,
      promoValidTo: form.validityEnd || null,
      additionalInfoTitle: form.infoTitle.trim(),
      additionalInfo: form.rows
        .filter((r) => r.icon || r.desc.trim() || r.custom.trim())
        .map((r, i) => ({ icon: r.icon || null, description: r.desc.trim(), customText: r.custom.trim(), order: i + 1 })),
    }
    try {
      const saved = current ? await api.put<WebClass & { warnings?: string[] }>(`/web-classes/${current.id}`, body) : await api.post<WebClass & { warnings?: string[] }>('/web-classes', body)
      refresh()
      showNotification(current ? 'Web class updated successfully!' : 'New web class created successfully!', 'success')
      for (const w of saved.warnings ?? []) showNotification(w, 'info')
      closeModal()
    } catch (e) {
      showNotification(errorText(e), 'error')
    }
  }

  // ---- pagination (as the prototype) ----
  const total = webClassesData.length
  const totalPages = Math.ceil(total / pageSize)
  const page = Math.min(currentPage, Math.max(totalPages, 1))
  const pageData = webClassesData.slice((page - 1) * pageSize, page * pageSize)
  const maxVisible = 5
  let startPage = Math.max(1, page - Math.floor(maxVisible / 2))
  const endPage = Math.min(totalPages, startPage + maxVisible - 1)
  if (endPage - startPage + 1 < maxVisible) startPage = Math.max(1, endPage - maxVisible + 1)
  const pages: number[] = []
  for (let i = startPage; i <= endPage; i++) pages.push(i)

  const iconSelect = (value: string, onChange: (v: string) => void) => (
    <select className="icon_select" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Select icon</option>
      {ICONS.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  )

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Web Class Management</h1>
        <button className="create_button" onClick={showNewWebClassForm}>
          <span className="mdi mdi-plus"></span>
          Create New Web Class
        </button>
      </div>

      <div className="search_card">
        <div className="search_section_title">
          <span className="mdi mdi-magnify"></span>
          Search Web Classes
        </div>
        <div className="search_inputs_row">
          <div className="search_input_group">
            <label className="search_input_label">Language</label>
            <select className="search_input" id="language_select" value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="English">English</option>
              <option value="Bengali">Bengali</option>
            </select>
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Search Filter</label>
            <select className="search_input" id="filter_select" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <option value="containing">containing</option>
              <option value="starts with">starts with</option>
              <option value="exact">exact</option>
            </select>
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Search Value</label>
            <input type="text" className="search_input" id="search_input" placeholder="Enter search term" value={searchValue} onChange={(e) => setSearchValue(e.target.value)} />
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Display Rows</label>
            <select
              className="search_input"
              id="rows_select"
              value={rowsValue}
              onChange={(e) => {
                setRowsValue(e.target.value)
                setPageSize(parseInt(e.target.value))
                setCurrentPage(1)
              }}
            >
              <option value="10">10</option>
              <option value="15">15</option>
              <option value="20">20</option>
              <option value="25">25</option>
              <option value="50">50</option>
            </select>
          </div>
        </div>
        <div className="action_buttons_row">
          <button className="search_button" onClick={searchWebClasses}>
            <span className="mdi mdi-magnify"></span>
            Search
          </button>
          <button className="clear_button" onClick={clearSearch}>
            <span className="mdi mdi-close"></span>
            Clear
          </button>
        </div>
      </div>

      <div className="rules_card">
        <div className="table_header_bar">
          <div className="table_title">
            <span className="mdi mdi-view-list"></span>
            Web Classes List
          </div>
        </div>
        <div className="rules_table_container">
          <table className="rules_table">
            <thead>
              <tr>
                <th>POSITION</th>
                <th>WEB CLASS</th>
                <th>DISPLAY</th>
                <th>PROMO CODE</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody id="table_body">
              {pageData.map((item) => {
                const display = item.displayInFrontOffice && item.displayInBackOffice ? 'Both' : item.displayInFrontOffice ? 'FrontOffice' : item.displayInBackOffice ? 'BackOffice' : ''
                const badge = display === 'FrontOffice' ? 'display_front' : display === 'BackOffice' ? 'display_back' : 'display_both'
                const displayText = { FrontOffice: 'Front Office', BackOffice: 'Back Office', Both: 'Both' }[display as 'Both']
                const active = item.status === 'ACTIVE'
                return (
                  <tr key={item.id}>
                    <td>
                      <div
                        className="position_cell"
                        onClick={() => editPosition(item)}
                        id={`position_display_${item.id}`}
                        style={editingPos === item.id ? { display: 'none' } : undefined}
                      >
                        {item.position}
                      </div>
                      {editingPos === item.id && (
                        <input
                          type="number"
                          className="position_input"
                          id={`position_editor_${item.id}`}
                          value={posValue}
                          style={{ display: 'inline-block' }}
                          autoFocus
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setPosValue(e.target.value)}
                          onBlur={() => savePosition(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') savePosition(item)
                          }}
                        />
                      )}
                    </td>
                    <td>
                      <a className="web_class_link" onClick={() => modifyWebClass(item)}>
                        {item.heading}
                      </a>
                    </td>
                    <td>{display ? <span className={`display_badge ${badge}`}>{displayText}</span> : '-'}</td>
                    <td>{item.promoCodes[0] ? <span className="promo_badge">{item.promoCodes[0]}</span> : '-'}</td>
                    <td>
                      <span className={`status_badge ${active ? 'status_active' : 'status_inactive'}`}>{active ? 'ACTIVE' : 'INACTIVE'}</span>
                    </td>
                    <td>
                      <div className="table_actions">
                        <button className="action_button edit" onClick={() => modifyWebClass(item)}>
                          <span className="mdi mdi-pencil"></span>Edit
                        </button>
                        <button className="action_button delete" onClick={() => deleteWebClass(item)}>
                          <span className="mdi mdi-delete"></span>Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div className="empty_state" id="emptyState" style={{ display: data && pageData.length === 0 ? 'block' : 'none' }}>
            <span className="mdi mdi-web-off"></span>
            <h3>No Web Classes Found</h3>
            <p>No web classes match your search criteria. Try adjusting your filters or create a new web class.</p>
          </div>
        </div>
        <div className="pagination" id="pagination" style={{ display: pageData.length === 0 ? 'none' : 'flex' }}>
          <div className="pagination_info" id="paginationInfo">
            Showing {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, total)} of {total} Web Classes
          </div>
          <div className="pagination_controls" id="pagination_controls">
            {page > 1 && (
              <div className="pagination_btn" onClick={() => setCurrentPage(page - 1)}>
                <i className="mdi mdi-chevron-left"></i>
              </div>
            )}
            {pages.map((i) => (
              <div key={i} className={`pagination_btn ${i === page ? 'active' : ''}`} onClick={() => setCurrentPage(i)}>
                {i}
              </div>
            ))}
            {page < totalPages && (
              <div className="pagination_btn" onClick={() => setCurrentPage(page + 1)}>
                <i className="mdi mdi-chevron-right"></i>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal for Create/Edit Web Class */}
      <div
        className="modal_overlay"
        id="modal_overlay"
        style={{ display: modal ? 'flex' : 'none' }}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeModal()
        }}
      >
        <div className="modal_container">
          <div className="modal_header">
            <div className="modal_title">
              <span className={modal?.id != null ? 'mdi mdi-pencil-circle-outline' : 'mdi mdi-plus-circle-outline'} id="modal_title_icon"></span>
              <span id="modal_title_text">{modal?.id != null ? 'Edit Web Class' : 'Create New Web Class'}</span>
            </div>
            <button className="modal_close" onClick={closeModal}>
              <i className="mdi mdi-close"></i>
            </button>
          </div>

          <div className="modal_body">
            <div className="form_section">
              <div className="section_title">
                <span className="mdi mdi-information-outline"></span>
                Main Information
              </div>
              <div className="form_grid">
                <div className="form_group_large">
                  <label className="form_label_large">Language</label>
                  <select className="form_select_large" id="edit_language" value={form.language} onChange={(e) => set('language', e.target.value)}>
                    <option value="English">English</option>
                    <option value="Bengali">Bengali</option>
                    <option value="Arabic">Arabic</option>
                    <option value="French">French</option>
                  </select>
                </div>
                <div className="form_group_large">
                  <label className="form_label_large">Heading *</label>
                  <input type="text" className="form_input_large" id="edit_heading" placeholder="Enter heading" maxLength={60} value={form.heading} onChange={(e) => set('heading', e.target.value)} />
                </div>
                <div className="form_group_large">
                  <label className="form_label_large">Order of display in the list *</label>
                  <input type="number" className="form_input_large" id="edit_position" placeholder="Enter order number" min="1" value={form.position} onChange={(e) => set('position', e.target.value)} />
                </div>
              </div>

              <div className="form_group_large" style={{ marginTop: 20 }}>
                <label className="form_label_large">Customize display color</label>
                <div className="color_picker">
                  <input type="color" className="color_input" value={form.bg} onChange={(e) => set('bg', e.target.value)} />
                  <input type="color" className="color_input" value={form.font} onChange={(e) => set('font', e.target.value)} />
                </div>
              </div>

              <div className="form_grid" style={{ marginTop: 20 }}>
                <div className="form_group_large">
                  <label className="form_label_large">Passenger type *</label>
                  <select className="form_select_large" id="edit_pax_type" value={form.pax} onChange={(e) => set('pax', e.target.value)}>
                    <option value="Adult">Adult</option>
                    <option value="Child">Child</option>
                    <option value="Infant">Infant</option>
                    <option value="Senior">Senior</option>
                    <option value="Student">Student</option>
                  </select>
                </div>
                <div className="form_group_large">
                  <label className="form_label_large">Background</label>
                  <input type="color" className="form_input_large" id="edit_bg_color" value={form.bg} onChange={(e) => set('bg', e.target.value)} style={{ height: 42 }} />
                </div>
                <div className="form_group_large">
                  <label className="form_label_large">Font</label>
                  <input type="color" className="form_input_large" id="edit_font_color" value={form.font} onChange={(e) => set('font', e.target.value)} style={{ height: 42 }} />
                </div>
              </div>
            </div>

            <div className="form_section">
              <div className="section_title">
                <span className="mdi mdi-monitor-eye"></span>
                Search Result Display
              </div>
              <div className="checkbox_group">
                <input type="checkbox" id="display_front_office" checked={form.frontOffice} onChange={(e) => set('frontOffice', e.target.checked)} />
                <label className="checkbox_label" htmlFor="display_front_office">
                  Display web class in Front Office
                </label>
              </div>
              <div className="checkbox_group">
                <input type="checkbox" id="add_banner" checked={form.banner} onChange={(e) => set('banner', e.target.checked)} />
                <label className="checkbox_label" htmlFor="add_banner">
                  Add banner
                </label>
              </div>
              <div className="form_group_large" style={{ marginTop: 15 }}>
                <label className="form_label_large">Display a warning message when selecting</label>
                <input type="text" className="form_input_large" id="edit_warning_msg" placeholder="Enter warning message" maxLength={300} value={form.warning} onChange={(e) => set('warning', e.target.value)} />
              </div>
              <div className="form_group_large">
                <label className="form_label_large">Text automatically transmitted to DCS</label>
                <input type="text" className="form_input_large" id="edit_dcs_text" placeholder="Enter DCS text" maxLength={20} value={form.dcs} onChange={(e) => set('dcs', e.target.value)} />
              </div>
              <div className="checkbox_group">
                <input type="checkbox" id="display_back_office" checked={form.backOffice} onChange={(e) => set('backOffice', e.target.checked)} />
                <label className="checkbox_label" htmlFor="display_back_office">
                  Display web class in Back Office
                </label>
              </div>
            </div>

            <div className="form_section">
              <div className="section_title">
                <span className="mdi mdi-tag-outline"></span>
                Related Promotional Code
              </div>
              <div className="form_grid">
                <div className="form_group_large">
                  <label className="form_label_large">Promotional code</label>
                  <input type="text" className="form_input_large" id="edit_promo_code" placeholder="Enter code" list="promo_code_list" value={form.promo} onChange={(e) => set('promo', e.target.value)} />
                  <datalist id="promo_code_list">
                    {(promos?.items ?? []).map((p) => (
                      <option key={p.id} value={p.code} />
                    ))}
                  </datalist>
                </div>
                <div className="form_group_large">
                  <label className="form_label_large">Validity begins</label>
                  <input type="date" className="form_input_large" id="edit_validity_start" value={form.validityStart} onChange={(e) => set('validityStart', e.target.value)} />
                </div>
                <div className="form_group_large">
                  <label className="form_label_large">Validity ends</label>
                  <input type="date" className="form_input_large" id="edit_validity_end" value={form.validityEnd} onChange={(e) => set('validityEnd', e.target.value)} />
                </div>
              </div>
            </div>

            <div className="form_section">
              <div className="section_title">
                <span className="mdi mdi-information"></span>
                Additional Information
              </div>
              <div className="form_group_large">
                <label className="form_label_large">Title</label>
                <input type="text" className="form_input_large" id="edit_add_info_title" placeholder="Enter title" value={form.infoTitle} onChange={(e) => set('infoTitle', e.target.value)} />
              </div>
              <div className="form_group_large" style={{ marginTop: 20 }}>
                <label className="form_label_large">You can add another line of information with an icon.</label>
                <table className="additional_info_table">
                  <thead>
                    <tr>
                      <th>Choice of Icon</th>
                      <th>Description</th>
                      <th>Customize</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody id="additional_info_rows">
                    {form.rows.map((r) => (
                      <tr key={r.key}>
                        <td>{iconSelect(r.icon, (v) => setRow(r.key, 'icon', v))}</td>
                        <td>
                          <input type="text" className="text_input_large" placeholder="Enter description" value={r.desc} onChange={(e) => setRow(r.key, 'desc', e.target.value)} />
                        </td>
                        <td>
                          <input type="text" className="text_input_large" placeholder="Custom text" value={r.custom} onChange={(e) => setRow(r.key, 'custom', e.target.value)} />
                        </td>
                        <td>
                          <button className="delete_btn" onClick={() => setForm((f) => ({ ...f, rows: f.rows.filter((x) => x.key !== r.key) }))}>
                            <i className="mdi mdi-delete"></i> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button className="add_line_btn" onClick={() => setForm((f) => ({ ...f, rows: [...f.rows, blankRow()] }))}>
                  <i className="mdi mdi-plus"></i> Add a line
                </button>
              </div>
            </div>
          </div>

          <div className="modal_footer">
            <button className="cancel_btn" onClick={closeModal}>
              Cancel
            </button>
            <button className="submit_btn" onClick={submitWebClassForm} id="modal_submit_btn">
              <span className="mdi mdi-check"></span>
              <span id="modal_submit_text">{modal?.id != null ? 'Save Changes' : 'Create Web Class'}</span>
            </button>
          </div>
        </div>
      </div>

      {notes.map((n, i) => (
        <div
          key={n.id}
          style={{
            position: 'fixed',
            top: 80 + i * 56,
            right: 20,
            background: n.type === 'success' ? '#dcfce7' : n.type === 'error' ? '#fee2e2' : '#dbeafe',
            border: `1px solid ${n.type === 'success' ? '#86efac' : n.type === 'error' ? '#fca5a5' : '#93c5fd'}`,
            color: n.type === 'success' ? '#22543d' : n.type === 'error' ? '#742a2a' : '#1e3a8a',
            padding: '12px 20px',
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 500,
            zIndex: 1002,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            animation: 'dz-WebClasses-slideIn 0.3s ease',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span className={`mdi ${n.type === 'success' ? 'mdi-check-circle' : n.type === 'error' ? 'mdi-alert-circle' : 'mdi-information'}`}></span> {n.message}
        </div>
      ))}
    </>
  )
}
