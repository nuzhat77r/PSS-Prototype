import { delay, http, passthrough } from 'msw'
import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { apiPath } from './handlers/util'

/**
 * API paths already served by the real backend (VITE_REAL_API_PATHS, comma-separated prefixes such as
 * "/sales,/aircraft-cabins"). Matching calls skip the mocks and go through the dev proxy to the backend.
 */
export const realApiPaths = (import.meta.env.VITE_REAL_API_PATHS ?? '')
  .split(',')
  .map((p) => p.trim().replace(/\/+$/, ''))
  .filter(Boolean)

/** Activity-log entity types written by each collection, so a screen's history comes from wherever the screen's data lives. */
const ENTITY_TYPE_OF: Record<string, string> = {
  '/aircraft-cabins': 'aircraft-cabin',
  '/aircraft-types': 'aircraft-type',
  '/aircraft-configurations': 'aircraft-config',
  '/operating-airports': 'operating-airport',
  '/city-pairs': 'city-pair',
  '/rbds': 'rbd',
  '/dcs-airports': 'dcs-airport',
  '/metro-cities': 'metro-city',
  '/ssr-groups': 'ssr-group',
  '/flight-schedules': 'flight-schedule',
  '/dated-flights': 'dated-flight',
  '/offer-templates': 'offer-template',
  '/seat-maps': 'seat-map',
  '/seat-configurations': 'seat-configuration',
  '/seat-pricing': 'seat-pricing',
  '/ancillaries': 'ancillary',
  '/ancillary-categories': 'ancillary-category',
  '/connecting-flights': 'connecting-flight',
  '/timetable': 'timetable',
}
const realEntityTypes = new Set(realApiPaths.map((p) => ENTITY_TYPE_OF[p]).filter(Boolean))

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const toBackend = realApiPaths.map((p) => http.all(new RegExp(`${escape(apiPath(p))}(/|\\?|$)`), () => passthrough()))

// Logs of backend-served entities come from the backend; the rest fall through to the mocks.
const logsToBackend = http.get(apiPath('/activity-logs'), ({ request }) => {
  const type = new URL(request.url).searchParams.get('entityType')
  if (type && realEntityTypes.has(type)) return passthrough()
})

// Simulate network latency so loading states are exercised during development.
const latency = http.all(apiPath('/*'), async () => {
  await delay(250)
})

export const worker = setupWorker(...toBackend, logsToBackend, latency, ...handlers)
