interface PaginationProps {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}

/** Page numbers to show: first, last, and a window around the current page. */
function pageWindow(page: number, totalPages: number): (number | '…')[] {
  const pages: (number | '…')[] = []
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) pages.push(p)
    else if (pages[pages.length - 1] !== '…') pages.push('…')
  }
  return pages
}

export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)

  return (
    <div className="table-footer">
      <div className="entries-info">{total > 0 ? `Showing ${start} to ${end} of ${total} entries` : 'No entries found'}</div>
      <div className="pagination-controls">
        <button className="pagination-btn" disabled={page <= 1} onClick={() => onPageChange(1)} aria-label="First page">
          <i className="fa-solid fa-angles-left" />
        </button>
        <button className="pagination-btn" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
          <i className="fa-solid fa-angle-left" />
        </button>
        {pageWindow(page, totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="pagination-ellipsis">…</span>
          ) : (
            <button key={p} className={`pagination-btn${p === page ? ' active' : ''}`} onClick={() => onPageChange(p)} aria-current={p === page ? 'page' : undefined}>
              {p}
            </button>
          ),
        )}
        <button className="pagination-btn" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
          <i className="fa-solid fa-angle-right" />
        </button>
        <button className="pagination-btn" disabled={page >= totalPages} onClick={() => onPageChange(totalPages)} aria-label="Last page">
          <i className="fa-solid fa-angles-right" />
        </button>
      </div>
    </div>
  )
}
