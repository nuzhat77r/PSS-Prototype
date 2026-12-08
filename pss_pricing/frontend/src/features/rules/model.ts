/**
 * Rules data model shared by ListOfRules.html and CreateRules.html (pricing_design_v3, pss-data.js), backed by the
 * Pricing API `/rules`. Category configs are stored in the shape the design's forms render (see
 * backend app/resources/rule_categories.py); the screen values (active/inactive…) map to the API values here.
 */
import { api } from '@/api/client'
import type { Paginated } from '@/api/crud'

export type CategoryId =
  | 'eligibility' | 'day_time' | 'seasonality' | 'flight_application' | 'min_max_stay' | 'stopover' | 'transfer'
  | 'combinations' | 'blackouts' | 'time_limit_management' | 'sales_restriction' | 'travel_restriction'
  | 'point_of_sales' | 'tickets' | 'ffp' | 'additional_rules' | 'ticket_endorsement' | 'interline'

export type Cfg = Record<string, any>

export interface Rule {
  id: number
  code: string
  carrier: string
  name: string
  description: string
  fareType: string | null
  ruleType: string | null
  priority: string
  categories: Partial<Record<CategoryId, Cfg>>
  status: 'DRAFT' | 'ACTIVE' | 'INACTIVE'
  configured: boolean
  version: number
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
}

export interface RuleInput {
  code: string
  carrier: string
  name: string | null
  description: string
  fareType: string
  ruleType: string
  priority: string
  categories: Partial<Record<CategoryId, Cfg>>
  status: 'ACTIVE' | 'INACTIVE'
}

export interface CategoryDef {
  id: CategoryId
  name: string
  icon: string
  description: string
  required: boolean
}

/** `ruleCategories` of CreateRules.html, in the design's order. */
export const RULE_CATEGORIES: CategoryDef[] = [
  { id: 'eligibility', name: 'Eligibility', icon: 'mdi-account-group', description: 'Passenger type eligibility and pricing', required: true },
  { id: 'day_time', name: 'Day & Time', icon: 'mdi-clock-outline', description: 'Day and time restrictions', required: true },
  { id: 'seasonality', name: 'Advance Seasonality Setup', icon: 'mdi-weather-sunny', description: 'Seasonal and promotional pricing', required: true },
  { id: 'flight_application', name: 'Flight Application', icon: 'mdi-airplane', description: 'Flight number restrictions', required: false },
  { id: 'min_max_stay', name: 'Min & Max Stay', icon: 'mdi-calendar-clock', description: 'Minimum and maximum stay requirements', required: true },
  { id: 'stopover', name: 'Stopover', icon: 'mdi-map-marker-path', description: 'Stopover restrictions and charges', required: false },
  { id: 'transfer', name: 'Transfer', icon: 'mdi-transfer', description: 'Transfer rules between flights', required: false },
  { id: 'combinations', name: 'Combinations', icon: 'mdi-link-variant', description: 'Fare combinability rules', required: false },
  { id: 'blackouts', name: 'Blackouts', icon: 'mdi-calendar-remove', description: 'Blackout dates and restrictions', required: false },
  { id: 'time_limit_management', name: 'Time Limit Management', icon: 'mdi-timer-outline', description: 'Booking periods and validity intervals', required: false },
  { id: 'sales_restriction', name: 'Sales Restriction', icon: 'mdi-cart-outline', description: 'Booking periods and validity intervals', required: false },
  { id: 'travel_restriction', name: 'Travel Restriction', icon: 'mdi-calendar-check', description: 'Operation periods and flight schedules', required: false },
  { id: 'point_of_sales', name: 'Point of Sales', icon: 'mdi-storefront-outline', description: 'Sales channel restrictions and filters', required: false },
  { id: 'tickets', name: 'Tickets', icon: 'mdi-ticket-outline', description: 'Ticket quantity, pricing, and display rules', required: false },
  { id: 'ffp', name: 'FFP', icon: 'mdi-airplane-ticket', description: 'Frequent Flyer Program mileage accrual', required: false },
  { id: 'additional_rules', name: 'Additional Rules', icon: 'mdi-plus-circle-outline', description: 'Additional fare rules and options', required: false },
  { id: 'ticket_endorsement', name: 'Ticket Endorsement', icon: 'mdi-sticker-text-outline', description: 'Ticket endorsements and restrictions', required: false },
  { id: 'interline', name: 'Interline', icon: 'mdi-airplane-multiple', description: 'Interline agreements and partnerships', required: false },
]

export const ICON_COLORS: Record<CategoryId, string> = {
  eligibility: '#E3F2FD', day_time: '#F3E5F5', seasonality: '#E8F5E9', flight_application: '#FFF3E0', min_max_stay: '#E0F2F1',
  stopover: '#FCE4EC', transfer: '#FFF8E1', combinations: '#E8EAF6', blackouts: '#FFEBEE', time_limit_management: '#FFF3E0',
  sales_restriction: '#E8F5E9', travel_restriction: '#F3E5F5', point_of_sales: '#E3F2FD', tickets: '#FFF8E1', ffp: '#FFE0B2',
  additional_rules: '#E8EAF6', ticket_endorsement: '#FCE4EC', interline: '#E0F2F1',
}

/** Fare / rule types of the design (value = what List of Rules filters on; label = option text). */
export const FARE_TYPES: [string, string][] = [['Economy', 'Economy'], ['Business', 'Business'], ['First', 'First Class'], ['Promo', 'Promotional'], ['Corporate', 'Corporate']]
export const RULE_TYPES_LIST: [string, string][] = [['Booking', 'Booking Rules'], ['Ticketing', 'Ticketing Rules'], ['Penalty', 'Penalty Rules'], ['Discount', 'Discount Rules'], ['Advance', 'Advance Purchase'], ['Minimum', 'Minimum Stay']]
export const RULE_TYPES_FORM: [string, string][] = [['Booking', 'Booking'], ['Ticketing', 'Ticketing'], ['Penalty', 'Penalty'], ['Discount', 'Discount'], ['Advance', 'Advance Purchase'], ['Minimum', 'Minimum Stay']]

/** Screen status (design) of a stored rule; DRAFT rows show as Inactive (no Draft in the UI). */
export const screenStatus = (s: string): 'active' | 'inactive' => (s === 'ACTIVE' ? 'active' : 'inactive')

export const sameCode = (a?: string | null, b?: string | null) => String(a || '').trim().toUpperCase() === String(b || '').trim().toUpperCase()

export const rulesApi = {
  all: () => api.get<Paginated<Rule>>('/rules', { pageSize: 1000 }).then((p) => p.items),
  get: (id: number) => api.get<Rule>(`/rules/${id}`),
  byCode: async (code: string) => {
    const items = (await api.get<Paginated<Rule>>('/rules', { search: code.trim(), pageSize: 1000 })).items
    return items.find((r) => sameCode(r.code, code)) ?? null
  },
  create: (body: RuleInput) => api.post<Rule>('/rules', body),
  update: (id: number, body: RuleInput) => api.put<Rule>(`/rules/${id}`, body),
  remove: (id: number) => api.delete(`/rules/${id}`),
}

export interface FareClassLite {
  id: number
  code: string
  ruleCode: string
}

export const fareClassesApi = {
  all: () => api.get<Paginated<FareClassLite>>('/fare-classes', { pageSize: 1000 }).then((p) => p.items),
}

export function formatDate(dateStr?: string | null, fallback = '-'): string {
  if (!dateStr) return fallback
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
