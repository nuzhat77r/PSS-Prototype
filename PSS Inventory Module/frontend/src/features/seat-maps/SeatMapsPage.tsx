import { useState } from 'react'
import { Dropdown, Modal } from 'react-bootstrap'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { aircraftConfigsApi, referenceApi, seatMapsApi } from '@/api/endpoints'
import type { SeatMap, SeatMapFilters, SeatMapInput } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { exportCsv } from '@/utils/exportCsv'
import { FORMAT_RE, columnCount, defaultColumns, emptyDeck } from '@/utils/seatMap'
import { SEAT_MAP_ENTITY, seatMapHooks, useCabinNames } from './hooks'
import { SeatMapGrid } from './SeatMapGrid'
import './seat-maps.css'

const PAGE_SIZE = 15

export function SeatMapsPage() {
  const [search, setSearch] = useState('')
  const [aircraftCode, setAircraftCode] = useState('')
  const [assigned, setAssigned] = useState<'' | 'true' | 'false'>('')
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const [viewing, setViewing] = useState<SeatMap | null>(null)
  const [deleting, setDeleting] = useState<SeatMap | null>(null)
  const [history, setHistory] = useState<SeatMap | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const q = useDebouncedValue(search, 250)
  const filters: SeatMapFilters = { search: q, aircraftCode, assigned: assigned === '' ? '' : assigned === 'true', page, pageSize: PAGE_SIZE }
  const { data, isFetching, error } = seatMapHooks.useList(filters)
  const remove = seatMapHooks.useRemove()
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })
  const modelName = (code: string) => models.data?.find((m) => m.code === code)?.description ?? code
  const duplicate = useMutation({
    mutationFn: (id: number) => seatMapsApi.duplicate(id),
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: [SEAT_MAP_ENTITY] })
      toast.success(`Created “${m.name}”`)
    },
    onError: (e) => toast.error(e.message),
  })
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / PAGE_SIZE))
  const reset = (fn: () => void) => {
    fn()
    setPage(1)
  }

  const handleExport = async () => {
    try {
      const all = await seatMapsApi.list({ ...filters, page: 1, pageSize: 1000 })
      exportCsv(
        'seat_maps.csv',
        [
          { header: 'Name', value: (m: SeatMap) => m.name },
          { header: 'Model', value: (m) => m.aircraftCode },
          { header: 'Tails', value: (m) => m.registrations.join(' ') },
          { header: 'Seats', value: (m) => Object.entries(m.seatsByCabin).map(([c, n]) => `${c}${n}`).join(' ') },
          { header: 'Sellable', value: (m) => m.sellableSeats },
          { header: 'Decks', value: (m) => m.decks.length },
          { header: 'Row 13', value: (m) => (m.hasRow13 ? 'Numbered' : 'Skipped') },
          { header: 'Updated', value: (m) => m.updatedAt.slice(0, 10) },
        ],
        all.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const columns: Column<SeatMap>[] = [
    { key: 'name', header: 'Seat map', render: (m) => <div><Link className="flight-no" to={`/aircraft/seat-maps/${m.id}`}>{m.name}</Link><div className="small text-muted">{modelName(m.aircraftCode)}</div></div> },
    { key: 'seats', header: 'Seats', render: (m) => <span className="cabin-chips">{Object.entries(m.seatsByCabin).map(([c, n]) => <span key={c}>{c} {n}</span>)}{!Object.keys(m.seatsByCabin).length && <span className="text-muted">Empty</span>}</span> },
    { key: 'sellable', header: 'Sellable', align: 'right', render: (m) => m.sellableSeats },
    { key: 'tails', header: 'Tails', render: (m) => (m.registrations.length ? <span className="cabin-chips">{m.registrations.map((r) => <span key={r}>{r}</span>)}</span> : <span className="text-muted small">Not assigned</span>) },
    { key: 'row13', header: 'Row 13', align: 'center', render: (m) => <span className="small">{m.hasRow13 ? 'Numbered' : 'Skipped'}</span> },
    { key: 'decks', header: 'Decks', align: 'center', render: (m) => m.decks.length },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '120px',
      render: (m) => (
        <div className="action-cell">
          <button className="action-btn" title="View" aria-label={`View ${m.name}`} onClick={() => setViewing(m)}><i className="fa-solid fa-eye" /></button>
          <Link className="action-btn action-btn-edit" title="Edit layout" aria-label={`Edit ${m.name}`} to={`/aircraft/seat-maps/${m.id}`}><i className="fa-solid fa-pencil" /></Link>
          <Dropdown align="end">
            <Dropdown.Toggle as="button" className="action-btn no-caret" aria-label={`More actions for ${m.name}`}><i className="fa-solid fa-ellipsis-vertical" /></Dropdown.Toggle>
            <Dropdown.Menu className="small">
              <Dropdown.Item as={Link} to={`/aircraft/seat-maps/${m.id}/pricing`}><i className="fa-solid fa-tags me-2" />Seat pricing</Dropdown.Item>
              <Dropdown.Item onClick={() => duplicate.mutate(m.id)}><i className="fa-solid fa-copy me-2" />Duplicate</Dropdown.Item>
              <Dropdown.Item onClick={() => setHistory(m)}><i className="fa-solid fa-clock-rotate-left me-2" />History</Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item className="text-danger" onClick={() => setDeleting(m)}><i className="fa-solid fa-trash me-2" />Delete</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>
      ),
    },
  ]

  const usedModels = [...new Set((data?.items ?? []).map((m) => m.aircraftCode))]
  return (
    <>
      <PageHeader
        icon="fa-solid fa-map"
        title="Seat Map Layouts"
        subtitle="Cabin layouts per aircraft model: seats, exits, facilities, zones and seat features. Assign each to the tails that fly it."
        actions={
          <>
            <button className="btn-app btn-app-primary" onClick={() => setAdding(true)}><i className="fa-solid fa-plus" /> Add Seat Map</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />
      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group"><label htmlFor="sm-search">Search</label><input id="sm-search" className="input-app" placeholder="Name, model or tail" value={search} onChange={(e) => reset(() => setSearch(e.target.value))} /></div>
          <div className="filter-group">
            <label htmlFor="sm-model">Model</label>
            <SearchableSelect id="sm-model" options={[{ value: '', label: 'Any' }, ...(models.data ?? []).map((m) => ({ value: m.code, label: m.code, hint: m.description }))]} value={aircraftCode} onChange={(v) => reset(() => setAircraftCode(v))} placeholder="Any" />
          </div>
          <div className="filter-group">
            <label htmlFor="sm-assigned">Assignment</label>
            <select id="sm-assigned" className="input-app" value={assigned} onChange={(e) => reset(() => setAssigned(e.target.value as typeof assigned))}>
              <option value="">All</option><option value="true">Assigned to tails</option><option value="false">Not assigned</option>
            </select>
          </div>
        </div>
      </section>
      <DataTable columns={columns} rows={data?.items} rowKey={(m) => m.id} loading={isFetching} error={error} emptyMessage="No seat maps match the filters" footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />} />

      {adding && <AddSeatMapModal models={models.data ?? []} preferred={usedModels} onClose={() => setAdding(false)} onCreated={(m) => navigate(`/aircraft/seat-maps/${m.id}`)} />}
      {viewing && <ViewModal map={viewing} title={`${viewing.name} · ${modelName(viewing.aircraftCode)}`} onHide={() => setViewing(null)} />}
      <ConfirmModal
        show={deleting !== null}
        title="Delete Seat Map"
        confirmLabel="Delete"
        variant="danger"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => { toast.success(`“${deleting.name}” deleted`); setDeleting(null) }, onError: (e) => { toast.error(e.message); setDeleting(null) } })}
      >
        <p className="mb-0">Delete <strong>{deleting?.name}</strong>?{deleting?.registrations.length ? ` It’s assigned to ${deleting.registrations.join(', ')}, so unassign those tails in the editor first.` : ''}</p>
      </ConfirmModal>
      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Seat Maps" entityType={SEAT_MAP_ENTITY} />
      <ActivityLogModal show={history !== null} onHide={() => setHistory(null)} title={`History ${history?.name ?? ''}`} entityType={SEAT_MAP_ENTITY} entityId={history?.id} />
    </>
  )
}

function ViewModal({ map, title, onHide }: { map: SeatMap; title: string; onHide: () => void }) {
  const [deck, setDeck] = useState(0)
  const cabinNames = useCabinNames()
  return (
    <Modal show onHide={onHide} size="lg" centered scrollable>
      <Modal.Header closeButton><Modal.Title as="h5">{title}</Modal.Title></Modal.Header>
      <Modal.Body className="text-center">
        {map.decks.length > 1 && (
          <div className="tl-tabs mb-3 justify-content-center" role="tablist">
            {map.decks.map((_, i) => <button key={i} role="tab" aria-selected={deck === i} className={`tl-tab${deck === i ? ' active' : ''}`} onClick={() => setDeck(i)}>{i === 0 ? 'Main deck' : 'Upper deck'}</button>)}
          </div>
        )}
        <SeatMapGrid deck={map.decks[deck]} hasRow13={map.hasRow13} cabinNames={cabinNames} />
        {map.decks[deck].zones.length > 0 && (
          <div className="sm-legend justify-content-center mt-3" aria-label="Zones">
            {map.decks[deck].zones.map((z) => <span key={z.id}><span className="swatch" style={{ background: z.color }} /> {z.name} ({z.seats.length})</span>)}
          </div>
        )}
        <Legend />
      </Modal.Body>
    </Modal>
  )
}

export function Legend() {
  return (
    <div className="sm-legend justify-content-center mt-3">
      <span><span className="sm-seat" /> Seat</span>
      <span><span className="sm-seat blocked" /> Blocked</span>
      <span><span className="sm-seat removed" /> Removed</span>
      <span><span className="sm-seat sm-lav" /> Lavatory</span>
      <span><i className="fa-solid fa-person-running text-danger" /> Exit row</span>
      <span><span className="swatch" style={{ background: '#cbd5e1' }} /> Wing</span>
      <span><i className="fa-solid fa-crown" /> VIP</span>
      <span><i className="fa-solid fa-baby" /> Bassinet</span>
      <span><i className="fa-solid fa-wheelchair" /> Wheelchair</span>
    </div>
  )
}

type Start = 'blank' | 'quick' | 'copy'

function AddSeatMapModal({ models, preferred, onClose, onCreated }: { models: { code: string; description: string }[]; preferred: string[]; onClose: () => void; onCreated: (m: SeatMap) => void }) {
  const [name, setName] = useState('')
  const [aircraftCode, setAircraftCode] = useState('')
  const [start, setStart] = useState<Start>('quick')
  const [quick, setQuick] = useState({ cabinCode: 'Y', rows: 30, seatFormat: '3-3' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = seatMapHooks.useSave()
  const toast = useToast()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const fleetModels = new Set([...(fleet.data?.items ?? []).map((a) => a.aircraftCode), ...preferred])
  const options = [...models].sort((a, b) => Number(fleetModels.has(b.code)) - Number(fleetModels.has(a.code)) || a.code.localeCompare(b.code)).map((m) => ({ value: m.code, label: m.code, hint: `${m.description}${fleetModels.has(m.code) ? ' · in fleet' : ''}` }))

  const submit = () => {
    const e: Record<string, string> = {}
    if (start === 'quick' && !FORMAT_RE.test(quick.seatFormat)) e['decks.0.cabins.0.seatFormat'] = 'Seat format like 3-3 or 2-4-2'
    if (Object.keys(e).length) return setErrors(e)
    const deck = emptyDeck()
    if (start === 'quick') deck.cabins = [{ id: 'c1', cabinCode: quick.cabinCode, rows: quick.rows, seatFormat: quick.seatFormat, columns: defaultColumns(quick.seatFormat) }]
    const input: SeatMapInput = { name, aircraftCode, hasRow13: true, decks: [deck], registrations: [] }
    save.mutate(
      { input },
      {
        onSuccess: (m) => {
          toast.success(`“${m.name}” created`)
          onCreated(m)
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) setErrors(fe)
          else toast.error(err.message)
        },
      },
    )
  }
  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cols = FORMAT_RE.test(quick.seatFormat) ? columnCount(quick.seatFormat) : 0
  return (
    <Modal show onHide={onClose} centered>
      <Modal.Header closeButton><Modal.Title as="h5">Add Seat Map</Modal.Title></Modal.Header>
      <Modal.Body>
        <div className="field">
          <label htmlFor="new-sm-name">Name <span className="text-danger">*</span></label>
          <input id="new-sm-name" className={`input-app${errors.name ? ' is-invalid' : ''}`} maxLength={60} placeholder="e.g. Boeing 737-800 – J12 Y150" value={name} onChange={(e) => { setName(e.target.value); setErrors({}) }} />
          {err('name')}
        </div>
        <div className="field">
          <label htmlFor="new-sm-model">Aircraft model <span className="text-danger">*</span></label>
          <SearchableSelect id="new-sm-model" options={options} value={aircraftCode} onChange={(v) => { setAircraftCode(v); setErrors({}) }} placeholder="Select a model" invalid={!!errors.aircraftCode} />
          {err('aircraftCode')}
        </div>
        <div className="field mb-0">
          <div className="field-label">Start with</div>
          <label className="check-row"><input type="radio" name="start" checked={start === 'quick'} onChange={() => setStart('quick')} /><span>One cabin<small>A single cabin you can split and edit afterwards</small></span></label>
          {start === 'quick' && (
            <div className="field-grid three ms-4">
              <div className="field"><label htmlFor="q-cabin">Cabin</label><input id="q-cabin" className="input-app" maxLength={1} value={quick.cabinCode} onChange={(e) => setQuick({ ...quick, cabinCode: e.target.value.toUpperCase() })} /></div>
              <div className="field"><label htmlFor="q-rows">Rows</label><input id="q-rows" type="number" min={1} max={60} className="input-app" value={quick.rows} onChange={(e) => setQuick({ ...quick, rows: Number(e.target.value) })} /></div>
              <div className="field">
                <label htmlFor="q-format">Format</label>
                <input id="q-format" className={`input-app${errors['decks.0.cabins.0.seatFormat'] ? ' is-invalid' : ''}`} value={quick.seatFormat} onChange={(e) => { setQuick({ ...quick, seatFormat: e.target.value.trim() }); setErrors({}) }} />
              </div>
              <div className="field-hint" style={{ gridColumn: '1 / -1' }}>{cols ? `${quick.rows * cols} seats, ${cols} across` : 'Format like 3-3 or 2-4-2'}</div>
              {Object.entries(errors).filter(([k]) => k.startsWith('decks.')).map(([k, m]) => <div key={k} className="field-error" style={{ gridColumn: '1 / -1' }}>{m}</div>)}
            </div>
          )}
          <label className="check-row"><input type="radio" name="start" checked={start === 'blank'} onChange={() => setStart('blank')} /><span>Empty<small>Add cabins in the editor</small></span></label>
          <p className="small text-muted mb-0 mt-2"><i className="fa-solid fa-lightbulb" /> To start from an existing layout, use <em>Duplicate</em> on it in the list.</p>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <button className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
        <button className="btn-app btn-app-primary" onClick={submit} disabled={save.isPending}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Create &amp; edit</button>
      </Modal.Footer>
    </Modal>
  )
}
