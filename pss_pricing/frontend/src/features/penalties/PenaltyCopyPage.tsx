import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import type { Paginated } from '@/api/crud'
import { errorText, useFareClasses, type JobApi } from './penaltyApi'
import './penaltyCopy.css'

interface FareBase {
  code: string
  desc: string
}
type Message = { kind: 'error' | 'success'; icon: string; text: string } | null

const STATUS_LABEL: Record<string, string> = { SUCCEEDED: 'Succeeded', FAILED: 'Failed', PENDING: 'Pending', PROCESSING: 'Processing' }

/** YYYY-MM-DD HH:MM:SS in GMT, as the prototype's formatDate(). */
const gmt = (iso: string | null) => (iso ? new Date(iso).toISOString().replace('T', ' ').substring(0, 19) : '')
function duration(j: JobApi): string {
  if (!j.startedAt || !j.finishedAt) return '-'
  const s = Math.max(0, Math.round((new Date(j.finishedAt).getTime() - new Date(j.startedAt).getTime()) / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
const param = (j: JobApi, camel: string, snake: string) => (j.params?.[camel] ?? j.params?.[snake]) as unknown

/** PenaltyCopy.html: duplicate the penalties of a source fare basis onto destination fare bases (background job) + Background Job List. */
export function PenaltyCopyPage() {
  const qc = useQueryClient()
  const fareClasses = useFareClasses()
  const allFareBases = useMemo<FareBase[]>(
    () => (fareClasses.data ?? []).slice().sort((a, b) => a.code.localeCompare(b.code)).map((f) => ({ code: f.code, desc: f.name })),
    [fareClasses.data],
  )

  const [page, setPage] = useState<'copy' | 'jobs'>('copy')
  const [chosenOrigin, setOriginFareCode] = useState('')
  const [selectedTargets, setSelectedTargets] = useState<string[]>([])
  const [unselectedFilterText, setUnselectedFilterText] = useState('')
  const [selectedFilterText, setSelectedFilterText] = useState('')
  const [removeExisting, setRemoveExisting] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const [busy, setBusy] = useState(false)
  // Job list filters: the inputs, and the values applied by Filter
  const [statusInput, setStatusInput] = useState('')
  const [dateInput, setDateInput] = useState('')
  const [jobFilter, setJobFilter] = useState({ status: '', date: '' })
  const [detail, setDetail] = useState<JobApi | null>(null)


  // The prototype starts on the first fare basis.
  const originFareCode = chosenOrigin || allFareBases[0]?.code || ''

  const jobs = useQuery({
    queryKey: ['/jobs', 'PENALTY_COPY'],
    queryFn: () => api.get<Paginated<JobApi>>('/jobs', { type: 'PENALTY_COPY', pageSize: 200 }).then((p) => p.items),
    refetchInterval: (q) => (q.state.data?.some((j) => j.status === 'PENDING' || j.status === 'PROCESSING') ? 2000 : false),
  })

  const match = (fb: FareBase, t: string) => fb.code.toLowerCase().includes(t.toLowerCase()) || fb.desc.toLowerCase().includes(t.toLowerCase())
  const filteredUnselected = allFareBases.filter((fb) => fb.code !== originFareCode && !selectedTargets.includes(fb.code) && match(fb, unselectedFilterText))
  const filteredSelected = selectedTargets
    .map((code) => allFareBases.find((fb) => fb.code === code))
    .filter((fb): fb is FareBase => !!fb)
    .filter((fb) => match(fb, selectedFilterText))

  const clearSelections = () => {
    setSelectedTargets([])
    setRemoveExisting(false)
    setMessage(null)
  }

  const proceedCopy = async () => {
    setMessage(null)
    if (!originFareCode) return setMessage({ kind: 'error', icon: 'mdi-alert', text: 'Please select source fare basis.' })
    if (selectedTargets.length === 0) return setMessage({ kind: 'error', icon: 'mdi-alert', text: 'Please select at least one destination fare basis.' })
    if (selectedTargets.includes(originFareCode)) return setMessage({ kind: 'error', icon: 'mdi-close-circle', text: 'Destination cannot include source fare basis.' })
    setBusy(true)
    try {
      await api.post('/penalties/copy', { sourceFareBases: [originFareCode], targetFareBases: [...selectedTargets], removeExisting })
      qc.invalidateQueries({ queryKey: ['/jobs'] })
      qc.invalidateQueries({ queryKey: ['/penalties'] })
      setMessage({ kind: 'success', icon: 'mdi-check-circle', text: 'Penalty copy job started! Redirecting to background jobs...' })
      setTimeout(() => {
        setPage('jobs')
        jobs.refetch()
      }, 1000)
    } catch (e) {
      setMessage({ kind: 'error', icon: 'mdi-alert', text: errorText(e) })
    } finally {
      setBusy(false)
    }
  }

  const showCopyPage = () => {
    setPage('copy')
    setMessage(null)
  }

  const filteredJobs = (jobs.data ?? []).filter(
    (j) => (!jobFilter.status || STATUS_LABEL[j.status] === jobFilter.status) && (!jobFilter.date || gmt(j.createdAt).startsWith(jobFilter.date)),
  )

  const statusBadge = (j: JobApi) => <span className={`job-status-${(STATUS_LABEL[j.status] ?? j.status).toLowerCase()}`}>{STATUS_LABEL[j.status] ?? j.status}</span>

  return (
    <>
      {/* Copy Penalty Page */}
      <div id="copyPage" className={`page-container${page === 'copy' ? ' active' : ''}`}>
        <div className="page_header">
          <h1 className="page_title">Copy Penalty from Fare Class</h1>
          <button className="btn_save" id="directJobsBtn" onClick={() => (setPage('jobs'), jobs.refetch())}>
            <span className="mdi mdi-format-list-bulleted" /> View Background Jobs
          </button>
        </div>
        <div className="penalty_card">
          <div className="card_header">
            <div className="card_title">
              <span className="mdi mdi-content-copy" /> Penalty Copy Configuration
            </div>
          </div>
          <div className="card_body">
            <div className="form_row">
              <div className="form_group">
                <label className="form_label">Source Fare Basis (Copy penalties from) *</label>
                <select
                  id="originFareSelect"
                  className="form_control"
                  value={originFareCode}
                  onChange={(e) => {
                    const code = e.target.value
                    setOriginFareCode(code)
                    setSelectedTargets((t) => t.filter((c) => c !== code))
                  }}
                >
                  {allFareBases.map((fb) => (
                    <option key={fb.code} value={fb.code}>
                      {fb.code} - {fb.desc}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="dual-list-container">
              <div className="list-box">
                <div className="list-header">
                  <span>📋 Unselected Fare Bases</span>
                  <span className="badge" id="unselectedCount">
                    {filteredUnselected.length}
                  </span>
                  <button className="clear-filter-btn" id="clearUnselectedFilter" onClick={() => setUnselectedFilterText('')}>
                    <span className="mdi mdi-filter-off" /> Clear
                  </button>
                </div>
                <input type="text" id="unselectedFilter" className="filter-input" placeholder="Filter by code or description..." value={unselectedFilterText} onChange={(e) => setUnselectedFilterText(e.target.value)} />
                <div id="unselectedList" className="list-items">
                  {filteredUnselected.map((fb) => (
                    <div key={fb.code} className="fare-item" data-code={fb.code} onClick={() => setSelectedTargets((t) => (t.includes(fb.code) ? t : [...t, fb.code]))}>
                      <span className="mdi mdi-plus-circle-outline" />
                      <span className="fare-code">{fb.code}</span>
                      <span className="fare-desc">{fb.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="list-box">
                <div className="list-header">
                  <span>✅ Selected Fare Bases</span>
                  <span className="badge" id="selectedCount">
                    {filteredSelected.length}
                  </span>
                  <button className="clear-filter-btn" id="clearSelectedFilter" onClick={() => setSelectedFilterText('')}>
                    <span className="mdi mdi-filter-off" /> Clear
                  </button>
                </div>
                <input type="text" id="selectedFilter" className="filter-input" placeholder="Filter..." value={selectedFilterText} onChange={(e) => setSelectedFilterText(e.target.value)} />
                <div id="selectedList" className="list-items">
                  {filteredSelected.map((fb) => (
                    <div key={fb.code} className="fare-item selected" data-code={fb.code}>
                      <span className="mdi mdi-check-circle" />
                      <span className="fare-code">{fb.code}</span>
                      <span className="fare-desc">{fb.desc}</span>
                      <span
                        className="mdi mdi-delete-outline"
                        style={{ marginLeft: 'auto', cursor: 'pointer' }}
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedTargets((t) => t.filter((c) => c !== fb.code))
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="action-check">
              <input type="checkbox" id="removeExistingCheckbox" checked={removeExisting} onChange={(e) => setRemoveExisting(e.target.checked)} />{' '}
              <label htmlFor="removeExistingCheckbox">
                <span className="mdi mdi-delete-alert" /> Remove all existing penalties on destination fare basis before copying
              </label>
            </div>
            <div id="messageContainer">
              {message && (
                <div className={`${message.kind}-message`}>
                  <span className={`mdi ${message.icon}`} /> {message.text}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
              <button className="btn btn_cancel" id="clearBtn" onClick={clearSelections}>
                <span className="mdi mdi-close" /> Clear Selections
              </button>
              <button className="btn btn_save" id="proceedBtn" onClick={proceedCopy} disabled={busy}>
                <span className="mdi mdi-play-circle" /> Proceed
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Background Job List Page */}
      <div id="jobsPage" className={`page-container${page === 'jobs' ? ' active' : ''}`}>
        <div className="page_header">
          <h1 className="page_title">Background Job List</h1>
          <button className="btn_cancel" id="backToCopyBtn" onClick={showCopyPage}>
            <span className="mdi mdi-arrow-left" /> Back to Copy Penalty
          </button>
        </div>
        <div className="penalty_card">
          <div className="card_header">
            <div className="card_title">
              <span className="mdi mdi-format-list-bulleted" /> Penalty Copy Processing Queue
            </div>
          </div>
          <div className="card_body">
            <div className="filter-bar">
              <div>
                <label className="form_label">Status</label>
                <select id="statusFilter" className="form_control" style={{ width: '130px' }} value={statusInput} onChange={(e) => setStatusInput(e.target.value)}>
                  <option value="">All</option>
                  <option value="Succeeded">Succeeded</option>
                </select>
              </div>
              <div>
                <label className="form_label">Creation Date</label>
                <input type="date" id="dateFilter" className="form_control" style={{ width: '150px' }} value={dateInput} onChange={(e) => setDateInput(e.target.value)} />
              </div>
              <button id="filterJobsBtn" className="btn_save" style={{ padding: '6px 16px' }} onClick={() => setJobFilter({ status: statusInput, date: dateInput })}>
                <span className="mdi mdi-filter" /> Filter
              </button>
              <button id="refreshJobsBtn" className="btn_cancel" style={{ padding: '6px 16px' }} onClick={() => (setJobFilter({ status: statusInput, date: dateInput }), jobs.refetch())}>
                <span className="mdi mdi-refresh" /> Refresh
              </button>
            </div>
            <div id="jobTableContainer">
              {!filteredJobs.length ? (
                <div className="empty_state">
                  <span className="mdi mdi-database" />
                  <h3>No Background Jobs Found</h3>
                  <p>No penalty copy jobs have been created yet.</p>
                </div>
              ) : (
                <table className="job-table">
                  <thead>
                    <tr>
                      <th>Job ID</th>
                      <th>Description</th>
                      <th>Status</th>
                      <th>Creation Date (GMT)</th>
                      <th>Duration</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredJobs.map((job) => (
                      <tr key={job.id}>
                        <td>
                          <span className="job-link" data-id={job.id} onClick={() => setDetail(job)}>
                            {job.id}
                          </span>
                        </td>
                        <td>{job.description}</td>
                        <td>{statusBadge(job)}</td>
                        <td>{gmt(job.createdAt)}</td>
                        <td>{duration(job)}</td>
                        <td>
                          <button className="job-link" data-id={job.id} style={{ background: 'none', border: 'none' }} onClick={() => setDetail(job)}>
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Job Detail Modal */}
      <div id="jobDetailModal" className="modal-overlay" style={{ display: detail ? 'flex' : 'none' }} onClick={(e) => e.target === e.currentTarget && setDetail(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">
              <span className="mdi mdi-information-outline" /> Background Job Details
            </div>
            <button className="modal-close" id="closeModalBtn" onClick={() => setDetail(null)}>
              &times;
            </button>
          </div>
          <div className="modal-body" id="jobDetailBody">
            {detail &&
              (
                [
                  ['Job ID', detail.id],
                  ['Description', detail.description],
                  ['Status', statusBadge(detail)],
                  ['Creation Date', gmt(detail.createdAt)],
                  ['Start Processing', gmt(detail.startedAt) || '-'],
                  ['End Processing', gmt(detail.finishedAt) || '-'],
                  ['Duration', duration(detail)],
                  ['Source Fare', ((param(detail, 'sourceFareBases', 'source_fare_bases') as string[]) ?? []).join(', ')],
                  ['Target Fares', ((param(detail, 'targetFareBases', 'target_fare_bases') as string[]) ?? []).join(', ')],
                  ['Remove Existing', param(detail, 'removeExisting', 'remove_existing') ? 'Yes' : 'No'],
                  ...(detail.error ? [['Error', detail.error] as const] : []),
                  ...(detail.log?.length ? [['Log', detail.log.map((l) => l.message).join(' · ')] as const] : []),
                ] as [string, React.ReactNode][]
              ).map(([label, value]) => (
                <div className="detail-row" key={label}>
                  <div className="detail-label">{label}</div>
                  <div className="detail-value">{value}</div>
                </div>
              ))}
          </div>
          <div className="modal-footer">
            <button className="btn_cancel" id="modalBackBtn" onClick={() => setDetail(null)}>
              Close
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
