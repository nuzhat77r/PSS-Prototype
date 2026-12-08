import { useQuery } from '@tanstack/react-query'
import { api, ApiError, PRICING_API_URL, currentUser, type Query } from '@/api/client'
import type { Paginated } from '@/api/crud'
import type { ExchangeRateOut, FareClassOut, JobOut, PassengerTypeOut, SeasonOut } from '@/api/schema'

/** A stored fare row (GET /fares). */
export interface Fare {
  id: number
  fareClassId: number
  fareClassCode: string
  fareClassName: string
  rbdCode: string
  seasonId: number | null
  seasonCode: string | null
  seasonName: string | null
  seasonStart: string | null
  seasonEnd: string | null
  origin: string
  destination: string
  currency: string
  ptc: string
  owAmount: number | null
  rtAmount: number | null
  yq: number
  yr: number
  gdsOwAmount: number | null
  gdsRtAmount: number | null
  gdsYq: number | null
  gdsYr: number | null
  baggageUnit: string
  baggageAllowance: number | null
  excessPerKg: number | null
  channels: string[]
  couponsOw: number | null
  couponsRt: number | null
  ffpMilesOw: number | null
  ffpMilesRt: number | null
  status: string
  effectiveFrom: string | null
  effectiveTo: string | null
}

export interface GridRowIn {
  id?: number | null
  fareClassId: number | null
  origin: string
  destination: string
  currency: string
  ptc: string
  owAmount: number | null
  rtAmount: number | null
  yq: number | null
  yr: number | null
  baggageAllowance: number | null
  excessPerKg: number | null
  gdsOwAmount: number | null
  gdsRtAmount: number | null
  gdsYq: number | null
  gdsYr: number | null
  effectiveFrom: string | null
  effectiveTo: string | null
}

export interface BulkSaveOut {
  created: number[]
  updated: number[]
  deleted: number[]
  items: Fare[]
}

export interface PenaltyLine {
  cls: string
  flight: string
  passenger: string
  season: string
  validity: string
  modType: string
  mod: number | string
  refType: string
  ref: number | string
  currency: string
  application: string
}

export interface ExportFile {
  id: number
  fileName: string
  size: number
  rowCount: number
  createdAt: string
  createdBy: string
}

export const fareApi = {
  list: (q: Query) => api.get<Paginated<Fare>>('/fares', q),
  bulk: (rows: GridRowIn[], deleteIds: number[]) => api.post<BulkSaveOut>('/fares/bulk', { rows, deleteIds }),
  penalties: (id: number) => api.get<PenaltyLine[]>(`/fares/${id}/penalties`),
  setupStatus: () => api.get<{ fareClassId: number; fares: number; withOw: number }[]>('/fares/setup-status'),
  legs: () => api.get<{ origin: string; destination: string }[]>('/fares/legs'),
  exports: () => api.get<ExportFile[]>('/fares/exports'),
  createExport: (body: unknown) => api.post<JobOut>('/fares/exports', body),
  deleteExport: (id: number) => api.delete(`/fares/exports/${id}`),
  globalMod: (body: unknown) => api.post<JobOut>('/fares/global-modification', body),
  globalPreview: (body: unknown) => api.post<{ matched: number; toCreate: number; skipped: { key: string; reason: string }[] }>('/fares/global-modification/preview', body),
  job: (id: number) => api.get<JobOut>(`/jobs/${id}`),
}

/** Polls a background job until it has finished. */
export async function waitForJob(id: number): Promise<JobOut> {
  for (;;) {
    const j = await fareApi.job(id)
    if (j.status === 'SUCCEEDED' || j.status === 'FAILED') return j
    await new Promise((r) => setTimeout(r, 700))
  }
}

/** Downloads a file the API returns (exports): fetched with the X-User header, then saved through a temporary link. */
export async function downloadFile(path: string, query: Query, fallbackName: string): Promise<string> {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (v !== null && v !== undefined && v !== '') qs.set(k, String(v))
  const res = await fetch(`${PRICING_API_URL}${path}${qs.toString() ? `?${qs}` : ''}`, { headers: { 'X-User': currentUser() } })
  if (!res.ok) {
    let body = null
    try {
      body = await res.json()
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, body ?? { message: `Download failed (${res.status})` })
  }
  const blob = await res.blob()
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? fallbackName
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return name
}

const all = <T,>(path: string) => () => api.get<Paginated<T>>(path, { pageSize: 1000 }).then((p) => p.items)

export const useFareClasses = () => useQuery({ queryKey: ['/fare-classes', 'all-fares-screens'], queryFn: all<FareClassOut>('/fare-classes'), staleTime: 30_000 })
export const useSeasons = () => useQuery({ queryKey: ['/fare-seasons', 'all-fares-screens'], queryFn: all<SeasonOut>('/fare-seasons'), staleTime: 60_000 })
/** One row per passenger type code: Passenger Types also keeps translations (e.g. ADT in Bengali), which share the code. English wins. */
export const onePerCode = <T extends { code: string; language?: string }>(rows: T[]): T[] => {
  const by = new Map<string, T>()
  for (const r of rows) if (!by.has(r.code) || (r.language === 'English' && by.get(r.code)!.language !== 'English')) by.set(r.code, r)
  return [...by.values()]
}
export const usePassengerTypes = () => useQuery({ queryKey: ['/passenger-types', 'all-fares-screens'], queryFn: () => all<PassengerTypeOut>('/passenger-types')().then(onePerCode), staleTime: 60_000 })
export const useCurrencies = () =>
  useQuery({
    queryKey: ['/exchange-rates', 'all-fares-screens'],
    queryFn: () => all<ExchangeRateOut>('/exchange-rates')().then((r) => r.filter((c) => c.status === 'ACTIVE').sort((a, b) => a.code.localeCompare(b.code))),
    staleTime: 60_000,
  })

/** Passenger type codes: design AD / CH / INF ↔ stored ADT / CHD / INF (others unchanged). */
export const PAX_TO_DESIGN: Record<string, string> = { ADT: 'AD', CHD: 'CH', INF: 'INF' }
export const PAX_FROM_DESIGN: Record<string, string> = { AD: 'ADT', CH: 'CHD', INF: 'INF' }
export const toDesignPax = (code: string) => PAX_TO_DESIGN[code] ?? code
export const fromDesignPax = (code: string) => PAX_FROM_DESIGN[code] ?? code
/** Long labels used by View Fares / Export Fares ("Adult(s)", "Child(ren)", …). */
export const PAX_LABEL: Record<string, string> = { ADT: 'Adult(s)', CHD: 'Child(ren)', INF: 'Infant(s)', STF: 'Airline Staff(s)' }
export const paxLabel = (pt: { code: string; designation: string }) => PAX_LABEL[pt.code] ?? pt.designation

/** dd/mm/yyyy from an ISO date. */
export const dmy = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '')

/** "B – Economy Flex | BOW" (RBD – fare class name | fare basis). */
export const fareClassShortName = (fc: { rbdCode: string; name: string }) => fc.name.replace(new RegExp(`^${fc.rbdCode}\\s*[-–]\\s*`), '')
export const fareBasisLabel = (fc: { rbdCode: string; name: string; code: string }, dash = '–') => `${fc.rbdCode} ${dash} ${fareClassShortName(fc)} | ${fc.code}`

export function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    const errs = e.body?.errors
    if (errs) return Object.values(errs).join('; ')
    return e.message
  }
  return (e as Error)?.message ?? String(e)
}
