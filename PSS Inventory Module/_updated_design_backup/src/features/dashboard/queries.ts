import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { revenueApi, salesApi } from '@/api/endpoints'
import type { DateRange } from '@/api/types'
import type { DashboardOverview } from './types'

const opts = { placeholderData: keepPreviousData, refetchInterval: 60_000 } as const

/** One snapshot of everything the home page shows for a local day (default today). */
export const useDashboardOverview = (date: string) =>
  useQuery({ queryKey: ['inventory', 'dashboard', date], queryFn: () => api.get<DashboardOverview>('/inventory/dashboard', { date }), ...opts })

/** Revenue and bookings over the Data Filter range. */
export const useRangeRevenue = (r: DateRange) => useQuery({ queryKey: ['revenue', 'summary', r], queryFn: () => revenueApi.summary(r), ...opts })
export const useRangeTrend = (r: DateRange) => useQuery({ queryKey: ['revenue', 'trend', r], queryFn: () => revenueApi.trend(r), ...opts })
export const useRangeSales = (r: DateRange) => useQuery({ queryKey: ['sales', 'summary', r], queryFn: () => salesApi.summary(r), ...opts })
