/**
 * Builds an edit form's values: the `defaults` (the API's *In defaults) overlaid with the matching
 * keys of an existing *Out row, so read-only/audit fields never get sent back.
 */
export function fromRow<T extends object>(defaults: T, row?: object | null): T {
  if (!row) return structuredClone(defaults)
  const out = structuredClone(defaults) as Record<string, unknown>
  for (const k of Object.keys(defaults)) {
    const v = (row as Record<string, unknown>)[k]
    if (v !== undefined) out[k] = structuredClone(v)
  }
  return out as T
}

/** Trims strings and turns '' into null for the listed optional keys. */
export function cleanOptional<T extends object>(values: T, keys: (keyof T)[]): T {
  const out = { ...values } as Record<string, unknown>
  for (const k of keys) {
    const v = out[k as string]
    if (typeof v === 'string') out[k as string] = v.trim() === '' ? null : v.trim()
  }
  return out as T
}
