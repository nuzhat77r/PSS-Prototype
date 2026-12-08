import { rbdsApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import { FLIGHT_ENTITY } from '@/features/flight-list/hooks'
import type { Rbd, RbdFilters, RbdInput } from '@/api/types'

export const RBD_ENTITY = 'rbd'
/**
 * An RBD's status, broadcast-to-GDS flag and maxAvailability change what flights show:
 * availability search (AvailabilityPage), dated flights incl. the per-flight offer
 * (['dated-flight', 'offer', id]) and offer templates (which list/validate active RBDs).
 */
export const RBD_DEPENDENT_KEYS = ['availability', FLIGHT_ENTITY, 'offer-template'] as const
export const rbdHooks = crudHooks<Rbd, RbdInput, RbdFilters>(RBD_ENTITY, rbdsApi, RBD_DEPENDENT_KEYS)
