import type { Weekday } from '@/api/types'

/** Small helpers shared by the Flight Schedules screens (date/time formatting, CSV download, log categories). */

export const DAY2 = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const dayCode = (d: Weekday) => DAY2[d - 1]
export const WEEKDAY_LIST: Weekday[] = [1, 2, 3, 4, 5, 6, 7]

/** 2026-10-28 -> 28-10-2026 */
export const fmtDMY = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split('-').reverse().join('-') : '')
/** 2026-10-28 -> 28/10/2026 */
export const fmtSlash = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '')
export const pad2 = (n: number) => String(n).padStart(2, '0')
export const hhmm = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const q = (v: string | number | null | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const blob = new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(a.href)
}

/** Time-ago free timestamp pieces for the history / activity timelines (LT = GMT+6, Bangladesh, as in the prototype). */
export function clockParts(iso: string) {
  const d = new Date(iso)
  const gmt = new Date(d.getTime() + d.getTimezoneOffset() * 60000)
  const lt = new Date(gmt.getTime() + 6 * 3600000)
  const clock = (x: Date) => `${pad2(x.getHours())}:${pad2(x.getMinutes())}:${pad2(x.getSeconds())}`
  return { dateStr: `${pad2(lt.getDate())}/${pad2(lt.getMonth() + 1)}/${lt.getFullYear()}`, lt: clock(lt), gmt: clock(gmt) }
}

export type LogCategory = 'added' | 'edited' | 'deleted' | 'export'
export const logCategory = (action: string): LogCategory => (action === 'create' ? 'added' : action === 'delete' ? 'deleted' : action === 'export' ? 'export' : 'edited')
export const LOG_ICON: Record<LogCategory, string> = { added: 'fa-plus-circle', edited: 'fa-pen', deleted: 'fa-trash', export: 'fa-download' }
