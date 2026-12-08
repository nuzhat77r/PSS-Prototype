import { Fragment } from 'react'
import type { InvSeatMap } from '@/api/inventory'
import { formatPriceLabel, getTier } from './meta'
import { columnGroups, maxAbreast, rowNumbers, type SeatPriceData } from './seatmap'


const ARROW_L = (
  <svg width="10" height="10" viewBox="0 0 10 10">
    <path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
const ARROW_R = (
  <svg width="10" height="10" viewBox="0 0 10 10">
    <path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
const ROW_EXIT_STYLE = (side: 'left' | 'right'): React.CSSProperties => ({
  position: 'absolute', [side]: -36, top: '50%', transform: 'translateY(-50%)', width: 16, height: 16, background: '#dc2626', borderRadius: '50%', border: '2px solid #fff',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 40,
})
const BIZ_CABINS = new Set(['F', 'J', 'C'])
const CABIN_TITLE: Record<string, string> = { F: 'First Class', J: 'Business Class', C: 'Business Class', W: 'Premium Economy' }

/** Width class of the design's three fuselages: 2-2 turboprops (240px), 3-3 narrow-body (CSS 270px), wide-body (380px). */
function fuselageStyle(abreast: number): { fus?: React.CSSProperties; cockpit: 'small' | 'b737' | 'wide'; exitTop?: number; spread: boolean } {
  if (abreast <= 4)
    return { fus: { width: 240, minHeight: 700, paddingTop: 160, borderTopLeftRadius: '50% 300px', borderTopRightRadius: '50% 300px' }, cockpit: 'small', exitTop: 190, spread: false }
  if (abreast <= 6) return { cockpit: 'b737', spread: false }
  return { fus: { width: 380, minHeight: 1400, paddingTop: 200, borderTopLeftRadius: '50% 400px', borderTopRightRadius: '50% 400px' }, cockpit: 'wide', exitTop: 260, spread: true }
}

function Cockpit({ kind }: { kind: 'small' | 'b737' | 'wide' }) {
  if (kind === 'small')
    return (
      <div className="cockpit_windows" style={{ top: 10 }}>
        <svg width="160" height="100" viewBox="0 0 100 62" fill="none">
          <path d="M50 3 L76 20 L72 32 L50 20Z" fill="#1E293B" />
          <path d="M73 33 L78 20C83 26 89 38 91 44H77Z" fill="#334155" />
          <path d="M91 47H79C80 51 82 55 84 56H93C92 52 91 49 91 47Z" fill="#475569" />
          <path d="M50 3 L24 20 L28 32 L50 20Z" fill="#1E293B" />
          <path d="M27 33 L22 20C17 26 11 38 9 44H23Z" fill="#334155" />
          <path d="M9 47H21C20 51 18 55 16 56H7C8 52 9 49 9 47Z" fill="#475569" />
        </svg>
      </div>
    )
  if (kind === 'wide')
    return (
      <div className="cockpit_windows" style={{ top: 12 }}>
        <svg width="240" height="120" viewBox="0 0 145 78" fill="none">
          <path d="M72.5 4V0L100 22 96 36 72.5 22Z" fill="#1E293B" />
          <path d="M97 37L102 22C108 28 116 43 119 50H103Z" fill="#334155" />
          <path d="M119 53H106C108 58 112 68 113 70 115 72 118 75 119 76H129C127 69 122 58 119 53Z" fill="#475569" />
          <path d="M72.5 4V0L45 22 49 36 72.5 22Z" fill="#1E293B" />
          <path d="M48 37L43 22C37 28 29 43 26 50H42Z" fill="#334155" />
          <path d="M26 53H39C37 58 33 68 32 70 30 72 27 75 26 76H16C18 69 23 58 26 53Z" fill="#475569" />
        </svg>
      </div>
    )
  return (
    <div className="cockpit_windows">
      <svg width="188" height="116" viewBox="0 0 125 77" fill="none">
        <path d="M63.6313 21.9184V0.918373L96.1313 21.9184L91.6313 36.9184L63.6313 21.9184Z" fill="#1E293B" />
        <path d="M93.6313 38.9184L98.6313 23.4184C104.231 29.0184 111.631 43.7517 114.631 50.4184H98.6313L93.6313 38.9184Z" fill="#334155" />
        <path d="M114.631 53.9184H101.631C103.298 58.7517 107.031 68.9184 108.631 70.9184C110.231 72.9184 113.298 75.085 114.631 75.9184H124.131C122.531 69.1184 117.131 58.4184 114.631 53.9184Z" fill="#475569" />
        <path d="M61.1313 21.9184V0.918373L28.6313 21.9184L33.1313 36.9184L61.1313 21.9184Z" fill="#1E293B" />
        <path d="M31.1313 38.9184L26.1313 23.4184C20.5313 29.0184 13.1313 43.7517 10.1313 50.4184H26.1313L31.1313 38.9184Z" fill="#334155" />
        <path d="M10.1313 53.9184H23.1313C21.4646 58.7517 17.7313 68.9184 16.1313 70.9184C14.5313 72.9184 11.4646 75.085 10.1313 75.9184H0.631302C2.2313 69.1184 7.6313 58.4184 10.1313 53.9184Z" fill="#475569" />
      </svg>
    </div>
  )
}

interface Props {
  map: InvSeatMap
  seatPrices: Record<string, SeatPriceData>
  selected: Set<string>
  onToggle: (seat: string) => void
  onHover: (seat: string | null, e?: React.MouseEvent) => void
}

/** The design's vertical seat map (fuselage, cabins, zones, exit rows, wings, galleys), drawn from an Inventory seat map. */
export function SeatMapView({ map, seatPrices, selected, onToggle, onHover }: Props) {
  const rows = rowNumbers(map)
  const layout = fuselageStyle(maxAbreast(map))

  const seat = (id: string, biz: boolean, exit: boolean) => {
    const p = seatPrices[id]
    const tier = p ? getTier(p.price) : null
    return (
      <button
        key={id}
        className={`seatb ${biz ? 'biz' : 'eco'} ${tier ? tier.cls : ''} ${selected.has(id) ? 'selected' : ''} ${exit ? 'exit_r' : ''}`}
        data-seat={id}
        title={id + (p ? ` — ${p.passengerType || 'All'}: ${p.currency}${p.price}` : ' — No price set')}
        onClick={() => onToggle(id)}
        onMouseEnter={(e) => onHover(id, e)}
        onMouseMove={(e) => onHover(id, e)}
        onMouseLeave={() => onHover(null)}
      >
        {p ? (
          <>
            <span className="seat_lbl small">{id}</span>
            <span className="seat_price_lbl">{formatPriceLabel(p.price, p.currency)}</span>
          </>
        ) : (
          <span className="seat_lbl">{id}</span>
        )}
      </button>
    )
  }

  const cabinsOut: React.ReactNode[] = []
  map.decks.forEach((deck, di) => {
    const exits = new Set((deck.exitRows ?? []).map((e) => `${e.cabinId}:${e.rowIndex}`))
    const zoneOfSeat = new Map<string, number>()
    ;(deck.zones ?? []).forEach((z, zi) => z.seats.forEach((s) => zoneOfSeat.set(s, zi)))
    deck.cabins.forEach((c, ci) => {
      if (ci > 0 || di > 0) {
        const fac = (deck.facilities ?? []).filter((f) => f.afterCabin === ci - 1 && f.kind !== 'DOOR')
        const left = fac.filter((f) => f.side !== 'RIGHT').map((f) => (f.kind === 'GALLEY' ? 'GAL' : f.kind === 'LAV' ? 'LAV' : f.kind.slice(0, 3)))
        const right = fac.filter((f) => f.side === 'RIGHT').map((f) => (f.kind === 'LAV' ? 'LAV' : f.kind.slice(0, 3)))
        cabinsOut.push(
          <div key={`g${di}-${ci}`} className="galley_bar">
            <div className="galley_group">
              {(left.length ? left : ['GAL', 'LAV']).map((t, i) => (
                <div key={i} className="galley_item">
                  {t}
                </div>
              ))}
            </div>
            <div className="galley_group">
              {(right.length ? right : ['LAV']).map((t, i) => (
                <div key={i} className="galley_item">
                  {t}
                </div>
              ))}
            </div>
          </div>,
        )
      }
      const biz = BIZ_CABINS.has(c.cabinCode)
      const groups = columnGroups(c)
      // Consecutive rows that share a zone form one zone_wrap (the design's Z1/Z2… stripes).
      const runs: { zone: number | null; rows: number[] }[] = []
      for (let r = 0; r < c.rows; r++) {
        const z = c.columns.map((col) => zoneOfSeat.get(`${c.id}:${r}:${col}`)).find((v) => v !== undefined) ?? null
        const last = runs[runs.length - 1]
        if (last && last.zone === z) last.rows.push(r)
        else runs.push({ zone: z, rows: [r] })
      }
      const rowH = biz ? 56 : 38
      const wing = deck.wing && deck.wing.from.cabinId === c.id ? deck.wing : null
      cabinsOut.push(
        <div key={`c${di}-${ci}`} className="cabin_section" style={{ position: 'relative' }}>
          <div className={`cabin_header${biz ? ' biz' : ''}`}>
            {biz ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            ) : (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            )}
            {CABIN_TITLE[c.cabinCode] ?? 'Economy Class'}
          </div>
          {wing && (
            <>
              <div className="wing_left" style={{ top: 30 + wing.from.rowIndex * rowH, height: (wing.to.rowIndex - wing.from.rowIndex + 1) * rowH }}>
                <span className="wing_text" style={{ WebkitWritingMode: 'vertical-rl', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
                  WING
                </span>
              </div>
              <div className="wing_right" style={{ top: 30 + wing.from.rowIndex * rowH, height: (wing.to.rowIndex - wing.from.rowIndex + 1) * rowH }}>
                <span className="wing_text" style={{ WebkitWritingMode: 'vertical-rl', writingMode: 'vertical-rl' }}>
                  WING
                </span>
              </div>
            </>
          )}
          {runs.map((run, ri) => {
            const z = run.zone !== null ? (deck.zones ?? [])[run.zone] : null
            return (
              <div key={ri} className="zone_wrap" style={{ paddingRight: biz || layout.spread ? 24 : 14, marginBottom: 2 }}>
                {z && (
                  <>
                    <div className="zone_bg" style={{ background: `${z.color}0f` }} />
                    <div className="zone_stripe" style={{ background: z.color }} />
                    <div className="zone_label" style={{ background: z.color }}>
                      Z{run.zone! + 1}
                    </div>
                  </>
                )}
                {run.rows.map((r) => {
                  const num = rows.get(`${c.id}:${r}`)!
                  const exit = exits.has(`${c.id}:${r}`)
                  return (
                    <div
                      key={r}
                      className={`seat_row ${biz ? 'biz_row' : exit ? 'exit_row' : 'eco_row'}`}
                      style={layout.spread ? { position: 'relative', justifyContent: 'space-between', padding: '0 4px' } : { position: 'relative' }}
                    >
                      {exit && (
                        <>
                          <div style={ROW_EXIT_STYLE('left')}>{ARROW_L}</div>
                          <div style={ROW_EXIT_STYLE('right')}>{ARROW_R}</div>
                        </>
                      )}
                      {groups.map((g, gi) => (
                        <Fragment key={gi}>
                          {gi > 0 && (
                            <div className="row_num" style={gi > 1 ? { visibility: 'hidden' } : undefined}>
                              {num}
                            </div>
                          )}
                          <div className={`seat_group${biz ? ' biz' : ''}`}>
                            {g.map((col) =>
                              deck.seatStates?.[`${c.id}:${r}:${col}`] ? (
                                <div key={col} className={`seatb ${biz ? 'biz' : 'eco'}`} style={{ visibility: 'hidden' }} />
                              ) : (
                                seat(`${num}${col}`, biz, exit)
                              ),
                            )}
                          </div>
                        </Fragment>
                      ))}
                      {groups.length === 1 && <div className="row_num">{num}</div>}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>,
      )
    })
  })

  return (
    <div className="fuselage" style={layout.fus}>
      <Cockpit kind={layout.cockpit} />
      <div className="exit_marker exit_top_l" style={layout.exitTop ? { top: layout.exitTop } : undefined}>
        <div className="exit_btn">{ARROW_L}</div>
        <span className="exit_label">EXIT</span>
      </div>
      <div className="exit_marker exit_top_r" style={layout.exitTop ? { top: layout.exitTop } : undefined}>
        <div className="exit_btn">{ARROW_R}</div>
        <span className="exit_label">EXIT</span>
      </div>
      {cabinsOut}
      <div style={{ position: 'relative', width: '100%', height: 40, marginTop: 8 }}>
        <div className="exit_marker exit_bot_l" style={{ top: 8 }}>
          <span className="exit_label">EXIT</span>
          <div className="exit_btn">{ARROW_L}</div>
        </div>
        <div className="exit_marker exit_bot_r" style={{ top: 8 }}>
          <span className="exit_label">EXIT</span>
          <div className="exit_btn">{ARROW_R}</div>
        </div>
      </div>
      <div className="tail_section">
        <div className="galley_group">
          <div className="galley_item">LAV</div>
        </div>
        <div className="galley_group">
          <div className="galley_item">GAL</div>
        </div>
        <div className="galley_group">
          <div className="galley_item">LAV</div>
        </div>
      </div>
    </div>
  )
}
