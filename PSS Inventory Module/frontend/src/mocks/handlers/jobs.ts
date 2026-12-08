import { http, HttpResponse } from 'msw'
import type { ApiErrorBody, BackgroundJob, FlightSchedule, JobStatus } from '@/api/types'
import { db, logActivity, MOCK_USER, persist, table } from '../db'
import { applyTemplateToSchedule } from './datedFlights'
import { scheduleTable } from './flightSchedules'
import { offerTemplateTable } from './offerTemplates'
import { apiPath } from './util'

/**
 * Background jobs that apply an offer template to all future flights of a schedule. The results
 * are computed when the job is created; progress is simulated from the job's age so the list
 * shows jobs moving through queued → processing → done like a real queue would.
 */

type StoredJob = Omit<BackgroundJob, 'status' | 'progressPct'> & { durationMs: number }
const jobs = () => table<StoredJob & { id: number }>('background-job', () => [])

export function createApplyJob(schedule: FlightSchedule, by = MOCK_USER, backdated = false): StoredJob | null {
  if (!schedule.offerTemplateId) return null
  const template = offerTemplateTable().rows.find((t) => t.id === schedule.offerTemplateId)
  if (!template) return null
  const results = applyTemplateToSchedule(schedule, template)
  const t = jobs()
  const job: StoredJob & { id: number } = {
    id: t.nextId++,
    type: 'APPLY_OFFER_TEMPLATE',
    scheduleId: schedule.id,
    flightNumber: schedule.flightNumber,
    templateId: template.id,
    templateName: template.name,
    createdAt: backdated ? schedule.updatedAt : new Date().toISOString(),
    createdBy: by,
    total: results.length,
    applied: results.filter((r) => r.outcome === 'applied').length,
    skipped: results.filter((r) => r.outcome === 'skipped').length,
    failed: results.filter((r) => r.outcome === 'failed').length,
    results,
    durationMs: 1200 + results.length * 15,
  }
  t.rows.unshift(job)
  logActivity('flight-schedule', String(schedule.id), `${schedule.flightNumber}`, 'update', `Offer template ${template.id} ${template.name} queued for ${job.total} flights (job #${job.id})`)
  persist()
  return job
}

/** Schedules seeded with a template get a finished job so their flights already carry it. */
export function ensureSeedJobs(all: FlightSchedule[]) {
  if (db.kv['schedule-jobs-seeded']) return
  db.kv['schedule-jobs-seeded'] = { done: true }
  for (const s of all) createApplyJob(s, 'System', true)
}

function view(j: StoredJob & { id: number }): BackgroundJob {
  const age = Date.now() - new Date(j.createdAt).getTime()
  const progress = Math.max(0, Math.min(1, (age - 800) / j.durationMs))
  let status: JobStatus
  if (age < 800) status = 'queued'
  else if (progress < 1) status = 'processing'
  else status = j.applied === j.total ? 'succeeded' : j.applied > 0 ? 'partial' : j.total === 0 ? 'succeeded' : 'failed'
  const { durationMs: _d, results, ...rest } = j
  return { ...rest, status, progressPct: Math.round(progress * 100), results: progress < 1 ? [] : results }
}

export const jobHandlers = [
  http.get(apiPath('/background-jobs'), ({ request }) => {
    scheduleTable() // ensures seeded schedules have run their initial jobs
    const q = new URL(request.url).searchParams
    const items = jobs()
      .rows.map(view)
      .filter((j) => (!q.get('status') || j.status === q.get('status')) && (!q.get('flightNumber') || j.flightNumber.includes(q.get('flightNumber')!.toUpperCase())) && (!q.get('scheduleId') || j.scheduleId === Number(q.get('scheduleId'))))
    const pageSize = Math.min(Math.max(Number(q.get('pageSize')) || 15, 1), 1000)
    const page = Math.max(Number(q.get('page')) || 1, 1)
    return HttpResponse.json({ items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize })
  }),
  http.get(apiPath('/background-jobs/:id'), ({ params }) => {
    scheduleTable()
    const j = jobs().rows.find((x) => x.id === Number(params.id))
    return j ? HttpResponse.json(view(j)) : HttpResponse.json<ApiErrorBody>({ message: 'Job not found' }, { status: 404 })
  }),
]
