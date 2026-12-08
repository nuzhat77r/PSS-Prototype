import { http, HttpResponse } from 'msw'
import { db } from '../db'
import { apiPath } from './util'

export const activityLogHandlers = [
  http.get(apiPath('/activity-logs'), ({ request }) => {
    const q = new URL(request.url).searchParams
    const entityType = q.get('entityType')
    const entityId = q.get('entityId')
    const search = q.get('search')?.toLowerCase() ?? ''
    const logs = db.activityLogs.filter(
      (l) =>
        (!entityType || l.entityType === entityType) &&
        (!entityId || l.entityId === entityId) &&
        (!search || [l.entityLabel, l.details, l.user, l.action].some((v) => v.toLowerCase().includes(search))),
    )
    return HttpResponse.json(logs)
  }),
]
