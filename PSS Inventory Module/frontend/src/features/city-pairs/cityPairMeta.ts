import { cityPairsApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { CityPair, CityPairFilters, CityPairInput } from '@/api/types'

export const CITY_PAIR_ENTITY = 'city-pair'
export const cityPairHooks = crudHooks<CityPair, CityPairInput, CityPairFilters>(CITY_PAIR_ENTITY, cityPairsApi)

export const KM_TO_MILES = 0.621371
export const ID_DOCUMENTS = ['All', 'Passport', 'Driver License', 'National ID', 'Visa'] as const
export const LANGUAGES = ['English', 'Spanish', 'French', 'Portuguese'] as const
export const CHECK_IN_AREAS = ['Area A', 'Area B', 'Area C'] as const

/** APIS profiles in the order the prototype lists them ("Not Activated" is first in the form, last in the filter). */
export const APIS_PROFILES = [
  'APIS Oman Inbound', 'APIS India Inbound', 'APIS Thailand Destination', 'APIS Qatar', 'APIS China', 'APIS Singapore Inbound', 'APIS UAE',
  'APIS Oman Outbound', 'APIS Singapore Outbound', 'APIS Thailand Departure', 'APIS Document expiration date', 'APIS India Outbound',
  'APIS Saudi Arabia OutBound', 'APIS Saudi Arabia Inbound', 'APIS Malaysia',
] as const

export function visibility(level: number): { label: string; className: string } {
  if (level <= 50) return { label: 'Public website', className: 'tier-public' }
  if (level <= 85) return { label: 'Back office & extranet', className: 'tier-vendor' }
  if (level <= 99) return { label: 'Back office only', className: 'tier-company' }
  if (level <= 149) return { label: 'Not for sale', className: 'tier-user' }
  return { label: 'Hidden', className: 'tier-hidden' }
}

export const routeText = (r: Pick<CityPair, 'origin' | 'connection' | 'destination'>) => [r.origin, r.connection, r.destination].filter(Boolean).join(' → ')
