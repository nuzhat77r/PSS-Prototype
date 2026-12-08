import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { Paginated } from '@/api/crud'
import type { ExchangeRateOut } from '@/api/schema'
import { errorText } from '@/features/penalties/penaltyApi'

/**
 * Exchange Rate (ExchangeRate.html). The screen shows rates as the prototype does: units of the currency per 1 BDT
 * (USD 0.009091), 6 decimals. The API and the engine keep BDT per 1 unit (USD 110): display = 1 / stored, and an
 * entered value is stored as 1 / value (unchanged when the shown value is saved back as is). Decimals / rounding
 * stay in the backend, untouched by this screen.
 */

interface HistoryRow {
  id: number
  changedAt: string
  oldRate: number | null
  newRate: number | null
  changeType: string
  effectiveAt: string
  modifiedBy: string
  status: string
}
interface ScheduleRow {
  id: number
  newRate: number
  effectiveAt: string
  status: string
  createdAt: string
  createdBy: string
}
interface Stats {
  code: string
  historyCount: number
  scheduledCount: number
}

const CHANGE_TYPES: Record<string, string> = {
  CREATE: 'Initial Setup',
  MANUAL_UPDATE: 'Manual Update',
  SCHEDULED_UPDATE: 'Scheduled Update',
  STATUS_CHANGE: 'Status Change',
  SCHEDULE_CANCELLED: 'Schedule Cancelled',
}
const STATUS_TEXT: Record<string, string> = { APPLIED: 'Applied', PENDING: 'Pending', CANCELLED: 'Cancelled', FAILED: 'Failed' }

/** Foreign units per 1 BDT, 6 decimals ('' when no rate). */
const displayRate = (stored: number | null | undefined) => (stored ? (1 / stored).toFixed(6) : '')
/** The BDT-per-unit value to store for an entered display value; the stored one when the shown value comes back unchanged. */
const toStored = (entered: string, current: number | null) => {
  const v = parseFloat(entered)
  if (current && displayRate(current) === v.toFixed(6)) return current
  return Number((1 / v).toFixed(8))
}

const p2 = (n: number) => String(n).padStart(2, '0')
/** dd/mm/yyyy HH:MM (en-GB), local or GMT. */
function fmt(iso: string | null | undefined, opts: { gmt?: boolean; seconds?: boolean } = {}) {
  if (!iso) return ''
  const d = new Date(iso)
  const [D, M, Y, h, m, s] = opts.gmt
    ? [d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]
    : [d.getDate(), d.getMonth() + 1, d.getFullYear(), d.getHours(), d.getMinutes(), d.getSeconds()]
  return `${p2(D)}/${p2(M)}/${Y} ${p2(h)}:${p2(m)}${opts.seconds ? `:${p2(s)}` : ''}`
}

const statusOf = (c: ExchangeRateOut) => (c.status === 'ACTIVE' ? 'active' : 'inactive')

export function ExchangeRatesPage() {
  const qc = useQueryClient()
  const rates = useQuery({
    queryKey: ['/exchange-rates', 'all', {}],
    queryFn: () => api.get<Paginated<ExchangeRateOut>>('/exchange-rates', { pageSize: 1000 }).then((p) => p.items),
  })
  const stats = useQuery({ queryKey: ['/exchange-rates', 'stats'], queryFn: () => api.get<Stats[]>('/exchange-rates/stats') })
  const statOf = (code: string) => stats.data?.find((s) => s.code === code)
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['/exchange-rates'] })
    qc.invalidateQueries({ queryKey: ['version'] })
  }

  // Search inputs and the filters applied by Search
  const [searchValue, setSearchValue] = useState('')
  const [currencySelect, setCurrencySelect] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [applied, setApplied] = useState({ search: '', currency: '', status: '' })
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(25)

  const [addOpen, setAddOpen] = useState(false)
  const [add, setAdd] = useState({ code: '', name: '', rate: '', status: 'active' })
  const [edit, setEdit] = useState<{ row: ExchangeRateOut; name: string; rate: string; status: string } | null>(null)
  const [historyFor, setHistoryFor] = useState<ExchangeRateOut | null>(null)
  const [scheduleFor, setScheduleFor] = useState<ExchangeRateOut | null>(null)

  const all = useMemo(() => (rates.data ?? []).slice().sort((a, b) => a.code.localeCompare(b.code)), [rates.data])
  const filteredRates = all.filter((c) => {
    if (applied.currency && c.code !== applied.currency) return false
    if (applied.status && statusOf(c) !== applied.status) return false
    const s = applied.search.toLowerCase()
    if (s && !c.code.toLowerCase().includes(s) && !c.name.toLowerCase().includes(s) && !displayRate(c.rate).includes(s) && !c.updatedBy.toLowerCase().includes(s)) return false
    return true
  })
  const totalPages = Math.ceil(filteredRates.length / rowsPerPage)
  const startIndex = (currentPage - 1) * rowsPerPage
  const endIndex = startIndex + rowsPerPage
  const paginatedRates = filteredRates.slice(startIndex, endIndex)

  const searchCurrency = () => {
    setApplied({ search: searchValue, currency: currencySelect, status: statusFilter })
    setCurrentPage(1)
  }
  const clearSearch = () => {
    setSearchValue('')
    setCurrencySelect('')
    setStatusFilter('')
    setApplied({ search: '', currency: '', status: '' })
    setCurrentPage(1)
  }

  const put = (c: ExchangeRateOut, patch: { name?: string; rate?: number | null; status?: string }) =>
    api.put<ExchangeRateOut>(`/exchange-rates/${c.id}`, {
      code: c.code,
      name: patch.name ?? c.name,
      rate: patch.rate !== undefined ? patch.rate : c.rate,
      decimals: c.decimals,
      roundingUnit: c.roundingUnit,
      roundingMode: c.roundingMode,
      status: patch.status ?? c.status,
    })

  const toggleStatus = async (c: ExchangeRateOut) => {
    const newStatus = statusOf(c) === 'active' ? 'inactive' : 'active'
    if (!window.confirm(`Are you sure you want to ${newStatus === 'active' ? 'activate' : 'deactivate'} ${c.code}?`)) return
    try {
      await put(c, { status: newStatus.toUpperCase() })
      refresh()
      window.alert(`Currency ${c.code} has been ${newStatus === 'active' ? 'activated' : 'deactivated'}.`)
    } catch (e) {
      window.alert(errorText(e))
    }
  }

  const updateCurrency = async () => {
    if (!edit) return
    const name = edit.name.trim()
    if (!name || !edit.rate) return window.alert('Please fill in all required fields.')
    try {
      await put(edit.row, { name, rate: edit.row.isBase ? 1 : toStored(edit.rate, edit.row.rate), status: edit.status.toUpperCase() })
      refresh()
      setEdit(null)
      window.alert(`Currency ${edit.row.code} has been updated.`)
    } catch (e) {
      window.alert(errorText(e))
    }
  }

  const addNewCurrency = async () => {
    const code = add.code.trim().toUpperCase()
    const name = add.name.trim()
    if (!code || !name || !add.rate) return window.alert('Please fill in all required fields.')
    if (code.length !== 3) return window.alert('Currency code must be 3 characters.')
    if (all.some((c) => c.code === code)) return window.alert(`Currency code ${code} already exists.`)
    try {
      await api.post('/exchange-rates', { code, name, rate: code === 'BDT' ? 1 : toStored(add.rate, null), status: add.status.toUpperCase() })
      refresh()
      setCurrentPage(1)
      setAddOpen(false)
      window.alert(`Currency ${code} has been added successfully.`)
    } catch (e) {
      window.alert(errorText(e))
    }
  }

  const exportData = () => {
    let csvContent = 'Currency Code,Currency Name,Status,Exchange Rate,Last Modified,Modified By,History Count,Scheduled Rates Count\n'
    for (const c of filteredRates)
      csvContent += `"${c.code}","${c.name}","${statusOf(c)}","${displayRate(c.rate)}","${fmt(c.updatedAt)}","${c.updatedBy || ''}","${statOf(c.code)?.historyCount ?? 0}","${statOf(c.code)?.scheduledCount ?? 0}"\n`
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `exchange_rates_${new Date().toISOString().split('T')[0]}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    window.alert('Data exported successfully as CSV file.')
  }

  // Page numbers (up to 5 around the current page)
  let startPage = Math.max(1, currentPage - 2)
  let endPage = Math.min(totalPages, currentPage + 2)
  if (currentPage <= 3) endPage = Math.min(5, totalPages)
  if (currentPage >= totalPages - 2) startPage = Math.max(1, totalPages - 4)
  const pageNumbers: number[] = []
  for (let i = startPage; i <= endPage; i++) pageNumbers.push(i)

  const enterSubmits = (fn: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      fn()
    }
  }

  return (
    <>
      {/* Page Header */}
      <div className="page_header">
        <h1 className="page_title">Exchange Rate Management</h1>
        <div className="header_actions">
          <button className="export_button" id="export_button" onClick={exportData}>
            <span className="mdi mdi-download" />
            Export
          </button>
          <button
            className="create_button"
            id="create_new_currency"
            onClick={() => {
              setAdd({ code: '', name: '', rate: '', status: 'active' })
              setAddOpen(true)
            }}
          >
            <span className="mdi mdi-plus-circle" />
            New Currency
          </button>
        </div>
      </div>

      {/* Simple Search Card with minimal parameters */}
      <div className="search_card">
        <div className="search_row">
          <div className="search_group" style={{ flex: 2 }}>
            <label className="form_label">Search</label>
            <input
              type="text"
              className="form_input"
              id="search_value"
              placeholder="Search by code, name, or rate..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && searchCurrency()}
            />
          </div>
          <div className="search_group">
            <label className="form_label">Currency</label>
            <select className="form_select" id="currency_select" value={currencySelect} onChange={(e) => setCurrencySelect(e.target.value)}>
              <option value="">All Currencies</option>
              {all.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} - {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="search_group">
            <label className="form_label">Status</label>
            <select className="form_select" id="status_filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="search_row">
          <div className="search_group" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button className="search_button" id="search_button" onClick={searchCurrency}>
              <span className="mdi mdi-magnify" />
              Search
            </button>
            <button className="clear_button" id="clear_button" onClick={clearSearch}>
              <span className="mdi mdi-refresh" />
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Currency Rates Table Card */}
      <div className="currency_card" id="currency_table_card">
        <div className="currency_card_header">
          <div className="currency_card_title" id="table_title">
            <span className="mdi mdi-currency-usd" />
            Currency Exchange Rates
          </div>
          <div className="rows_per_page">
            <span>Rows:</span>
            <select
              className="rows_select"
              id="rows_per_page"
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(parseInt(e.target.value))
                setCurrentPage(1)
              }}
            >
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
                <th className="col_currency_code">Code</th>
                <th className="col_currency">Currency</th>
                <th className="col_status">Status</th>
                <th className="col_rate">Rate</th>
                <th className="col_modified">Last Modified</th>
                <th className="col_by">Modified By</th>
                <th className="col_history">History</th>
                <th className="col_schedule">Schedule</th>
                <th className="col_actions">Action</th>
              </tr>
            </thead>
            <tbody className="table_body" id="rates_table_body">
              {paginatedRates.length === 0 ? (
                <tr>
                  <td colSpan={10} className="no_data_message">
                    <span className="mdi mdi-database-search" style={{ fontSize: '24px', marginBottom: '8px', display: 'block', color: '#94a3b8' }} />
                    {rates.isLoading ? 'Loading…' : rates.error ? errorText(rates.error) : 'No currency rates found.'}
                  </td>
                </tr>
              ) : (
                paginatedRates.map((c, index) => (
                  <tr key={c.id}>
                    <td className="col_serial">{startIndex + index + 1}</td>
                    <td className="col_currency_code">
                      <div style={{ fontWeight: 800 }}>{c.code}</div>
                    </td>
                    <td className="col_currency">
                      <div>{c.name}</div>
                    </td>
                    <td className="col_status">
                      {statusOf(c) === 'active' ? (
                        <span className="status_active" onClick={() => toggleStatus(c)}>
                          Active
                        </span>
                      ) : (
                        <span className="status_inactive" onClick={() => toggleStatus(c)}>
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="col_rate">
                      {c.rate ? <div style={{ fontWeight: 700, color: 'var(--pss-body-primary)', textAlign: 'right' }}>{displayRate(c.rate)}</div> : <span className="empty_rate">Not set</span>}
                    </td>
                    <td className="col_modified">{c.updatedAt ? <div>{fmt(c.updatedAt)}</div> : <span className="empty_rate">-</span>}</td>
                    <td className="col_by">{c.updatedBy ? c.updatedBy : <span className="empty_rate">-</span>}</td>
                    <td className="col_history">
                      <a
                        href="#"
                        className="history_link view-history"
                        onClick={(e) => {
                          e.preventDefault()
                          setHistoryFor(c)
                        }}
                      >
                        <span className="mdi mdi-history" />
                        View ({statOf(c.code)?.historyCount ?? 0})
                      </a>
                    </td>
                    <td className="col_schedule">
                      <a
                        href="#"
                        className="edit_link edit-schedule"
                        onClick={(e) => {
                          e.preventDefault()
                          setScheduleFor(c)
                        }}
                      >
                        <span className="mdi mdi-clock-edit-outline" />
                        Schedule ({statOf(c.code)?.scheduledCount ?? 0})
                      </a>
                    </td>
                    <td className="col_actions">
                      <a
                        href="#"
                        className="edit_link edit-currency"
                        title="Edit Currency"
                        onClick={(e) => {
                          e.preventDefault()
                          setEdit({ row: c, name: c.name, rate: displayRate(c.rate), status: statusOf(c) })
                        }}
                      >
                        <span className="mdi mdi-pencil" />
                        Edit
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="pagination" id="pagination_container" style={{ display: paginatedRates.length === 0 ? 'none' : 'flex' }}>
          <div className="pagination_info" id="pagination_info">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredRates.length)} of {filteredRates.length} entries
          </div>
          <div className="pagination_controls">
            <button className="pagination_button" id="prev_page" disabled={currentPage === 1} onClick={() => currentPage > 1 && setCurrentPage(currentPage - 1)}>
              <span className="mdi mdi-chevron-left" />
              Prev
            </button>
            <div className="pagination_numbers" id="page_numbers">
              {pageNumbers.map((i) => (
                <div key={i} className={`page_number${i === currentPage ? ' active' : ''}`} onClick={() => setCurrentPage(i)}>
                  {i}
                </div>
              ))}
            </div>
            <button className="pagination_button" id="next_page" disabled={currentPage === totalPages} onClick={() => currentPage < totalPages && setCurrentPage(currentPage + 1)}>
              Next
              <span className="mdi mdi-chevron-right" />
            </button>
          </div>
        </div>
      </div>

      {/* Add Currency Modal */}
      <div className={`modal-overlay${addOpen ? ' active' : ''}`} id="addCurrencyModal" onClick={(e) => e.target === e.currentTarget && setAddOpen(false)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">
              <span className="mdi mdi-plus-circle" />
              Add New Currency
            </div>
            <button className="modal-close" id="closeAddModal" onClick={() => setAddOpen(false)}>
              <span className="mdi mdi-close" />
            </button>
          </div>
          <div className="modal-body">
            <form className="modal-form" id="addCurrencyForm" onSubmit={(e) => e.preventDefault()} onKeyDown={enterSubmits(addNewCurrency)}>
              <div className="form-group">
                <label className="modal-label">Currency Code *</label>
                <input type="text" className="modal-input" id="currencyCode" placeholder="e.g., USD" required maxLength={3} value={add.code} onChange={(e) => setAdd({ ...add, code: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="modal-label">Currency Name *</label>
                <input type="text" className="modal-input" id="currencyName" placeholder="e.g., US Dollar" required value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="modal-label">Exchange Rate *</label>
                <input
                  type="number"
                  className="modal-input"
                  id="exchangeRate"
                  placeholder="0.000000"
                  step="0.000001"
                  min="0"
                  required
                  value={add.rate}
                  onChange={(e) => setAdd({ ...add, rate: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="modal-label">Status</label>
                <select className="modal-input" id="currencyStatus" required value={add.status} onChange={(e) => setAdd({ ...add, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </form>
          </div>
          <div className="modal-footer">
            <button className="modal-button secondary" id="cancelAddCurrency" onClick={() => setAddOpen(false)}>
              Cancel
            </button>
            <button className="modal-button" id="saveCurrency" onClick={addNewCurrency}>
              Save Currency
            </button>
          </div>
        </div>
      </div>

      {/* Edit Currency Modal */}
      <div className={`modal-overlay${edit ? ' active' : ''}`} id="editCurrencyModal" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">
              <span className="mdi mdi-pencil" />
              Edit Currency
            </div>
            <button className="modal-close" id="closeEditModal" onClick={() => setEdit(null)}>
              <span className="mdi mdi-close" />
            </button>
          </div>
          <div className="modal-body">
            <form className="modal-form" id="editCurrencyForm" onSubmit={(e) => e.preventDefault()} onKeyDown={enterSubmits(updateCurrency)}>
              <div className="form-group">
                <label className="modal-label">Currency Code</label>
                <input type="text" className="modal-input" id="editCurrencyCode" readOnly value={edit?.row.code ?? ''} />
              </div>
              <div className="form-group">
                <label className="modal-label">Currency Name *</label>
                <input type="text" className="modal-input" id="editCurrencyName" required value={edit?.name ?? ''} onChange={(e) => edit && setEdit({ ...edit, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="modal-label">Exchange Rate *</label>
                <input
                  type="number"
                  className="modal-input"
                  id="editExchangeRate"
                  placeholder="0.000000"
                  step="0.000001"
                  min="0"
                  required
                  value={edit?.rate ?? ''}
                  onChange={(e) => edit && setEdit({ ...edit, rate: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="modal-label">Status</label>
                <select className="modal-input" id="editCurrencyStatus" required value={edit?.status ?? 'active'} onChange={(e) => edit && setEdit({ ...edit, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </form>
          </div>
          <div className="modal-footer">
            <button className="modal-button secondary" id="cancelEditCurrency" onClick={() => setEdit(null)}>
              Cancel
            </button>
            <button className="modal-button" id="updateCurrency" onClick={updateCurrency}>
              <span className="mdi mdi-content-save" />
              Update Currency
            </button>
          </div>
        </div>
      </div>

      <HistoryModal currency={historyFor} onClose={() => setHistoryFor(null)} total={historyFor ? (statOf(historyFor.code)?.historyCount ?? 0) : 0} />
      <ScheduleModal key={scheduleFor?.code ?? ''} currency={scheduleFor} onClose={() => setScheduleFor(null)} onChanged={refresh} />
    </>
  )
}

function HistoryModal({ currency, onClose, total }: { currency: ExchangeRateOut | null; onClose: () => void; total: number }) {
  const code = currency?.code
  const history = useQuery({ queryKey: ['/exchange-rates', 'history', code], queryFn: () => api.get<HistoryRow[]>(`/exchange-rates/${code}/history`), enabled: !!code })
  const rows = history.data ?? []
  return (
    <div className={`modal-overlay history-content${currency ? ' active' : ''}`} id="historyModal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="modal-header">
          <div className="modal-title">
            <span className="mdi mdi-history" />
            Rate Change History - <span id="historyCurrencyCode">{code}</span>
          </div>
          <button className="modal-close" id="closeHistoryModal" onClick={onClose}>
            <span className="mdi mdi-close" />
          </button>
        </div>
        <div className="modal-body history-modal-body">
          <table className="history-table">
            <thead>
              <tr>
                <th style={{ width: '150px' }}>Date & Time</th>
                <th style={{ width: '100px' }}>Old Rate</th>
                <th style={{ width: '100px' }}>New Rate</th>
                <th style={{ width: '120px' }}>Change Type</th>
                <th style={{ width: '120px' }}>Effective Date</th>
                <th style={{ width: '150px' }}>Modified By</th>
                <th style={{ width: '100px' }}>Status</th>
              </tr>
            </thead>
            <tbody id="historyTableBody">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                    <div style={{ marginBottom: '10px' }}>
                      <span className="mdi mdi-history-off" style={{ fontSize: '48px', color: '#cbd5e0' }} />
                    </div>
                    {history.isLoading ? 'Loading…' : 'No history available for this currency.'}
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const status = STATUS_TEXT[r.status] ?? r.status
                  const statusClass = status === 'Applied' ? 'current-rate' : status === 'Pending' ? 'status_inactive' : status === 'Cancelled' ? 'empty_rate' : 'status_inactive'
                  const scheduled = r.changeType === 'SCHEDULED_UPDATE' || r.changeType === 'SCHEDULE_CANCELLED'
                  return (
                    <tr key={r.id}>
                      <td>{fmt(r.changedAt)}</td>
                      <td style={{ fontWeight: 500 }}>{displayRate(r.oldRate) || '-'}</td>
                      <td style={{ fontWeight: 700, color: 'var(--pss-body-primary)' }}>{displayRate(r.newRate) || '-'}</td>
                      <td>{CHANGE_TYPES[r.changeType] ?? 'Manual Update'}</td>
                      <td>{scheduled ? fmt(r.effectiveAt, { gmt: true }) : 'Immediate'}</td>
                      <td>{r.modifiedBy}</td>
                      <td>
                        <span className={statusClass} style={{ fontSize: '10px' }}>
                          {status || 'Applied'}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="modal-footer">
          <div style={{ flex: 1, fontSize: '12px', color: '#64748b' }}>
            Total Records: <span id="historyTotalRecords">{history.data ? rows.length : total}</span>
          </div>
          <button className="modal-button" id="closeHistory" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

const tomorrow = () => {
  const t = new Date()
  t.setDate(t.getDate() + 1)
  return t.toISOString().split('T')[0]
}

function ScheduleModal({ currency, onClose, onChanged }: { currency: ExchangeRateOut | null; onClose: () => void; onChanged: () => void }) {
  const code = currency?.code
  const schedule = useQuery({ queryKey: ['/exchange-rates', 'schedule', code], queryFn: () => api.get<ScheduleRow[]>(`/exchange-rates/${code}/schedule`), enabled: !!code })
  const [rate, setRate] = useState('')
  const [date, setDate] = useState(tomorrow)
  const [time, setTime] = useState('00:00')


  const rows = (schedule.data ?? []).filter((s) => s.status !== 'CANCELLED').sort((a, b) => a.effectiveAt.localeCompare(b.effectiveAt))
  const reload = () => {
    schedule.refetch()
    onChanged()
  }

  const addNewScheduledRate = async () => {
    if (!currency) return
    if (!rate || !date) return window.alert('Please fill in both rate and effective date.')
    const at = new Date(`${date}T${time || '00:00'}:00Z`)
    if (at <= new Date()) return window.alert('Effective date must be in the future.')
    try {
      await api.post(`/exchange-rates/${currency.code}/schedule`, { newRate: Number((1 / parseFloat(rate)).toFixed(8)), effectiveAt: at.toISOString() })
      setRate('')
      setDate(tomorrow())
      reload()
      window.alert('Scheduled rate added successfully.')
    } catch (e) {
      window.alert(errorText(e))
    }
  }

  const deleteScheduledRate = async (s: ScheduleRow) => {
    if (!currency) return
    if (!window.confirm(`Are you sure you want to delete the scheduled rate ${displayRate(s.newRate)} effective from ${fmt(s.effectiveAt, { gmt: true }).split(' ')[0]}?`)) return
    try {
      await api.delete(`/exchange-rates/${currency.code}/schedule/${s.id}`)
      reload()
      window.alert('Scheduled rate deleted successfully.')
    } catch (e) {
      window.alert(errorText(e))
    }
  }

  const saveSchedule = () => {
    // Every add / delete is already saved (as the prototype applies them at once).
    window.alert('All schedule changes saved successfully.')
    onClose()
  }

  return (
    <div className={`modal-overlay schedule-content${currency ? ' active' : ''}`} id="scheduleModal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="modal-header">
          <div className="modal-title">
            <span className="mdi mdi-clock-edit-outline" />
            ROE Schedule Update - <span id="scheduleCurrencyCode">{code}</span>
          </div>
          <button className="modal-close" id="closeScheduleModal" onClick={onClose}>
            <span className="mdi mdi-close" />
          </button>
        </div>

        <div className="schedule-header">
          <div className="schedule-title">
            <span className="mdi mdi-currency-usd" />
            Currency Rate Auto Update Setup
          </div>
          <div className="schedule-subtitle">Configure future exchange rate updates for the selected currency</div>
          <div className="schedule-info">
            <div className="info-item">
              <div className="info-label">Base Currency</div>
              <div className="info-value">BDT - Bangladeshi Taka</div>
            </div>
            <div className="info-item">
              <div className="info-label">Sale Currency</div>
              <div className="info-value" id="scheduleCurrencyCodeInfo">
                {currency ? `${currency.code} - ${currency.name}` : ''}
              </div>
            </div>
            <div className="info-item">
              <div className="info-label">Current Rate</div>
              <div className="info-value highlight" id="currentRateInfo">
                {displayRate(currency?.rate) || 'Not set'}
              </div>
            </div>
            <div className="info-item">
              <div className="info-label">Last Updated</div>
              <div className="info-value" id="lastUpdatedInfo">
                {fmt(currency?.updatedAt) || 'Never'}
              </div>
            </div>
          </div>
        </div>

        {/* Add New Rate Form */}
        <div className="schedule-form-section">
          <div className="form-section-title">
            <span className="mdi mdi-plus-circle" />
            Add New Scheduled Rate
          </div>
          <div className="form-row">
            <div className="form-field">
              <label className="modal-label">New Rate *</label>
              <input type="number" className="modal-input" id="newRateValue" placeholder="0.000000" step="0.000001" min="0" value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="modal-label">Effective Date (GMT) *</label>
              <input type="date" className="modal-input" id="newEffectiveDate" min={tomorrow()} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="modal-label">Effective Time (GMT)</label>
              <input type="time" className="modal-input" id="newEffectiveTime" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="form-actions">
              <button className="add-rate-button" id="saveNewRate" onClick={addNewScheduledRate}>
                <span className="mdi mdi-plus" />
                Add Rate
              </button>
            </div>
          </div>
        </div>

        {/* Scheduled Rates Table */}
        <div className="schedule-table-section">
          <div className="section-title">
            <span className="mdi mdi-clock-outline" />
            Scheduled Rates
          </div>
          <div className="section-subtitle">Future rate changes that will be applied automatically</div>
          <table className="schedule-table">
            <thead>
              <tr>
                <th>Rate</th>
                <th>Effective Date (GMT)</th>
                <th>Created On</th>
                <th>Created By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="scheduleTableBody">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                    <div className="empty-state">
                      <div className="empty-icon">
                        <span className="mdi mdi-clock-outline" />
                      </div>
                      <div className="empty-text">
                        No scheduled rates found.
                        <br />
                        Add a new scheduled rate using the form above.
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((s) => {
                  const statusClass = s.status === 'PENDING' ? 'status_inactive' : s.status === 'APPLIED' ? 'current-rate' : 'empty_rate'
                  return (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 700, color: 'var(--pss-body-primary)' }}>{displayRate(s.newRate)}</td>
                      <td>{fmt(s.effectiveAt, { gmt: true })}</td>
                      <td>{fmt(s.createdAt, { gmt: true, seconds: true })} (GMT)</td>
                      <td>{s.createdBy}</td>
                      <td>
                        <span className={statusClass}>{STATUS_TEXT[s.status] ?? s.status}</span>
                      </td>
                      <td>
                        {s.status === 'PENDING' && (
                          <button className="small-delete-button delete-scheduled-rate" data-rate-id={s.id} onClick={() => deleteScheduledRate(s)}>
                            <span className="mdi mdi-delete" />
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="table-actions">
          <button className="save-schedule-button" id="saveSchedule" onClick={saveSchedule}>
            <span className="mdi mdi-content-save" />
            Save All Changes
          </button>
        </div>
      </div>
    </div>
  )
}
