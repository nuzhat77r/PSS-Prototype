import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { dcsApi, inventoryApi, revenueApi, salesApi } from '@/api/endpoints'
import type { DateRange } from '@/api/types'

const opts = { placeholderData: keepPreviousData, refetchInterval: 60_000 } as const

export const useInventoryKpis = () => useQuery({ queryKey: ['inventory', 'kpis'], queryFn: inventoryApi.kpis, ...opts })

export const useSalesSummary = (r: DateRange) => useQuery({ queryKey: ['sales', 'summary', r], queryFn: () => salesApi.summary(r), ...opts })
export const useSalesByChannel = (r: DateRange) => useQuery({ queryKey: ['sales', 'by-channel', r], queryFn: () => salesApi.byChannel(r), ...opts })

export const useRevenueSummary = (r: DateRange) => useQuery({ queryKey: ['revenue', 'summary', r], queryFn: () => revenueApi.summary(r), ...opts })
export const useRevenueTrend = (r: DateRange) => useQuery({ queryKey: ['revenue', 'trend', r], queryFn: () => revenueApi.trend(r), ...opts })
export const useRevenueByRoute = (r: DateRange) => useQuery({ queryKey: ['revenue', 'by-route', r], queryFn: () => revenueApi.byRoute(r), ...opts })

export const useDcsSummary = (date: string) => useQuery({ queryKey: ['dcs', 'summary', date], queryFn: () => dcsApi.summary(date), ...opts })
export const useDcsFlights = (date: string) => useQuery({ queryKey: ['dcs', 'flights', date], queryFn: () => dcsApi.flights(date), ...opts })
