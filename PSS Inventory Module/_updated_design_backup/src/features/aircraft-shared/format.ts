const pad = (n: number) => String(n).padStart(2, '0')

/** "YYYY-MM-DD HH:mm:ss" in local time, the prototypes' log timestamp format. */
export function formatTimestamp(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** "YYYY-MM-DD" of an ISO timestamp (local time). */
export function formatDate(iso: string): string {
  return formatTimestamp(iso).slice(0, 10)
}

/** Records an export in the backend activity log as a display-only entry (id "-", the label is its title). Best effort: a failed note must not break the download. */
export async function noteExport(entityType: string, label: string, details: string): Promise<void> {
  try {
    const { api } = await import('@/api/client')
    await api.post('/activity-logs', { entityType, entityId: '-', entityLabel: label, action: 'export', details })
  } catch {
    // ignore
  }
}
