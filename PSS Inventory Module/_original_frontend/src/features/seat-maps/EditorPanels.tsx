import { useState } from 'react'
import type { AircraftCabin, AircraftConfig, SeatCabin, SeatDeck, SeatFacility, SeatKey, SeatMap } from '@/api/types'
import { FACILITY_META, FORMAT_RE, ZONE_COLORS, cabinStats, columnCount, defaultColumns, describeSeats, numberRows, registrationMismatch, rowRefKey } from '@/utils/seatMap'
import { createZone, deleteCabin, moveCabin, nextId, upsertCabin } from './editorOps'

export type DeckUpdate = (fn: (d: SeatDeck) => SeatDeck, done?: string) => void

// ---------- Cabins ----------

export function CabinsPanel({ deck, hasRow13, cabins, update, deckIndex }: { deck: SeatDeck; hasRow13: boolean; cabins: AircraftCabin[]; update: DeckUpdate; deckIndex: number }) {
  const [editing, setEditing] = useState<SeatCabin | 'new' | null>(null)
  const rows = numberRows(deck, hasRow13)
  const stats = new Map(cabinStats(deck).map((s) => [s.cabinId, s]))
  const range = (id: string) => {
    const r = rows.filter((x) => x.cabinId === id)
    return r.length ? `Rows ${r[0].number}–${r[r.length - 1].number}` : ''
  }
  return (
    <>
      {deckIndex > 0 && (
        <div className="field">
          <label htmlFor="deck-first">Upper deck’s first row</label>
          <input id="deck-first" type="number" min={1} max={99} className="input-app" value={deck.firstRow} onChange={(e) => update((d) => ({ ...d, firstRow: Number(e.target.value) }))} />
        </div>
      )}
      <ul className="sme-list">
        {deck.cabins.map((c, i) => (
          <li key={c.id}>
            <div className="grow">
              <strong>{c.cabinCode}</strong> {cabins.find((x) => x.code === c.cabinCode)?.name} · {c.seatFormat}
              <small>{range(c.id)} · {stats.get(c.id)?.seats ?? 0} seats{stats.get(c.id)?.blocked ? `, ${stats.get(c.id)!.blocked} blocked` : ''}</small>
            </div>
            <button className="action-btn" aria-label={`Move ${c.cabinCode} forward`} disabled={i === 0} onClick={() => update((d) => moveCabin(d, i, -1))}><i className="fa-solid fa-arrow-up" /></button>
            <button className="action-btn" aria-label={`Move ${c.cabinCode} back`} disabled={i === deck.cabins.length - 1} onClick={() => update((d) => moveCabin(d, i, 1))}><i className="fa-solid fa-arrow-down" /></button>
            <button className="action-btn action-btn-edit" aria-label={`Edit ${c.cabinCode} cabin`} onClick={() => setEditing(c)}><i className="fa-solid fa-pencil" /></button>
            <button className="action-btn text-danger" aria-label={`Delete ${c.cabinCode} cabin`} onClick={() => update((d) => deleteCabin(d, i), `Deleted the ${c.cabinCode} cabin`)}><i className="fa-solid fa-trash" /></button>
          </li>
        ))}
      </ul>
      {editing ? (
        <CabinForm
          key={editing === 'new' ? 'new' : editing.id}
          cabin={editing === 'new' ? undefined : editing}
          cabins={cabins}
          onCancel={() => setEditing(null)}
          onSave={(c) => {
            update((d) => upsertCabin(d, editing === 'new' ? { ...c, id: nextId('c', d.cabins.map((x) => x.id)) } : c), editing === 'new' ? `Added the ${c.cabinCode} cabin` : `Updated the ${c.cabinCode} cabin`)
            setEditing(null)
          }}
        />
      ) : (
        <button className="btn-app btn-app-outline w-100" onClick={() => setEditing('new')}><i className="fa-solid fa-plus" /> Add cabin</button>
      )}
      <p className="small text-muted mt-3 mb-0">Rows are numbered front to back across cabins{hasRow13 ? '' : ', skipping 13'}. Changing rows or format keeps every setting that still fits the layout.</p>
    </>
  )
}

function CabinForm({ cabin, cabins, onSave, onCancel }: { cabin?: SeatCabin; cabins: AircraftCabin[]; onSave: (c: SeatCabin) => void; onCancel: () => void }) {
  const [v, setV] = useState<SeatCabin>(cabin ?? { id: '', cabinCode: cabins.find((c) => c.status === 'active')?.code ?? 'Y', rows: 10, seatFormat: '3-3', columns: defaultColumns('3-3') })
  const [letters, setLetters] = useState(v.columns.join(''))
  const formatOk = FORMAT_RE.test(v.seatFormat) && columnCount(v.seatFormat) <= 12
  const cols = letters.toUpperCase().replace(/[^A-Z]/g, '').split('')
  const colsOk = formatOk && cols.length === columnCount(v.seatFormat) && new Set(cols).size === cols.length
  const rowsOk = Number.isInteger(v.rows) && v.rows >= 1 && v.rows <= 60
  const setFormat = (f: string) => {
    setV({ ...v, seatFormat: f })
    // Letters follow the format unless they were customised for the old one.
    if (FORMAT_RE.test(f) && (letters === defaultColumns(v.seatFormat).join('') || !letters)) setLetters(defaultColumns(f).join(''))
  }
  const choices = cabins.filter((c) => c.status === 'active' || c.code === cabin?.cabinCode)
  return (
    <div className="panel panel-body" style={{ background: 'var(--gray-50)' }}>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="cab-code">Cabin</label>
          <select id="cab-code" className="input-app" value={v.cabinCode} onChange={(e) => setV({ ...v, cabinCode: e.target.value })}>
            {choices.map((c) => <option key={c.code} value={c.code}>{c.code} – {c.name}{c.status === 'active' ? '' : ' (inactive)'}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cab-rows">Rows</label>
          <input id="cab-rows" type="number" min={1} max={60} className={`input-app${rowsOk ? '' : ' is-invalid'}`} value={v.rows} onChange={(e) => setV({ ...v, rows: Number(e.target.value) })} />
          {!rowsOk && <div className="field-error">1–60 rows</div>}
        </div>
        <div className="field">
          <label htmlFor="cab-format">Seat format</label>
          <input id="cab-format" className={`input-app${formatOk ? '' : ' is-invalid'}`} value={v.seatFormat} onChange={(e) => setFormat(e.target.value.trim())} />
          {formatOk ? <div className="field-hint">{columnCount(v.seatFormat)} across, {v.rows * columnCount(v.seatFormat)} seats</div> : <div className="field-error">Like 3-3, 2-4-2 (max 12 across)</div>}
        </div>
        <div className="field">
          <label htmlFor="cab-cols">Column letters</label>
          <input id="cab-cols" className={`input-app${colsOk ? '' : ' is-invalid'}`} value={letters} onChange={(e) => setLetters(e.target.value.toUpperCase())} />
          {colsOk ? <div className="field-hint">Default skips I</div> : <div className="field-error">{formatOk ? `${columnCount(v.seatFormat)} different letters` : '—'}</div>}
        </div>
      </div>
      <div className="d-flex gap-2 justify-content-end">
        <button className="btn-app btn-app-outline" onClick={onCancel}>Cancel</button>
        <button className="btn-app btn-app-primary" disabled={!formatOk || !colsOk || !rowsOk} onClick={() => onSave({ ...v, columns: cols })}>{cabin ? 'Apply' : 'Add cabin'}</button>
      </div>
    </div>
  )
}

// ---------- Facilities ----------

export function FacilitiesPanel({ deck, update }: { deck: SeatDeck; update: DeckUpdate }) {
  const [v, setV] = useState<Omit<SeatFacility, 'id'>>({ afterCabin: -1, kind: 'LAV', side: 'LEFT' })
  const positionLabel = (i: number) => (i === -1 ? `Front${deck.cabins[0] ? ` (before ${deck.cabins[0].cabinCode})` : ''}` : i === deck.cabins.length - 1 ? `Rear (after ${deck.cabins[i].cabinCode})` : `Between ${deck.cabins[i].cabinCode} and ${deck.cabins[i + 1].cabinCode}`)
  const taken = deck.facilities.some((f) => f.afterCabin === v.afterCabin && f.side === v.side)
  const positions = [-1, ...deck.cabins.map((_, i) => i)]
  if (!deck.cabins.length) return <p className="small text-muted mb-0">Add a cabin first.</p>
  return (
    <>
      {positions.map((p) => {
        const items = deck.facilities.filter((f) => f.afterCabin === p)
        if (!items.length) return null
        return (
          <div key={p} className="mb-2">
            <div className="small fw-semibold text-muted mb-1">{positionLabel(p)}</div>
            <ul className="sme-list mb-0">
              {items.map((f) => (
                <li key={f.id}>
                  <i className={`fa-solid ${FACILITY_META[f.kind].icon} text-muted`} />
                  <span className="grow">{FACILITY_META[f.kind].label} · {f.side.toLowerCase()}</span>
                  <button className="action-btn text-danger" aria-label={`Remove ${FACILITY_META[f.kind].label}`} onClick={() => update((d) => ({ ...d, facilities: d.facilities.filter((x) => x.id !== f.id) }))}><i className="fa-solid fa-trash" /></button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      <div className="panel panel-body mt-3" style={{ background: 'var(--gray-50)' }}>
        <div className="field">
          <label htmlFor="fac-pos">Where</label>
          <select id="fac-pos" className="input-app" value={v.afterCabin} onChange={(e) => setV({ ...v, afterCabin: Number(e.target.value) })}>
            {positions.map((p) => <option key={p} value={p}>{positionLabel(p)}</option>)}
          </select>
        </div>
        <div className="field-grid">
          <div className="field">
            <label htmlFor="fac-kind">What</label>
            <select id="fac-kind" className="input-app" value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as SeatFacility['kind'] })}>
              {Object.entries(FACILITY_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="fac-side">Side</label>
            <select id="fac-side" className="input-app" value={v.side} onChange={(e) => setV({ ...v, side: e.target.value as SeatFacility['side'] })}>
              <option value="LEFT">Left</option><option value="CENTER">Centre</option><option value="RIGHT">Right</option>
            </select>
          </div>
        </div>
        {taken && <div className="field-error mb-2">Something is already on that side there</div>}
        <button className="btn-app btn-app-primary w-100" disabled={taken} onClick={() => update((d) => ({ ...d, facilities: [...d.facilities, { ...v, id: nextId('f', d.facilities.map((f) => f.id)) }] }), `Added ${FACILITY_META[v.kind].label.toLowerCase()}`)}>
          <i className="fa-solid fa-plus" /> Add
        </button>
      </div>
    </>
  )
}

// ---------- Exit rows & wing ----------

export function RowsPanel({ deck, hasRow13, update, onSelectRows }: { deck: SeatDeck; hasRow13: boolean; update: DeckUpdate; onSelectRows: (refs: { cabinId: string; rowIndex: number }[]) => void }) {
  const rows = numberRows(deck, hasRow13)
  const num = new Map(rows.map((r) => [`${r.cabinId}:${r.rowIndex}`, r.number]))
  const exits = [...deck.exitRows].sort((a, b) => (num.get(rowRefKey(a)) ?? 0) - (num.get(rowRefKey(b)) ?? 0))
  const setWing = (end: 'from' | 'to', ref: string) => {
    const r = rows.find((x) => `${x.cabinId}:${x.rowIndex}` === ref)
    if (!r) return
    const at = { cabinId: r.cabinId, rowIndex: r.rowIndex }
    update((d) => ({ ...d, wing: { from: end === 'from' ? at : d.wing?.from ?? at, to: end === 'to' ? at : d.wing?.to ?? at } }))
  }
  if (!rows.length) return <p className="small text-muted mb-0">Add a cabin first.</p>
  return (
    <>
      <div className="field-label">Exit rows</div>
      {exits.length ? (
        <ul className="sme-list">
          {exits.map((r) => (
            <li key={rowRefKey(r)}>
              <i className="fa-solid fa-person-running text-danger" />
              <button type="button" className="btn btn-link btn-sm p-0 grow text-start" onClick={() => onSelectRows([r])}>Row {num.get(rowRefKey(r))}</button>
              <button className="action-btn text-danger" aria-label={`Remove exit row ${num.get(rowRefKey(r))}`} onClick={() => update((d) => ({ ...d, exitRows: d.exitRows.filter((x) => rowRefKey(x) !== rowRefKey(r)) }))}><i className="fa-solid fa-xmark" /></button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small text-muted">None yet.</p>
      )}
      <p className="small text-muted">Select seats in a row, then use <strong>Exit row</strong> in the toolbar. Exit-row seats keep their seats, as on the aircraft.</p>
      <div className="field-label mt-3">Wing</div>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="wing-from">From row</label>
          <select id="wing-from" className="input-app" value={deck.wing ? rowRefKey(deck.wing.from) : ''} onChange={(e) => setWing('from', e.target.value)}>
            <option value="" disabled>—</option>
            {rows.map((r) => <option key={`${r.cabinId}:${r.rowIndex}`} value={`${r.cabinId}:${r.rowIndex}`}>{r.number}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="wing-to">To row</label>
          <select id="wing-to" className="input-app" value={deck.wing ? rowRefKey(deck.wing.to) : ''} onChange={(e) => setWing('to', e.target.value)}>
            <option value="" disabled>—</option>
            {rows.map((r) => <option key={`${r.cabinId}:${r.rowIndex}`} value={`${r.cabinId}:${r.rowIndex}`}>{r.number}</option>)}
          </select>
        </div>
      </div>
      {deck.wing && <button className="btn-app btn-app-outline" onClick={() => update((d) => ({ ...d, wing: null }))}><i className="fa-solid fa-xmark" /> Remove wing</button>}
    </>
  )
}

// ---------- Zones ----------

export function ZonesPanel({ deck, hasRow13, selected, update, onSelect, focus, setFocus }: { deck: SeatDeck; hasRow13: boolean; selected: SeatKey[]; update: DeckUpdate; onSelect: (keys: SeatKey[]) => void; focus: string | null; setFocus: (id: string | null) => void }) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(ZONE_COLORS[deck.zones.length % ZONE_COLORS.length])
  const numbers = new Map(numberRows(deck, hasRow13).map((r) => [`${r.cabinId}:${r.rowIndex}`, r.number]))
  const dup = deck.zones.some((z) => z.name.toLowerCase() === name.trim().toLowerCase())
  return (
    <>
      {deck.zones.length ? (
        <ul className="sme-list">
          {deck.zones.map((z) => (
            <li key={z.id} className={focus === z.id ? 'on' : ''}>
              <span className="swatch" style={{ width: 14, height: 14, borderRadius: 4, background: z.color, flex: 'none' }} />
              <div className="grow">
                <input aria-label="Zone name" className="input-app py-0" style={{ height: 26 }} maxLength={30} value={z.name} onChange={(e) => update((d) => ({ ...d, zones: d.zones.map((x) => (x.id === z.id ? { ...x, name: e.target.value } : x)) }))} />
                <small>{describeSeats(z.seats, numbers)}</small>
              </div>
              <button className="action-btn" title="Select its seats" aria-label={`Select seats of ${z.name}`} onClick={() => onSelect(z.seats)}><i className="fa-solid fa-object-group" /></button>
              <button className="action-btn" title={focus === z.id ? 'Show all zones' : 'Highlight'} aria-pressed={focus === z.id} aria-label={`Highlight ${z.name}`} onClick={() => setFocus(focus === z.id ? null : z.id)}><i className="fa-solid fa-eye" /></button>
              <button className="action-btn text-danger" aria-label={`Delete zone ${z.name}`} onClick={() => update((d) => ({ ...d, zones: d.zones.filter((x) => x.id !== z.id) }), `Deleted zone “${z.name}”`)}><i className="fa-solid fa-trash" /></button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small text-muted">No zones yet. Zones group seats for pricing and blocking, e.g. “Extra legroom”.</p>
      )}
      <div className="panel panel-body" style={{ background: 'var(--gray-50)' }}>
        <div className="field">
          <label htmlFor="zone-name">New zone from the {selected.length} selected seat{selected.length === 1 ? '' : 's'}</label>
          <input id="zone-name" className={`input-app${dup ? ' is-invalid' : ''}`} maxLength={30} placeholder="Zone name" value={name} onChange={(e) => setName(e.target.value)} />
          {dup && <div className="field-error">A zone with that name exists</div>}
        </div>
        <div className="sme-swatches mb-3" role="radiogroup" aria-label="Zone colour">
          {ZONE_COLORS.map((c) => <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} className={color === c ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} />)}
        </div>
        <button
          className="btn-app btn-app-primary w-100"
          disabled={!selected.length || !name.trim() || dup}
          onClick={() => {
            update((d) => createZone(d, selected, name, color), `Zone “${name.trim()}” created`)
            setName('')
            setColor(ZONE_COLORS[(deck.zones.length + 1) % ZONE_COLORS.length])
          }}
        >
          <i className="fa-solid fa-plus" /> Create zone
        </button>
        <p className="small text-muted mt-2 mb-0">A seat belongs to one zone; adding it to another moves it.</p>
      </div>
    </>
  )
}

// ---------- Tails ----------

export function TailsPanel({ aircraftCode, registrations, seatsByCabin, fleet, others, onChange }: { aircraftCode: string; registrations: string[]; seatsByCabin: Record<string, number>; fleet: AircraftConfig[]; others: Pick<SeatMap, 'id' | 'name' | 'registrations'>[]; onChange: (regs: string[]) => void }) {
  const tails = fleet.filter((a) => a.aircraftCode === aircraftCode)
  const layout = Object.entries(seatsByCabin).map(([c, n]) => `${c}${n}`).join(' ') || 'no seats'
  if (!tails.length) return <p className="small text-muted mb-0">No {aircraftCode} aircraft in Aircraft Configuration.</p>
  return (
    <>
      <p className="small text-muted">A tail can fly this layout when its configured seats per cabin match it (layout: <strong>{layout}</strong>).</p>
      <ul className="sme-list">
        {tails.map((a) => {
          const on = registrations.includes(a.registration)
          const owner = others.find((o) => o.registrations.includes(a.registration))
          const mismatch = registrationMismatch(seatsByCabin, a)
          const configured = a.cabins.length ? a.cabins.map((c) => `${c.cabinCode}${c.seats}`).join(' ') : `${a.totalSeats} seats`
          const disabled = !on && (!!owner || mismatch.length > 0)
          return (
            <li key={a.id} className={on ? 'on' : ''}>
              <input type="checkbox" id={`tail-${a.id}`} checked={on} disabled={disabled} onChange={() => onChange(on ? registrations.filter((r) => r !== a.registration) : [...registrations, a.registration].sort())} />
              <label htmlFor={`tail-${a.id}`} className="grow mb-0">
                <strong>{a.registration}</strong>{a.status !== 'active' && <span className="state-tag cancelled">Inactive</span>}
                <small>Configured {configured}</small>
                {owner && !on && <small className="text-muted">Flies “{owner.name}”</small>}
                {mismatch.length > 0 && <small className="text-danger">{mismatch.join('; ')}</small>}
                {!owner && !mismatch.length && <small className="text-success"><i className="fa-solid fa-check" /> Matches</small>}
              </label>
            </li>
          )
        })}
      </ul>
    </>
  )
}
