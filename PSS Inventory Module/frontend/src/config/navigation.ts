/**
 * Single source of truth for the Inventory module's screens: drives the
 * sidebar, the router and the migration status of each legacy HTML page.
 *
 * To migrate a screen: build it under src/features/<name>, then register its
 * component in src/app/routes.tsx under the same `path`.
 */

export interface ScreenDef {
  path: string
  title: string
  icon: string // Font Awesome class, e.g. "fa-solid fa-chair"
  /** Original prototype file, relative to the project root. */
  legacyFile: string
  description: string
  /** Hidden screens are routable but not listed in the sidebar (sub-pages). */
  hidden?: boolean
}

export interface NavGroup {
  /** Section header in the sidebar. */
  title: string
  items: (ScreenDef & { children?: ScreenDef[] })[]
}

export const DASHBOARD: ScreenDef = {
  path: '/',
  title: 'Inventory Dashboard',
  icon: 'fa-solid fa-gauge-high',
  legacyFile: 'Inventory Homepage/Inventory_Homepage.html',
  description: 'KPI and monitoring surface across inventory, sales, revenue and DCS.',
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Aircraft Manage',
    items: [
      { path: '/aircraft/cabins', title: 'Aircraft Cabins', icon: 'fa-solid fa-chair', legacyFile: 'Aircraft Cabins/Aircraft_cabins.html', description: 'Master list of cabin classes and the sales channels each is visible in.' },
      { path: '/aircraft/types', title: 'Aircraft Types', icon: 'fa-solid fa-plane', legacyFile: 'Aircraft Types/Aircraft_types.html', description: 'Aircraft models with standard passenger weights for weight & balance.' },
      { path: '/aircraft/configurations', title: 'Aircraft Configuration', icon: 'fa-solid fa-jet-fighter-up', legacyFile: 'Aircraft Configuration/Aircraft_Configuration.html', description: 'Tail/registration records linking aircraft to type, airline and seat counts.' },
      { path: '/aircraft/seat-maps', title: 'Seat Mapping', icon: 'fa-solid fa-map', legacyFile: 'Seat Mapping/Seat_Mapping.html', description: 'Visual seat-map designer: cabins, zones, exits, lavatories and seat flags.' },
      {
        path: '/aircraft/ancillary-ssr',
        title: 'Ancillary & SSR Groups',
        icon: 'fa-solid fa-layer-group',
        legacyFile: 'Ancillary & SSR Groups/Ancillary.html',
        description: 'Ancillary product catalog and SSR code groups.',
        children: [
          { path: '/aircraft/ancillaries', title: 'Ancillary Management', icon: 'fa-solid fa-cube', legacyFile: 'Ancillary & SSR Groups/Ancillary.html', description: 'Paid ancillary catalog plus seat-selection pricing.' },
          { path: '/aircraft/ssr-groups', title: 'SSR Management', icon: 'fa-solid fa-tag', legacyFile: 'Ancillary & SSR Groups/SSR_Management.html', description: 'Named, reusable groups of SSR codes.' },
        ],
      },
      { path: '/aircraft/rbds', title: 'RBDs Setup', icon: 'fa-solid fa-cube', legacyFile: 'RBDs Setup/RBDs_setup.html', description: 'Booking classes (A–Z) with per-channel time limits and combinability.' },
      { path: '/aircraft/offer-templates', title: 'Offer Template', icon: 'fa-solid fa-file-contract', legacyFile: 'Offer Templates/Offer_templates.html', description: 'Fare/product bundles with settings (cabin → group → RBD) and restrictions.' },
    ],
  },
  {
    title: 'Airport Manage',
    items: [
      { path: '/airports/operating', title: 'Operating Airports', icon: 'fa-solid fa-building', legacyFile: 'Operating Airports/Operating_airports.html', description: 'Master airport reference: identity, geography, timezone and infrastructure.' },
      { path: '/airports/dcs', title: 'DCS Airports', icon: 'fa-solid fa-terminal', legacyFile: 'DCS Airports/Dcs_airports.html', description: 'Per-airport Departure Control System configuration.' },
      { path: '/airports/city-pairs', title: 'City Pairs (Route)', icon: 'fa-solid fa-route', legacyFile: 'City Pairs/City_pairs.html', description: 'Origin–destination routes with mileage, APIS and channel visibility.' },
      { path: '/airports/metro-cities', title: 'Metropoliton City', icon: 'fa-solid fa-city', legacyFile: 'Metropoliton City/Metropoliton_city.html', description: 'Metro area codes grouping multiple airports.' },
    ],
  },
  {
    title: 'Flight Schedule',
    items: [
      { path: '/flights/schedules', title: 'Flight Schedules', icon: 'fa-solid fa-calendar-week', legacyFile: 'Flight Schedules/Flight_schedules.html', description: 'Recurring flight schedules with sales, publish and web check-in status.' },
      { path: '/flights/list', title: 'Flight Lists', icon: 'fas fa-list', legacyFile: 'Flight List/Flight_list.html', description: 'Dated flight departures with capacity, bookings and load factor.' },
      { path: '/flights/connecting', title: 'Connecting Flights', icon: 'fa-solid fa-link', legacyFile: 'Connecting Flight/Connecting_flights.html', description: 'Two-segment connecting flight pairings.' },
      { path: '/flights/timetable', title: 'Flight Timetable', icon: 'fa-solid fa-calendar-alt', legacyFile: 'Flight Timetable/Flight_timetable.html', description: 'Published commercial timetable by route.' },
      { path: '/flights/availability', title: 'Availabilities Tracking', icon: 'fa-solid fa-chart-line', legacyFile: 'Availabilities Tracking/Availabilities_tracking.html', description: 'Seat availability and RBD status per flight.' },
    ],
  },
]

/** Sub-pages reached from within a screen rather than the sidebar. */
export const HIDDEN_SCREENS: ScreenDef[] = [
  { path: '/aircraft/seat-maps/layouts', title: 'Seat Map Layouts & Pricing', icon: 'fa-solid fa-map', legacyFile: 'Seat Mapping/Seat_Mapping.html', description: 'Seat map layouts per aircraft model, assignment to tails and seat pricing.', hidden: true },
  { path: '/aircraft/seat-maps/:id/pricing', title: 'Seat Pricing', icon: 'fa-solid fa-tags', legacyFile: 'Ancillary & SSR Groups/Ancillary.html', description: 'Seat-selection prices per seat and zone, by passenger type and route.', hidden: true },
  { path: '/aircraft/seat-maps/:id', title: 'Seat Map Editor', icon: 'fa-solid fa-map', legacyFile: 'Seat Mapping/Seat_Mapping.html', description: 'Cabins, facilities, exits, wing, zones, seat features and tail assignment.', hidden: true },
  { path: '/aircraft/offer-templates/:id/settings', title: 'Offer Template Settings', icon: 'fa-solid fa-sliders', legacyFile: 'Offer Templates/Settings.html', description: 'Cabin → Group → RBD allocation, nesting, overbooking and waitlist.', hidden: true },
  { path: '/aircraft/offer-templates/:id/restrictions', title: 'Offer Template Restrictions', icon: 'fa-solid fa-ban', legacyFile: 'Offer Templates/Restrictions.html', description: 'Applicability rules: aircraft types, city pairs, flights, partners.', hidden: true },
  { path: '/aircraft/offer-templates/:id/restrictions-log', title: 'Restrictions Log', icon: 'fa-solid fa-clock-rotate-left', legacyFile: 'Offer Templates/Restrictions_log.html', description: 'Audit trail of template lifecycle events.', hidden: true },
  { path: '/flights/schedules/new', title: 'Add Flight Schedule', icon: 'fa-solid fa-plus', legacyFile: 'Flight Schedules/Add_flight_schedule.html', description: '5-step schedule wizard.', hidden: true },
  { path: '/flights/schedules/:id/edit', title: 'Edit Flight Schedule', icon: 'fa-solid fa-pen', legacyFile: 'Flight Schedules/Add_flight_schedule.html', description: '5-step schedule wizard.', hidden: true },
  { path: '/flights/schedules/jobs', title: 'Background Jobs', icon: 'fa-solid fa-gears', legacyFile: 'Flight Schedules/Background job list.html', description: 'Queue of offer-template application jobs.', hidden: true },
  { path: '/flights/list/:id/rbd-offer', title: 'RBD Offer', icon: 'fa-solid fa-cubes', legacyFile: 'Flight List/RBD_offer1.html', description: 'Per-flight cabin/group/RBD nesting.', hidden: true },
  { path: '/flights/list/:id/transfer-pax', title: 'Transfer Passengers', icon: 'fa-solid fa-people-arrows', legacyFile: 'Flight List/Transfer_pax.html', description: 'Re-accommodate PNRs onto another flight.', hidden: true },
  { path: '/flights/list/:id/pnrgov', title: 'PNRGov', icon: 'fa-solid fa-shield-halved', legacyFile: 'Flight List/PNRGov.html', description: 'Builds and sends the PNRGOV (APIS) messages of a flight, per country.', hidden: true },
  { path: '/flights/list/:id/pax-list', title: 'Flight Passenger List', icon: 'fa-solid fa-clipboard-user', legacyFile: 'Flight List/Flight_Passenger_list.html', description: 'Passenger manifest of a flight with filters, PNL and SSR summary.', hidden: true },
  { path: '/flights/list/:id/seat-map', title: 'Flight Seat Map', icon: 'fa-solid fa-chair', legacyFile: 'Flight List/Seat_map.html', description: 'Seat allocation, swapping, blocking and automatic releasing for a flight.', hidden: true },
  { path: '/flights/list/:id/booking-in-progress', title: 'Booking in Progress', icon: 'fa-solid fa-spinner', legacyFile: 'Flight List/Booking_in_progress.html', description: 'Seat holds and not-yet-ticketed bookings of a flight.', hidden: true },
  { path: '/flights/list/:id/history', title: 'Flight History', icon: 'fa-solid fa-clock-rotate-left', legacyFile: 'Flight List/Flight_list.html', description: 'Every event of one dated flight.', hidden: true },
  { path: '/flights/list/:id/messages', title: 'Message Exchange', icon: 'fa-solid fa-envelopes-bulk', legacyFile: 'Flight List/Flight_list.html', description: 'Message exchange menu of a flight.', hidden: true },
  { path: '/flights/list/:id/messages/ssm', title: 'Check of Messages to GDS Queue', icon: 'fa-solid fa-message', legacyFile: 'Flight List/Flight_list.html', description: 'SSM / ASM / AVS messages sent to the GDS queue.', hidden: true },
  { path: '/flights/list/:id/messages/avs-recap', title: 'AVS Recap', icon: 'fa-solid fa-paper-plane', legacyFile: 'Flight List/Flight_list.html', description: 'Re-publish availability to the partners.', hidden: true },
  { path: '/flights/list/:id/messages/avs-import', title: 'Extract AVS Import', icon: 'fa-solid fa-file-export', legacyFile: 'Flight List/Flight_list.html', description: 'Export imported AVS messages.', hidden: true },
  { path: '/flights/list/:id/messages/ssim-import', title: 'Extract SSIM Import', icon: 'fa-solid fa-file-export', legacyFile: 'Flight List/Flight_list.html', description: 'Export imported SSIM messages.', hidden: true },
  { path: '/flights/list/:id/messages/oag', title: 'OAG', icon: 'fa-solid fa-globe', legacyFile: 'Flight List/Flight_list.html', description: 'Generate the OAG schedule file.', hidden: true },
  { path: '/flights/list/:id/messages/mark-sent', title: 'Mark Outbox as Sent', icon: 'fa-solid fa-check-double', legacyFile: 'Flight List/Flight_list.html', description: 'Clear the outbox.', hidden: true },
  { path: '/flights/list/:id/messages/write', title: 'Write a Message', icon: 'fa-solid fa-envelope-open-text', legacyFile: 'Flight List/Flight_list.html', description: 'Compose or modify a message.', hidden: true },
]

/** Every routable screen (sidebar leaves + hidden sub-pages), excluding the dashboard. */
export const ALL_SCREENS: ScreenDef[] = [
  ...NAV_GROUPS.flatMap((g) => g.items.flatMap((item) => (item.children ? item.children : [item]))),
  ...HIDDEN_SCREENS,
]

// ---------- Top bar: sibling PSS modules ----------

export interface ModuleLink {
  key: 'inventory' | 'pricing' | 'sales' | 'ffp' | 'postflight' | 'reports' | 'administration'
  label: string
  icon: string
  url?: string
}

const env = import.meta.env

/** A module URL configured as localhost points at the machine serving this page, so the links also work
 *  from other devices on the network (Wi-Fi mode). Elsewhere (or for another host) it is used as is. */
function onThisHost(url?: string): string | undefined {
  if (!url || typeof window === 'undefined') return url || undefined
  return url.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/, `$1${window.location.hostname}`)
}

export const MODULE_LINKS: ModuleLink[] = [
  { key: 'inventory', label: 'Inventory', icon: 'fa-solid fa-boxes-stacked' },
  { key: 'pricing', label: 'Pricing', icon: 'fa-solid fa-dollar-sign', url: onThisHost(env.VITE_MODULE_URL_PRICING) },
  { key: 'sales', label: 'Sales', icon: 'fa-solid fa-shopping-cart', url: onThisHost(env.VITE_MODULE_URL_SALES) },
  // FFP (Skystar loyalty admin, pss_ffp, started by run_all.py on 5176) unless another URL is configured
  { key: 'ffp', label: 'FFP', icon: 'fa-solid fa-id-card', url: onThisHost(env.VITE_MODULE_URL_FFP ?? 'http://localhost:5176') },
  { key: 'postflight', label: 'Post Flight Management', icon: 'fa-solid fa-plane-arrival', url: onThisHost(env.VITE_MODULE_URL_POSTFLIGHT) },
  { key: 'reports', label: 'Reports', icon: 'fa-solid fa-chart-pie', url: onThisHost(env.VITE_MODULE_URL_REPORTS) },
  { key: 'administration', label: 'Administration', icon: 'fa-solid fa-cogs', url: onThisHost(env.VITE_MODULE_URL_ADMIN) },
]
