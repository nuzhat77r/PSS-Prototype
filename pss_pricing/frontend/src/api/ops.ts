import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Paginated } from './crud'
import type * as S from './schema'

// ---------- Ops ----------

export interface Health {
  status: string
  service: string
  pricingDataVersion: number
  inventory: { status: string; url: string; referenceSource: string; message?: string }
}

export const useHealth = () => useQuery({ queryKey: ['health'], queryFn: () => api.get<Health>('/health'), refetchInterval: 60_000, retry: false })
export const useVersion = () => useQuery({ queryKey: ['version'], queryFn: () => api.get<S.VersionOut>('/pricing-data-version') })

export interface HistoryFilters {
  entity?: string
  id?: string | number
  action?: string
  user?: string
  page?: number
  pageSize?: number
}
export const useHistory = (filters: HistoryFilters, enabled = true) =>
  useQuery({ queryKey: ['history', filters], queryFn: () => api.get<Paginated<S.HistoryOut>>('/history', { ...filters }), placeholderData: keepPreviousData, enabled })

// ---------- Jobs ----------

export type JobStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED'
export const JOB_TYPES = ['FARE_GLOBAL_MODIFICATION', 'TAX_GLOBAL_MODIFICATION', 'PENALTY_COPY'] as const

export const useJobs = (filters: { type?: string; status?: string; page?: number; pageSize?: number }) =>
  useQuery({
    queryKey: ['jobs', filters],
    queryFn: () => api.get<Paginated<S.JobOut>>('/jobs', { ...filters }),
    placeholderData: keepPreviousData,
    // Keep polling while something is queued or running.
    refetchInterval: (q) => (q.state.data?.items.some((j) => j.status === 'PENDING' || j.status === 'PROCESSING') ? 1500 : false),
  })

/** One job, polled until it finishes. */
export const useJob = (id: number | null) =>
  useQuery({
    queryKey: ['jobs', 'detail', id],
    queryFn: () => api.get<S.JobOut>(`/jobs/${id}`),
    enabled: id !== null,
    refetchInterval: (q) => (!q.state.data || q.state.data.status === 'PENDING' || q.state.data.status === 'PROCESSING' ? 1000 : false),
  })

export function useRetryJob() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: number) => api.post<S.JobOut>(`/jobs/${id}/retry`), onSuccess: () => qc.invalidateQueries({ queryKey: ['jobs'] }) })
}

/** POST that queues a background job (202). The job view polls; collections are refreshed when it finishes. */
export function useJobPost<In>(path: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: In) => api.post<S.JobOut>(path, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['jobs'] }),
  })
}

// ---------- Fares ----------

export const useFaresCheck = () => useMutation({ mutationFn: (body: S.CheckIn) => api.post<S.CheckOut>('/fares/check', body) })

export function useFaresDuplicate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: S.DuplicateIn) => api.post<S.DuplicateOut>('/fares/duplicate', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/fares'] })
      qc.invalidateQueries({ queryKey: ['history'] })
    },
  })
}

// ---------- Fare classes ----------

export const useRbdUsage = (rbd: string) =>
  useQuery({ queryKey: ['/fare-classes', 'usage', rbd], queryFn: () => api.get<S.UsageOut>('/fare-classes/usage', { rbd }), enabled: !!rbd })

// ---------- Rules ----------

/** JSON Schema of one rule category (GET /rules/categories). */
export interface JsonSchema {
  type?: string
  title?: string
  description?: string
  enum?: (string | number)[]
  default?: unknown
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  anyOf?: JsonSchema[]
  $ref?: string
  $defs?: Record<string, JsonSchema>
  minimum?: number
  maximum?: number
  minItems?: number
  maxLength?: number
  pattern?: string
  format?: string
  additionalProperties?: boolean | JsonSchema
}

export const useRuleCategories = () =>
  useQuery({ queryKey: ['rule-categories'], queryFn: () => api.get<Record<string, JsonSchema>>('/rules/categories'), staleTime: Infinity })

export function useSaveRuleCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ code, category, value }: { code: string; category: string; value: unknown }) =>
      api.put<S.RuleOut>(`/rules/${encodeURIComponent(code)}/categories/${category}`, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/rules'] })
      qc.invalidateQueries({ queryKey: ['history'] })
    },
  })
}

export function useDeleteRuleCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ code, category }: { code: string; category: string }) => api.delete<S.RuleOut>(`/rules/${encodeURIComponent(code)}/categories/${category}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/rules'] })
      qc.invalidateQueries({ queryKey: ['history'] })
    },
  })
}

// ---------- Taxes ----------

export const useTaxExemptions = () => useQuery({ queryKey: ['/tax-exemptions'], queryFn: () => api.get<S.ExemptionOut[]>('/tax-exemptions') })

export function useSaveTaxExemptions() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: S.ExemptionsIn) => api.put<S.ExemptionOut[]>('/tax-exemptions', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/tax-exemptions'] })
      qc.invalidateQueries({ queryKey: ['/fare-classes'] })
      qc.invalidateQueries({ queryKey: ['history'] })
    },
  })
}

export interface TaxSimLine {
  code: string
  name: string
  amount: number
  segNos?: number[]
  [k: string]: unknown
}
export interface TaxSimLeg {
  lines: TaxSimLine[]
  total: number
  currency: string
  fareBasis?: string | null
  fallback?: boolean
  [k: string]: unknown
}
export interface TaxSimResult {
  ow: TaxSimLeg | null
  rt: TaxSimLeg | null
  grandTotal: number
  currency: string
}
export const useTaxSimulate = () => useMutation({ mutationFn: (body: S.TaxSimRequest) => api.post<TaxSimResult>('/taxes/simulate', body) })

// ---------- Exchange rates ----------

export const useRateHistory = (code: string | null) =>
  useQuery({ queryKey: ['/exchange-rates', 'history', code], queryFn: () => api.get<S.RateHistoryOut[]>(`/exchange-rates/${code}/history`), enabled: !!code })

export const useRateSchedule = (code: string | null) =>
  useQuery({ queryKey: ['/exchange-rates', 'schedule', code], queryFn: () => api.get<S.ScheduleOut[]>(`/exchange-rates/${code}/schedule`), enabled: !!code })

export function useScheduleRate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ code, body }: { code: string; body: S.ScheduleIn }) => api.post<S.ScheduleOut>(`/exchange-rates/${code}/schedule`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/exchange-rates'] })
      qc.invalidateQueries({ queryKey: ['history'] })
    },
  })
}

export function useDeleteSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ code, id }: { code: string; id: number }) => api.delete(`/exchange-rates/${code}/schedule/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['/exchange-rates'] }),
  })
}

// ---------- Engine ----------

export const useShop = () => useMutation({ mutationFn: (body: S.ShopRequest) => api.post<S.ShopResponse>('/shop', body) })
export const useQuote = () => useMutation({ mutationFn: (body: S.QuoteRequest) => api.post<S.QuoteResponse>('/quote', body) })
export const useRefundQuote = () => useMutation({ mutationFn: (body: S.RefundRequest) => api.post<Record<string, unknown>>('/refund-quote', body) })
export const useReissueQuote = () => useMutation({ mutationFn: (body: S.ReissueRequest) => api.post<Record<string, unknown>>('/reissue-quote', body) })
export const useReprice = () => useMutation({ mutationFn: (body: S.RepriceRequest) => api.post<Record<string, unknown>>('/reprice', body) })
