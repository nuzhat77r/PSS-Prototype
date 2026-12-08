/** Slice of a client-side list for the current page, clamping the page when the list shrinks. */
export function paginate<T>(rows: T[], page: number, pageSize: number): { rows: T[]; page: number } {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
  const p = Math.min(Math.max(1, page), totalPages)
  return { rows: rows.slice((p - 1) * pageSize, p * pageSize), page: p }
}

