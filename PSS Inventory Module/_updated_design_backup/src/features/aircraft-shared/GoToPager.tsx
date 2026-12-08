import { useEffect, useState } from 'react'
import './aircraft-shared.css'

interface GoToPagerProps {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  /** Wording when nothing matches (the prototypes differ: "No entries found", "No results"). */
  emptyText?: string
}

/** Pager of the aircraft screens: entries info, first/prev, page numbers with ellipses, next/last and a "Go to" box. */
export function GoToPager({ page, pageSize, total, onPageChange, emptyText = 'No entries found' }: GoToPagerProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)
  const [goTo, setGoTo] = useState(String(page))
  useEffect(() => setGoTo(String(page)), [page])

  const numbers: (number | string)[] = []
  if (totalPages > 1) {
    numbers.push(1)
    const s = Math.max(2, page - 1)
    const e = Math.min(totalPages - 1, page + 1)
    if (s > 2) numbers.push('gap-a')
    for (let i = s; i <= e; i++) if (i !== 1 && i !== totalPages) numbers.push(i)
    if (e < totalPages - 1) numbers.push('gap-b')
    numbers.push(totalPages)
  }

  const commit = () => {
    let p = parseInt(goTo, 10)
    if (Number.isNaN(p) || p < 1) p = 1
    else if (p > totalPages) p = totalPages
    setGoTo(String(p))
    onPageChange(p)
  }

  return (
    <div className="ac-pager">
      <div className="entries-info">{total > 0 ? `Showing ${start} to ${end} of ${total} entries` : emptyText}</div>
      <div className="pagination-controls">
        <button type="button" className="pagination-btn" disabled={page <= 1} onClick={() => onPageChange(1)} aria-label="First page">
          <i className="fas fa-angle-double-left" />
        </button>
        <button type="button" className="pagination-btn" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
          <i className="fas fa-angle-left" />
        </button>
        <div className="pagination-numbers">
          {numbers.map((n) =>
            typeof n === 'string' ? (
              <span key={n} className="page-number">...</span>
            ) : (
              <span key={n} className={`page-number${n === page ? ' active' : ''}`} onClick={() => onPageChange(n)}>
                {n}
              </span>
            ),
          )}
        </div>
        <button type="button" className="pagination-btn" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
          <i className="fas fa-angle-right" />
        </button>
        <button type="button" className="pagination-btn" disabled={page >= totalPages} onClick={() => onPageChange(totalPages)} aria-label="Last page">
          <i className="fas fa-angle-double-right" />
        </button>
        <div>
          <span>Go to:</span>
          <input
            type="number"
            min={1}
            max={totalPages}
            className="page-input"
            value={goTo}
            onChange={(e) => setGoTo(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
          />
        </div>
      </div>
    </div>
  )
}

/** Slice of a client-side list for the current page, clamping the page when the list shrinks. */
export function paginate<T>(rows: T[], page: number, pageSize: number): { rows: T[]; page: number } {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const p = Math.min(Math.max(1, page), totalPages)
  return { rows: rows.slice((p - 1) * pageSize, p * pageSize), page: p }
}
