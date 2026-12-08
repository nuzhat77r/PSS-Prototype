import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { Dropdown } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { Link, useBlocker, useParams } from 'react-router-dom'
import { aircraftConfigsApi, referenceApi, seatMapsApi } from '@/api/endpoints'
import type { SeatDeck, SeatFeature, SeatKey, SeatMap, SeatMapInput } from '@/api/types'
import { ConfirmModal } from '@/components/ConfirmModal'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { FEATURE_META, cabinStats, emptyDeck, mapTotals, numberRows, pruneDeck, validateSeatMap } from '@/utils/seatMap'
import { addToZone, applyState, cabinSeats, rectangle, removeFromZones, rowSeats, toggleExitRows, toggleFeature, wingFromKeys, type StateOp } from './editorOps'
import { CabinsPanel, FacilitiesPanel, RowsPanel, TailsPanel, ZonesPanel } from './EditorPanels'
import { SEAT_MAP_ENTITY, seatMapHooks, useCabins } from './hooks'
import { Legend } from './SeatMapsPage'
import { SeatMapGrid } from './SeatMapGrid'
import '../flight-schedules/flight-schedules.css'
import './seat-maps.css'

type Tab = 'cabins' | 'facilities' | 'rows' | 'zones' | 'tails'
const TABS: { key: Tab; label: string }[] = [
  { key: 'cabins', label: 'Cabins' },
  { key: 'facilities', label: 'Facilities' },
  { key: 'rows', label: 'Exits & wing' },
  { key: 'zones', label: 'Zones' },
  { key: 'tails', label: 'Tails' },
]

const toInput = (m: SeatMap): SeatMapInput => ({ name: m.name, aircraftCode: m.aircraftCode, hasRow13: m.hasRow13, decks: structuredClone(m.decks), registrations: [...m.registrations] })

export function SeatMapEditorPage() {
  const id = Number(useParams().id)
  const item = seatMapHooks.useItem(id)
  const save = seatMapHooks.useSave()
  const toast = useToast()
  const cabins = useCabins()
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const all = useQuery({ queryKey: [SEAT_MAP_ENTITY, 'list', { pageSize: 1000 }], queryFn: () => seatMapsApi.list({ pageSize: 1000 }) })

  const [draft, setDraft] = useState<SeatMapInput | null>(null)
  const [saved, setSaved] = useState('')
  const [loadedFor, setLoadedFor] = useState<number | null>(null)
  const [deckIndex, setDeckIndex] = useState(0)
  const [tab, setTab] = useState<Tab>('cabins')
  const [selected, setSelected] = useState<Set<SeatKey>>(new Set())
  const [anchor, setAnchor] = useState<SeatKey | null>(null)
  const [focusZone, setFocusZone] = useState<string | null>(null)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [confirmRemoveDeck, setConfirmRemoveDeck] = useState(false)

  // Start editing the loaded map (again after navigating to another one).
  if (item.data && loadedFor !== item.data.id) {
    const input = toInput(item.data)
    setDraft(input)
    setSaved(JSON.stringify(input))
    setLoadedFor(item.data.id)
    setDeckIndex(0)
    setSelected(new Set())
  }
  const dirty = !!draft && JSON.stringify(draft) !== saved
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelected(new Set())
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const others = useMemo(() => (all.data?.items ?? []).filter((m) => m.id !== id), [all.data, id])
  const ctxReady = cabins.loaded && !!models.data && !!fleet.data && !!all.data
  const liveErrors = useMemo(
    () => (draft && ctxReady ? validateSeatMap(draft, { activeCabins: cabins.active, aircraftModels: new Set(models.data!.map((m) => m.code)), aircraft: fleet.data!.items, others }) : {}),
    [draft, ctxReady, cabins.active, models.data, fleet.data, others],
  )
  const errors = { ...liveErrors, ...serverErrors }
  const errorList = [...new Set(Object.values(errors))]

  if (item.error) return <div className="alert alert-danger">{item.error.message} <Link to="/aircraft/seat-maps/layouts">Back to seat maps</Link></div>
  if (!draft) return <div className="text-muted p-3"><i className="fa-solid fa-spinner fa-spin" /> Loading…</div>

  const deck = draft.decks[deckIndex] ?? draft.decks[0]
  const totals = mapTotals(draft.decks)
  const stats = cabinStats(deck)
  const sel = [...selected]

  const setInput = (patch: Partial<SeatMapInput>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d))
    setServerErrors({})
  }
  /** Applies an edit to the current deck, drops what no longer fits, and reports it. */
  const update = (fn: (d: SeatDeck) => SeatDeck, done?: string) => {
    const { deck: next, dropped } = pruneDeck(fn(deck))
    setInput({ decks: draft.decks.map((d, i) => (i === deckIndex ? next : d)) })
    const msg = [done, dropped ? `${dropped} setting${dropped === 1 ? '' : 's'} no longer on the layout cleared` : ''].filter(Boolean).join('. ')
    if (msg) toast.success(msg)
  }

  const select = (keys: SeatKey[], additive: boolean) => setSelected((s) => (additive ? new Set([...s, ...keys]) : new Set(keys)))
  const onSeatClick = (key: SeatKey, e: MouseEvent) => {
    if (e.shiftKey && anchor) select(rectangle(deck, anchor, key), true)
    else if (e.ctrlKey || e.metaKey) setSelected((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n })
    else select([key], false)
    setAnchor(key)
  }
  const onRowClick = (cabinId: string, rowIndex: number, e: MouseEvent) => select(rowSeats(deck, cabinId, rowIndex), e.ctrlKey || e.metaKey || e.shiftKey)
  const onCabinClick = (cabinId: string, e: MouseEvent) => select(cabinSeats(deck, cabinId), e.ctrlKey || e.metaKey || e.shiftKey)

  const stateOp = (op: StateOp, label: string) => {
    const r = applyState(deck, sel, op)
    if (!r.changed) return toast.error(`Nothing to ${label.toLowerCase()} in the selection`)
    update(() => r.deck, `${label}: ${r.changed} seat${r.changed === 1 ? '' : 's'}`)
  }
  const featureOp = (f: SeatFeature) => {
    const r = toggleFeature(deck, sel, f)
    if (!r.changed) return toast.error(`${FEATURE_META[f].label}: ${FEATURE_META[f].rule.toLowerCase()}. None of the selected seats qualify.`)
    update(() => r.deck, `${FEATURE_META[f].label} ${r.added ? 'added to' : 'removed from'} ${r.changed} seat${r.changed === 1 ? '' : 's'}${r.skipped ? ` (${r.skipped} skipped: ${FEATURE_META[f].rule.toLowerCase()})` : ''}`)
  }

  const addDeck = () => {
    const last = numberRows(draft.decks[0], draft.hasRow13).at(-1)?.number ?? 0
    setInput({ decks: [...draft.decks, emptyDeck(Math.min(99, last + 1))] })
    setDeckIndex(1)
    setSelected(new Set())
  }

  const onSave = () =>
    save.mutate(
      { id, input: draft },
      {
        onSuccess: (m) => {
          const input = toInput(m)
          setDraft(input)
          setSaved(JSON.stringify(input))
          toast.success(`“${m.name}” saved: ${Object.entries(m.seatsByCabin).map(([c, n]) => `${c}${n}`).join(' ') || 'no seats'}, ${m.sellableSeats} sellable`)
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setServerErrors(fe)
          else toast.error(e.message)
        },
      },
    )
  const onDiscard = () => {
    setDraft(JSON.parse(saved))
    setServerErrors({})
    setSelected(new Set())
  }

  const modelOptions = models.data ?? []
  return (
    <>
      <div className="d-flex align-items-center gap-2 mb-2">
        <Link className="small" to="/aircraft/seat-maps/layouts"><i className="fa-solid fa-arrow-left" /> Seat maps</Link>
        <h1 className="h5 mb-0 ms-2">Seat Map Editor</h1>
        <Link className="small ms-2" to={`/aircraft/seat-maps/${id}/pricing`}><i className="fa-solid fa-tags" /> Seat pricing</Link>
      </div>
      <div className="panel panel-body mb-3">
        <div className="sme-top">
          <div className="filter-group grow">
            <label htmlFor="sme-name">Seat map name</label>
            <input id="sme-name" className={`input-app${errors.name ? ' is-invalid' : ''}`} maxLength={60} value={draft.name} onChange={(e) => setInput({ name: e.target.value })} />
          </div>
          <div className="filter-group">
            <label htmlFor="sme-model">Model</label>
            <select id="sme-model" className="input-app" value={draft.aircraftCode} disabled={draft.registrations.length > 0} title={draft.registrations.length ? 'Unassign the tails to change the model' : undefined} onChange={(e) => setInput({ aircraftCode: e.target.value })}>
              {modelOptions.map((m) => <option key={m.code} value={m.code}>{m.code} – {m.description}</option>)}
            </select>
          </div>
          <label className="anc-check d-inline-flex align-items-center gap-2 pb-2">
            <input type="checkbox" checked={draft.hasRow13} onChange={(e) => setInput({ hasRow13: e.target.checked })} /> Number row 13
          </label>
          <div className="d-flex align-items-center gap-2 ms-auto pb-1">
            {dirty ? <span className="sme-dirty"><i className="fa-solid fa-circle" style={{ fontSize: 7 }} /> Unsaved changes</span> : <span className="small text-muted">All changes saved</span>}
            <button className="btn-app btn-app-outline" onClick={onDiscard} disabled={!dirty || save.isPending}>Discard</button>
            <button className="btn-app btn-app-primary" onClick={onSave} disabled={!dirty || save.isPending || errorList.length > 0}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save</button>
          </div>
        </div>
        <div className="tl-tabs" role="tablist" aria-label="Decks">
          {draft.decks.map((_, i) => (
            <button key={i} role="tab" aria-selected={deckIndex === i} className={`tl-tab${deckIndex === i ? ' active' : ''}`} onClick={() => { setDeckIndex(i); setSelected(new Set()) }}>
              {i === 0 ? 'Main deck' : 'Upper deck'}
            </button>
          ))}
          {draft.decks.length === 1 ? (
            <button className="tl-tab" onClick={addDeck}><i className="fa-solid fa-plus" /> Upper deck</button>
          ) : (
            <button className="tl-tab text-danger" onClick={() => setConfirmRemoveDeck(true)}><i className="fa-solid fa-trash" /> Remove upper deck</button>
          )}
        </div>
      </div>

      {errorList.length > 0 && (
        <div className="sme-errors" role="alert">
          <strong><i className="fa-solid fa-circle-exclamation" /> Fix before saving:</strong>
          <ul>{errorList.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}

      <div className="sme-body">
        <aside className="panel sme-side">
          <div className="tl-tabs px-2 pt-2" role="tablist" aria-label="Editor sections">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={tab === t.key} className={`tl-tab${tab === t.key ? ' active' : ''}`} onClick={() => setTab(t.key)}>
                {t.label}
                {t.key === 'zones' && deck.zones.length > 0 && ` (${deck.zones.length})`}
                {t.key === 'tails' && draft.registrations.length > 0 && ` (${draft.registrations.length})`}
              </button>
            ))}
          </div>
          <div className="sme-side-body">
            {tab === 'cabins' && <CabinsPanel deck={deck} hasRow13={draft.hasRow13} cabins={cabins.items} update={update} deckIndex={deckIndex} />}
            {tab === 'facilities' && <FacilitiesPanel deck={deck} update={update} />}
            {tab === 'rows' && <RowsPanel deck={deck} hasRow13={draft.hasRow13} update={update} onSelectRows={(refs) => select(refs.flatMap((r) => rowSeats(deck, r.cabinId, r.rowIndex)), false)} />}
            {tab === 'zones' && <ZonesPanel deck={deck} hasRow13={draft.hasRow13} selected={sel} update={update} onSelect={(k) => select(k, false)} focus={focusZone} setFocus={setFocusZone} />}
            {tab === 'tails' && <TailsPanel aircraftCode={draft.aircraftCode} registrations={draft.registrations} seatsByCabin={totals.seatsByCabin} fleet={fleet.data?.items ?? []} others={others} onChange={(registrations) => setInput({ registrations })} />}
          </div>
        </aside>

        <section className="panel" aria-label="Seat map">
          <div className="sme-stats">
            {stats.map((s) => (
              <span key={s.cabinId} className="sme-stat"><strong>{s.seats}</strong>{s.cabinCode}{s.blocked ? ` · ${s.blocked} blocked` : ''}{s.exitRowSeats ? ` · ${s.exitRowSeats} exit-row` : ''}</span>
            ))}
            <span className="sme-stat ms-auto"><strong>{totals.seats}</strong>seats · <strong>{totals.sellableSeats}</strong>sellable{draft.decks.length > 1 ? ' (both decks)' : ''}</span>
          </div>
          <div className="sme-toolbar" role="toolbar" aria-label="Selected seats">
            {sel.length ? (
              <>
                <span className="sel">{sel.length} selected</span>
                <button className="btn-app btn-app-outline" onClick={() => stateOp('block', 'Blocked')}><i className="fa-solid fa-lock" /> Block</button>
                <button className="btn-app btn-app-outline" onClick={() => stateOp('unblock', 'Unblocked')}><i className="fa-solid fa-lock-open" /> Unblock</button>
                <button className="btn-app btn-app-outline" onClick={() => stateOp('remove', 'Removed')}><i className="fa-solid fa-eraser" /> Remove</button>
                <button className="btn-app btn-app-outline" onClick={() => stateOp('restore', 'Restored')}><i className="fa-solid fa-rotate-left" /> Restore</button>
                <button className="btn-app btn-app-outline" onClick={() => stateOp('lav', 'Lavatory')}><i className="fa-solid fa-restroom" /> Lavatory</button>
                <Dropdown>
                  <Dropdown.Toggle as="button" className="btn-app btn-app-outline"><i className="fa-solid fa-star" /> Features</Dropdown.Toggle>
                  <Dropdown.Menu className="small">
                    {(Object.keys(FEATURE_META) as SeatFeature[]).map((f) => (
                      <Dropdown.Item key={f} onClick={() => featureOp(f)}><i className={`fa-solid ${FEATURE_META[f].icon} me-2`} />{FEATURE_META[f].label}<div className="text-muted" style={{ fontSize: '0.72rem' }}>{FEATURE_META[f].rule}</div></Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown>
                <button className="btn-app btn-app-outline" onClick={() => { const r = toggleExitRows(deck, sel); update(() => r.deck, `${r.rows} row${r.rows === 1 ? '' : 's'} ${r.added ? 'marked as exit rows' : 'no longer exit rows'}`) }}><i className="fa-solid fa-person-running" /> Exit row</button>
                <button className="btn-app btn-app-outline" onClick={() => update((d) => wingFromKeys(d, sel, draft.hasRow13), 'Wing set to the selected rows')}><i className="fa-solid fa-plane" /> Wing here</button>
                <Dropdown>
                  <Dropdown.Toggle as="button" className="btn-app btn-app-outline"><i className="fa-solid fa-layer-group" /> Zone</Dropdown.Toggle>
                  <Dropdown.Menu className="small">
                    {deck.zones.map((z) => (
                      <Dropdown.Item key={z.id} onClick={() => update((d) => addToZone(d, sel, z.id), `Added to “${z.name}”`)}>
                        <span className="d-inline-block me-2" style={{ width: 10, height: 10, borderRadius: 3, background: z.color }} />Add to {z.name}
                      </Dropdown.Item>
                    ))}
                    <Dropdown.Item onClick={() => setTab('zones')}><i className="fa-solid fa-plus me-2" />New zone…</Dropdown.Item>
                    <Dropdown.Divider />
                    <Dropdown.Item onClick={() => update((d) => removeFromZones(d, sel), 'Removed from zones')}>Remove from zones</Dropdown.Item>
                  </Dropdown.Menu>
                </Dropdown>
                <button className="btn-app btn-app-outline" onClick={() => setSelected(new Set())}><i className="fa-solid fa-xmark" /> Clear</button>
              </>
            ) : (
              <span className="small text-muted">Click a seat to select it. Shift-click selects a block, Ctrl-click adds seats, and a row number or cabin label selects the row or cabin. Esc clears.</span>
            )}
          </div>
          <div className="sme-canvas">
            <SeatMapGrid deck={deck} hasRow13={draft.hasRow13} cabinNames={cabins.names} selected={selected} focusZone={focusZone} onSeatClick={onSeatClick} onRowClick={onRowClick} onCabinClick={onCabinClick} />
            <Legend />
          </div>
        </section>
      </div>

      <ConfirmModal
        show={confirmRemoveDeck}
        title="Remove Upper Deck"
        confirmLabel="Remove"
        variant="danger"
        onCancel={() => setConfirmRemoveDeck(false)}
        onConfirm={() => {
          setInput({ decks: [draft.decks[0]] })
          setDeckIndex(0)
          setSelected(new Set())
          setConfirmRemoveDeck(false)
        }}
      >
        <p className="mb-0">Remove the upper deck and its {cabinStats(draft.decks[1] ?? emptyDeck()).reduce((n, s) => n + s.seats, 0)} seats? Nothing is saved until you press Save.</p>
      </ConfirmModal>
      <ConfirmModal show={blocker.state === 'blocked'} title="Unsaved Changes" confirmLabel="Leave without saving" variant="danger" onCancel={() => blocker.reset?.()} onConfirm={() => blocker.proceed?.()}>
        <p className="mb-0">You have unsaved changes to “{draft.name}”. Leave and lose them?</p>
      </ConfirmModal>
    </>
  )
}
