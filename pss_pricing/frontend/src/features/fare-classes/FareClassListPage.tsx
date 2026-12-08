/** ListOfFareClass.html (pricing_design_v3): "Fare Class List". */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, ApiError } from '@/api/client'
import { designHref } from '@/design/shell'
import { cabinLabel, isConfigured, statusValue, useAllFareClasses, useAllRules, useFareSummary, useInvalidateFareClasses, type FareClass, type FareSummary } from './api'
import { useListNotifications } from './notify'
import '@/design/table-actions.css'

interface Row {
  id: string
  fc: FareClass
  name: string
  rbd: string
  cabin: string
  status: 'active' | 'inactive'
  createdDate: string
  modifiedDate: string
  ruleCode: string
  ruleConfigured: boolean
  summary: FareSummary | undefined
  fareSetupDone: boolean
}

type SortField = 'name' | 'rbd' | 'cabin' | 'status' | 'createdDate' | 'modifiedDate'
interface Filters {
  fareName: string
  rbd: string
  cabin: string
  status: string
}
const EMPTY: Filters = { fareName: '', rbd: '', cabin: '', status: '' }

function formatDate(dateStr: string) {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  return isNaN(date.getTime()) ? dateStr : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

const fmtAmount = (n: number) => String(Number.isInteger(n) ? n : n.toFixed(2))

export function FareClassListPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const fcQ = useAllFareClasses()
  const rulesQ = useAllRules()
  const sumQ = useFareSummary()
  const invalidate = useInvalidateFareClasses()
  const [notes, showNotification] = useListNotifications()

  const [inputs, setInputs] = useState<Filters>(EMPTY)
  // The prototype reads the search inputs whenever it re-renders (Search, Clear, sort, paging).
  const [applied, setApplied] = useState<Filters>(EMPTY)
  const [sort, setSort] = useState<{ field: SortField; order: 'asc' | 'desc' }>({ field: 'modifiedDate', order: 'desc' })
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.title = 'Fare Class - US-Bangla Airlines PSS'
  }, [])

  const rows: Row[] = useMemo(() => {
    const configured = new Set((rulesQ.data ?? []).filter(isConfigured).map((r) => r.code.trim().toUpperCase()))
    const sums = new Map((sumQ.data ?? []).map((s) => [s.fareClassId, s]))
    return (fcQ.data ?? []).map((fc) => {
      const summary = sums.get(fc.id)
      return {
        id: String(fc.id),
        fc,
        name: fc.name,
        rbd: fc.rbdCode,
        cabin: cabinLabel(fc.cabinCode),
        status: statusValue(fc.status),
        createdDate: fc.createdAt,
        modifiedDate: fc.updatedAt,
        ruleCode: fc.ruleCode,
        ruleConfigured: configured.has(fc.ruleCode.trim().toUpperCase()),
        summary,
        fareSetupDone: !!summary && summary.fareCount > 0,
      }
    })
  }, [fcQ.data, rulesQ.data, sumQ.data])

  // ?created=id1,id2 (Create New Fare Class) / ?updated=id1,id2 (Create New Fare Class edit, Fares Setup)
  const newlyCreatedIds = useMemo(() => new Set((params.get('created') ?? '').split(',').filter(Boolean)), [params])
  const updatedIds = useMemo(() => new Set((params.get('updated') ?? '').split(',').filter((id) => id && !newlyCreatedIds.has(id))), [params, newlyCreatedIds])
  const announced = useRef(false)
  useEffect(() => {
    if (announced.current || !fcQ.data || !sumQ.data) return
    announced.current = true
    if (newlyCreatedIds.size) {
      const pendingCount = rows.filter((r) => newlyCreatedIds.has(r.id) && !r.fareSetupDone).length
      showNotification(`${newlyCreatedIds.size} fare class(es) added to the list. ${pendingCount} pending fare setup.`, 'success')
    }
    if (updatedIds.size > 0) showNotification(`Fare setup updated for ${updatedIds.size} fare class(es).`, 'success')
  }, [fcQ.data, sumQ.data, rows, newlyCreatedIds, updatedIds, showNotification])

  const filtered = useMemo(() => {
    const fareName = applied.fareName.trim().toUpperCase()
    const rbd = applied.rbd.trim().toUpperCase()
    const list = rows.filter((r) => {
      if (fareName && !r.name.toUpperCase().includes(fareName) && !r.fc.code.toUpperCase().includes(fareName)) return false
      if (rbd && r.rbd !== rbd) return false
      if (applied.cabin && r.cabin !== applied.cabin) return false
      if (applied.status && r.status !== applied.status) return false
      return true
    })
    const { field, order } = sort
    return [...list].sort((a, b) => {
      let av: string | number = a[field] ?? ''
      let bv: string | number = b[field] ?? ''
      if (field === 'createdDate' || field === 'modifiedDate') {
        av = new Date(av).getTime()
        bv = new Date(bv).getTime()
      }
      if (av < bv) return order === 'asc' ? -1 : 1
      if (av > bv) return order === 'asc' ? 1 : -1
      return 0
    })
  }, [rows, applied, sort])

  const totalPages = Math.ceil(filtered.length / pageSize)
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = startIndex + pageSize
  const pageRows = filtered.slice(startIndex, endIndex)
  const pending = rows.filter((r) => !r.fareSetupDone)

  const searchFareClasses = () => {
    setApplied(inputs)
    setCurrentPage(1)
    showNotification('Search completed', 'info')
  }
  const clearSearch = () => {
    setInputs(EMPTY)
    setApplied(EMPTY)
    setCurrentPage(1)
    showNotification('Filters cleared', 'info')
  }
  const sortFareClasses = (next: Partial<typeof sort>) => {
    setSort((s) => ({ ...s, ...next }))
    setApplied(inputs)
    setCurrentPage(1)
  }
  const changePage = (delta: number) => {
    const newPage = currentPage + delta
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage)
      setApplied(inputs)
      cardRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }
  const changePageSize = (size: number) => {
    setPageSize(size)
    setCurrentPage(1)
    setApplied(inputs)
  }

  const viewFareClass = (id: string) => navigate(designHref('CreateNewFareClass', { fareClassId: id, view: 'true' }))
  const editFareClass = (id: string) => navigate(designHref('CreateNewFareClass', { fareClassId: id, edit: 'true' }))
  const configureRule = (ruleCode: string) => navigate(designHref('CreateRules', { ruleCode }))
  const fareFile = (id: string) => navigate(designHref('FaresSetup', { fareClassIds: id }))
  const openPendingFareSetup = () => {
    const ids = pending.map((r) => r.id)
    if (ids.length === 0) return
    navigate(designHref('FaresSetup', { fareClassIds: ids.join(',') }))
  }
  const deleteFareClass = async (row: Row) => {
    if (!window.confirm('Are you sure you want to delete this fare class? This action cannot be undone.')) return
    try {
      await api.delete(`/fare-classes/${row.fc.id}`)
      invalidate()
      showNotification(`Fare class ${row.name} deleted successfully`, 'success')
    } catch (e) {
      showNotification(e instanceof ApiError ? e.message : 'Delete failed', 'error')
    }
  }

  const loadError = fcQ.error ?? rulesQ.error ?? sumQ.error

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Fare Class List</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="create_button" onClick={() => navigate(designHref('CreateRules'))} style={{ background: '#f59e0b', borderColor: '#f59e0b' }}>
            <span className="mdi mdi-cog-outline"></span>
            Configure Rule
          </button>
          {pending.length > 0 && (
            <button className="create_button" id="pendingFareSetupBtn" onClick={openPendingFareSetup} style={{ background: '#3b82f6', borderColor: '#3b82f6' }}>
              <span className="mdi mdi-file-document-outline"></span>
              <span id="pendingFareSetupLabel">{`Set Up Pending Fares (${pending.length})`}</span>
            </button>
          )}
          <button className="create_button" onClick={() => navigate(designHref('CreateNewFareClass'))}>
            <span className="mdi mdi-plus"></span>
            Create New Fare Class
          </button>
        </div>
      </div>

      <div className="search_card">
        <div className="search_section_title">
          <span className="mdi mdi-magnify"></span>
          Search Fare Classes
        </div>
        <div className="search_inputs_row">
          <div className="search_input_group">
            <label className="search_input_label">Fare Name/Fare Code</label>
            <input type="text" className="search_input" id="searchFareName" placeholder="e.g. ECONOMY" value={inputs.fareName} onChange={(e) => setInputs({ ...inputs, fareName: e.target.value })} />
          </div>
          <div className="search_input_group">
            <label className="search_input_label">RBD</label>
            <input type="text" className="search_input" id="searchRBD" placeholder="Enter RBD" value={inputs.rbd} onChange={(e) => setInputs({ ...inputs, rbd: e.target.value })} />
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Cabin</label>
            <select className="search_input" id="searchCabin" value={inputs.cabin} onChange={(e) => setInputs({ ...inputs, cabin: e.target.value })}>
              <option value="">All Cabins</option>
              <option value="Economy">Economy</option>
              <option value="Business">Business</option>
              <option value="First">First</option>
            </select>
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Status</label>
            <select className="search_input" id="searchStatus" value={inputs.status} onChange={(e) => setInputs({ ...inputs, status: e.target.value })}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
        <div className="action_buttons_row">
          <button className="search_button" onClick={searchFareClasses}>
            <span className="mdi mdi-magnify"></span>
            Search Fare Classes
          </button>
          <button className="clear_button" onClick={clearSearch}>
            <span className="mdi mdi-filter-remove"></span>
            Clear Filters
          </button>
        </div>
      </div>

      <div className="fare_card" ref={cardRef}>
        <div className="table_header">
          <div className="table_title">
            <span className="mdi mdi-format-list-bulleted"></span>
            Fare Classes List
          </div>
          <div className="table_controls">
            <div className="sort_control">
              <span className="sort_label">Sort by:</span>
              <select className="sort_select" id="sortField" value={sort.field} onChange={(e) => sortFareClasses({ field: e.target.value as SortField })}>
                <option value="name">Fare Name</option>
                <option value="rbd">RBD</option>
                <option value="cabin">Cabin</option>
                <option value="status">Status</option>
                <option value="createdDate">Created Date</option>
                <option value="modifiedDate">Modified Date</option>
              </select>
              <select className="sort_select" id="sortOrder" value={sort.order} onChange={(e) => sortFareClasses({ order: e.target.value as 'asc' | 'desc' })}>
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>
          </div>
        </div>

        <div className="fare_table_container">
          <table className="fare_table" id="fareTable">
            <thead>
              <tr>
                <th>Fare Class Name</th>
                <th>RBD</th>
                <th>Cabin</th>
                <th>Status</th>
                <th>Rule</th>
                <th>Fare Setup</th>
                <th>Created Date</th>
                <th>Modified Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="fareTableBody" style={{ display: pageRows.length === 0 ? 'none' : 'table-row-group' }}>
              {pageRows.map((r, index) => {
                const highlighted = newlyCreatedIds.has(r.id) || updatedIds.has(r.id)
                let detail = ''
                if (r.summary) detail = `${r.summary.legs.join(', ')} · OW from ${r.summary.currency || ''} ${fmtAmount(r.summary.lowestOw)}`
                return (
                  <tr key={r.id} data-id={r.id} data-index={startIndex + index} className={highlighted ? 'new_fare_class_row' : undefined}>
                    <td>
                      {newlyCreatedIds.has(r.id) ? <span className="new_badge">NEW</span> : updatedIds.has(r.id) ? <span className="new_badge updated">UPDATED</span> : null}
                      <button className="fare_class_link" onClick={() => viewFareClass(r.id)} title={r.name}>
                        {r.name}
                      </button>
                    </td>
                    <td>
                      <span className="rbd_badge">{r.rbd}</span>
                    </td>
                    <td>
                      <span className="cabin_badge">{r.cabin}</span>
                    </td>
                    <td>{r.status === 'active' ? <span className="status_badge status_active">Active</span> : <span className="status_badge status_inactive">Inactive</span>}</td>
                    <td>
                      {r.ruleCode ? (
                        r.ruleConfigured ? (
                          <span className="rule_badge configured">
                            <span className="mdi mdi-check-circle" style={{ fontSize: 12 }}></span>
                            {r.ruleCode}
                          </span>
                        ) : (
                          <span className="rule_badge unconfigured">
                            <span className="mdi mdi-alert-circle" style={{ fontSize: 12 }}></span>
                            {r.ruleCode}
                          </span>
                        )
                      ) : (
                        <span style={{ fontSize: 11, color: '#94a3b8', fontStyle: 'italic' }}>No rule</span>
                      )}
                    </td>
                    <td>
                      {r.fareSetupDone && r.summary ? (
                        <>
                          <span className="fare_setup_badge done">
                            <span className="mdi mdi-check-circle"></span>
                            {r.summary.fareCount} fare{r.summary.fareCount > 1 ? 's' : ''}
                          </span>
                          <span className="fare_setup_detail" title={detail}>
                            {detail}
                          </span>
                        </>
                      ) : (
                        <span className="fare_setup_badge pending">
                          <span className="mdi mdi-clock-outline"></span>Pending
                        </span>
                      )}
                    </td>
                    <td>{formatDate(r.createdDate)}</td>
                    <td>{formatDate(r.modifiedDate)}</td>
                    <td>
                      <div className="table_actions pss-actions">
                        {r.fareSetupDone ? (
                          <button aria-label="Fare Set Up" className="action_button fare_file" disabled title="Fare already set up">
                            <span className="mdi mdi-check-circle"></span>
                            <span className="pss-action-label pss-keep">Fare Set Up</span>
                          </button>
                        ) : (
                          <button aria-label="Fare Setup" className="action_button fare_file" onClick={() => fareFile(r.id)} title="Set up fare for this fare class">
                            <span className="mdi mdi-file-document-outline"></span>
                            <span className="pss-action-label pss-keep">Fare Setup</span>
                          </button>
                        )}
                        {r.ruleCode && !r.ruleConfigured && (
                          <button aria-label="Configure Rule" title="Configure Rule" className="action_button configure_rule" onClick={() => configureRule(r.ruleCode)}>
                            <span className="mdi mdi-cog-outline"></span>
                            <span className="pss-action-label pss-keep">Configure Rule</span>
                          </button>
                        )}
                        <button aria-label="Edit" title="Edit" className="action_button edit" onClick={() => editFareClass(r.id)}>
                          <span className="mdi mdi-pencil"></span>
                          <span className="pss-action-label">Edit</span>
                        </button>
                        <button aria-label="Delete" title="Delete" className="action_button delete" onClick={() => deleteFareClass(r)}>
                          <span className="mdi mdi-delete"></span>
                          <span className="pss-action-label">Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {pageRows.length === 0 && (
          <div className="empty_state" id="emptyState" style={{ display: 'block' }}>
            <span className={`mdi ${loadError ? 'mdi-alert-circle' : 'mdi-airplane-seat'}`}></span>
            <h3>{fcQ.isLoading ? 'Loading fare classes…' : loadError ? 'Could not load fare classes' : 'No Fare Classes Found'}</h3>
            <p>
              {loadError
                ? loadError.message
                : 'No fare classes match your search criteria. Try adjusting your search parameters or create a new fare class.'}
            </p>
          </div>
        )}

        {pageRows.length > 0 && (
          <div className="pagination" id="pagination" style={{ display: 'flex' }}>
            <div className="page_size_selector">
              <span className="page_size_label">Show:</span>
              <select className="page_size_select" id="pageSizeSelect" value={pageSize} onChange={(e) => changePageSize(parseInt(e.target.value))}>
                <option value="5">5</option>
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
              </select>
              <span className="pagination_info" id="paginationInfo">{`Showing ${startIndex + 1} to ${Math.min(endIndex, filtered.length)} of ${filtered.length} fare classes`}</span>
            </div>
            <div>
              <button className="pagination_button" id="prevPageBtn" disabled={currentPage === 1} onClick={() => changePage(-1)}>
                <span className="mdi mdi-chevron-left"></span>
                Previous
              </button>
              <span className="pagination_info" id="pageInfo">{`Page ${currentPage} of ${totalPages}`}</span>
              <button className="pagination_button" id="nextPageBtn" disabled={currentPage === totalPages || totalPages === 0} onClick={() => changePage(1)}>
                Next
                <span className="mdi mdi-chevron-right"></span>
              </button>
            </div>
          </div>
        )}
      </div>
      {notes}
    </>
  )
}
