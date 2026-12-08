/** API types and helpers shared by the "Other Settings" screens (Passenger Types, Services, ATPCO). */
import { PRICING_API_URL, api, type ApiError } from '@/api/client'
import type { Paginated } from '@/api/crud'

export interface PassengerTypeRow {
  id: number
  code: string
  designation: string
  description: string
  type: string
  language: string
  minAge: number | null
  maxAge: number | null
  pricePercentage: number
  seatsOccupied: number
  ticketCount: number
  birthDateRequired: boolean
  includeByDefault: boolean
  displayFrontOffice: boolean
  displayBackOffice: boolean
  displayExtranet: boolean
  exportToAtpco: boolean
  regroupmentCode: string
  ssrCode: string | null
  title: string
  note: string
  mileageRate: number
  webCheckin: boolean
  gdsEligible: boolean
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  createdBy: string
  updatedAt: string
  updatedBy: string
}
export type PassengerTypeInput = Omit<PassengerTypeRow, 'id' | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy'>

export interface OtherServiceRow {
  id: number
  name: string
  position: string
  serviceType: string
  language: string
  channels: string[]
  linkedSsr: string | null
  unitOfService: string
  exchangeable: boolean
  refundable: boolean
  baseFare: number | null
  taxes: number | null
  fareInclTax: number | null
  currency: string | null
  rfic: string | null
  emdSubcode: string | null
  emdType: string | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
  createdAt: string
  updatedAt: string
  updatedBy: string
}

export interface HistoryRow {
  id: number
  entity: string
  entityId: string
  label: string
  action: string
  details: string
  user: string
  at: string
}

export interface JobRow {
  id: number
  type: string
  status: 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED'
  result: Record<string, unknown> | null
  error: string | null
}

export interface AtpcoFileRow {
  id: number
  source: string
  batch: string
  fileName: string
  contentType: string
  size: number
  rowCount: number
  params: Record<string, unknown>
  createdAt: string
  createdBy: string
}

export interface Generation {
  batch: string
  createdAt: string
  createdBy: string
  params: Record<string, unknown>
  files: AtpcoFileRow[]
}

export const listAll = <T>(path: string, query: Record<string, string | number> = {}) => api.get<Paginated<T>>(path, { pageSize: 1000, ...query }).then((p) => p.items)

export const historyOf = (entity: string) => listAll<HistoryRow>('/history', { entity })

/** Polls a background job until it is finished. */
export async function waitForJob(id: number): Promise<JobRow> {
  for (;;) {
    const j = await api.get<JobRow>(`/jobs/${id}`)
    if (j.status === 'SUCCEEDED' || j.status === 'FAILED') return j
    await new Promise((r) => setTimeout(r, 500))
  }
}

export const fileUrl = (id: number) => `${PRICING_API_URL}/atpco/files/${id}/download`
export const zipUrl = (batch: string) => `${PRICING_API_URL}/atpco/generations/${batch}/zip`

/** Starts a browser download of a URL (the API answers with Content-Disposition: attachment). */
export function download(url: string, name: string): void {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

/** Downloads a CSV built in the browser, as the prototypes' exportData(). */
export function downloadCsv(content: string, name: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  download(url, name)
  URL.revokeObjectURL(url)
}

/** The message of an API error: the first field error, else the message. */
export function errorText(e: unknown): string {
  const err = e as ApiError
  const fields = err?.body?.errors
  if (fields && Object.keys(fields).length) return Object.values(fields)[0]
  return err?.message || String(e)
}

/** "15/01/2024 10:30" (toLocaleDateString('en-GB') + time, as the prototypes). */
export function gbDateTime(iso: string): string {
  const d = new Date(iso)
  return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

/** The page numbers renderPaginationControls() shows (at most 5 around the current page). */
export function pageNumbers(current: number, total: number): number[] {
  let start = Math.max(1, current - 2)
  let end = Math.min(total, current + 2)
  if (current <= 3) end = Math.min(5, total)
  if (current >= total - 2) start = Math.max(1, total - 4)
  const out: number[] = []
  for (let i = start; i <= end; i++) out.push(i)
  return out
}
