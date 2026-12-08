// Seat maps for the seeded fleet. The prototype listed 30 maps for a separate aircraft list
// (types such as E195-E2 that exist nowhere else). These are built for the Aircraft Configuration
// tails instead, and each layout matches its tails' configured seats per cabin exactly.
import type { SeatCabin, SeatDeck, SeatFeature, SeatMapInput, SeatState } from '@/api/types'
import { defaultColumns, emptyDeck, seatKey } from '@/utils/seatMap'

const cabin = (id: string, cabinCode: string, rows: number, seatFormat: string): SeatCabin => ({ id, cabinCode, rows, seatFormat, columns: defaultColumns(seatFormat) })

type Seat = [cabinId: string, rowIndex: number, col: string]

function deck(cabins: SeatCabin[], extra: Partial<Omit<SeatDeck, 'cabins' | 'seatStates' | 'seatFeatures'>> & { states?: [SeatState, Seat[]][]; features?: [SeatFeature, Seat[]][] } = {}): SeatDeck {
  const { states = [], features = [], ...rest } = extra
  const d: SeatDeck = { ...emptyDeck(), cabins, ...rest }
  for (const [s, seats] of states) for (const [c, r, col] of seats) d.seatStates[seatKey(c, r, col)] = s
  for (const [f, seats] of features) for (const [c, r, col] of seats) (d.seatFeatures[seatKey(c, r, col)] ??= []).push(f)
  return d
}

/** Every seat of the given rows of a cabin. */
const rowsOf = (c: SeatCabin, from: number, to: number) => {
  const out: string[] = []
  for (let r = from; r <= to; r++) for (const col of c.columns) out.push(seatKey(c.id, r, col))
  return out
}

const b738J = cabin('c1', 'J', 3, '2-2')
const b738Y = cabin('c2', 'Y', 25, '3-3')
const max8J = cabin('c1', 'J', 2, '2-2')
const max8Y = cabin('c2', 'Y', 32, '3-3')
const atr = cabin('c1', 'Y', 18, '2-2')
const q400 = cabin('c1', 'Y', 20, '2-2')
const a310J = cabin('c1', 'J', 5, '2-2')
const a310Y = cabin('c2', 'Y', 28, '2-4-2')
const y189 = cabin('c1', 'Y', 32, '3-3')

export const SEAT_MAP_SEED: SeatMapInput[] = [
  {
    name: 'Boeing 737-800 – J12 Y150',
    aircraftCode: '738',
    hasRow13: true,
    registrations: ['S2-AGF', 'S2-AGT'],
    decks: [
      deck([b738J, b738Y], {
        exitRows: [{ cabinId: 'c2', rowIndex: 11 }, { cabinId: 'c2', rowIndex: 12 }],
        wing: { from: { cabinId: 'c2', rowIndex: 8 }, to: { cabinId: 'c2', rowIndex: 16 } },
        facilities: [
          { id: 'f1', afterCabin: -1, kind: 'DOOR', side: 'LEFT' },
          { id: 'f2', afterCabin: -1, kind: 'GALLEY', side: 'RIGHT' },
          { id: 'f3', afterCabin: 0, kind: 'LAV', side: 'LEFT' },
          { id: 'f4', afterCabin: 1, kind: 'LAV', side: 'LEFT' },
          { id: 'f5', afterCabin: 1, kind: 'GALLEY', side: 'CENTER' },
          { id: 'f6', afterCabin: 1, kind: 'DOOR', side: 'RIGHT' },
        ],
        // Crew rest at the back.
        states: [['blocked', [['c2', 24, 'C'], ['c2', 24, 'D']]]],
        features: [
          ['BASSINET', [['c2', 0, 'D']]],
          ['WHEELCHAIR', [['c2', 1, 'C']]],
          ['VIP', [['c1', 0, 'A'], ['c1', 0, 'D']]],
        ],
        zones: [
          { id: 'z1', name: 'Business', color: '#2a78d6', seats: rowsOf(b738J, 0, 2) },
          { id: 'z2', name: 'Extra legroom', color: '#1baf7a', seats: [...rowsOf(b738Y, 0, 0), ...rowsOf(b738Y, 11, 12)] },
          { id: 'z3', name: 'Front economy', color: '#eda100', seats: rowsOf(b738Y, 1, 6) },
        ],
      }),
    ],
  },
  {
    name: 'Boeing 737 MAX 8 – J8 Y192',
    aircraftCode: '7M8',
    // Rows run 1–12, 14–35.
    hasRow13: false,
    registrations: ['S2-AGG'],
    decks: [
      deck([max8J, max8Y], {
        exitRows: [{ cabinId: 'c2', rowIndex: 11 }, { cabinId: 'c2', rowIndex: 12 }],
        wing: { from: { cabinId: 'c2', rowIndex: 8 }, to: { cabinId: 'c2', rowIndex: 16 } },
        facilities: [
          { id: 'f1', afterCabin: -1, kind: 'DOOR', side: 'LEFT' },
          { id: 'f2', afterCabin: -1, kind: 'LAV', side: 'RIGHT' },
          { id: 'f3', afterCabin: 1, kind: 'GALLEY', side: 'CENTER' },
          { id: 'f4', afterCabin: 1, kind: 'LAV', side: 'LEFT' },
          { id: 'f5', afterCabin: 1, kind: 'DOOR', side: 'RIGHT' },
        ],
        zones: [
          { id: 'z1', name: 'Business', color: '#2a78d6', seats: rowsOf(max8J, 0, 1) },
          { id: 'z2', name: 'Extra legroom', color: '#1baf7a', seats: [...rowsOf(max8Y, 0, 0), ...rowsOf(max8Y, 11, 12)] },
        ],
      }),
    ],
  },
  {
    name: 'ATR 72-600 – Y70',
    aircraftCode: 'ATT',
    hasRow13: true,
    registrations: ['S2-AGE'],
    decks: [
      deck([atr], {
        exitRows: [{ cabinId: 'c1', rowIndex: 0 }],
        wing: { from: { cabinId: 'c1', rowIndex: 4 }, to: { cabinId: 'c1', rowIndex: 10 } },
        facilities: [
          { id: 'f1', afterCabin: -1, kind: 'CLOSET', side: 'RIGHT' },
          { id: 'f2', afterCabin: 0, kind: 'DOOR', side: 'LEFT' },
          { id: 'f3', afterCabin: 0, kind: 'LAV', side: 'RIGHT' },
        ],
        // The last row has two seats only.
        states: [['removed', [['c1', 17, 'C'], ['c1', 17, 'D']]]],
        zones: [{ id: 'z1', name: 'Front', color: '#2a78d6', seats: rowsOf(atr, 0, 3) }],
      }),
    ],
  },
  {
    name: 'Dash 8-Q400 – Y78',
    aircraftCode: 'DH4',
    hasRow13: true,
    registrations: ['S2-AGH', 'S2-AGR'],
    decks: [
      deck([q400], {
        exitRows: [{ cabinId: 'c1', rowIndex: 0 }, { cabinId: 'c1', rowIndex: 19 }],
        wing: { from: { cabinId: 'c1', rowIndex: 3 }, to: { cabinId: 'c1', rowIndex: 9 } },
        facilities: [
          { id: 'f1', afterCabin: -1, kind: 'LAV', side: 'LEFT' },
          { id: 'f2', afterCabin: 0, kind: 'DOOR', side: 'LEFT' },
          { id: 'f3', afterCabin: 0, kind: 'GALLEY', side: 'RIGHT' },
        ],
        // Row 1 A–B sit opposite the forward door.
        states: [['removed', [['c1', 0, 'A'], ['c1', 0, 'B']]]],
        features: [['WHEELCHAIR', [['c1', 1, 'B']]]],
      }),
    ],
  },
  {
    name: 'Airbus A310 – J20 Y220',
    aircraftCode: '312',
    hasRow13: true,
    registrations: ['S2-AGJ'],
    decks: [
      deck([a310J, a310Y], {
        exitRows: [{ cabinId: 'c2', rowIndex: 0 }, { cabinId: 'c2', rowIndex: 13 }],
        wing: { from: { cabinId: 'c2', rowIndex: 6 }, to: { cabinId: 'c2', rowIndex: 16 } },
        facilities: [
          { id: 'f1', afterCabin: -1, kind: 'GALLEY', side: 'CENTER' },
          { id: 'f2', afterCabin: -1, kind: 'DOOR', side: 'LEFT' },
          { id: 'f3', afterCabin: 0, kind: 'LAV', side: 'LEFT' },
          { id: 'f4', afterCabin: 0, kind: 'LAV', side: 'RIGHT' },
          { id: 'f5', afterCabin: 1, kind: 'GALLEY', side: 'CENTER' },
          { id: 'f6', afterCabin: 1, kind: 'LAV', side: 'LEFT' },
          { id: 'f7', afterCabin: 1, kind: 'LAV', side: 'RIGHT' },
        ],
        // Last row: the middle block is a lavatory.
        states: [['lav', [['c2', 27, 'C'], ['c2', 27, 'D'], ['c2', 27, 'E'], ['c2', 27, 'F']]]],
        features: [
          ['BASSINET', [['c2', 0, 'D'], ['c2', 0, 'E']]],
          ['WHEELCHAIR', [['c2', 1, 'C'], ['c2', 1, 'F']]],
        ],
        zones: [
          { id: 'z1', name: 'Business', color: '#2a78d6', seats: rowsOf(a310J, 0, 4) },
          { id: 'z2', name: 'Extra legroom', color: '#1baf7a', seats: [...rowsOf(a310Y, 0, 0), ...rowsOf(a310Y, 13, 13)] },
        ],
      }),
    ],
  },
  {
    // Not assigned: no 737-800 tail is configured all-economy.
    name: 'Boeing 737-800 – Y189 (all economy)',
    aircraftCode: '738',
    hasRow13: true,
    registrations: [],
    decks: [
      deck([y189], {
        exitRows: [{ cabinId: 'c1', rowIndex: 14 }, { cabinId: 'c1', rowIndex: 15 }],
        wing: { from: { cabinId: 'c1', rowIndex: 11 }, to: { cabinId: 'c1', rowIndex: 19 } },
        facilities: [
          { id: 'f1', afterCabin: -1, kind: 'DOOR', side: 'LEFT' },
          { id: 'f2', afterCabin: 0, kind: 'LAV', side: 'LEFT' },
          { id: 'f3', afterCabin: 0, kind: 'DOOR', side: 'RIGHT' },
        ],
        states: [['removed', [['c1', 31, 'A'], ['c1', 31, 'B'], ['c1', 31, 'C']]]],
      }),
    ],
  },
]
