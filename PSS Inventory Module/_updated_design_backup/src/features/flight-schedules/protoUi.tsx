import { useEffect, type ReactNode } from 'react'
import type { Weekday } from '@/api/types'

/** Small pieces shared by the Flight Schedules / Timetable / Connecting Flights / Availability screens, which render the
 *  prototype's markup (classes live in each feature's *-proto.css, scoped under the screen's root class). */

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

/** The prototype's modal: a dimmed overlay with a card; closes on a click outside and on Escape. */
export function ProtoModal({ open, onClose, id, contentClass, bare, children }: { open: boolean; onClose: () => void; id?: string; contentClass?: string; /** Screens whose CSS has no .modal-overlay (Bootstrap modals in the prototype): overlay and card are styled inline. */ bare?: boolean; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  if (bare)
    return (
      <div id={id} style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className={contentClass} style={{ background: '#fff', borderRadius: 16, width: 'min(94%, 880px)', maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 28px 64px rgba(0,0,0,0.22)' }}>{children}</div>
      </div>
    )
  return (
    <div className="modal-overlay" id={id} style={{ display: 'flex' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal-content${contentClass ? ` ${contentClass}` : ''}`}>{children}</div>
    </div>
  )
}

/** First / previous / page numbers / next / last / "Go to" bar of the prototype's tables. */
export function ProtoPager({ page, pageSize, total, onPage, info }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; info?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const start = total ? (page - 1) * pageSize + 1 : 0
  const end = Math.min(page * pageSize, total)
  return (
    <div className="table-footer">
      <div className="entries-info page-info-left" id="pageInfo">{info ?? (total ? `Showing ${start} to ${end} of ${total} entries` : 'No results found')}</div>
      <div className="pagination-controls">
        <button className="pagination-btn" disabled={page <= 1} onClick={() => onPage(1)}><i className="fas fa-angle-double-left" /></button>
        <button className="pagination-btn" disabled={page <= 1} onClick={() => onPage(page - 1)}><i className="fas fa-angle-left" /></button>
        <div className="pagination-numbers" id="pageNumbers">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <span key={n} className={`page-number${n === page ? ' active' : ''}`} onClick={() => onPage(n)}>{n}</span>
          ))}
        </div>
        <button className="pagination-btn" disabled={page >= pages} onClick={() => onPage(page + 1)}><i className="fas fa-angle-right" /></button>
        <button className="pagination-btn" disabled={page >= pages} onClick={() => onPage(pages)}><i className="fas fa-angle-double-right" /></button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span>Go to:</span>
          <input
            type="number" min={1} max={pages} className="page-input" id="pageInput" value={page} disabled={pages <= 1}
            onChange={(e) => {
              let p = parseInt(e.target.value, 10)
              if (Number.isNaN(p) || p < 1) p = 1
              else if (p > pages) p = pages
              onPage(p)
            }}
          />
        </div>
      </div>
    </div>
  )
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
