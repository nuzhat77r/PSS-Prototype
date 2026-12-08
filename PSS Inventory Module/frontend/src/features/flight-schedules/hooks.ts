import { useMutation, useQueryClient } from '@tanstack/react-query'
import { flightSchedulesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { ToastAction, ToastApi } from '@/components/Toast'
import { FLIGHT_ENTITY } from '@/features/flight-list/hooks'
import type { FlightSchedule, FlightScheduleFilters, FlightScheduleInput, ScheduleExtend, ScheduleFlag, ScheduleFlagChange, ScheduleSplit } from '@/api/types'

export const SCHEDULE_ENTITY = 'flight-schedule'
/** Background Jobs page (routes.tsx: /flights/schedules/jobs), filtered to one schedule via ?scheduleId. */
export const jobsPath = (scheduleId: number) => `/flights/schedules/jobs?scheduleId=${scheduleId}`

/**
 * A schedule save's toast. The aircraft also flying another flight at the same time doesn't refuse a save: the
 * server returns it in `warnings`, shown in an amber toast that stays longer (the save still went through).
 */
export function notifySaved(toast: ToastApi, message: string, warnings: string[] | undefined, action?: ToastAction) {
  if (warnings?.length) toast.warning(`${message}. Aircraft already in use:\n${warnings.join('\n')}`, action)
  else toast.success(message, action)
}

/**
 * Query-key roots that are derived from schedules and go stale when one changes:
 * dated flights (Flight List, see flight-list/hooks.ts), offer-template jobs (BackgroundJobsPage),
 * availability search (AvailabilityPage), timetable (FlightTimetablePage) and connecting flights.
 */
export const SCHEDULE_DEPENDENT_KEYS = [FLIGHT_ENTITY, 'background-jobs', 'availability', 'timetable', 'connecting-flight'] as const
export const scheduleHooks = crudHooks<FlightSchedule, FlightScheduleInput, FlightScheduleFilters>(SCHEDULE_ENTITY, flightSchedulesApi, SCHEDULE_DEPENDENT_KEYS)

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: [SCHEDULE_ENTITY] })
    qc.invalidateQueries({ queryKey: ['activity-logs', SCHEDULE_ENTITY] })
    for (const k of SCHEDULE_DEPENDENT_KEYS) qc.invalidateQueries({ queryKey: [k] })
  }
}

export function useSetScheduleFlag() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: ({ id, change }: { id: number; change: ScheduleFlagChange }) => flightSchedulesApi.setFlag(id, change), onSuccess: invalidate })
}
export function useSplitSchedule() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: ({ id, split }: { id: number; split: ScheduleSplit }) => flightSchedulesApi.split(id, split), onSuccess: invalidate })
}
export function useExtendSchedule() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: ({ id, extend }: { id: number; extend: ScheduleExtend }) => flightSchedulesApi.extend(id, extend), onSuccess: invalidate })
}

export const FLAGS: Record<ScheduleFlag, { label: string; on: string; off: string; get: (s: FlightSchedule) => boolean }> = {
  status: { label: 'Flight', on: 'Active', off: 'Inactive', get: (s) => s.status === 'active' },
  salesOpen: { label: 'Sales', on: 'Open', off: 'Closed', get: (s) => s.salesOpen },
  webCheckin: { label: 'Web check-in', on: 'On', off: 'Off', get: (s) => s.webCheckin },
  published: { label: 'Publication', on: 'Published', off: 'Unpublished', get: (s) => s.published },
}
