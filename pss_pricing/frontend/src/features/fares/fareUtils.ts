import { useMemo } from 'react'
import { useSeasonOptions } from '@/api/options'
import { fareSeasons } from '@/api/resources'
import type { FareIn } from '@/api/schema'
import type { SelectOption } from '@/components/SearchableSelect'
import { formatDate } from '@/utils/format'

export const FARE_DEFAULTS: FareIn = {
  fareClassCode: '',
  seasonCode: null,
  origin: '',
  destination: '',
  currency: 'BDT',
  ptc: 'ADT',
  owAmount: null,
  rtAmount: null,
  yq: 0,
  yr: 0,
  gdsOwAmount: null,
  gdsRtAmount: null,
  gdsYq: null,
  gdsYr: null,
  baggageUnit: 'KG',
  baggageAllowance: null,
  excessPerKg: null,
  channels: [],
  ruleCode: null,
  routingType: 'ROUTING',
  mpm: null,
  derivedFromFareId: null,
  derivationPct: null,
  status: 'ACTIVE',
  effectiveFrom: null,
  effectiveTo: null,
}

/** Keeps the current value selectable even when it is not in the option list (e.g. an airport Inventory no longer lists). */
export function withValue(options: SelectOption[], value: string | null | undefined): SelectOption[] {
  if (!value || options.some((o) => o.value === value)) return options
  return [{ value, label: value, hint: 'not in the reference list' }, ...options]
}

/** Season options with an "all year" (null) entry encoded as ''. */
export function useSeasonChoices(allYearLabel = 'All year (no season)'): SelectOption[] {
  const seasons = useSeasonOptions()
  return useMemo(() => [{ value: '', label: allYearLabel }, ...seasons], [seasons, allYearLabel])
}

/** "S26 (29/03/2026 - 24/10/2026)" or "All year". */
export function useSeasonLabel() {
  const { data } = fareSeasons.useAll()
  return (code: string | null) => {
    if (!code) return 'All year'
    const s = data?.items.find((x) => x.code === code)
    return s ? `${s.code} (${formatDate(s.startDate)} - ${formatDate(s.endDate)})` : code
  }
}

export const num = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString(undefined, { maximumFractionDigits: 2 }))

export const skippedText = (s: Record<string, unknown>) => `${s.fareId !== undefined ? `Fare #${String(s.fareId)}: ` : ''}${String(s.reason ?? JSON.stringify(s))}`
