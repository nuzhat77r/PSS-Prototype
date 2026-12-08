import type { SelectOption } from '@/components/SearchableSelect'
import { exchangeRates, fareClasses, fareSeasons, passengerTypes, rules, timeLimitTemplates, taxes, webClasses, promoCodes } from './resources'

/** Dropdown options built from Pricing master data (every row, cached for a minute). */

export function useFareClassOptions(): SelectOption[] {
  const { data } = fareClasses.useAll()
  return (data?.items ?? [])
    .slice()
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((f) => ({ value: f.code, label: f.code, hint: `${f.rbdCode} · ${f.name}${f.status !== 'ACTIVE' ? ` (${f.status.toLowerCase()})` : ''}` }))
}

export function usePtcOptions(): SelectOption[] {
  const { data } = passengerTypes.useAll()
  // One option per code: translations of a passenger type share its code (English row wins).
  const by = new Map<string, NonNullable<typeof data>['items'][number]>()
  for (const p of data?.items ?? []) if (!by.has(p.code) || (p.language === 'English' && by.get(p.code)!.language !== 'English')) by.set(p.code, p)
  const rows = [...by.values()]
  return rows.map((p) => ({ value: p.code, label: p.code, hint: `${p.designation}${p.status !== 'ACTIVE' ? ` (${p.status.toLowerCase()})` : ''}` }))
}

export function useCurrencyOptions(): SelectOption[] {
  const { data } = exchangeRates.useAll()
  return (data?.items ?? [])
    .slice()
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((c) => ({ value: c.code, label: c.code, hint: `${c.name}${c.status !== 'ACTIVE' ? ' (inactive)' : ''}`, disabled: c.status !== 'ACTIVE' }))
}

export function useSeasonOptions(): SelectOption[] {
  const { data } = fareSeasons.useAll()
  return (data?.items ?? []).map((s) => ({ value: s.code, label: s.code, hint: `${s.name} (${s.startDate} → ${s.endDate})` }))
}

export function useRuleOptions(): SelectOption[] {
  const { data } = rules.useAll()
  return (data?.items ?? []).map((r) => ({ value: r.code, label: r.code, hint: `${r.name || r.description || ''} (${r.status.toLowerCase()})` }))
}

export function useTemplateOptions(): SelectOption[] {
  const { data } = timeLimitTemplates.useAll()
  return (data?.items ?? []).map((t) => ({ value: t.code, label: t.code, hint: t.name }))
}

export function useTaxCodeOptions(): SelectOption[] {
  const { data } = taxes.useAll()
  const seen = new Map<string, SelectOption>()
  for (const t of data?.items ?? []) if (!seen.has(t.taxCode)) seen.set(t.taxCode, { value: t.taxCode, label: t.taxCode, hint: t.taxName })
  return [...seen.values()]
}

export function useWebClassOptions(): SelectOption[] {
  const { data } = webClasses.useAll()
  return (data?.items ?? []).map((w) => ({ value: w.brandCode, label: w.brandCode, hint: `${w.heading} (${w.language})` }))
}

export function usePromoOptions(): SelectOption[] {
  const { data } = promoCodes.useAll()
  return (data?.items ?? []).map((p) => ({ value: p.code, label: p.code, hint: p.description }))
}
