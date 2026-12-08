/** Response of GET /inventory/dashboard (backend app/services/dashboard.py). */
export interface Kpi { value: number; changePct: number | null; changeAbs: number | null }

export type FlightStatusKey = 'boarding' | 'ontime' | 'delayed' | 'landed' | 'approaching' | 'departed' | 'cancelled'

export interface DashFlight {
  flightNumber: string
  origin: string
  destination: string
  std: string
  sta: string
  loadFactorPct: number
  availableSeats: number
  gate: string | null
  direction: 'departing' | 'arriving'
  domestic: boolean
  sector: string
  status: FlightStatusKey
  delayMinutes: number
}

export interface DashAlert { severity: 'crit' | 'warn' | 'info' | 'ok'; icon: string; title: string; description: string; age: string }
export interface RouteLoad { route: string; economyPct: number; businessPct: number; availableSeats: number }
export interface RouteAvail { route: string; loadFactorPct: number; seatsLeft: number }

export interface DashboardOverview {
  date: string
  generatedAt: string
  currency: string
  ticker: { departuresToday: number; arrivalsToday: number; seatsSoldToday: number; lowInventoryRoutes: number; paxCheckedIn: number; avgLoadFactorPct: number }
  kpis: { totalInventory: Kpi; activeFlights: Kpi; capacityUsagePct: Kpi; aircraftAvailable: Kpi; lowInventoryAlerts: Kpi }
  flights: { hub: string; rows: DashFlight[]; counts: Record<'all' | 'departing' | 'arriving' | 'international' | 'domestic', number> }
  alerts: DashAlert[]
  loadFactorByRoute: RouteLoad[]
  rbds: { code: string; name: string; meta: string; seats: number; level: number }[]
  bookingStatus: { ticketed: number; notTicketed: number; available: number; capacity: number }
  heatmap: { days: string[]; routes: string[]; values: (number | null)[][] }
  extended: {
    waitlistRequests: number; waitlistNew: number; revenueToday: number; revenueChangePct: number
    checkInRatePct: number; checkInChangePct: number; otpPct: number; otpChangePct: number
  }
  activity: { text: string; age: string; tone: 'success' | 'primary' | 'warning' | 'danger' }[]
  waitlist: { pnr: string; passenger: string; flight: string; cabinClass: string; position: number; since: string; action: string }[]
  waitlistPending: number
  ssr: { counts: { code: string; label: string; count: number; tone: string }[]; pending: string[] }
  ancillary: { name: string; icon: string; amount: number; changePct: number }[]
  ancillaryTotal: number
  templates: { id: number; name: string; status: string; detail: string }[]
  seatMaps: {
    flightNumber: string; origin: string; destination: string; aircraft: string; loadFactorPct: number
    businessSeats: number; businessOccupied: number; economySeats: number; economyOccupied: number
  }[]
  routeAvailability: RouteAvail[]
  lowAvailabilityRoutes: number
  weather: { airport: string; condition: string; icon: string; tempC: number; detail: string }[]
  schedules: { total: number; pending: number; published: number; cancelled: number; seasons: { name: string; status: string }[] }
  cityPairs: { domestic: number; international: number; topRoutes: RouteAvail[] }
  metroCities: { code: string; name: string; flag: string; airports: string[] }[]
  connections: { connection: string; leg1Flight: string; leg1Time: string; leg2Flight: string; leg2Time: string; mct: string; pax: number; risk: 'low' | 'medium' | 'high' }[]
  interline: { partners: { code: string; name: string; paxToday: number }[]; totalPax: number }
  monthly: {
    label: string; flightsOperated: number; avgLoadFactorPct: number; revenueMtd: number; paxCarried: number; otpPct: number
    ancillaryRevenue: number; cancellationRatePct: number; satisfactionPct: number
    bestRoute: { route: string; loadFactorPct: number; revenue: number }
    worstRoute: { route: string; loadFactorPct: number; revenue: number }
    fastestGrowing: { route: string; growthPct: number }
  }
  demoBlocks: string[]
}
