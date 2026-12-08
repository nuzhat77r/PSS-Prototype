const numberFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const moneyFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const formatNumber = (n: number | null | undefined) => (n === null || n === undefined ? '—' : numberFmt.format(n))

/** Amount with 2 decimals (BDT shown whole when it has no fraction). */
export function formatMoney(amount: number | null | undefined, currency?: string | null): string {
  if (amount === null || amount === undefined) return '—'
  const s = currency === 'BDT' && Number.isInteger(amount) ? numberFmt.format(amount) : moneyFmt.format(amount)
  return currency ? `${currency} ${s}` : s
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { dateStyle: 'medium' })
}

/** "2026-01-01 → open" style validity. */
export function formatRange(from: string | null | undefined, to: string | null | undefined): string {
  if (!from && !to) return 'Always'
  return `${from ? formatDate(from) : 'open'} → ${to ? formatDate(to) : 'open'}`
}

export function todayIso(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toLocaleDateString('en-CA') // YYYY-MM-DD, local date
}
