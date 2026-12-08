import { pageNumbers } from './miscApi'

/** The prototypes' list pagination (#pagination_container): "Showing a to b of n entries", Prev, 5 page numbers, Next. */
export function DesignPagination({ page, rows, total, onPage }: { page: number; rows: number; total: number; onPage: (p: number) => void }) {
  const totalPages = Math.ceil(total / rows)
  const start = (page - 1) * rows
  return (
    <div className="pagination" id="pagination_container" style={{ display: total === 0 ? 'none' : 'flex' }}>
      <div className="pagination_info" id="pagination_info">{`Showing ${start + 1} to ${Math.min(start + rows, total)} of ${total} entries`}</div>
      <div className="pagination_controls">
        <button className="pagination_button" id="prev_page" disabled={page === 1} onClick={() => page > 1 && onPage(page - 1)}>
          <span className="mdi mdi-chevron-left"></span>
          Prev
        </button>
        <div className="pagination_numbers" id="page_numbers">
          {pageNumbers(page, totalPages).map((i) => (
            <div key={i} className={`page_number${i === page ? ' active' : ''}`} onClick={() => onPage(i)}>
              {i}
            </div>
          ))}
        </div>
        <button className="pagination_button" id="next_page" disabled={page === totalPages} onClick={() => page < totalPages && onPage(page + 1)}>
          Next
          <span className="mdi mdi-chevron-right"></span>
        </button>
      </div>
    </div>
  )
}
