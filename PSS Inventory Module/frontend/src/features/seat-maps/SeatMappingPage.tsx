import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Modal } from 'react-bootstrap'
import { Link } from 'react-router-dom'
import { aircraftConfigsApi, cabinsApi, referenceApi } from '@/api/endpoints'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { useToast } from '@/components/Toast'
import { paginate } from '@/features/aircraft-shared/GoToPager'
import { SEAT_EDITOR_HTML } from './legacy/editorHtml'
import { mountSeatMappingEngine, type SeatMappingEngine, type SeatMappingItem } from './legacy/seatMappingEngine'
import { SEAT_CONFIG_ENTITY, seatConfigApi, useSeatConfigMutations, useSeatConfigurations, type SeatConfiguration } from './seatConfigApi'
import './seat-mapping.css'
import './seat-mapping-extras.css'

const PAGE_SIZE = 15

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
        // Registrations are stored upper-case; keep the layout's own copy in step.
        details.registrationNo = details.registrationNo.toUpperCase()
        const d = (entry as { details?: { registrationNo?: string } }).details
        if (d) d.registrationNo = details.registrationNo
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
      notify: (m) => latest.current.toast.error(m),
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
  const { rows: pageRows, page: current } = paginate(filtered, page, PAGE_SIZE)

  const columns: Column<SeatConfiguration>[] = [
    {
      key: 'type',
      header: 'Aircraft Type',
      render: (r) => (
        <span className="smap-name-cell">
          <strong>{r.aircraftType}</strong>
          <button type="button" className="action-btn action-btn-edit" title="Edit aircraft type" aria-label="Edit aircraft type" onClick={() => setEditType(r)}><i className="fa-solid fa-pencil" /></button>
        </span>
      ),
    },
    {
      key: 'seatMap',
      header: 'Seat Maps',
      render: (r) => (
        <span className="smap-name-cell">
          <span>{r.seatMap}</span>
          <button type="button" className="action-btn action-btn-edit" title="Edit seat map name" aria-label="Edit seat map name" onClick={() => setEditMap(r)}><i className="fa-solid fa-pencil" /></button>
        </span>
      ),
    },
    { key: 'registration', header: 'Aircraft Registration', align: 'center', render: (r) => <code className="reg">{r.registration}</code> },
    {
      key: 'row13',
      header: 'Row 13 Availability',
      align: 'center',
      render: (r) => (
        <input
          type="checkbox"
          className="form-check-input"
          aria-label="Row 13 available"
          checked={r.row13Available}
          onChange={(e) => update.mutate({ id: r.id, input: toInput(r, { row13Available: e.target.checked }) }, { onError: (err) => toast.error(err.message) })}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      render: (r) => (
        <div className="action-cell smap-actions">
          <button type="button" className="btn-app btn-app-outline btn-sm-app" onClick={() => openConfig(r)}>
            <i className="fa-solid fa-gear" /> Configuration
          </button>
          {r.configured ? (
            <button type="button" className="btn-app btn-app-info btn-sm-app" onClick={() => openViewer(r)}>
              <i className="fa-solid fa-plane" /> View Seat Map
            </button>
          ) : (
            <button type="button" className="btn-app btn-app-outline btn-sm-app" disabled title="Configure & save first">
              <i className="fa-regular fa-eye-slash" /> Not Configured
            </button>
          )}
          <button type="button" className="action-btn action-btn-delete" title="Remove configuration" aria-label="Remove configuration" onClick={() => setDeleting(r)}><i className="fa-solid fa-trash" /></button>
        </div>
      ),
    },
  ]

  return (
    <div id="sm-root">
      <PageHeader
        icon="fa-solid fa-chair"
        title="Seat Configuration"
        actions={
          <>
            <button type="button" className="btn-app btn-app-primary" onClick={() => setAdding(true)}>
              <i className="fa-solid fa-plus" /> Add New Seat Map
            </button>
            <button type="button" className="btn-app btn-app-info" onClick={() => setShowLogs(true)}>
              <i className="fa-solid fa-clock-rotate-left" /> Activity Logs
            </button>
            <Link className="btn-app btn-app-outline" to="/aircraft/seat-maps/layouts" title="Seat map layouts, assignment to tails and seat pricing">
              <i className="fa-solid fa-tags" /> Layouts &amp; Seat Pricing
            </Link>
          </>
        }
      />

      <div id="tableView">
        <section className="panel panel-body search-panel">
          <div className="toolbar">
            <div className="filter-group grow">
              <label htmlFor="sm-search">Search</label>
              <input
                id="sm-search"
                className="input-app"
                placeholder="Search Aircraft Type, Seat Maps, or Aircraft..."
                autoComplete="off"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
            </div>
          </div>
        </section>
        <DataTable
          columns={columns}
          rows={data ? pageRows : undefined}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No seat configurations found matching your search criteria."
          footer={<Pagination page={current} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />}
        />
      </div>

      {/* The configuration editor, read-only viewer and their dialogs (the prototype engine drives these). */}
      {ready && <div className="smap" dangerouslySetInnerHTML={{ __html: editorHtml }} />}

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

      <ConfirmModal
        show={deleting !== null}
        title="Remove Seat Map Configuration"
        confirmLabel="Yes, Remove"
        variant="danger"
        busy={clear.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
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
        {deleting && (
          <>
            <p className="mb-2">The saved layout for this aircraft will be cleared.</p>
            <p>
              <strong>{deleting.aircraftType}</strong> · {deleting.seatMap} · <code className="reg">{deleting.registration}</code>
            </p>
            <p>The cabin layout, row blocking, and RBD assignments saved for this aircraft will be cleared and will need to be rebuilt from scratch.</p>
            <p className="mb-0">The aircraft stays on this list marked <strong>Not Configured</strong> — you can set up and save a new seat map for it anytime.</p>
          </>
        )}
      </ConfirmModal>

      <NameModal
        key={`type-${editType?.id ?? 0}`}
        show={!!editType}
        title="Edit Aircraft Type"
        label="Aircraft Type Name"
        placeholder="e.g. Airbus A330-300"
        initial={editType?.aircraftType ?? ''}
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
        onClose={() => setEditMap(null)}
        onSave={(v) => editMap && update.mutate({ id: editMap.id, input: toInput(editMap, { seatMap: v }) }, { onSuccess: () => setEditMap(null), onError: (e) => toast.error(e.message) })}
      />

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Seat Configuration" entityType={SEAT_CONFIG_ENTITY} />
    </div>
  )
}

function NameModal({ show, title, label, placeholder, initial, onClose, onSave }: { show: boolean; title: string; label: string; placeholder: string; initial: string; onClose: () => void; onSave: (v: string) => void }) {
  const [value, setValue] = useState(initial)
  useEffect(() => setValue(initial), [initial, show])
  return (
    <Modal show={show} onHide={onClose} centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form.Group controlId="sm-name">
          <Form.Label>{label}</Form.Label>
          <Form.Control placeholder={placeholder} value={value} autoFocus onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && value.trim() && onSave(value.trim())} />
        </Form.Group>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={() => value.trim() && onSave(value.trim())}>Save Changes</Button>
      </Modal.Footer>
    </Modal>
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
    <Modal show={show} onHide={onClose} centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>Add New Seat Map</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="form-hint">Fill in aircraft details to create a new seat map entry</p>
        <Form.Group className="mb-3" controlId="sm-type">
          <Form.Label>Aircraft Type *</Form.Label>
          <Form.Select value={type} onChange={(e) => setType(e.target.value)} isInvalid={errs.type}>
            <option value="">— Select Aircraft Type —</option>
            {inFleet.length > 0 && (
              <optgroup label="Aircraft in fleet">
                {inFleet.map((t) => <option key={t} value={t}>{t}</option>)}
              </optgroup>
            )}
            <optgroup label="All aircraft types">
              {others.map((t) => <option key={t} value={t}>{t}</option>)}
            </optgroup>
          </Form.Select>
          <Form.Control.Feedback type="invalid">Please select an aircraft type.</Form.Control.Feedback>
        </Form.Group>
        <Form.Group className="mb-3" controlId="sm-name-new">
          <Form.Label>Seat Map Name *</Form.Label>
          <Form.Control placeholder="e.g. Boeing737 - 03. 800-Y189" value={name} onChange={(e) => setName(e.target.value)} isInvalid={errs.name} />
          <Form.Control.Feedback type="invalid">Please enter a seat map name.</Form.Control.Feedback>
        </Form.Group>
        <Form.Group className="mb-3" controlId="sm-reg">
          <Form.Label>Aircraft Registration Code *</Form.Label>
          <Form.Control placeholder="e.g. S2-ABC" style={{ textTransform: 'uppercase' }} value={reg} onChange={(e) => setReg(e.target.value)} isInvalid={errs.reg} />
          <Form.Control.Feedback type="invalid">Please enter a registration code.</Form.Control.Feedback>
        </Form.Group>
        <Form.Group controlId="newRow13Available">
          <Form.Label>Row 13 Availability</Form.Label>
          <Form.Check type="checkbox" label="Row 13 is available" checked={row13} onChange={(e) => setRow13(e.target.checked)} />
          <div className="form-hint mt-1">Uncheck if Row 13 should be excluded from seating</div>
        </Form.Group>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={busy} onClick={submit}>
          <i className="fa-solid fa-plus" /> Add Seat Map
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
