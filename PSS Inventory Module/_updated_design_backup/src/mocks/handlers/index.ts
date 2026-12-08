import { activityLogHandlers } from './activityLogs'
import { aircraftConfigHandlers } from './aircraftConfigs'
import { aircraftTypeHandlers } from './aircraftTypes'
import { airportHandlers } from './airports'
import { analyticsHandlers } from './analytics'
import { cabinHandlers } from './cabins'
import { cityPairHandlers } from './cityPairs'
import { connectingFlightHandlers } from './connectingFlights'
import { timetableHandlers } from './timetable'
import { ancillaryHandlers } from './ancillaries'
import { seatMapHandlers } from './seatMaps'
import { seatPricingHandlers } from './seatPricing'
import { datedFlightHandlers } from './datedFlights'
import { dcsAirportHandlers } from './dcsAirports'
import { flightScheduleHandlers } from './flightSchedules'
import { jobHandlers } from './jobs'
import { metroCityHandlers } from './metroCities'
import { offerTemplateHandlers } from './offerTemplates'
import { rbdHandlers } from './rbds'
import { ssrGroupHandlers } from './ssrGroups'

// Custom sub-routes (e.g. /flight-schedules/:id/split) are listed before their collection's CRUD
// handlers inside each module, so they win over the generic /:id routes.
export const handlers = [
  ...cabinHandlers,
  ...aircraftTypeHandlers,
  ...aircraftConfigHandlers,
  ...rbdHandlers,
  ...airportHandlers,
  ...cityPairHandlers,
  ...dcsAirportHandlers,
  ...metroCityHandlers,
  ...ssrGroupHandlers,
  ...offerTemplateHandlers,
  ...flightScheduleHandlers,
  ...datedFlightHandlers,
  ...jobHandlers,
  ...connectingFlightHandlers,
  ...timetableHandlers,
  ...ancillaryHandlers,
  ...seatPricingHandlers,
  ...seatMapHandlers,
  ...activityLogHandlers,
  ...analyticsHandlers,
]
