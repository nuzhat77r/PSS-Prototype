import type { Combinability, FfpClass, SalesChannelKey } from '@/api/types'

export const CHANNELS: { key: SalesChannelKey; label: string; icon: string }[] = [
  { key: 'backOffice', label: 'Back Office', icon: 'fa-solid fa-building' },
  { key: 'frontOffice', label: 'Front Office', icon: 'fa-solid fa-desktop' },
  { key: 'extranetAgency', label: 'Extranet Agency', icon: 'fa-solid fa-network-wired' },
  { key: 'gds', label: 'GDS', icon: 'fa-solid fa-globe' },
]

export const COMBINABILITY_LABEL: Record<Combinability, string> = {
  NOT_APPLICABLE: 'Not Applicable',
  NOT_COMBINABLE: 'Not Combinable',
  FULLY_COMBINABLE: 'Fully Combinable',
  PARTIALLY_COMBINABLE: 'Partially Combinable',
  COMBINATION_ONLY: 'Combination Only',
}

export const FFP_LABEL: Record<FfpClass, string> = { NO_FFP: 'No FFP', FFP_ONLY: 'FFP only' }

/** Access tier implied by an RBD level (from the prototype's level tooltip). */
export function levelTier(level: number): { label: string; className: string } {
  if (level <= 50) return { label: 'Public', className: 'tier-public' }
  if (level <= 85) return { label: 'Private · vendors', className: 'tier-vendor' }
  if (level <= 99) return { label: 'Private · company', className: 'tier-company' }
  return { label: 'Specific users', className: 'tier-user' }
}
