/** "" / undefined → null, for optional API fields. */
export const blankToNull = (v: string | null | undefined) => (v === undefined || v === null || v.trim() === '' ? null : v.trim())

export const CHANNELS = [
  { value: 'BO', label: 'Back office' },
  { value: 'WEB', label: 'Web / front office' },
  { value: 'AGENCY', label: 'Agency / extranet' },
  { value: 'GDS', label: 'GDS' },
] as const

export const STATUSES = ['DRAFT', 'ACTIVE', 'INACTIVE'] as const
