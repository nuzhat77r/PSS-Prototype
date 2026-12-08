import { aircraftConfigsApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { AircraftConfig, AircraftConfigFilters, AircraftConfigInput } from '@/api/types'

export const CONFIG_ENTITY = 'aircraft-config'
export const configHooks = crudHooks<AircraftConfig, AircraftConfigInput, AircraftConfigFilters>(CONFIG_ENTITY, aircraftConfigsApi)
