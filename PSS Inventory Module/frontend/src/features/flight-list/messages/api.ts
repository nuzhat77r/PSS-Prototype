import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'

/** Message exchange of a dated flight (Flight List > Message exchange). Timestamps are converted to epoch ms. */

const flightUrl = (flightId: string) => '/dated-flights/' + encodeURIComponent(flightId) + '/messages'
const ms = (s: string | null | undefined) => (s ? Date.parse(s) : null)

export type QueueKind = 'ssm' | 'avs'
export type QueueStatus = 'Sent' | 'Not Sent' | 'Invalid Address' | 'Invalid Message'

export interface QueueMsg {
  id: number
  type: string
  action: string
  scope: string
  hdr: string
  orig: string
  lines: string[]
  al: string
  num: string
  flight: string
  pS: number
  pE: number
  partner: string
  partnerName: string
  transport: string
  status: QueueStatus
  error: string
  prio: string
  createdBy: string
  createdAt: number
  sentAt: number | null
  modBy: string
  modAt: number
  assoc: number
  text: string
}

interface QueueDto {
  id: number; type: string; action: string; scope: string; hdr: string; orig: string; lines: string[]; airline: string; number: string; flight: string
  periodStart: string; periodEnd: string; partner: string; partnerName: string; transport: string; status: QueueStatus; error: string; priority: string
  createdBy: string; createdAt: string; sentAt: string | null; modifiedBy: string; modifiedAt: string; gdsMessageId: number
}

export const queueMsg = (d: QueueDto): QueueMsg => ({
  id: d.id, type: d.type, action: d.action, scope: d.scope, hdr: d.hdr, orig: d.orig, lines: d.lines, al: d.airline, num: d.number, flight: d.flight, pS: ms(d.periodStart)!, pE: ms(d.periodEnd)!,
  partner: d.partner, partnerName: d.partnerName, transport: d.transport, status: d.status, error: d.error, prio: d.priority, createdBy: d.createdBy, createdAt: ms(d.createdAt)!, sentAt: ms(d.sentAt),
  modBy: d.modifiedBy, modAt: ms(d.modifiedAt)!, assoc: d.gdsMessageId, text: [d.hdr, d.orig, d.type, ...d.lines].join('\n'),
})

export interface ImportMsg {
  id: number
  type: string
  partner: string
  partnerName: string
  al: string
  num: string
  flight: string
  fday: number
  hdr: string
  text: string
  status: 'Imported' | 'Pending' | 'Invalid Address' | 'Invalid Message'
  error: string
  prio: string
  createdBy: string
  createdAt: number
  recvAt: number
  modBy: string
  modAt: number
}

interface ImportDto {
  id: number; type: string; partner: string; partnerName: string; airline: string; number: string; flight: string; flightDay: string; hdr: string; text: string
  status: ImportMsg['status']; error: string; priority: string; createdBy: string; createdAt: string; receivedAt: string; modifiedBy: string; modifiedAt: string
}

export interface OutboxMsg {
  id: number
  type: string
  hdr: string
  content: string
  al: string
  num: string
  flight: string
  fday: number
  partner: string
  partnerName: string
  status: QueueStatus
  error: string
  prio: string
  createdBy: string
  createdAt: number
  sendAt: number | null
  modBy: string
  modAt: number
  assoc: number
}

interface OutboxDto {
  id: number; type: string; hdr: string; content: string; airline: string; number: string; flight: string; flightDay: string; partner: string; partnerName: string
  status: QueueStatus; error: string; priority: string; createdBy: string; createdAt: string; sendAt: string | null; modifiedBy: string; modifiedAt: string; gdsMessageId: number
}

const outboxMsg = (d: OutboxDto): OutboxMsg => ({
  id: d.id, type: d.type, hdr: d.hdr, content: d.content, al: d.airline, num: d.number, flight: d.flight, fday: ms(d.flightDay)!, partner: d.partner, partnerName: d.partnerName, status: d.status,
  error: d.error, prio: d.priority, createdBy: d.createdBy, createdAt: ms(d.createdAt)!, sendAt: ms(d.sendAt), modBy: d.modifiedBy, modAt: ms(d.modifiedAt)!, assoc: d.gdsMessageId,
})

export interface OagFile {
  id: number
  name: string
  created: number
  size: number
  from: string
  to: string
  programs: boolean
  classes: boolean
}

interface OagDto { id: number; name: string; createdAt: string; size: number; from: string; to: string; programs: boolean; classes: boolean }
const oagFile = (d: OagDto): OagFile => ({ id: d.id, name: d.name, created: ms(d.createdAt)!, size: d.size, from: d.from, to: d.to, programs: d.programs, classes: d.classes })

export interface OutboxInput {
  type: string
  hdr: string
  content: string
  /** ISO timestamp, or null to send immediately. */
  sendAt: string | null
}

export const messagesApi = {
  queue: (flightId: string, queue: QueueKind) => api.get<QueueDto[]>(flightUrl(flightId) + '/queue', { queue }).then((r) => r.map(queueMsg)),
  resend: (flightId: string, queue: QueueKind, ids: number[]) => api.post<{ resent: number; messages: QueueDto[] }>(flightUrl(flightId) + '/queue/resend', { queue, ids }),
  imports: (flightId: string, kind: 'avs' | 'ssim') =>
    api.get<ImportDto[]>(flightUrl(flightId) + '/imports', { kind }).then((r): ImportMsg[] =>
      r.map((d) => ({ id: d.id, type: d.type, partner: d.partner, partnerName: d.partnerName, al: d.airline, num: d.number, flight: d.flight, fday: ms(d.flightDay)!, hdr: d.hdr, text: d.text, status: d.status, error: d.error, prio: d.priority, createdBy: d.createdBy, createdAt: ms(d.createdAt)!, recvAt: ms(d.receivedAt)!, modBy: d.modifiedBy, modAt: ms(d.modifiedAt)! })),
    ),
  outbox: (flightId: string) => api.get<OutboxDto[]>(flightUrl(flightId) + '/outbox').then((r) => r.map(outboxMsg)),
  addOutbox: (flightId: string, body: OutboxInput) => api.post<OutboxDto>(flightUrl(flightId) + '/outbox', body).then(outboxMsg),
  modifyOutbox: (flightId: string, id: number, body: OutboxInput) => api.put<OutboxDto>(flightUrl(flightId) + '/outbox/' + id, body).then(outboxMsg),
  deleteOutbox: (flightId: string, id: number) => api.delete(flightUrl(flightId) + '/outbox/' + id),
  markSent: (flightId: string, test: boolean) => api.post<{ marked: number; test: boolean }>(flightUrl(flightId) + '/outbox/mark-sent', { test }),
  oagFiles: () => api.get<OagDto[]>('/oag-files').then((r) => r.map(oagFile)),
  createOag: (body: { from: string; to: string; programs: boolean; classes: boolean; size: number }) => api.post<OagDto>('/oag-files', body).then(oagFile),
  deleteOag: (ids: number[]) => api.post<{ deleted: number }>('/oag-files/delete', { ids }),
}

const KEY = 'flight-messages'

export const useQueue = (flightId: string, queue: QueueKind) => useQuery({ queryKey: [KEY, 'queue', flightId, queue], queryFn: () => messagesApi.queue(flightId, queue) })
export const useImports = (flightId: string, kind: 'avs' | 'ssim') => useQuery({ queryKey: [KEY, 'imports', flightId, kind], queryFn: () => messagesApi.imports(flightId, kind) })
export const useOutbox = (flightId: string) => useQuery({ queryKey: [KEY, 'outbox', flightId], queryFn: () => messagesApi.outbox(flightId) })
export const useOagFiles = () => useQuery({ queryKey: [KEY, 'oag'], queryFn: messagesApi.oagFiles })

export function useResend(flightId: string, queue: QueueKind) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (ids: number[]) => messagesApi.resend(flightId, queue, ids), onSuccess: () => qc.invalidateQueries({ queryKey: [KEY, 'queue', flightId, queue] }) })
}

export function useOutboxMutations(flightId: string) {
  const qc = useQueryClient()
  const done = () => qc.invalidateQueries({ queryKey: [KEY, 'outbox', flightId] })
  return {
    add: useMutation({ mutationFn: (b: OutboxInput) => messagesApi.addOutbox(flightId, b), onSuccess: done }),
    modify: useMutation({ mutationFn: ({ id, body }: { id: number; body: OutboxInput }) => messagesApi.modifyOutbox(flightId, id, body), onSuccess: done }),
    remove: useMutation({ mutationFn: (id: number) => messagesApi.deleteOutbox(flightId, id), onSuccess: done }),
    markSent: useMutation({ mutationFn: (test: boolean) => messagesApi.markSent(flightId, test), onSuccess: done }),
  }
}

export function useOagMutations() {
  const qc = useQueryClient()
  const done = () => qc.invalidateQueries({ queryKey: [KEY, 'oag'] })
  return {
    create: useMutation({ mutationFn: messagesApi.createOag, onSuccess: done }),
    remove: useMutation({ mutationFn: messagesApi.deleteOag, onSuccess: done }),
  }
}
