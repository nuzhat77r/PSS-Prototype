/**
 * Fetch wrapper for the Pricing API (and, with its own base URL, Inventory reference data).
 *
 * - JSON is parsed safely: a plain-text 500 or a proxy error page becomes an ApiError, never a SyntaxError.
 * - Errors keep the backend body `{message, errors?: {field: msg}, code?, reasons?}` so forms can map
 *   `errors` to fields (keys are dotted paths, e.g. `sectors.0.amount`).
 * - Every call sends `X-User` (recorded on history rows by the Pricing API).
 */

export interface ApiErrorBody {
  message: string
  /** Field-level validation errors, keyed by (dotted) field path. */
  errors?: Record<string, string>
  /** Engine error code, e.g. NO_APPLICABLE_FARE. */
  code?: string
  reasons?: { step?: number; category?: string; component?: string; fareBasis?: string | null; reason?: string }[]
  [key: string]: unknown
}

export const PRICING_API_URL = (import.meta.env.VITE_PRICING_API_URL || 'http://127.0.0.1:8081/api/v1').replace(/\/$/, '')
/** The signed-in user (Login stores it in sessionStorage as `pss_user`), recorded by the API on history rows. */
export function currentUser(): string {
  try {
    return sessionStorage.getItem('pss_user') || import.meta.env.VITE_PRICING_USER || 'Admin User'
  } catch {
    return import.meta.env.VITE_PRICING_USER || 'Admin User'
  }
}

export class ApiError extends Error {
  readonly status: number
  readonly body: ApiErrorBody | null

  constructor(status: number, body: ApiErrorBody | null) {
    super(body?.message ?? `Request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

type QueryValue = string | number | boolean | null | undefined
export type Query = Record<string, QueryValue>

/** Builds a query string, dropping empty values so filters stay optional. */
export function toQueryString(query?: Query): string {
  if (!query) return ''
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export async function request<T>(base: string, method: string, path: string, options: { query?: Query; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', 'X-User': currentUser() }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`${base}${path}${toQueryString(options.query)}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    // Network error / CORS / server down.
    throw new ApiError(0, { message: `Cannot reach ${base} (${(e as Error).message}). Is the API running?` })
  }

  if (res.status === 204) return undefined as T

  const text = await res.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      throw new ApiError(res.ok ? 502 : res.status, { message: text.trim() ? text.trim().slice(0, 200) : res.statusText || 'Server error' })
    }
  }
  if (!res.ok) {
    const body =
      data && typeof data === 'object' && typeof (data as ApiErrorBody).message === 'string'
        ? (data as ApiErrorBody)
        : { ...(data as object | null), message: res.statusText || `Request failed with status ${res.status}` }
    throw new ApiError(res.status, body as ApiErrorBody)
  }
  return data as T
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>(PRICING_API_URL, 'GET', path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>(PRICING_API_URL, 'POST', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>(PRICING_API_URL, 'PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>(PRICING_API_URL, 'PATCH', path, { body }),
  delete: <T = void>(path: string) => request<T>(PRICING_API_URL, 'DELETE', path),
}

/** Field-level errors from a 400/409 response, or null when the error isn't a validation error. */
export function fieldErrors(err: unknown): Record<string, string> | null {
  return err instanceof ApiError && err.body?.errors ? err.body.errors : null
}
