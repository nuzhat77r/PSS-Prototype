import { ApiError } from '@/api/client'

/** Field-level errors from a 400/409 response, or null when the error isn't a validation error. */
export function fieldErrors(err: unknown): Record<string, string> | null {
  return err instanceof ApiError && err.body?.errors ? err.body.errors : null
}
