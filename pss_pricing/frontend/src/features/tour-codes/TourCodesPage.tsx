/** TourCode.html: search card, gradient table, Usage History modal (bookings from the ledger), notification. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { designHref } from '@/design/shell'
import { errorText, listAll } from '@/features/settings/miscApi'
import { channelText, designStatus, expiry, type TourCodeRow, type TourUsage } from './api'
import './tour-codes.css'

interface Filter {
  code: string
  channel: string
  deactivatedOnly: boolean
  usedOnly: boolean
}
const NONE: Filter = { code: '', channel: '', deactivatedOnly: false, usedOnly: false }
/** "Distribution channel" filter value → engine channel. */
const CHANNEL_OF: Record<string, string> = { GDS: 'GDS', Web: 'WEB', Mobile: 'WEB', Agency: 'AGENCY' }

function statusBadge(t: TourCodeRow) {
  const s = designStatus(t)
  if (s === 'active') return <span className="status_badge status_active">Active</span>
  if (s === 'expired') return <span className="status_badge status_expired">Expired</span>
  return <span className="status_badge status_inactive">Inactive</span>
}

export function TourCodesPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: tours = [] } = useQuery({ queryKey: ['/tour-codes', 'design'], queryFn: () => listAll<TourCodeRow>('/tour-codes') })
  const [draft, setDraft] = useState<Filter>(NONE)
  const [filter, setFilter] = useState<Filter>(NONE)
  const [history, setHistory] = useState<{ tour: TourCodeRow; rows: TourUsage[] | null } | null>(null)
  const [note, setNote] = useState<{ message: string; type: string } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const notify = (message: string, type: string) => {
    setNote({ message, type })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setNote(null), 3000)
  }

  const filtered = useMemo(
    () =>
      tours.filter((t) => {
        if (filter.code && !t.code.toLowerCase().includes(filter.code.toLowerCase())) return false
        if (filter.channel && !(t.channels.length === 0 ? false : t.channels.includes(CHANNEL_OF[filter.channel]))) return false
        if (filter.deactivatedOnly && designStatus(t) === 'active') return false
        if (filter.usedOnly && !(t.usageCount > 0)) return false
        return true
      }),
    [tours, filter],
  )

  const deleteTourCode = async (t: TourCodeRow) => {
    if (!confirm('Are you sure you want to delete this tour code?')) return
    try {
      await api.delete(`/tour-codes/${t.id}`)
    } catch (e) {
      return notify(errorText(e), 'error')
    }
    await qc.invalidateQueries({ queryKey: ['/tour-codes'] })
    notify('Tour code deleted successfully!', 'success')
  }
  const showHistory = async (t: TourCodeRow) => {
    setHistory({ tour: t, rows: null })
    try {
      const rows = await api.get<TourUsage[]>(`/tour-codes/${t.id}/usage`)
      setHistory({ tour: t, rows })
    } catch (e) {
      setHistory(null)
      notify(errorText(e), 'error')
    }
  }

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Tour Code Management</h1>
      </div>

      {/* Search Card */}
      <div className="search_card">
        <div className="search_grid">
          <div className="form_field">
            <label className="form_label">Tour code</label>
            <input type="text" className="form_input" id="searchTourCode" placeholder="Enter tour code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
          </div>
          <div className="form_field">
            <label className="form_label">Distribution channel</label>
            <select className="form_select" id="searchChannel" value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value })}>
              <option value="">All Channels</option>
              <option value="GDS">GDS</option>
              <option value="Web">Web</option>
              <option value="Mobile">Mobile</option>
              <option value="Agency">Agency</option>
            </select>
          </div>
          <div className="form_field">
            <label className="checkbox_label"><input type="checkbox" id="searchDeactivated" checked={draft.deactivatedOnly} onChange={(e) => setDraft({ ...draft, deactivatedOnly: e.target.checked })} /> Deactivated / Expired</label>
            <label className="checkbox_label"><input type="checkbox" id="searchUsed" checked={draft.usedOnly} onChange={(e) => setDraft({ ...draft, usedOnly: e.target.checked })} /> Used</label>
          </div>
          <div className="search_actions">
            <button className="btn_search" id="searchBtn" onClick={() => setFilter(draft)}><span className="mdi mdi-magnify"></span> Search</button>
            <button className="btn_reset" id="resetBtn" onClick={() => (setDraft(NONE), setFilter(NONE))}><span className="mdi mdi-refresh"></span> Reset</button>
            <button className="btn_new" id="newTourCodeBtn" onClick={() => navigate(designHref('TourCodeCreate'))}><span className="mdi mdi-plus-circle"></span> New</button>
          </div>
        </div>
      </div>

      {/* Tour Codes Table with Gradient Header */}
      <div className="table_card">
        <table className="tour_table" id="tourTable">
          <thead className="table_gradient_header">
            <tr>
              <th>Tour code</th>
              <th>Discount (%)</th>
              <th>Status</th>
              <th>Distribution channel</th>
              <th>Expiry on (GMT)</th>
              <th>History</th>
              <th style={{ width: 80 }}>Actions</th>
            </tr>
          </thead>
          <tbody id="tableBody">
            {filtered.length === 0 ? (
              <tr className="empty_row"><td colSpan={7}>No tour codes found. Click "New" to create one.</td></tr>
            ) : (
              filtered.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.code}</strong></td>
                  <td>{t.discountMode === 'PERCENTAGE' ? `${t.discountValue}%` : `${t.discountValue} ${t.discountCurrency ?? ''}`.trim()}</td>
                  <td>{statusBadge(t)}</td>
                  <td>{channelText(t)}</td>
                  <td>{expiry(t).toUTCString()}</td>
                  <td><a className="history_link" onClick={() => void showHistory(t)}>View History</a></td>
                  <td>
                    <span className="mdi mdi-pencil action_icon" title="Edit" onClick={() => navigate(designHref('TourCodeCreate', { edit: 'true', id: t.id }))}></span>{' '}
                    <span className="mdi mdi-delete action_icon delete" title="Delete" onClick={() => void deleteTourCode(t)}></span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* History Modal */}
      <div className={`modal_overlay${history ? ' active' : ''}`} id="historyModal" onClick={(e) => e.target === e.currentTarget && setHistory(null)}>
        <div className="modal_content" style={{ maxWidth: 500 }}>
          <div className="modal_header">
            <div className="modal_title"><span className="mdi mdi-history"></span> Usage History</div>
            <button className="modal_close" id="closeHistoryModal" onClick={() => setHistory(null)}><span className="mdi mdi-close"></span></button>
          </div>
          <div className="modal_body" id="historyContent">
            {history?.rows && history.rows.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {history.rows.map((h, i) => (
                  <li key={i} style={{ marginBottom: 8, color: '#334155' }}>{`Booked on ${h.transactionAt.slice(0, 10)} by REF: ${h.pnr || h.ticketNumber}`}</li>
                ))}
              </ul>
            ) : history?.rows ? (
              <p style={{ color: '#64748b', textAlign: 'center', padding: 20 }}>No usage history available for this tour code.</p>
            ) : null}
          </div>
          <div className="modal_footer">
            <button className="modal_button secondary" id="closeHistoryFooterBtn" onClick={() => setHistory(null)}>Close</button>
          </div>
        </div>
      </div>

      {/* Notification */}
      <div className={`notification${note ? ` ${note.type}` : ''}`} id="notification" style={{ display: note ? 'flex' : 'none' }}>{note?.message}</div>
    </>
  )
}
