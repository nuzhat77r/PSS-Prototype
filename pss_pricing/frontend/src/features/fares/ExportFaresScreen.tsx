import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useReference } from '@/api/inventory'
import { dmy, downloadFile, errorText, fareApi, fareBasisLabel, paxLabel, useFareClasses, usePassengerTypes, useSeasons, waitForJob } from './api'

let toastSeq = 0
type Field = 'period' | 'fareBasis' | 'passenger' | 'departure' | 'arrival'
interface Item {
  value: string
  label: string
}
type NotifType = 'success' | 'error' | 'info'

const pad = (n: number) => String(n).padStart(2, '0')
const created = (iso: string) => {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** ExportFares.html ("Fare export engine"): pick parameters, Create generates a .dat file in the background, files are listed for download/delete. */
export function ExportFaresScreen() {
  const qc = useQueryClient()
  const seasons = useSeasons()
  const fcs = useFareClasses()
  const pts = usePassengerTypes()
  const reference = useReference()
  const files = useQuery({ queryKey: ['/fares/exports'], queryFn: fareApi.exports })
  const [open, setOpen] = useState<Field | null>(null)
  const [sel, setSel] = useState<Record<Field, string[]>>({ period: [], fareBasis: [], passenger: [], departure: [], arrival: [] })
  const [busy, setBusy] = useState(false)
  const [notes, setNotes] = useState<{ id: number; message: string; type: NotifType }[]>([])

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest?.('.dropdown-wrapper')) setOpen(null)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const notify = (message: string, type: NotifType) => {
    const id = ++toastSeq
    setNotes((n) => [...n, { id, message, type }])
    setTimeout(() => setNotes((n) => n.filter((x) => x.id !== id)), 3000)
  }

  const airports = useMemo(
    () => (reference.data?.airports ?? []).filter((a) => a.status === 'active').sort((a, b) => a.iataCode.localeCompare(b.iataCode)).map((a) => ({ value: a.iataCode, label: `${a.iataCode} - ${a.city || a.name}` })),
    [reference.data],
  )
  const items: Record<Field, Item[]> = {
    period: [
      ...(seasons.data ?? []).map((s) => ({ value: s.code, label: `${dmy(s.startDate)} - ${dmy(s.endDate)} : ${s.name}` })),
      { value: 'ALL-YEAR', label: 'All year (fares without a season)' },
    ],
    fareBasis: (fcs.data ?? []).map((fc) => ({ value: fc.code, label: fareBasisLabel(fc, '-') })),
    passenger: (pts.data ?? []).filter((p) => p.status === 'ACTIVE').map((p) => ({ value: p.code, label: paxLabel(p) })),
    departure: airports,
    arrival: airports,
  }

  const toggleSelect = (field: Field, value: string) =>
    setSel((s) => ({ ...s, [field]: s[field].includes(value) ? s[field].filter((v) => v !== value) : [...s[field], value] }))

  const createNewExport = async () => {
    if (Object.values(sel).every((v) => v.length === 0)) {
      notify('Please select at least one parameter', 'error')
      return
    }
    setBusy(true)
    try {
      const job = await fareApi.createExport({ seasonCodes: sel.period, fareClassCodes: sel.fareBasis, passengerTypes: sel.passenger, origins: sel.departure, destinations: sel.arrival })
      const done = await waitForJob(job.id)
      await qc.invalidateQueries({ queryKey: ['/fares/exports'] })
      if (done.status === 'FAILED') notify(`Export failed: ${done.error ?? 'unknown error'}`, 'error')
      else if ((done.result as { rows?: number })?.rows === 0) notify('Export created, but no fares match the selected parameters (empty file)', 'info')
      else notify('Export created successfully', 'success')
    } catch (e) {
      notify(errorText(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  const resetParams = () => {
    setSel({ period: [], fareBasis: [], passenger: [], departure: [], arrival: [] })
    notify('Parameters reset', 'info')
  }

  const downloadOne = (id: number, name: string) =>
    downloadFile(`/fares/exports/${id}/download`, {}, name).then((n) => notify(`Downloaded ${n}`, 'success')).catch((e) => notify(errorText(e), 'error'))

  const deleteOne = async (id: number, name: string) => {
    if (!window.confirm('Delete this exported file?')) return
    try {
      await fareApi.deleteExport(id)
      await qc.invalidateQueries({ queryKey: ['/fares/exports'] })
      notify(`File ${name} deleted`, 'info')
    } catch (e) {
      notify(errorText(e), 'error')
    }
  }

  const param = (field: Field, icon: string, label: string) => (
    <div className="param_field">
      <label><span className={`mdi ${icon}`} /> {label}</label>
      <div className="dropdown-wrapper" id={`${field}Wrapper`}>
        <div className="param_placeholder" onClick={() => setOpen(open === field ? null : field)}>
          <span id={`${field}Display`}>{sel[field].length === 0 ? 'Select...' : `${sel[field].length} selected`}</span>
          <span className="mdi mdi-chevron-down placeholder-icon" />
        </div>
        <div className={`param_dropdown${open === field ? ' show' : ''}`} id={`${field}Dropdown`}>
          {items[field].map((it) => (
            <div key={it.value} className={`dropdown-item${sel[field].includes(it.value) ? ' selected' : ''}`} data-value={it.value} onClick={() => toggleSelect(field, it.value)}>
              <span className="mdi mdi-check" /> {it.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  )

  const list = files.data ?? []
  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Fare export engine</h1>
      </div>

      <div className="engine_card">
        <div className="engine_title">
          <span className="mdi mdi-engine-outline" /> Select export parameters (multiple allowed)
        </div>
        <div className="params_grid">
          {param('period', 'mdi-calendar-month', 'Period')}
          {param('fareBasis', 'mdi-tag-text-outline', 'Fare basis')}
          {param('passenger', 'mdi-account-group', 'Passenger type')}
          {param('departure', 'mdi-airplane-takeoff', 'Departure airport')}
          {param('arrival', 'mdi-airplane-landing', 'Arrival airport')}
        </div>
        <div className="action_row">
          <button className="create_btn" id="createExportBtn" onClick={createNewExport} disabled={busy}>
            <span className={`mdi ${busy ? 'mdi-loading mdi-spin' : 'mdi-file-export'}`} /> Create
          </button>
          <button className="clear_btn" id="clearParamsBtn" onClick={resetParams}><span className="mdi mdi-refresh" /> Reset</button>
        </div>
      </div>

      <div className="files_card">
        <div className="files_header">
          <h3><span className="mdi mdi-file-download-outline" /> Previously created files</h3>
          <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>Download or delete</span>
        </div>
        <div className="files_table_container">
          <table className="files_table" id="filesTable">
            <thead><tr><th>Date of Creation</th><th>Size (byte)</th><th>Download</th><th>Action</th></tr></thead>
            <tbody id="filesTableBody">
              {list.map((f) => (
                <tr key={f.id}>
                  <td>{created(f.createdAt)}</td>
                  <td>{f.size.toLocaleString()}</td>
                  <td><button className="download_btn" onClick={() => downloadOne(f.id, f.fileName)}><span className="mdi mdi-download" /> Download</button></td>
                  <td><button className="delete_btn" onClick={() => deleteOne(f.id, f.fileName)}><span className="mdi mdi-delete" /> Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div id="emptyFiles" className="empty_files" style={{ display: files.isSuccess && list.length === 0 ? 'block' : 'none' }}>
            <span className="mdi mdi-file-hidden" /><h3>No exported files</h3><p>Click &quot;Create&quot; to generate a new fare export.</p>
          </div>
        </div>
      </div>

      {notes.map((n, i) => (
        <div
          key={n.id}
          className={`notification ${n.type}`}
          style={{
            top: 80 + i * 52,
            background: n.type === 'success' ? '#dcfce7' : n.type === 'error' ? '#fee2e2' : '#dbeafe',
            border: `1px solid ${n.type === 'success' ? '#86efac' : n.type === 'error' ? '#fca5a5' : '#93c5fd'}`,
            color: n.type === 'success' ? '#22543d' : n.type === 'error' ? '#742a2a' : '#1e3a8a',
          }}
        >
          <span className={`mdi ${n.type === 'success' ? 'mdi-check-circle' : n.type === 'error' ? 'mdi-alert-circle' : 'mdi-information'}`} /> {n.message}
        </div>
      ))}
    </>
  )
}
