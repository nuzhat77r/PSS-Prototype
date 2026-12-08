import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'

const base = (id: string) => '/dated-flights/' + encodeURIComponent(id)

// ---------- passenger manifest ----------

export interface ManifestLeg {
  index: number
  origin: string
  destination: string
  flightDate: string
  departureTime: string
  arrivalTime: string
}

export interface ManifestRow {
  passengerId: number
  legIndex: number
  nr: number
  pnr: string
  gdsLocator: string
  title: string
  name: string
  kind: 'Adult' | 'Child' | 'Infant'
  code: string
  gender: 'M' | 'F'
  dob: string
  passport: string
  weight: number
  cabin: string
  rbd: string
  fareClass: string
  webClass: string
  ticket: string
  seat: string
  baggage: string
  origin: string
  destination: string
  status: string
  flag: string
  ptag: string
  issuingAgency: string
  direction: string
  connection: string
  invalidConnection: boolean
  ssr: string
  contact: string
  cancelled: boolean
}

export interface Manifest {
  flightId: string
  flightNumber: string
  date: string
  aircraftRegistration: string
  legs: ManifestLeg[]
  airports: Record<string, string>
  rows: ManifestRow[]
  inboundTransfer: number
  outboundTransfer: number
}

export const manifestKey = (id: string) => ['flight-passengers', 'manifest', id]
export const useManifest = (id: string | undefined) => useQuery({ queryKey: manifestKey(id ?? ''), queryFn: () => api.get<Manifest>(base(id!) + '/passengers'), enabled: !!id, staleTime: 0 })

// ---------- PNRGov ----------

export interface PnrgovItem {
  id: string
  legIndex: number
  type: string
  countryCode: string
  country: string
  origin: string
  destination: string
  departsLocal: string
  sentCount: number
  lastStatus: string | null
}

export interface PnrgovMessage {
  id: number
  itemId: string
  type: string
  countryCode: string
  country: string
  origin: string
  destination: string
  departsLocal: string
  status: 'Sent' | 'Not sent'
  error: string | null
  segmentCount: number
  recordCount: number
  passengerCount: number
  createdAt: string
  createdBy: string
}

export interface PnrgovMessageFull extends PnrgovMessage {
  flightNumber: string
  flightDate: string
  legIndex: number
  raw: string
}

export interface PnrgovInfo {
  flightId: string
  flightNumber: string
  date: string
  aircraftType: string
  aircraftCode: string
  capacity: number
  booked: number
  legs: ManifestLeg[]
  items: PnrgovItem[]
  log: PnrgovMessage[]
}

export const usePnrgov = (id: string | undefined) => useQuery({ queryKey: ['flight-passengers', 'pnrgov', id], queryFn: () => api.get<PnrgovInfo>(base(id!) + '/pnrgov'), enabled: !!id, staleTime: 0 })

export function useSendPnrgov(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (itemId: string) => api.post<PnrgovMessageFull>(base(id) + '/pnrgov/send', { itemId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['flight-passengers', 'pnrgov', id] }),
  })
}

export const usePnrgovMessage = (id: string, messageId: number | null) =>
  useQuery({ queryKey: ['flight-passengers', 'pnrgov-message', id, messageId], queryFn: () => api.get<PnrgovMessageFull>(base(id) + '/pnrgov/messages/' + messageId), enabled: messageId != null })

// ---------- seat map ----------

export interface ReleaseRule {
  id: string
  active: boolean
  reason: string
  zones: string
  rows: string
  letters: string
  lfOn: boolean
  lf: string
  timeOn: boolean
  tmode: string
  hours: string
}

export interface SeatRules {
  minor: boolean
  assist: boolean
  chars: string[]
}

export interface SeatState {
  legIndex: number
  /** False until the first save: the screen then shows (and persists) its starting allocation. */
  saved: boolean
  assign: Record<string, string | null>
  blocked: string[]
  reasons: Record<string, string>
  auto: ReleaseRule[]
  rules: SeatRules
  updatedAt: string | null
  updatedBy: string | null
}

export type SeatStateInput = Pick<SeatState, 'assign' | 'blocked' | 'reasons' | 'auto' | 'rules'> & { changes?: number }

export const seatKey = (id: string, leg: number) => ['flight-passengers', 'seat-map', id, leg]
export const useSeatState = (id: string | undefined, leg: number) => useQuery({ queryKey: seatKey(id ?? '', leg), queryFn: () => api.get<SeatState>(base(id!) + '/seat-map', { leg }), enabled: !!id, staleTime: 0 })

export const saveSeatState = (id: string, leg: number, body: SeatStateInput) => api.put<SeatState>(base(id) + '/seat-map?leg=' + leg, body)
