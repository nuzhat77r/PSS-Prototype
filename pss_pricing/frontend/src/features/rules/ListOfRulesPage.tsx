/** ListOfRules.html (pricing_design_v3): search card, sortable rules table with Fare Classes count, "Not Configured" rows, pagination. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { designHref } from '@/design/shell'
import { FARE_TYPES, RULE_TYPES_LIST, fareClassesApi, formatDate, rulesApi, screenStatus } from './model'
import './rules.css'
import '@/design/table-actions.css'

interface Row {
  id: string
  dbId: number | null
  code: string
  name: string
  fare_type: string
  rule_type: string
  priority: string
  status: 'active' | 'inactive'
  configured: boolean
  createdDate: string
  modifiedDate: string
  virtual: boolean
  fareClassCount: number
}

interface Filters {
  name: string
  fareType: string
  ruleType: string
  status: string
}

let noteSeq = 0
type NoteType = 'success' | 'error' | 'info'
const EMPTY: Filters = { name: '', fareType: '', ruleType: '', status: '' }

function sortRows(rows: Row[], field: string, order: string): Row[] {
  return [...rows].sort((a, b) => {
    let av: string | number = (a as unknown as Record<string, string>)[field] || ''
    let bv: string | number = (b as unknown as Record<string, string>)[field] || ''
    if (field === 'createdDate' || field === 'modifiedDate') {
      av = av ? new Date(av).getTime() : 0
      bv = bv ? new Date(bv).getTime() : 0
    }
    if (field === 'priority') {
      const p: Record<string, number> = { high: 3, medium: 2, low: 1 }
      av = p[a.priority] || 0
      bv = p[b.priority] || 0
    }
    if (av < bv) return order === 'asc' ? -1 : 1
    if (av > bv) return order === 'asc' ? 1 : -1
    return 0
  })
}

export function ListOfRulesPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const rulesQ = useQuery({ queryKey: ['/rules', 'design-list'], queryFn: rulesApi.all })
  const fcQ = useQuery({ queryKey: ['/fare-classes', 'design-rule-usage'], queryFn: fareClassesApi.all })

  const [inputs, setInputs] = useState<Filters>(EMPTY)
  const [applied, setApplied] = useState<Filters>(EMPTY)
  const [sort, setSort] = useState({ field: 'modifiedDate', order: 'desc' })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [note, setNote] = useState<{ message: string; type: NoteType; key: number } | null>(null)
  const tableRef = useRef<HTMLDivElement>(null)

  const notify = (message: string, type: NoteType) => setNote({ message, type, key: ++noteSeq })
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 5000)
    return () => clearTimeout(t)
  }, [note])

  // Rule saved on Create Rules (?created=id or ?updated=id)
  const highlight = useMemo(() => {
    const id = params.get('created') || params.get('updated')
    return id ? { id, isNew: params.has('created') } : null
  }, [params])

  const rows: Row[] = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const fc of fcQ.data ?? []) {
      if (!fc.ruleCode) continue
      const code = fc.ruleCode.trim().toUpperCase()
      counts[code] = (counts[code] || 0) + 1
    }
    const list: Row[] = (rulesQ.data ?? []).map((r) => ({
      id: String(r.id), dbId: r.id, code: r.code, name: r.name || r.code, fare_type: r.fareType || '-', rule_type: r.ruleType || '-',
      priority: r.priority, status: screenStatus(r.status), configured: r.configured, createdDate: r.createdAt, modifiedDate: r.updatedAt,
      virtual: false, fareClassCount: 0,
    }))
    // Rule codes used by fare classes but never set up appear as "Not Configured" rows
    const known = new Set(list.map((r) => r.code.trim().toUpperCase()))
    for (const code of Object.keys(counts)) {
      if (known.has(code)) continue
      list.push({ id: 'code:' + code, dbId: null, code, name: code, fare_type: '-', rule_type: '-', priority: '', status: 'inactive', configured: false,
        createdDate: '', modifiedDate: '', virtual: true, fareClassCount: 0 })
    }
    for (const r of list) r.fareClassCount = counts[r.code.trim().toUpperCase()] || 0
    return list
  }, [rulesQ.data, fcQ.data])

  const shownHighlight = useRef(false)
  useEffect(() => {
    if (!highlight || shownHighlight.current || !rulesQ.data) return
    shownHighlight.current = true
    const r = rows.find((x) => x.id === highlight.id)
    if (r) notify(`Rule ${r.code} ${highlight.isNew ? 'created' : 'updated'} successfully`, 'success')
  }, [highlight, rows, rulesQ.data])

  const filtered = useMemo(() => {
    const name = applied.name.trim().toUpperCase()
    const list = rows.filter((r) => {
      if (name && !r.name.toUpperCase().includes(name) && !r.code.toUpperCase().includes(name)) return false
      if (applied.fareType && r.fare_type !== applied.fareType) return false
      if (applied.ruleType && r.rule_type !== applied.ruleType) return false
      if (applied.status === 'unconfigured' ? r.configured : applied.status && (r.status !== applied.status || !r.configured)) return false
      return true
    })
    return sortRows(list, sort.field, sort.order)
  }, [rows, applied, sort])

  const totalPages = Math.ceil(filtered.length / pageSize)
  const startIndex = (page - 1) * pageSize
  const endIndex = startIndex + pageSize
  const pageRows = filtered.slice(startIndex, endIndex)

  const search = () => {
    setApplied(inputs)
    setPage(1)
    notify('Search completed', 'info')
  }
  const clear = () => {
    setInputs(EMPTY)
    setApplied(EMPTY)
    setPage(1)
    notify('Filters cleared', 'info')
  }
  const changePage = (delta: number) => {
    const next = page + delta
    if (next >= 1 && next <= totalPages) {
      setPage(next)
      tableRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  // Open Create Rules for this rule; rows generated from fare class codes open by code
  const ruleUrl = (r: Row, mode: '' | 'view' | 'edit') =>
    designHref('CreateRules', r.virtual ? { ruleCode: r.code } : { ruleId: r.dbId, ...(mode ? { [mode]: 'true' } : {}) })
  const viewRule = (r: Row) => navigate(ruleUrl(r, r.configured ? 'view' : ''))
  const editRule = (r: Row) => navigate(ruleUrl(r, r.configured ? 'edit' : ''))
  const createFareClass = (r: Row) => navigate(designHref('CreateNewFareClass', { ruleCode: r.code }))
  const deleteRule = async (r: Row) => {
    if (r.dbId === null) return
    const usage = r.fareClassCount ? `\n\n${r.fareClassCount} fare class(es) use this rule and will show it as not configured.` : ''
    if (!window.confirm(`Are you sure you want to delete rule ${r.code}?${usage}`)) return
    try {
      await rulesApi.remove(r.dbId)
      await qc.invalidateQueries({ queryKey: ['/rules'] })
      qc.invalidateQueries({ queryKey: ['/fare-classes'] })
      notify(`Rule ${r.name} deleted successfully`, 'success')
    } catch (e) {
      notify((e as Error).message, 'error')
    }
  }

  const statusBadge = (r: Row) =>
    !r.configured ? <span className="status_badge status_unconfigured">Not Configured</span>
      : r.status === 'active' ? <span className="status_badge status_active">Active</span>
        : <span className="status_badge status_inactive">Inactive</span>
  const priorityBadge = (p: string) =>
    p === 'high' ? <span className="priority_badge priority_high">High</span>
      : p === 'medium' ? <span className="priority_badge priority_medium">Medium</span>
        : p === 'low' ? <span className="priority_badge priority_low">Low</span> : '-'

  const loading = rulesQ.isLoading || fcQ.isLoading
  const showingStart = filtered.length === 0 ? 0 : startIndex + 1
  const showingEnd = Math.min(endIndex, filtered.length)

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">List of Rules</h1>
        <button className="create_button" onClick={() => navigate(designHref('CreateRules'))}>
          <span className="mdi mdi-plus"></span>
          Create New Rule
        </button>
      </div>

      <div className="search_card">
        <div className="search_section_title">
          <span className="mdi mdi-magnify"></span>
          Search Rules
        </div>
        <div className="search_inputs_row">
          <div className="search_input_group">
            <label className="search_input_label">Rule Name/Code</label>
            <input type="text" className="search_input" id="searchRuleName" placeholder="e.g. ECONOMY_FLEX_RULE" value={inputs.name} onChange={(e) => setInputs({ ...inputs, name: e.target.value })} />
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Fare Type</label>
            <select className="search_input" id="searchFareType" value={inputs.fareType} onChange={(e) => setInputs({ ...inputs, fareType: e.target.value })}>
              <option value="">All Fare Types</option>
              {FARE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Rule Type</label>
            <select className="search_input" id="searchRuleType" value={inputs.ruleType} onChange={(e) => setInputs({ ...inputs, ruleType: e.target.value })}>
              <option value="">All Rule Types</option>
              {RULE_TYPES_LIST.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="search_input_group">
            <label className="search_input_label">Status</label>
            <select className="search_input" id="searchStatus" value={inputs.status} onChange={(e) => setInputs({ ...inputs, status: e.target.value })}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="unconfigured">Not Configured</option>
            </select>
          </div>
        </div>
        <div className="action_buttons_row">
          <button className="search_button" onClick={search}>
            <span className="mdi mdi-magnify"></span>
            Search Rules
          </button>
          <button className="clear_button" onClick={clear}>
            <span className="mdi mdi-filter-remove"></span>
            Clear Filters
          </button>
        </div>
      </div>

      <div className="rules_card">
        <div className="table_header">
          <div className="table_title">
            <span className="mdi mdi-format-list-bulleted"></span>
            Rules List
          </div>
          <div className="table_controls">
            <div className="sort_control">
              <span className="sort_label">Sort by:</span>
              <select className="sort_select" id="sortField" value={sort.field} onChange={(e) => { setSort({ ...sort, field: e.target.value }); setPage(1) }}>
                <option value="name">Rule Name</option>
                <option value="fare_type">Fare Type</option>
                <option value="rule_type">Rule Type</option>
                <option value="priority">Priority</option>
                <option value="status">Status</option>
                <option value="createdDate">Created Date</option>
                <option value="modifiedDate">Modified Date</option>
              </select>
              <select className="sort_select" id="sortOrder" value={sort.order} onChange={(e) => { setSort({ ...sort, order: e.target.value }); setPage(1) }}>
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>
          </div>
        </div>

        <div className="rules_table_container" ref={tableRef}>
          <table className="rules_table" id="rulesTable">
            <thead>
              <tr>
                <th>Rule Name</th>
                <th>Rule Code</th>
                <th>Fare Type</th>
                <th>Rule Type</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Fare Classes</th>
                <th>Created Date</th>
                <th>Modified Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="rulesTableBody" style={{ display: pageRows.length === 0 ? 'none' : 'table-row-group' }}>
              {pageRows.map((r, i) => {
                const hl = highlight?.id === r.id
                return (
                  <tr key={r.id} data-id={r.id} data-index={startIndex + i} className={hl ? 'new_rule_row' : undefined}>
                    <td>
                      {hl && <span className={`new_badge${highlight.isNew ? '' : ' updated'}`}>{highlight.isNew ? 'NEW' : 'UPDATED'}</span>}
                      <button className="rule_name_link" onClick={(e) => { e.stopPropagation(); viewRule(r) }}>{r.name}</button>
                    </td>
                    <td><strong>{r.code}</strong></td>
                    <td><span className="fare_type_badge">{r.fare_type}</span></td>
                    <td><span className="rule_type_badge">{r.rule_type}</span></td>
                    <td>{priorityBadge(r.priority)}</td>
                    <td>{statusBadge(r)}</td>
                    <td><span className={`fare_class_count${r.fareClassCount ? '' : ' zero'}`} title="Fare classes using this rule">{r.fareClassCount}</span></td>
                    <td>{formatDate(r.createdDate)}</td>
                    <td>{formatDate(r.modifiedDate)}</td>
                    <td>
                      <div className="table_actions pss-actions">
                        {r.configured ? (
                          <>
                            <button aria-label="Edit" title="Edit" className="action_button edit" onClick={(e) => { e.stopPropagation(); editRule(r) }}><span className="mdi mdi-pencil"></span><span className="pss-action-label">Edit</span></button>
                            <button aria-label="Create Fare Class" title="Create Fare Class" className="action_button create_fare" onClick={(e) => { e.stopPropagation(); createFareClass(r) }}><span className="mdi mdi-tag-plus"></span><span className="pss-action-label pss-keep">Create Fare Class</span></button>
                          </>
                        ) : (
                          <button aria-label="Configure Rule" title="Configure Rule" className="action_button configure_rule" onClick={(e) => { e.stopPropagation(); editRule(r) }}><span className="mdi mdi-cog-outline"></span><span className="pss-action-label pss-keep">Configure Rule</span></button>
                        )}
                        {!r.virtual && (
                          <button aria-label="Delete" title="Delete" className="action_button delete" onClick={(e) => { e.stopPropagation(); deleteRule(r) }}><span className="mdi mdi-delete"></span><span className="pss-action-label">Delete</span></button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="empty_state" id="emptyState" style={{ display: !loading && pageRows.length === 0 ? 'block' : 'none' }}>
          <span className="mdi mdi-file-document-outline"></span>
          <h3>{rulesQ.isError ? 'Rules could not be loaded' : 'No Rules Found'}</h3>
          <p>{rulesQ.isError ? (rulesQ.error as Error).message : 'No rules match your search criteria. Try adjusting your search parameters or create a new rule.'}</p>
        </div>

        <div className="pagination" id="pagination" style={{ display: pageRows.length === 0 ? 'none' : 'flex' }}>
          <div className="page_size_selector">
            <span className="page_size_label">Show:</span>
            <select className="page_size_select" id="pageSizeSelect" value={pageSize} onChange={(e) => { setPageSize(parseInt(e.target.value)); setPage(1) }}>
              <option value="5">5</option>
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
            </select>
            <span className="pagination_info" id="paginationInfo">{`Showing ${showingStart} to ${showingEnd} of ${filtered.length} rules`}</span>
          </div>
          <div className="pagination_buttons">
            <button className="pagination_button" id="prevPageBtn" disabled={page <= 1} onClick={() => changePage(-1)}>
              <span className="mdi mdi-chevron-left"></span>
              Previous
            </button>
            <span className="pagination_info" id="pageInfo">{`Page ${page} of ${totalPages}`}</span>
            <button className="pagination_button" id="nextPageBtn" disabled={page >= totalPages || totalPages === 0} onClick={() => changePage(1)}>
              Next
              <span className="mdi mdi-chevron-right"></span>
            </button>
          </div>
        </div>
      </div>

      {note && (
        <div key={note.key} className={`notification ${note.type} rules_list_note`}
          style={{
            background: note.type === 'success' ? '#dcfce7' : note.type === 'error' ? '#fee2e2' : '#dbeafe',
            border: `1px solid ${note.type === 'success' ? '#86efac' : note.type === 'error' ? '#fca5a5' : '#93c5fd'}`,
            color: note.type === 'success' ? '#22543d' : note.type === 'error' ? '#742a2a' : '#1e3a8a',
          }}>
          <span className={`mdi ${note.type === 'success' ? 'mdi-check-circle' : note.type === 'error' ? 'mdi-alert-circle' : 'mdi-information'}`}></span> {note.message}
        </div>
      )}
    </>
  )
}
