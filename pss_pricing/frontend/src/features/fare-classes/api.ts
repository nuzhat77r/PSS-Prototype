/** Pricing API access for List of Fare Class / Create New Fare Class (fare classes, their fare summary, rules). */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { Paginated } from '@/api/crud'

export interface FareClass {
  id: number
  carrierCode: string
  code: string
  name: string
  description: string
  rbdCode: string
  cabinCode: string
  level: number
  ruleCode: string
  timeLimitCode: string | null
  broadcastToGds: boolean
  staffTravel: boolean
  upgradeClass: boolean
  directional: boolean
  derived: boolean
  derivedFromId: number | null
  prbdCode: string | null
  iataTaxExempt: boolean
  refundable: boolean
  changeable: boolean
  bookingFrom: string | null
  bookingTo: string | null
  travelFrom: string | null
  travelTo: string | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
  warnings?: string[]
}

export type FareClassInput = Omit<FareClass, 'id' | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy' | 'warnings'>

export interface FareSummary {
  fareClassId: number
  fareCount: number
  legs: string[]
  lowestOw: number
  currency: string
}

export interface Rule {
  id: number
  code: string
  carrier: string
  name: string
  description: string
  status: string
  categories: Record<string, Record<string, unknown>>
  version: number
  configured?: boolean
}

export const FC_KEY = '/fare-classes'
export const RULES_KEY = '/rules'

export function useAllFareClasses() {
  return useQuery({ queryKey: [FC_KEY, 'all-v3'], queryFn: () => api.get<Paginated<FareClass>>(FC_KEY, { pageSize: 1000 }).then((p) => p.items) })
}

export function useFareSummary() {
  return useQuery({ queryKey: [FC_KEY, 'fare-summary'], queryFn: () => api.get<FareSummary[]>(`${FC_KEY}/fare-summary`) })
}

export function useAllRules() {
  return useQuery({ queryKey: [RULES_KEY, 'all-v3'], queryFn: () => api.get<Paginated<Rule>>(RULES_KEY, { pageSize: 1000 }).then((p) => p.items) })
}

/** A rule is "configured" (design: set up on Create Rules) once it has at least one category. */
export const isConfigured = (r: Rule | undefined) => !!r && (r.configured ?? Object.keys(r.categories ?? {}).length > 0)

export function useInvalidateFareClasses() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: [FC_KEY] })
    qc.invalidateQueries({ queryKey: [RULES_KEY] })
    qc.invalidateQueries({ queryKey: ['history'] })
    qc.invalidateQueries({ queryKey: ['version'] })
  }
}

/** Cabin: design value ↔ engine code. */
export const CABIN_LABEL: Record<string, string> = { Y: 'Economy', J: 'Business', F: 'First', W: 'Premium Economy' }
export const CABIN_CODE: Record<string, string> = { Economy: 'Y', Business: 'J', First: 'F', 'Premium Economy': 'W' }
export const cabinLabel = (code: string) => CABIN_LABEL[code] ?? code
/** Status: design active/inactive ↔ ACTIVE/INACTIVE (DRAFT shows as inactive). */
export const statusValue = (s: string) => (s === 'ACTIVE' ? 'active' : 'inactive')
