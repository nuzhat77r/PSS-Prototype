import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { aircraftConfigsApi, cabinsApi, referenceApi } from '@/api/endpoints'
import { useToast } from '@/components/Toast'
import { GoToPager } from '@/features/aircraft-shared/GoToPager'
import { TimelineLogModal, type TimelineVariant } from '@/features/aircraft-shared/TimelineLogModal'
import { SEAT_EDITOR_HTML } from './legacy/editorHtml'
import { mountSeatMappingEngine, type SeatMappingEngine, type SeatMappingItem } from './legacy/seatMappingEngine'
import { SEAT_CONFIG_ENTITY, seatConfigApi, useSeatConfigMutations, useSeatConfigurations, type SeatConfiguration } from './seatConfigApi'
import './seat-mapping.css'
import './seat-mapping-extras.css'

const PAGE_SIZE = 15

const LOG_VARIANT: TimelineVariant = {
  subtitle: 'Track all seat map & configuration changes',
  searchPlaceholder: 'Search logs…',
  categories: [
    { key: 'added', stat: 'Added', tab: 'Added' },
    { key: 'edited', stat: 'Edited', tab: 'Edited' },
    { key: 'deleted', stat: 'Deleted', tab: 'Deleted' },
    { key: 'export', stat: 'Exports', tab: 'Export' },
  ],
  titleFor: (c) => ({ added: 'Seat Map Added', edited: 'Configuration Updated', deleted: 'Seat Map Deleted', export: 'Seat Map Exported' })[c],
  exportFileName: 'ActivityLog',
}

const toInput = (r: SeatConfiguration, patch: Partial<SeatConfiguration> = {}) => {
  const m = { ...r, ...patch }
  return { aircraftType: m.aircraftType, seatMap: m.seatMap, registration: m.registration, row13Available: m.row13Available }
}

/** Seat Mapping: the aircraft list with each aircraft's saved seat configuration, and the configuration editor / read-only viewer. */
export function SeatMappingPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const { data, isFetching, error } = useSeatConfigurations()
  const rows = useMemo(() => data?.items ?? [], [data])
  const { create, update, clear } = useSeatConfigMutations()

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<SeatConfiguration | null>(null)
  const [editType, setEditType] = useState<SeatConfiguration | null>(null)
  const [editMap, setEditMap] = useState<SeatConfiguration | null>(null)
  const [showLogs, setShowLogs] = useState(false)

  // Cabins from Aircraft Cabins (shared master data) feed the editor's "Add Cabin" dialogs.
  const cabinsQ = useQuery({ queryKey: ['aircraft-cabins', 'list', { pageSize: 1000 }], queryFn: () => cabinsApi.list({ pageSize: 1000 }) })
  const cabinOptions = useMemo(() => {
    const active = (cabinsQ.data?.items ?? []).filter((c) => c.status === 'active')
    const list = active.length
      ? [...active].sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || a.name.localeCompare(b.name)).map((c) => `${c.code} - ${c.name}`)
      : ['Y - Economy', 'J - Business Class', 'F - First Class', 'W - Premium Economy']
    return list
  }, [cabinsQ.data])
  const editorHtml = useMemo(() => {
    const opts = (selectFirstEconomy: boolean) =>
      cabinOptions.map((o) => `<option value="${o}"${selectFirstEconomy && o.startsWith('Y - ') ? ' selected' : ''}>${o}</option>`).join('')
    return SEAT_EDITOR_HTML.replace('__CABIN_OPTIONS_ADD__', opts(true)).replace('__CABIN_OPTIONS_EDIT__', opts(false))
  }, [cabinOptions])

  // ----- engine host -----
  const engine = useRef<SeatMappingEngine | null>(null)
  const latest = useRef({ rows, toast, qc })
  latest.current = { rows, toast, qc }
  const ready = cabinsQ.isFetched

  useEffect(() => {
    if (!ready) return
    const e = mountSeatMappingEngine({
      save: async (id, entry, details) => {
        const jump = parseInt(details.jumpSeats, 10)
        try {
          const saved = await seatConfigApi.saveConfig(id, { config: entry, registration: details.registrationNo, status: details.status, jumpSeats: Number.isNaN(jump) ? null : jump })
          latest.current.qc.invalidateQueries({ queryKey: [SEAT_CONFIG_ENTITY] })
          latest.current.qc.invalidateQueries({ queryKey: ['activity-logs', SEAT_CONFIG_ENTITY] })
          latest.current.toast.success(`Seat map saved for ${saved.aircraftType} (${saved.registration})`)
          return saved
        } catch (err) {
          const body = (err as { body?: { errors?: Record<string, string> } }).body
          const first = body?.errors ? Object.values(body.errors)[0] : undefined
          throw new Error(first ?? (err as Error).message)
        }
      },
      onShowTable: () => undefined,
      onExport: (id) => {
        void seatConfigApi.logExport(id).then(() => latest.current.qc.invalidateQueries({ queryKey: ['activity-logs', SEAT_CONFIG_ENTITY] }))
      },
    })
    engine.current = e
    return () => {
      e.destroy()
      engine.current = null
    }
  }, [ready, editorHtml])

  const itemOf = (r: SeatConfiguration, savedConfig: Record<string, unknown> | null): SeatMappingItem => ({
    id: r.id,
    aircraftType: r.aircraftType,
    seatMap: r.seatMap,
    aircraftCode: r.registration,
    status: r.status,
    jumpSeats: r.jumpSeats ?? '',
    row13Available: r.row13Available,
    savedConfig,
  })
  const openConfig = async (r: SeatConfiguration) => {
    try {
      const cfg = r.configured ? await seatConfigApi.config(r.id) : null
      engine.current?.open(itemOf(r, cfg))
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  const openViewer = async (r: SeatConfiguration) => {
    try {
      engine.current?.view(itemOf(r, await seatConfigApi.config(r.id)))
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  // ----- table -----
  const filtered = useMemo(() => {
    const t = search.trim().toLowerCase()
    return t ? rows.filter((x) => x.aircraftType.toLowerCase().includes(t) || x.seatMap.toLowerCase().includes(t) || x.registration.toLowerCase().includes(t)) : rows
  }, [rows, search])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  return (
    <div className="smap" id="sm-root">
      <div className="page-header">
        <h1 className="page-title">Seat Configuration</h1>
        <div className="header-actions">
          <button type="button" className="action-btn" onClick={() => setAdding(true)}>
            <i className="fa-solid fa-plus" />
            Add New Seat Map
          </button>
          <div className="search-wrapper">
            <i className="fa-solid fa-search search-icon" />
            <input
              type="text"
              className="search-input-icon"
              placeholder="Search Aircraft Type, Seat Maps, or Aircraft..."
              autoComplete="off"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <button type="button" className="action-btn secondary" onClick={() => setShowLogs(true)}>
            <i className="fa-solid fa-history" />
            Activity Logs
          </button>
          <Link className="action-btn secondary" to="/aircraft/seat-maps/layouts" title="Seat map layouts, assignment to tails and seat pricing">
            <i className="fa-solid fa-tags" />
            Layouts &amp; Seat Pricing
          </Link>
        </div>
      </div>

      <div id="tableView">
        <div className="full-table-container">
          <div className="full-data-table-container" style={{ opacity: isFetching && data ? 0.6 : 1 }}>
            <table className="data-table" id="seatConfigTable">
              <thead>
                <tr>
                  <th>Aircraft Type</th>
                  <th>Seat Maps</th>
                  <th style={{ textAlign: 'center' }}>Aircraft Registration</th>
                  <th>Row 13 Availability</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="aircraft-type-box">
                        <span className="aircraft-type-text">{r.aircraftType}</span>
                        <button type="button" className="aircraft-edit-btn" onClick={() => setEditType(r)}>
                          <i className="fa-solid fa-pencil" />
                        </button>
                      </div>
                    </td>
                    <td>
                      <div className="seat-map-box">
                        <span className="seat-map-text">{r.seatMap}</span>
                        <button type="button" className="seat-map-edit-btn" onClick={() => setEditMap(r)}>
                          <i className="fa-solid fa-pencil" />
                        </button>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="aircraft-code">{r.registration}</span>
                    </td>
                    <td>
                      <div className="row-13-checkbox-container">
                        <input
                          type="checkbox"
                          className="row-13-checkbox"
                          checked={r.row13Available}
                          onChange={(e) => update.mutate({ id: r.id, input: toInput(r, { row13Available: e.target.checked }) }, { onError: (err) => toast.error(err.message) })}
                        />
                      </div>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button type="button" className="table-btn configuration" onClick={() => openConfig(r)}>
                          <i className="fa-solid fa-cog" /> Configuration
                        </button>
                        {r.configured ? (
                          <button type="button" className="table-btn view-seatmap configured" onClick={() => openViewer(r)}>
                            <i className="fa-solid fa-plane" /> View Seat Map
                          </button>
                        ) : (
                          <button type="button" className="table-btn view-seatmap not-configured" disabled title="Configure & save first">
                            <i className="fa-regular fa-eye-slash" /> Not Configured
                          </button>
                        )}
                        <button type="button" className="table-btn delete" onClick={() => setDeleting(r)}>
                          <i className="fa-solid fa-trash" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {error ? (
              <div className="no-results" style={{ display: 'block', color: '#b91c1c' }}>
                <i className="fa-solid fa-triangle-exclamation" />
                <p>{error.message}</p>
              </div>
            ) : data && filtered.length === 0 ? (
              <div className="no-results" style={{ display: 'block' }}>
                <i className="fa-solid fa-plane-slash" />
                <p>No seat configurations found matching your search criteria.</p>
              </div>
            ) : null}
          </div>
          <GoToPager page={current} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} emptyText="No results" />
        </div>
      </div>

      {/* The configuration editor, read-only viewer and their dialogs (the prototype's engine drives these). */}
      {ready && <div dangerouslySetInnerHTML={{ __html: editorHtml }} />}

      <AddSeatMapModal
        show={adding}
        onClose={() => setAdding(false)}
        busy={create.isPending}
        onCreate={(input) =>
          create.mutate(input, {
            onSuccess: (m) => {
              toast.success(`Seat map added: ${m.seatMap}`)
              setPage(Math.ceil((rows.length + 1) / PAGE_SIZE))
              setAdding(false)
            },
            onError: (e) => toast.error(e.message),
          })
        }
      />

      <div className="modal" style={{ display: deleting ? 'flex' : 'none' }} onMouseDown={(e) => e.target === e.currentTarget && setDeleting(null)}>
        <div className="modal-content" style={{ maxWidth: 440 }}>
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="modal-header-icon danger">
                <i className="fa-solid fa-trash-can" style={{ color: '#e11d48', fontSize: 16 }} />
              </div>
              <div>
                <div className="modal-title" style={{ fontSize: 16 }}>Remove Seat Map Configuration</div>
                <div className="modal-subtitle">The saved layout for this aircraft will be cleared.</div>
              </div>
            </div>
            <button type="button" className="close-modal" onClick={() => setDeleting(null)}>&times;</button>
          </div>
          <div className="modal-body">
            {deleting && (
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, padding: '16px 18px', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: 'linear-gradient(135deg,#1558F6,#7C3AED)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <i className="fa-solid fa-plane" style={{ color: 'white', fontSize: 16 }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: '#be123c' }}>{deleting.aircraftType}</div>
                    <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
                      {deleting.seatMap} &nbsp;·&nbsp; <code style={{ fontSize: 12, background: '#f1f5f9', padding: '1px 6px', borderRadius: 4 }}>{deleting.registration}</code>
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 9 }}>
                <i className="fa-solid fa-triangle-exclamation" style={{ color: '#D97706', fontSize: 14, flexShrink: 0, marginTop: 1 }} />
                <p style={{ fontSize: 12.5, color: '#92400e', fontWeight: 500, margin: 0, lineHeight: 1.5 }}>
                  The cabin layout, row blocking, and RBD assignments saved for this aircraft will be cleared and will need to be rebuilt from scratch.
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 9 }}>
                <i className="fa-solid fa-circle-info" style={{ color: '#64748b', fontSize: 14, flexShrink: 0, marginTop: 1 }} />
                <p style={{ fontSize: 12.5, color: '#475569', fontWeight: 500, margin: 0, lineHeight: 1.5 }}>
                  The aircraft stays on this list marked <strong>Not Configured</strong> — you can set up and save a new seat map for it anytime.
                </p>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="modal-btn secondary" onClick={() => setDeleting(null)}>Cancel</button>
            <button
              type="button"
              className="modal-btn danger"
              disabled={clear.isPending}
              onClick={() =>
                deleting &&
                clear.mutate(deleting.id, {
                  onSuccess: () => {
                    toast.success(`Configuration removed for ${deleting.aircraftType} (${deleting.registration})`)
                    setDeleting(null)
                  },
                  onError: (e) => toast.error(e.message),
                })
              }
            >
              <i className="fa-solid fa-trash-can" style={{ marginRight: 6 }} />Yes, Remove
            </button>
          </div>
        </div>
      </div>

      <NameModal
        key={`type-${editType?.id ?? 0}`}
        show={!!editType}
        title="Edit Aircraft Type"
        label="Aircraft Type Name"
        placeholder="e.g. Airbus A330-300"
        initial={editType?.aircraftType ?? ''}
        cls="edit-aircraft-modal"
        onClose={() => setEditType(null)}
        onSave={(v) => editType && update.mutate({ id: editType.id, input: toInput(editType, { aircraftType: v }) }, { onSuccess: () => setEditType(null), onError: (e) => toast.error(e.message) })}
      />
      <NameModal
        key={`map-${editMap?.id ?? 0}`}
        show={!!editMap}
        title="Edit Seat Map Name"
        label="Seat Map Name"
        placeholder="e.g. Boeing737 - 01. 800-Y189"
        initial={editMap?.seatMap ?? ''}
        cls="edit-seatmap-modal"
        onClose={() => setEditMap(null)}
        onSave={(v) => editMap && update.mutate({ id: editMap.id, input: toInput(editMap, { seatMap: v }) }, { onSuccess: () => setEditMap(null), onError: (e) => toast.error(e.message) })}
      />

      <TimelineLogModal show={showLogs} onHide={() => setShowLogs(false)} entityType={SEAT_CONFIG_ENTITY} variant={LOG_VARIANT} />
    </div>
  )
}

function NameModal({ show, title, label, placeholder, initial, cls, onClose, onSave }: { show: boolean; title: string; label: string; placeholder: string; initial: string; cls: string; onClose: () => void; onSave: (v: string) => void }) {
  const [value, setValue] = useState(initial)
  useEffect(() => setValue(initial), [initial, show])
  return (
    <div className={`modal ${cls}`} style={{ display: show ? 'flex' : 'none' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <div className="modal-title" style={{ fontSize: 16 }}>
            <i className="fa-solid fa-pencil" style={{ color: '#1558F6', fontSize: 14 }} /> {title}
          </div>
          <button type="button" className="close-modal" onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body">
          <label className="modal-form-label">{label}</label>
          <input type="text" className="modal-form-input" placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && value.trim() && onSave(value.trim())} />
        </div>
        <div className="modal-footer">
          <button type="button" className="modal-btn secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="modal-btn primary" onClick={() => value.trim() && onSave(value.trim())}>Save Changes</button>
        </div>
      </div>
    </div>
  )
}

function AddSeatMapModal({ show, onClose, onCreate, busy }: { show: boolean; onClose: () => void; onCreate: (i: { aircraftType: string; seatMap: string; registration: string; row13Available: boolean }) => void; busy: boolean }) {
  const [type, setType] = useState('')
  const [name, setName] = useState('')
  const [reg, setReg] = useState('')
  const [row13, setRow13] = useState(true)
  const [errs, setErrs] = useState({ type: false, name: false, reg: false })

  // Aircraft types: those in the fleet first, then every IATA aircraft type.
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity, enabled: show })
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }), staleTime: 60_000, enabled: show })
  const inFleet = useMemo(() => [...new Set((fleet.data?.items ?? []).map((a) => a.aircraftType))].sort(), [fleet.data])
  const others = useMemo(() => (models.data ?? []).map((m) => m.description).filter((d) => !inFleet.includes(d)), [models.data, inFleet])

  useEffect(() => {
    if (show) {
      setType('')
      setName('')
      setReg('')
      setRow13(true)
      setErrs({ type: false, name: false, reg: false })
    }
  }, [show])

  const submit = () => {
    const e = { type: !type, name: !name.trim(), reg: !reg.trim() }
    setErrs(e)
    if (e.type || e.name || e.reg) return
    onCreate({ aircraftType: type, seatMap: name.trim(), registration: reg.trim().toUpperCase(), row13Available: row13 })
  }

  return (
    <div className="modal" style={{ display: show ? 'flex' : 'none' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content" style={{ maxWidth: 520 }}>
        <div className="modal-header navy-header">
          <div>
            <div className="modal-title white">
              <div className="modal-header-icon primary">
                <i className="fa-solid fa-plus" style={{ color: 'white', fontSize: 16 }} />
              </div>
              Add New Seat Map
            </div>
            <div className="modal-subtitle white">Fill in aircraft details to create a new seat map entry</div>
          </div>
          <button type="button" className="close-modal white" onClick={onClose}>&times;</button>
        </div>
        <div className="modal-body" style={{ padding: '24px 28px' }}>
          <div className="modal-form-group">
            <label className="modal-form-label">Aircraft Type <span style={{ color: '#e11d48' }}>*</span></label>
            <select className="modal-form-select" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">— Select Aircraft Type —</option>
              {inFleet.length > 0 && (
                <optgroup label="Aircraft in fleet">
                  {inFleet.map((t) => <option key={t} value={t}>{t}</option>)}
                </optgroup>
              )}
              <optgroup label="All aircraft types">
                {others.map((t) => <option key={t} value={t}>{t}</option>)}
              </optgroup>
            </select>
            {errs.type && <div style={{ color: '#e11d48', fontSize: 11.5, marginTop: 5 }}>Please select an aircraft type.</div>}
          </div>
          <div className="modal-form-group">
            <label className="modal-form-label">Seat Map Name <span style={{ color: '#e11d48' }}>*</span></label>
            <input type="text" className="modal-form-input" placeholder="e.g. Boeing737 - 03. 800-Y189" value={name} onChange={(e) => setName(e.target.value)} />
            {errs.name && <div style={{ color: '#e11d48', fontSize: 11.5, marginTop: 5 }}>Please enter a seat map name.</div>}
          </div>
          <div className="modal-form-group">
            <label className="modal-form-label">Aircraft Registration Code <span style={{ color: '#e11d48' }}>*</span></label>
            <input type="text" className="modal-form-input" placeholder="e.g. S2-ABC" style={{ textTransform: 'uppercase' }} value={reg} onChange={(e) => setReg(e.target.value)} />
            {errs.reg && <div style={{ color: '#e11d48', fontSize: 11.5, marginTop: 5 }}>Please enter a registration code.</div>}
          </div>
          <div className="modal-form-group" style={{ marginBottom: 0 }}>
            <label className="modal-form-label">Row 13 Availability</label>
            <label className="modal-form-checkbox-row" htmlFor="newRow13Available">
              <input type="checkbox" className="modal-form-checkbox" id="newRow13Available" checked={row13} onChange={(e) => setRow13(e.target.checked)} />
              <div>
                <div className="modal-form-checkbox-label">Row 13 is available</div>
                <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 1 }}>Uncheck if Row 13 should be excluded from seating</div>
              </div>
            </label>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="modal-btn secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="modal-btn primary" disabled={busy} onClick={submit}>
            <i className="fa-solid fa-plus" style={{ marginRight: 6 }} />Add Seat Map
          </button>
        </div>
      </div>
    </div>
  )
}
