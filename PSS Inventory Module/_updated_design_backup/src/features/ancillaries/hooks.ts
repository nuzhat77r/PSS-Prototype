import { useQuery } from '@tanstack/react-query'
import { ancillariesApi, ancillaryCategoriesApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { Ancillary, AncillaryCategory, AncillaryCategoryFilters, AncillaryCategoryInput, AncillaryFilters, AncillaryInput } from '@/api/types'

export const PRODUCT_ENTITY = 'ancillary'
export const CATEGORY_ENTITY = 'ancillary-category'

export const productHooks = crudHooks<Ancillary, AncillaryInput, AncillaryFilters>(PRODUCT_ENTITY, ancillariesApi)
export const categoryHooks = crudHooks<AncillaryCategory, AncillaryCategoryInput, AncillaryCategoryFilters>(CATEGORY_ENTITY, ancillaryCategoriesApi)

/** Per-category product counts. Keyed under the product entity so every product mutation refreshes it. */
export const useAncillaryCounts = () => useQuery({ queryKey: [PRODUCT_ENTITY, 'counts'], queryFn: ancillariesApi.counts })
