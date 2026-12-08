import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { Paginated } from '@/api/crud'
import type { ExchangeRateOut, RestrictionOut } from '@/api/schema'
import { errorText } from '@/features/penalties/penaltyApi'
import './currencyRestrictions.css'

interface Pair {
  fromCode: string
  fromName: string
  toCode: string
  toName: string
  restricted: boolean
}
const key = (p: { fromCode: string; toCode: string }) => `${p.fromCode}>${p.toCode}`
const rowsPerPage = 10

/**
 * CurrencyConversionRestrictions.html: every From → To pair of the currency master (+ NUC as a target) with its
 * Restricted checkbox. A pair without a stored row is allowed. Changes are saved at once (the prototype autosaves).
 */
export function CurrencyRestrictionsPage() {
  const qc = useQueryClient()
  const currencies = useQuery({
    queryKey: ['/exchange-rates', 'all', {}],
    queryFn: () => api.get<Paginated<ExchangeRateOut>>('/exchange-rates', { pageSize: 1000 }).then((p) => p.items),
  })
  const restrictions = useQuery({
    queryKey: ['/currency-restrictions', 'all', {}],
    queryFn: () => api.get<Paginated<RestrictionOut>>('/currency-restrictions', { pageSize: 1000 }).then((p) => p.items),
  })
  // Optimistic overrides while a save is in flight
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const [search, setSearch] = useState('')
  const [restrictedOnly, setRestrictedOnly] = useState<Set<string> | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error'; leaving: boolean } | null>(null)
  const headerRef = useRef<HTMLInputElement>(null)
  const timers = useRef<number[]>([])

  const allCurrencyData = useMemo<Pair[]>(() => {
    const list = (currencies.data ?? []).slice().sort((a, b) => a.code.localeCompare(b.code))
    const stored = new Map((restrictions.data ?? []).map((r) => [`${r.source}>${r.destination}`, r.restricted]))
    const targets = [...list.map((c) => ({ code: c.code, name: c.name })), { code: 'NUC', name: 'NUC' }].sort((a, b) => a.code.localeCompare(b.code))
    const out: Pair[] = []
    for (const f of list)
      for (const t of targets)
        if (t.code !== f.code) {
          const k = `${f.code}>${t.code}`
          out.push({ fromCode: f.code, fromName: f.name, toCode: t.code, toName: t.name, restricted: pending[k] ?? stored.get(k) ?? false })
        }
    return out
  }, [currencies.data, restrictions.data, pending])

  const term = search.toLowerCase()
  const filteredData = allCurrencyData.filter(
    (c) =>
      (!restrictedOnly || restrictedOnly.has(key(c))) &&
      (!term || c.fromCode.toLowerCase().includes(term) || c.fromName.toLowerCase().includes(term) || c.toCode.toLowerCase().includes(term) || c.toName.toLowerCase().includes(term)),
  )
  const totalPages = Math.ceil(filteredData.length / rowsPerPage)
  const startIndex = (currentPage - 1) * rowsPerPage
  const pageData = filteredData.slice(startIndex, startIndex + rowsPerPage)
  const allChecked = pageData.length > 0 && pageData.every((p) => p.restricted)
  const allUnchecked = pageData.every((p) => !p.restricted)

  useEffect(() => {
    if (headerRef.current) headerRef.current.indeterminate = !allChecked && !allUnchecked
  }, [allChecked, allUnchecked])
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), [])

  const showMessage = (text: string, type: 'success' | 'error') => {
    timers.current.forEach((t) => clearTimeout(t))
    setMessage({ text, type, leaving: false })
    timers.current = [
      window.setTimeout(() => setMessage((m) => (m ? { ...m, leaving: true } : m)), 5000),
      window.setTimeout(() => setMessage(null), 5300),
    ]
  }

  const save = async (pairs: Pair[], restricted: boolean) => {
    const keys = Object.fromEntries(pairs.map((p) => [key(p), restricted]))
    setPending((p) => ({ ...p, ...keys }))
    try {
      await api.put('/currency-restrictions/bulk', { pairs: pairs.map((p) => ({ source: p.fromCode, destination: p.toCode, restricted })) })
      await qc.invalidateQueries({ queryKey: ['/currency-restrictions'] })
      qc.invalidateQueries({ queryKey: ['version'] })
      showMessage('Currency conversion restrictions saved successfully!', 'success')
    } catch (e) {
      showMessage(errorText(e).replace(/\n/g, ' '), 'error')
    } finally {
      setPending((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !(k in keys))))
    }
  }

  // Ctrl+S: everything is already saved; confirm it like the prototype does.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        showMessage('Currency conversion restrictions saved successfully!', 'success')
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const toggleFilter = () => {
    setRestrictedOnly(restrictedOnly ? null : new Set(allCurrencyData.filter((c) => c.restricted).map(key)))
    setCurrentPage(1)
  }

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Currency Conversion Restrictions</h1>
      </div>

      <div className="currency_card">
        <div className="currency_controls">
          <div className="controls_left">
            <input
              type="text"
              className="search_box"
              id="currencySearch"
              placeholder="Search currencies..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setCurrentPage(1)
              }}
            />
            <button className={`filter_button${restrictedOnly ? ' active' : ''}`} id="filterButton" onClick={toggleFilter}>
              {restrictedOnly ? (
                <>
                  <span className="mdi mdi-filter" /> Show All
                </>
              ) : (
                <>
                  <span className="mdi mdi-filter-outline" />
                  Filter
                </>
              )}
            </button>
          </div>
          <div className="controls_right">
            <div className="header_select_all">
              <label className="header_select_label">
                <input
                  type="checkbox"
                  className="header_select_checkbox"
                  id="headerSelectAll"
                  ref={headerRef}
                  checked={allChecked}
                  onChange={(e) => pageData.length && save(pageData, e.target.checked)}
                />
                Select All
              </label>
            </div>
          </div>
        </div>

        <div className="currency_table_container">
          <table className="currency_table" id="currencyTable">
            <thead>
              <tr>
                <th>Currency</th>
                <th>Conversion to</th>
                <th>Restricted</th>
              </tr>
            </thead>
            <tbody id="currencyTableBody">
              {pageData.map((c, index) => (
                <tr key={key(c)}>
                  <td>
                    <span className="currency_code">({c.fromCode})</span> <span className="currency_name">{c.fromName}</span>
                  </td>
                  <td>
                    <span className="currency_code">({c.toCode})</span> <span className="currency_name">{c.toName}</span>
                  </td>
                  <td>
                    <input type="checkbox" className="restriction_checkbox" data-index={startIndex + index} checked={c.restricted} onChange={(e) => save([c], e.target.checked)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination - Right Aligned */}
        <div className="pagination">
          <button className="pagination_button" id="prevPageBtn" disabled={currentPage === 1} onClick={() => currentPage > 1 && setCurrentPage(currentPage - 1)}>
            <span className="mdi mdi-chevron-left" />
            Previous
          </button>
          <span className="pagination_info" id="pageInfo">
            Page {currentPage} of {totalPages}
          </span>
          <button
            className="pagination_button"
            id="nextPageBtn"
            disabled={currentPage === totalPages || totalPages === 0}
            onClick={() => currentPage < totalPages && setCurrentPage(currentPage + 1)}
          >
            Next
            <span className="mdi mdi-chevron-right" />
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`message-box ${message.type}`}
          style={{
            position: 'fixed',
            top: '80px',
            right: '20px',
            background: message.type === 'success' ? '#dcfce7' : '#fee2e2',
            border: `1px solid ${message.type === 'success' ? '#86efac' : '#fca5a5'}`,
            color: message.type === 'success' ? '#22543d' : '#742a2a',
            padding: '12px 20px',
            borderRadius: '6px',
            fontSize: '12px',
            fontWeight: 500,
            zIndex: 1002,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            animation: `${message.leaving ? 'dzCcrSlideOut' : 'dzCcrSlideIn'} 0.3s ease`,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span className={`mdi ${message.type === 'success' ? 'mdi-check-circle' : 'mdi-alert-circle'}`} />
          {message.text}
        </div>
      )}
    </>
  )
}
