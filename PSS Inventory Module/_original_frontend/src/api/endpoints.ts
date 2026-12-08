import { api, type Query } from './client'
import { crudApi } from './crud'
import type {
  ActiveStatus,
  ActivityLogEntry,
  AircraftCabin,
  ConnectingFlight,
  ConnectingFlightFilters,
  ConnectingFlightInput,
  ConnectionPreview,
  PublishTimetableInput,
  Ancillary,
  AncillaryCategory,
  AncillaryCategoryFilters,
  AncillaryCategoryInput,
  AncillaryCount,
  AncillaryFilters,
  AncillaryInput,
  UploadResult,
  SeatMap,
  SeatMapFilters,
  SeatMapInput,
  SeatPricing,
  SeatPricingPlan,
  SeatPricingSummary,
  Timetable,
  TimetableFilters,
  TimetablePublication,
  AvailabilityFilters,
  FlightAvailability,
  BackgroundJob,
  BackgroundJobFilters,
  FlightOffer,
  Allocation,
  Applicability,
  OfferTemplate,
  OfferTemplateFilters,
  OfferTemplateInput,
  Restrictions,
  AircraftCabinFilters,
  AircraftCabinInput,
  AircraftConfig,
  AircraftConfigFilters,
  AircraftConfigInput,
  AircraftModel,
  AircraftType,
  AircraftTypeFilters,
  AircraftTypeInput,
  CityPair,
  CityPairFilters,
  CityPairInput,
  DateRange,
  DatedFlight,
  DatedFlightFilters,
  DatedFlightUpdate,
  Pnr,
  TransferRequest,
  TransferResult,
  DcsAirport,
  DcsAirportFilters,
  DcsAirportInput,
  DcsFlight,
  DcsSummary,
  FlightSchedule,
  FlightScheduleFilters,
  FlightScheduleInput,
  InventoryKpis,
  ScheduleExtend,
  ScheduleFlagChange,
  ScheduleSplit,
  SplitPreview,
  MetroCity,
  MetroCityFilters,
  MetroCityInput,
  OperatingAirport,
  OperatingAirportFilters,
  Paginated,
  Rbd,
  RbdFilters,
  RbdInput,
  RevenueSummary,
  RevenueTrendPoint,
  RouteRevenue,
  SalesByChannel,
  SalesSummary,
  SsrCode,
  SsrGroup,
  SsrGroupFilters,
  SsrGroupInput,
} from './types'

/** One function per backend endpoint. Keep this file in sync with API_CONTRACT.md. */

export const cabinsApi = {
  list: (filters: AircraftCabinFilters) => api.get<Paginated<AircraftCabin>>('/aircraft-cabins', { ...filters }),
  get: (id: number) => api.get<AircraftCabin>(`/aircraft-cabins/${id}`),
  create: (input: AircraftCabinInput) => api.post<AircraftCabin>('/aircraft-cabins', input),
  update: (id: number, input: AircraftCabinInput) => api.put<AircraftCabin>(`/aircraft-cabins/${id}`, input),
  setStatus: (id: number, status: ActiveStatus) => api.patch<AircraftCabin>(`/aircraft-cabins/${id}/status`, { status }),
  remove: (id: number) => api.delete(`/aircraft-cabins/${id}`),
}

export const airportsApi = {
  list: (filters: OperatingAirportFilters) => api.get<Paginated<OperatingAirport>>('/operating-airports', { ...filters }),
  get: (id: number) => api.get<OperatingAirport>(`/operating-airports/${id}`),
  setStatus: (id: number, status: ActiveStatus) => api.patch<OperatingAirport>(`/operating-airports/${id}/status`, { status }),
}

export const activityLogsApi = {
  list: (entityType: string, search?: string, entityId?: string) =>
    api.get<ActivityLogEntry[]>('/activity-logs', { entityType, search, entityId }),
}

export const inventoryApi = {
  kpis: () => api.get<InventoryKpis>('/inventory/kpis'),
}

export const salesApi = {
  summary: (range: DateRange) => api.get<SalesSummary>('/sales/summary', { ...range }),
  byChannel: (range: DateRange) => api.get<SalesByChannel[]>('/sales/by-channel', { ...range }),
}

export const revenueApi = {
  summary: (range: DateRange) => api.get<RevenueSummary>('/revenue/summary', { ...range }),
  trend: (range: DateRange) => api.get<RevenueTrendPoint[]>('/revenue/trend', { ...range }),
  byRoute: (range: DateRange) => api.get<RouteRevenue[]>('/revenue/by-route', { ...range }),
}

export const dcsApi = {
  summary: (date: string) => api.get<DcsSummary>('/dcs/summary', { date }),
  flights: (date: string) => api.get<DcsFlight[]>('/dcs/flights', { date }),
}

// ---------- Reference data & standard CRUD collections ----------

export const referenceApi = {
  aircraftModels: () => api.get<AircraftModel[]>('/reference/aircraft-models'),
  ssrCodes: () => api.get<SsrCode[]>('/reference/ssr-codes'),
  apisProfiles: () => api.get<string[]>('/reference/apis-profiles'),
}

export const aircraftTypesApi = crudApi<AircraftType, AircraftTypeInput, AircraftTypeFilters>('/aircraft-types')
export const aircraftConfigsApi = crudApi<AircraftConfig, AircraftConfigInput, AircraftConfigFilters>('/aircraft-configurations')
export const rbdsApi = crudApi<Rbd, RbdInput, RbdFilters>('/rbds')
export const cityPairsApi = crudApi<CityPair, CityPairInput, CityPairFilters>('/city-pairs')
export const dcsAirportsApi = crudApi<DcsAirport, DcsAirportInput, DcsAirportFilters>('/dcs-airports')
export const metroCitiesApi = crudApi<MetroCity, MetroCityInput, MetroCityFilters>('/metro-cities')
export const ssrGroupsApi = crudApi<SsrGroup, SsrGroupInput, SsrGroupFilters>('/ssr-groups')

export const flightSchedulesApi = {
  ...crudApi<FlightSchedule, FlightScheduleInput, FlightScheduleFilters>('/flight-schedules'),
  setFlag: (id: number, change: ScheduleFlagChange) => api.patch<FlightSchedule>(`/flight-schedules/${id}/flags`, change),
  split: (id: number, split: ScheduleSplit) => api.post<FlightSchedule[]>(`/flight-schedules/${id}/split`, split),
  splitPreview: (id: number, split: ScheduleSplit) => api.post<SplitPreview>(`/flight-schedules/${id}/split/preview`, split),
  extend: (id: number, extend: ScheduleExtend) => api.post<FlightSchedule>(`/flight-schedules/${id}/extend`, extend),
}

export const datedFlightsApi = {
  list: (filters: DatedFlightFilters) => api.get<Paginated<DatedFlight>>('/dated-flights', filters as Query),
  get: (id: string) => api.get<DatedFlight>('/dated-flights/' + encodeURIComponent(id)),
  update: (id: string, change: DatedFlightUpdate) => api.patch<DatedFlight>('/dated-flights/' + encodeURIComponent(id), change),
  setSales: (id: string, salesOpen: boolean, remarks: string) => api.patch<DatedFlight>('/dated-flights/' + encodeURIComponent(id) + '/sales', { salesOpen, remarks }),
  setLock: (id: string, locked: boolean, remarks: string) => api.patch<DatedFlight>('/dated-flights/' + encodeURIComponent(id) + '/lock', { locked, remarks }),
  cancel: (id: string, remarks: string) => api.post<DatedFlight>('/dated-flights/' + encodeURIComponent(id) + '/cancel', { remarks }),
  reinstate: (id: string, remarks: string) => api.post<DatedFlight>('/dated-flights/' + encodeURIComponent(id) + '/reinstate', { remarks }),
  pnrs: (id: string) => api.get<Pnr[]>('/dated-flights/' + encodeURIComponent(id) + '/pnrs'),
  transfer: (id: string, req: TransferRequest) => api.post<TransferResult>('/dated-flights/' + encodeURIComponent(id) + '/transfer', req),
}

export const offerTemplatesApi = {
  ...crudApi<OfferTemplate, OfferTemplateInput, OfferTemplateFilters>('/offer-templates'),
  /** The template, plus how many re-apply jobs were queued and a note when it wasn't re-applied (deactivated template). */
  saveAllocation: (id: number, allocation: Allocation) =>
    api.put<OfferTemplate & { jobsQueued?: number; note?: string | null }>('/offer-templates/' + id + '/allocation', allocation),
  saveRestrictions: (id: number, restrictions: Restrictions) => api.put<OfferTemplate>('/offer-templates/' + id + '/restrictions', restrictions),
  duplicate: (id: number) => api.post<OfferTemplate>('/offer-templates/' + id + '/duplicate'),
  applicability: (id: number, target: { aircraftCode: string; route: string; flightNumber: string }) => api.get<Applicability>('/offer-templates/' + id + '/applicability', target),
}

export const jobsApi = {
  list: (filters: BackgroundJobFilters) => api.get<Paginated<BackgroundJob>>('/background-jobs', filters as Query),
  get: (id: number) => api.get<BackgroundJob>('/background-jobs/' + id),
}

export const flightOfferApi = {
  get: (flightId: string) => api.get<FlightOffer>('/dated-flights/' + encodeURIComponent(flightId) + '/offer'),
}

export const availabilityApi = {
  search: (filters: AvailabilityFilters) => api.get<Paginated<FlightAvailability>>('/availability', filters as Query),
}

export const ancillaryCategoriesApi = crudApi<AncillaryCategory, AncillaryCategoryInput, AncillaryCategoryFilters>('/ancillary-categories')

export const ancillariesApi = {
  ...crudApi<Ancillary, AncillaryInput, AncillaryFilters>('/ancillaries'),
  counts: () => api.get<AncillaryCount[]>('/ancillaries/counts'),
}

export const seatMapsApi = {
  ...crudApi<SeatMap, SeatMapInput, SeatMapFilters>('/seat-maps'),
  duplicate: (id: number) => api.post<SeatMap>('/seat-maps/' + id + '/duplicate'),
  byRegistration: (registration: string) => api.get<SeatMap>('/seat-maps/by-registration/' + encodeURIComponent(registration)),
}

export const seatPricingApi = {
  summaries: () => api.get<SeatPricingSummary[]>('/seat-pricing'),
  get: (seatMapId: number) => api.get<SeatPricing>('/seat-maps/' + seatMapId + '/pricing'),
  saveDraft: (seatMapId: number, plan: SeatPricingPlan) => api.put<SeatPricing>('/seat-maps/' + seatMapId + '/pricing', plan),
  publish: (seatMapId: number) => api.post<SeatPricing>('/seat-maps/' + seatMapId + '/pricing/publish'),
}

export const uploadsApi = {
  upload: (file: Blob, filename: string) => {
    const form = new FormData()
    form.append('file', file, filename)
    return api.post<UploadResult>('/uploads', form)
  },
}

export const timetableApi = {
  get: (filters: TimetableFilters) => api.get<Timetable>('/timetable', filters as Query),
  publications: () => api.get<TimetablePublication[]>('/timetable/publications'),
  publish: (input: PublishTimetableInput) => api.post<TimetablePublication>('/timetable/publications', input),
}

export const connectingFlightsApi = {
  ...crudApi<ConnectingFlight, ConnectingFlightInput, ConnectingFlightFilters>('/connecting-flights'),
  preview: (input: ConnectingFlightInput & { id?: number }) => api.post<ConnectionPreview>('/connecting-flights/preview', input),
}
