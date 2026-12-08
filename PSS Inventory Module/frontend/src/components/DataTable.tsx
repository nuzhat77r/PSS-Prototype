import type { ReactNode } from 'react'

export interface Column<T> {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  align?: 'left' | 'center' | 'right'
  width?: string
  /** Server-side sort key; makes the header clickable when DataTable gets onSort. */
  sortKey?: string
}

export interface SortState {
  key: string
  dir: 'asc' | 'desc'
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[] | undefined
  rowKey: (row: T) => string | number
  loading?: boolean
  error?: Error | null
  emptyMessage?: string
  footer?: ReactNode
  /** Makes rows clickable (e.g. to open a detail panel). */
  onRowClick?: (row: T) => void
  isRowSelected?: (row: T) => boolean
  sort?: SortState
  onSort?: (sort: SortState) => void
}

const alignClass = { left: '', center: 'text-center', right: 'text-end' } as const

export function DataTable<T>({ columns, rows, rowKey, loading, error, emptyMessage = 'No records found', footer, onRowClick, isRowSelected, sort, onSort }: DataTableProps<T>) {
  let body: ReactNode
  if (error) {
    body = (
      <tr>
        <td colSpan={columns.length} className="table-empty" style={{ color: '#b91c1c' }}>
          <i className="fa-solid fa-triangle-exclamation" />
          {error.message}
        </td>
      </tr>
    )
  } else if (loading && !rows) {
    body = Array.from({ length: 5 }, (_, i) => (
      <tr key={i}>
        {columns.map((c) => (
          <td key={c.key}>
            <div className="skeleton" style={{ height: 16 }} />
          </td>
        ))}
      </tr>
    ))
  } else if (!rows?.length) {
    body = (
      <tr>
        <td colSpan={columns.length} className="table-empty">
          <i className="fa-solid fa-inbox" />
          {emptyMessage}
        </td>
      </tr>
    )
  } else {
    body = rows.map((row) => (
      <tr
        key={rowKey(row)}
        className={[onRowClick ? 'row-clickable' : '', isRowSelected?.(row) ? 'row-selected' : ''].join(' ').trim() || undefined}
        onClick={onRowClick ? () => onRowClick(row) : undefined}
        aria-selected={isRowSelected ? isRowSelected(row) : undefined}
      >
        {columns.map((c) => (
          <td key={c.key} className={alignClass[c.align ?? 'left']}>
            {c.render(row)}
          </td>
        ))}
      </tr>
    ))
  }

  return (
    <div className="panel data-table-card">
      <div className="table-container" style={{ opacity: loading && rows ? 0.6 : 1 }}>
        <table className="table-app">
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={alignClass[c.align ?? 'left']}
                  style={c.width ? { width: c.width } : undefined}
                  aria-sort={c.sortKey && sort?.key === c.sortKey ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {c.sortKey && onSort ? (
                    <button
                      type="button"
                      className="th-sort"
                      onClick={() => onSort({ key: c.sortKey!, dir: sort?.key === c.sortKey && sort?.dir === 'asc' ? 'desc' : 'asc' })}
                    >
                      {c.header}
                      <i className={`fa-solid ${sort?.key !== c.sortKey ? 'fa-sort' : sort.dir === 'asc' ? 'fa-sort-up' : 'fa-sort-down'}`} />
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </div>
      {footer}
    </div>
  )
}
