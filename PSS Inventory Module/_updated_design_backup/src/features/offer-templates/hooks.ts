import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { offerTemplatesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import { FLIGHT_ENTITY } from '@/features/flight-list/hooks'
import type { ActivityAction, RestrictionLogEntry, Allocation, OfferTemplate, OfferTemplateFilters, OfferTemplateInput, Restrictions } from '@/api/types'

export const OFFER_ENTITY = 'offer-template'
/** Schedules list/detail (flight-schedules/hooks.ts SCHEDULE_ENTITY; not imported to avoid a cycle). */
const SCHEDULE_KEY = 'flight-schedule'

/**
 * Query-key roots that change when a template's settings (allocation) or status change: every
 * active schedule using it is re-applied by a background job, so its dated flights
 * (['dated-flight', …] incl. the per-flight offer ['dated-flight', 'offer', id]), the availability
 * search, the job list and the schedules (template badge/status) all go stale.
 */
export const TEMPLATE_DEPENDENT_KEYS = [FLIGHT_ENTITY, 'availability', 'background-jobs', SCHEDULE_KEY] as const
export const offerHooks = crudHooks<OfferTemplate, OfferTemplateInput, OfferTemplateFilters>(OFFER_ENTITY, offerTemplatesApi, TEMPLATE_DEPENDENT_KEYS)

function useInvalidate(dependent: readonly string[]) {
  const qc = useQueryClient()
  return () => {
    // Includes ['offer-template', 'applicability', …] used by the schedule editor's picker.
    qc.invalidateQueries({ queryKey: [OFFER_ENTITY] })
    qc.invalidateQueries({ queryKey: ['activity-logs', OFFER_ENTITY] })
    for (const k of dependent) qc.invalidateQueries({ queryKey: [k] })
  }
}

export function useSaveAllocation() {
  const invalidate = useInvalidate(TEMPLATE_DEPENDENT_KEYS)
  return useMutation({ mutationFn: ({ id, allocation, log }: { id: number; allocation: Allocation; log?: { logNote: string; logAction?: ActivityAction } }) => offerTemplatesApi.saveAllocation(id, allocation, log), onSuccess: invalidate })
}
/** Restrictions only gate future applications: they change applicability and the schedule editor's checks. */
export function useSaveRestrictions() {
  const invalidate = useInvalidate([SCHEDULE_KEY])
  return useMutation({ mutationFn: ({ id, restrictions, log }: { id: number; restrictions: Restrictions; log?: { action: RestrictionLogEntry['action']; description: string } }) => offerTemplatesApi.saveRestrictions(id, restrictions, log), onSuccess: invalidate })
}
export function useDuplicateTemplate() {
  const invalidate = useInvalidate([])
  return useMutation({ mutationFn: (id: number) => offerTemplatesApi.duplicate(id), onSuccess: invalidate })
}

/** Loads one template by the :id route param. */
export function useTemplate(id: string | undefined) {
  const n = id ? Number(id) : null
  return useQuery({ queryKey: [OFFER_ENTITY, 'detail', n], queryFn: () => offerTemplatesApi.get(n!), enabled: n !== null && !Number.isNaN(n) })
}
