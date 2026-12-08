import type { ActivityAction, ActivityLogEntry, AircraftCabin, OperatingAirport } from '@/api/types'
import { AIRPORT_SEED } from './seed/airports'

/**
 * Tiny in-browser "database" for the mock API, persisted to localStorage so
 * edits survive a refresh. New collections are merged into previously stored
 * data; bump STORAGE_KEY only when an existing collection's shape changes.
 */
const STORAGE_KEY = 'pss-inventory-mockdb-v1'
export const MOCK_USER = 'Admin User'

interface MockDb {
  cabins: AircraftCabin[]
  airports: OperatingAirport[]
  activityLogs: ActivityLogEntry[]
  nextCabinId: number
  nextLogId: number
  /** Generic collections used by createCrudHandlers, keyed by table name. */
  tables: Record<string, { rows: unknown[]; nextId: number }>
  /** Free-form keyed state (e.g. per-date flight overrides, materialised PNR lists). */
  kv: Record<string, Record<string, unknown>>
}

function seed(): MockDb {
  const cabin = (id: number, name: string, code: string, showBO: 'yes' | 'no', showFO: 'yes' | 'no', showAgency: 'yes' | 'no', status: 'active' | 'inactive', createdAt: string, updatedAt: string, updatedBy: string): AircraftCabin => ({
    id, name, code, showBO, showFO, showAgency, status, createdAt, updatedAt, updatedBy,
  })
  const cabins = [
    cabin(1, 'First Class', 'F', 'yes', 'yes', 'no', 'active', '2024-01-10T09:00:00Z', '2024-03-15T10:30:45Z', 'Admin'),
    cabin(2, 'Business Class', 'J', 'yes', 'no', 'yes', 'active', '2024-01-12T09:00:00Z', '2024-03-14T14:20:30Z', 'Super Admin'),
    cabin(3, 'Economy', 'Y', 'no', 'yes', 'yes', 'active', '2024-01-15T09:00:00Z', '2024-03-13T09:15:22Z', 'Admin'),
    cabin(4, 'Premium Economy', 'W', 'yes', 'yes', 'no', 'inactive', '2024-02-01T09:00:00Z', '2024-03-10T13:25:40Z', 'Admin'),
  ]
  const activityLogs = cabins.map((c, i): ActivityLogEntry => ({
    id: i + 1,
    entityType: 'aircraft-cabin',
    entityId: String(c.id),
    entityLabel: `${c.name} (${c.code})`,
    action: 'create',
    details: `Created cabin ${c.name} with code ${c.code}`,
    user: c.updatedBy,
    timestamp: c.createdAt,
  })).reverse()
  const airports = AIRPORT_SEED.map((a): OperatingAirport => ({ ...a, updatedAt: null, updatedBy: null }))
  return { cabins, airports, activityLogs, nextCabinId: cabins.length + 1, nextLogId: activityLogs.length + 1, tables: {}, kv: {} }
}

function load(): MockDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const fresh = seed()
      const stored = { ...fresh, ...(JSON.parse(raw) as Partial<MockDb>) } as MockDb
      // Master data added to the seed after the user's data was saved gets merged in.
      const known = new Set(stored.airports.map((a) => a.iataCode))
      stored.airports.push(...fresh.airports.filter((a) => !known.has(a.iataCode)))
      return stored
    }
  } catch {
    // Corrupt or unavailable storage: fall back to seed data.
  }
  return seed()
}

export const db: MockDb = load()

export function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Storage full or blocked; the mock keeps working in memory.
  }
}

export function resetMockDb() {
  Object.assign(db, seed())
  persist()
}

export function logActivity(entityType: string, entityId: string, entityLabel: string, action: ActivityAction, details: string) {
  db.activityLogs.unshift({
    id: db.nextLogId++,
    entityType,
    entityId,
    entityLabel,
    action,
    details,
    user: MOCK_USER,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Returns a generic table, seeding it on first use. Seed rows get ids 1..n in order.
 * Tables are stored inside the same persisted db, so edits survive a refresh.
 */
export function table<T extends { id: number }>(name: string, seedRows: () => Omit<T, 'id'>[]): { rows: T[]; nextId: number } {
  if (!db.tables[name]) {
    const rows = seedRows().map((r, i) => ({ ...r, id: i + 1 }))
    db.tables[name] = { rows, nextId: rows.length + 1 }
    persist()
  }
  return db.tables[name] as { rows: T[]; nextId: number }
}

/** A keyed bucket in the persisted db, created on first use. */
export function bucket<T>(name: string): Record<string, T> {
  if (!db.kv[name]) db.kv[name] = {}
  return db.kv[name] as Record<string, T>
}
