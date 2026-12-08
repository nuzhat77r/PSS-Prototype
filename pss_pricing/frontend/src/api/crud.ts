import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Query } from './client'

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export type MasterStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE'

export interface ListFilters {
  page?: number
  pageSize?: number
  status?: string
  search?: string
  [key: string]: string | number | boolean | undefined | null
}

/** Typed client for a standard Pricing collection (GET list, GET/POST/PUT, PATCH status, DELETE). */
export function crudApi<T, Input>(path: string) {
  return {
    path,
    list: (filters: ListFilters = {}) => api.get<Paginated<T>>(path, filters as Query),
    get: (id: number) => api.get<T>(`${path}/${id}`),
    create: (input: Input) => api.post<T>(path, input),
    update: (id: number, input: Input) => api.put<T>(`${path}/${id}`, input),
    setStatus: (id: number, status: MasterStatus) => api.patch<T>(`${path}/${id}/status`, { status }),
    remove: (id: number) => api.delete(`${path}/${id}`),
  }
}

export type CrudApi<T, Input> = ReturnType<typeof crudApi<T, Input>>

/**
 * React Query hooks for a crudApi. Every mutation invalidates the collection, the history
 * and the pricing-data version, so lists, editors and history views stay in sync.
 */
export function crudHooks<T, Input>(client: CrudApi<T, Input>, dependentKeys: readonly string[] = []) {
  const key = client.path
  const useInvalidate = () => {
    const qc = useQueryClient()
    return () => {
      qc.invalidateQueries({ queryKey: [key] })
      qc.invalidateQueries({ queryKey: ['history'] })
      qc.invalidateQueries({ queryKey: ['version'] })
      for (const k of dependentKeys) qc.invalidateQueries({ queryKey: [k] })
    }
  }

  return {
    key,
    client,
    useList: (filters: ListFilters, enabled = true) =>
      useQuery({ queryKey: [key, 'list', filters], queryFn: () => client.list(filters), placeholderData: keepPreviousData, enabled }),

    /** Every row (pageSize 1000), e.g. for dropdowns. */
    useAll: (filters: ListFilters = {}, enabled = true) =>
      useQuery({ queryKey: [key, 'all', filters], queryFn: () => client.list({ ...filters, pageSize: 1000 }), staleTime: 60_000, enabled }),

    useItem: (id: number | null) => useQuery({ queryKey: [key, 'detail', id], queryFn: () => client.get(id!), enabled: id !== null }),

    useSave: () => {
      const invalidate = useInvalidate()
      return useMutation({
        mutationFn: ({ id, input }: { id?: number | null; input: Input }) => (id ? client.update(id, input) : client.create(input)),
        onSuccess: invalidate,
      })
    },

    useSetStatus: () => {
      const invalidate = useInvalidate()
      return useMutation({ mutationFn: ({ id, status }: { id: number; status: MasterStatus }) => client.setStatus(id, status), onSuccess: invalidate })
    },

    useRemove: () => {
      const invalidate = useInvalidate()
      return useMutation({ mutationFn: (id: number) => client.remove(id), onSuccess: invalidate })
    },

    useInvalidate,
  }
}

export type CrudHooks<T, Input> = ReturnType<typeof crudHooks<T, Input>>
