import { useEffect, useState } from 'react'

interface Props {
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  /** "container" = Operating / DCS Airports markup, "footer" = City Pairs markup (same controls, different wrapper classes). */
  variant?: 'container' | 'footer'
}

/** The prototype's numbered paginator: first/prev, 1 … n-1 n n+1 … last, next/last and a "Go to" box. */
export function UaPagination({ page, pageSize, total, onPage, variant = 'container' }: Props) {
  const totalPages = Math.ceil(total / pageSize)
  const start = total > 0 ? (page - 1) * pageSize + 1 : 0
  const end = Math.min(page * pageSize, total)
  const [goto, setGoto] = useState(String(page))
  useEffect(() => setGoto(String(page)), [page])

  const numbers: (number | '…a' | '…b')[] = []
  if (totalPages > 1) {
    numbers.push(1)
    const s = Math.max(2, page - 1)
    const e = Math.min(totalPages - 1, page + 1)
    if (s > 2) numbers.push('…a')
    for (let i = s; i <= e; i++) if (i !== 1 && i !== totalPages) numbers.push(i)
    if (e < totalPages - 1) numbers.push('…b')
    numbers.push(totalPages)
  }

  const commitGoto = () => {
    let p = parseInt(goto, 10)
    if (Number.isNaN(p) || p < 1) p = 1
    else if (p > totalPages) p = Math.max(totalPages, 1)
    setGoto(String(p))
    onPage(p)
  }

  const wrapper = variant === 'footer' ? 'table-footer' : 'pagination-container'
  const info = variant === 'footer' ? 'entries-info' : 'pagination-info'
  const none = totalPages === 0

  return (
    <div className={wrapper}>
      <div className={info}>{`Showing ${start} to ${end} of ${total} entries`}</div>
      <div className="pagination-controls">
        <button type="button" className="pagination-btn" disabled={page === 1 || none} onClick={() => onPage(1)} aria-label="First page"><i className="fas fa-angles-left" /></button>
        <button type="button" className="pagination-btn" disabled={page === 1 || none} onClick={() => onPage(page - 1)} aria-label="Previous page"><i className="fas fa-angle-left" /></button>
        <div className="pagination-numbers">
          {numbers.map((n) =>
            typeof n === 'number' ? (
              <span key={n} className={`page-number${n === page ? ' active' : ''}`} onClick={() => onPage(n)}>{n}</span>
            ) : (
              <span key={n} className="page-number">...</span>
            ),
          )}
        </div>
        <button type="button" className="pagination-btn" disabled={page === totalPages || none} onClick={() => onPage(page + 1)} aria-label="Next page"><i className="fas fa-angle-right" /></button>
        <button type="button" className="pagination-btn" disabled={page === totalPages || none} onClick={() => onPage(totalPages)} aria-label="Last page"><i className="fas fa-angles-right" /></button>
        <div>
          <span>Go to:</span>
          <input type="number" min={1} max={totalPages || 1} className="page-input" value={goto} onChange={(e) => setGoto(e.target.value)} onBlur={commitGoto} onKeyDown={(e) => e.key === 'Enter' && commitGoto()} />
        </div>
      </div>
    </div>
  )
}
