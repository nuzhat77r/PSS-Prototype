import { Fragment, type MouseEvent } from 'react'
import type { SeatCabin, SeatDeck, SeatFacility, SeatKey } from '@/api/types'
import { FACILITY_META, FEATURE_META, columnGroups, numberRows, rowRefKey, seatKey, seatPosition } from '@/utils/seatMap'

interface Props {
  deck: SeatDeck
  hasRow13: boolean
  cabinNames: Map<string, string>
  selected?: Set<SeatKey>
  /** Zone to emphasise (others are dimmed). */
  focusZone?: string | null
  onSeatClick?: (key: SeatKey, e: MouseEvent) => void
  onRowClick?: (cabinId: string, rowIndex: number, e: MouseEvent) => void
  onCabinClick?: (cabinId: string, e: MouseEvent) => void
  /** Per-seat fill (e.g. price bands); replaces zone colouring when given. */
  paint?: Map<SeatKey, { bg: string; fg: string }>
  /** Extra tooltip text per seat, e.g. its price. */
  note?: Map<SeatKey, string>
}

/** A deck drawn nose-up: facilities between cabins, rows with aisles, exit and wing markers, zone colours. */
export function SeatMapGrid({ deck, hasRow13, cabinNames, selected, focusZone, onSeatClick, onRowClick, onCabinClick, paint, note }: Props) {
  const editable = !!onSeatClick
  const numbers = new Map(numberRows(deck, hasRow13).map((r) => [`${r.cabinId}:${r.rowIndex}`, r.number]))
  const exits = new Set(deck.exitRows.map(rowRefKey))
  const zoneOf = new Map<SeatKey, { id: string; name: string; color: string }>()
  for (const z of deck.zones) for (const k of z.seats) zoneOf.set(k, z)
  const rowOrder = numberRows(deck, hasRow13).map((r) => `${r.cabinId}:${r.rowIndex}`)
  const wingFrom = deck.wing ? rowOrder.indexOf(rowRefKey(deck.wing.from)) : -1
  const wingTo = deck.wing ? rowOrder.indexOf(rowRefKey(deck.wing.to)) : -1

  if (!deck.cabins.length) return <div className="sm-empty"><i className="fa-solid fa-plane" /> No cabins on this deck yet.</div>

  return (
    <div className={`sm-fuselage${focusZone ? ' zone-focus' : ''}`}>
      <div className="sm-nose" aria-hidden="true" />
      <Facilities items={deck.facilities.filter((f) => f.afterCabin === -1)} />
      {deck.cabins.map((c, ci) => (
        <Fragment key={c.id}>
          <section className="sm-cabin" aria-label={`${cabinNames.get(c.cabinCode) ?? c.cabinCode} cabin`}>
            <button type="button" className="sm-cabin-head" onClick={onCabinClick ? (e) => onCabinClick(c.id, e) : undefined} disabled={!onCabinClick} title={onCabinClick ? 'Select the whole cabin' : undefined}>
              <strong>{c.cabinCode}</strong> {cabinNames.get(c.cabinCode) ?? ''} <span>{c.seatFormat}</span>
            </button>
            <ColumnLetters cabin={c} />
            {Array.from({ length: c.rows }, (_, r) => {
              const ref = `${c.id}:${r}`
              const n = numbers.get(ref)
              const idx = rowOrder.indexOf(ref)
              const wing = wingFrom >= 0 && idx >= wingFrom && idx <= wingTo
              const exit = exits.has(ref)
              return (
                <div key={r} className={`sm-row${wing ? ' wing' : ''}${exit ? ' exit' : ''}`}>
                  <span className="sm-exit-mark" aria-hidden="true">{exit && <i className="fa-solid fa-person-running" />}</span>
                  <RowNo n={n} onClick={onRowClick ? (e) => onRowClick(c.id, r, e) : undefined} />
                  {columnGroups(c).map((g, gi) => {
                    const lavAll = g.every((col) => deck.seatStates[seatKey(c.id, r, col)] === 'lav')
                    return (
                      <div key={gi} className="sm-group">
                        {lavAll ? (
                          <SeatButton
                            className="sm-lav"
                            style={{ width: `calc(${g.length} * var(--seat) + ${g.length - 1} * var(--seat-gap))` }}
                            label="LAV"
                            title={`Lavatory, row ${n}`}
                            selected={g.some((col) => selected?.has(seatKey(c.id, r, col)))}
                            onClick={editable ? (e) => onSeatClick!(seatKey(c.id, r, g[0]), e) : undefined}
                          />
                        ) : (
                          g.map((col) => {
                            const key = seatKey(c.id, r, col)
                            const state = deck.seatStates[key]
                            const feats = deck.seatFeatures[key] ?? []
                            const zone = paint ? undefined : zoneOf.get(key)
                            const fill = paint?.get(key)
                            const pos = seatPosition(c, col)
                            if (state === 'removed' && !editable) return <span key={col} className="sm-seat-gap" />
                            const where = pos.window ? 'Window' : pos.aisle ? 'Aisle' : 'Middle'
                            const title = [`${n}${col}`, where, state === 'blocked' ? 'Blocked' : state === 'removed' ? 'Removed (no seat)' : null, exit ? 'Exit row' : null, zone ? `Zone: ${zone.name}` : null, note?.get(key) ?? null, ...feats.map((f) => FEATURE_META[f].label)].filter(Boolean).join(' · ')
                            return (
                              <SeatButton
                                key={col}
                                className={`sm-seat${state ? ` ${state}` : ''}${zone ? ' zoned' : ''}${focusZone && zone?.id !== focusZone ? ' dim' : ''}`}
                                style={fill && state !== 'removed' ? { background: fill.bg, color: fill.fg, borderColor: fill.bg } : zone ? ({ '--zone': zone.color } as React.CSSProperties) : undefined}
                                label={col}
                                title={title}
                                selected={!!selected?.has(key)}
                                onClick={editable ? (e) => onSeatClick!(key, e) : undefined}
                                icons={state === 'blocked' ? ['fa-lock'] : feats.map((f) => FEATURE_META[f].icon)}
                              />
                            )
                          })
                        )}
                      </div>
                    )
                  })}
                  <RowNo n={n} onClick={onRowClick ? (e) => onRowClick(c.id, r, e) : undefined} />
                  <span className="sm-exit-mark right" aria-hidden="true">{exit && <i className="fa-solid fa-person-running fa-flip-horizontal" />}</span>
                </div>
              )
            })}
          </section>
          <Facilities items={deck.facilities.filter((f) => f.afterCabin === ci)} />
        </Fragment>
      ))}
      <div className="sm-tail" aria-hidden="true" />
    </div>
  )
}

function ColumnLetters({ cabin }: { cabin: SeatCabin }) {
  return (
    <div className="sm-row sm-letters" aria-hidden="true">
      <span className="sm-exit-mark" />
      <span className="sm-rowno" />
      {columnGroups(cabin).map((g, gi) => (
        <div key={gi} className="sm-group">
          {g.map((col) => <span key={col} className="sm-letter">{col}</span>)}
        </div>
      ))}
      <span className="sm-rowno" />
      <span className="sm-exit-mark" />
    </div>
  )
}

function RowNo({ n, onClick }: { n?: number; onClick?: (e: MouseEvent) => void }) {
  if (!onClick) return <span className="sm-rowno">{n}</span>
  return <button type="button" className="sm-rowno" onClick={onClick} title={`Select row ${n}`}>{n}</button>
}

function SeatButton({ className, style, label, title, selected, onClick, icons = [] }: { className: string; style?: React.CSSProperties; label: string; title: string; selected: boolean; onClick?: (e: MouseEvent) => void; icons?: string[] }) {
  const content = (
    <>
      <span className="sm-seat-label">{label}</span>
      {icons.length > 0 && <span className="sm-seat-icons">{icons.slice(0, 2).map((i) => <i key={i} className={`fa-solid ${i}`} />)}</span>}
    </>
  )
  if (!onClick) return <span className={className} style={style} title={title}>{content}</span>
  return <button type="button" className={`${className}${selected ? ' selected' : ''}`} style={style} title={title} aria-label={title} aria-pressed={selected} onClick={onClick}>{content}</button>
}

function Facilities({ items }: { items: SeatFacility[] }) {
  if (!items.length) return null
  const at = (side: SeatFacility['side']) => items.filter((f) => f.side === side)
  return (
    <div className="sm-facilities">
      {(['LEFT', 'CENTER', 'RIGHT'] as const).map((side) => (
        <div key={side} className={`sm-fac-slot ${side.toLowerCase()}`}>
          {at(side).map((f) => (
            <span key={f.id} className={`sm-fac ${f.kind.toLowerCase()}`} title={FACILITY_META[f.kind].label}>
              <i className={`fa-solid ${FACILITY_META[f.kind].icon}`} /> {FACILITY_META[f.kind].label}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}
