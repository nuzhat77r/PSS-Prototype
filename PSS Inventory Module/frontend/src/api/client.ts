import type { ApiErrorBody } from './types'

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly body: ApiErrorBody | null

  constructor(status: number, body: ApiErrorBody | null) {
    // A bare "Validation failed" is useless in a toast: show the first field message instead.
    const first = body?.errors ? Object.values(body.errors).find((m) => typeof m === 'string' && m) : undefined
    super(first ?? body?.message ?? `Request failed with status ${status}`)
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

async function request<T>(method: string, path: string, options: { query?: Query; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  // Auth: once the backend issues tokens, attach them here (e.g. Authorization: Bearer ...).
  // FormData (file uploads) sets its own multipart Content-Type with the boundary.
  const isForm = options.body instanceof FormData
  if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${BASE_URL}${path}${toQueryString(options.query)}`, {
    method,
    headers,
    body: isForm ? (options.body as FormData) : options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  if (res.status === 204) return undefined as T

  const text = await res.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      // Plain-text 500s or a proxy error page (backend down) aren't JSON: surface them as an ApiError, never a SyntaxError.
      throw new ApiError(res.ok ? 502 : res.status, { message: text.trim() ? text.trim().slice(0, 200) : res.statusText || 'Server error' })
    }
  }
  if (!res.ok) {
    const body = data && typeof data === 'object' && typeof (data as ApiErrorBody).message === 'string' ? (data as ApiErrorBody) : { ...(data as object | null), message: res.statusText || `Request failed with status ${res.status}` }
    throw new ApiError(res.status, body as ApiErrorBody)
  }
  return data as T
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
}
