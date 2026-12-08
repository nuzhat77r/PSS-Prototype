import { lazy, type ComponentType } from 'react'

/**
 * Registry of migrated screens, keyed by the path in src/config/navigation.ts.
 * Anything not listed here renders the "migration pending" placeholder.
 * Pages are lazy-loaded so each screen ships as its own chunk.
 */
const page = <M,>(load: () => Promise<M>, name: keyof M) =>
  lazy(() => load().then((m) => ({ default: m[name] as ComponentType })))

export const SCREEN_COMPONENTS: Record<string, ComponentType> = {
  '/aircraft/cabins': page(() => import('@/features/aircraft-cabins/AircraftCabinsPage'), 'AircraftCabinsPage'),
  '/aircraft/types': page(() => import('@/features/aircraft-types/AircraftTypesPage'), 'AircraftTypesPage'),
  '/aircraft/configurations': page(() => import('@/features/aircraft-configuration/AircraftConfigurationPage'), 'AircraftConfigurationPage'),
  '/aircraft/rbds': page(() => import('@/features/rbds/RbdsPage'), 'RbdsPage'),
  '/airports/operating': page(() => import('@/features/operating-airports/OperatingAirportsPage'), 'OperatingAirportsPage'),
  '/airports/city-pairs': page(() => import('@/features/city-pairs/CityPairsPage'), 'CityPairsPage'),
  '/airports/dcs': page(() => import('@/features/dcs-airports/DcsAirportsPage'), 'DcsAirportsPage'),
  '/airports/metro-cities': page(() => import('@/features/metro-cities/MetroCitiesPage'), 'MetroCitiesPage'),
  '/aircraft/ssr-groups': page(() => import('@/features/ssr-groups/SsrGroupsPage'), 'SsrGroupsPage'),
  '/flights/schedules': page(() => import('@/features/flight-schedules/FlightSchedulesPage'), 'FlightSchedulesPage'),
  '/flights/schedules/new': page(() => import('@/features/flight-schedules/ScheduleEditorPage'), 'ScheduleEditorPage'),
  '/aircraft/offer-templates': page(() => import('@/features/offer-templates/OfferTemplatesPage'), 'OfferTemplatesPage'),
  '/aircraft/offer-templates/:id/settings': page(() => import('@/features/offer-templates/OfferSettingsPage'), 'OfferSettingsPage'),
  '/aircraft/offer-templates/:id/restrictions': page(() => import('@/features/offer-templates/RestrictionsPage'), 'RestrictionsPage'),
  '/aircraft/offer-templates/:id/restrictions-log': page(() => import('@/features/offer-templates/TemplateHistoryPage'), 'TemplateHistoryPage'),
  '/flights/schedules/jobs': page(() => import('@/features/flight-schedules/BackgroundJobsPage'), 'BackgroundJobsPage'),
  '/flights/list/:id/rbd-offer': page(() => import('@/features/flight-list/RbdOfferPage'), 'RbdOfferPage'),
  '/flights/availability': page(() => import('@/features/availability/AvailabilityPage'), 'AvailabilityPage'),
  '/aircraft/seat-maps': page(() => import('@/features/seat-maps/SeatMapsPage'), 'SeatMapsPage'),
  '/aircraft/seat-maps/:id/pricing': page(() => import('@/features/seat-maps/SeatPricingPage'), 'SeatPricingPage'),
  '/aircraft/seat-maps/:id': page(() => import('@/features/seat-maps/SeatMapEditorPage'), 'SeatMapEditorPage'),
  '/aircraft/ancillaries': page(() => import('@/features/ancillaries/AncillaryPage'), 'AncillaryPage'),
  '/flights/connecting': page(() => import('@/features/connecting-flights/ConnectingFlightsPage'), 'ConnectingFlightsPage'),
  '/flights/timetable': page(() => import('@/features/flight-timetable/FlightTimetablePage'), 'FlightTimetablePage'),
  '/flights/list': page(() => import('@/features/flight-list/FlightListPage'), 'FlightListPage'),
  '/flights/list/:id/transfer-pax': page(() => import('@/features/flight-list/TransferPaxPage'), 'TransferPaxPage'),
  '/flights/schedules/:id/edit': page(() => import('@/features/flight-schedules/ScheduleEditorPage'), 'ScheduleEditorPage'),
}

export const isImplemented = (path: string) => path in SCREEN_COMPONENTS
