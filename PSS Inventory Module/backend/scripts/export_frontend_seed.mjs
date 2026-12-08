// Copies the frontend's reference seed data (airports, city pairs, aircraft models, RBDs,
// metropolitan cities, SSR codes and groups, flight schedules, seat maps, the ancillary catalogue)
// into backend/app/seed_data/*.json, so both sides start from identical master data.
//
//   node backend/scripts/export_frontend_seed.mjs
//
// Uses the frontend's TypeScript compiler to strip types. Seed files may import frontend modules
// (`@/utils/…` or relative paths), which are loaded the same way; anything else (npm packages) is stubbed.
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const frontend = join(here, '..', '..', 'frontend')
const src = join(frontend, 'src')
const require = createRequire(join(frontend, 'package.json'))
const ts = require('typescript')
const cache = new Map()

function resolveModule(spec, fromDir) {
  const base = spec.startsWith('@/') ? join(src, spec.slice(2)) : spec.startsWith('.') ? resolve(fromDir, spec) : null
  if (!base) return null
  for (const f of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) if (existsSync(f) && !f.endsWith(dirname(f))) return f
  throw new Error(`Cannot resolve ${spec} from ${fromDir}`)
}

function loadModule(file) {
  if (cache.has(file)) return cache.get(file).exports
  const js = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const module = { exports: {} }
  cache.set(file, module)
  const req = (spec) => {
    const f = resolveModule(spec, dirname(file))
    return f ? loadModule(f) : {}
  }
  new Function('module', 'exports', 'require', js)(module, module.exports, req)
  return module.exports
}

function load(file, exportName) {
  const value = loadModule(join(src, 'mocks', 'seed', file))[exportName]
  if (value === null || typeof value !== 'object') throw new Error(`${file}: ${exportName} is missing`)
  return value
}

const out = join(here, '..', 'app', 'seed_data')
mkdirSync(out, { recursive: true })
for (const [file, name, target] of [
  ['airports.ts', 'AIRPORT_SEED', 'airports.json'],
  ['cityPairs.ts', 'CITY_PAIR_SEED', 'city_pairs.json'],
  ['aircraftModels.ts', 'AIRCRAFT_MODELS', 'aircraft_models.json'],
  ['rbds.ts', 'RBD_SEED', 'rbds.json'],
  ['rbds.ts', 'DEFAULT_TIME_LIMITS', 'rbd_time_limits.json'],
  ['metroCities.ts', 'METRO_SEED', 'metro_cities.json'],
  ['ssr.ts', 'SSR_CATALOG', 'ssr_codes.json'],
  ['ssr.ts', 'SSR_GROUP_SEED', 'ssr_groups.json'],
  ['flightSchedules.ts', 'SCHEDULE_SEED', 'flight_schedules.json'],
  ['seatMaps.ts', 'SEAT_MAP_SEED', 'seat_maps.json'],
  ['ancillaries.ts', 'ANCILLARY_CATEGORY_SEED', 'ancillary_categories.json'],
  ['ancillaries.ts', 'ANCILLARY_SEED', 'ancillaries.json'],
]) {
  const rows = load(file, name)
  writeFileSync(join(out, target), JSON.stringify(rows, null, 1) + '\n')
  console.log(`${target}: ${Array.isArray(rows) ? rows.length + ' rows' : Object.keys(rows).length + ' keys'}`)
}
