import type { ReactNode } from 'react'

/** Seat layouts of the Seat Selection tab (ported from the prototype's four hard-coded aircraft). */

export type AircraftKey = 'b738' | 'dh8q' | 'atr726' | 'a330s2ala'

interface Zone { id: string; label: string; bg: string; col: string }
export const AIRCRAFT_CONFIG: Record<AircraftKey, { label: string; seats: string; zones: Zone[] }> = {
  b738: { label: 'Boeing 737-800', seats: '189 seats · 2 cabins', zones: [{ id: 'z1', bg: '#eff6ff', col: '#1d4ed8', label: 'Z1 Biz' }, { id: 'z2', bg: '#f0fdf4', col: '#059669', label: 'Z2' }, { id: 'z3', bg: '#fffbeb', col: '#d97706', label: 'Z3' }, { id: 'z4', bg: '#f5f3ff', col: '#7c3aed', label: 'Z4' }] },
  dh8q: { label: 'De Havilland Dash 8-Q400', seats: '78 seats · 1 cabin', zones: [{ id: 'z1', bg: '#f0fdf4', col: '#059669', label: 'Z1 Front' }, { id: 'z2', bg: '#fffbeb', col: '#d97706', label: 'Z2 Rear' }] },
  atr726: { label: 'ATR 72-600', seats: '70 seats · 1 cabin', zones: [{ id: 'z1', bg: '#f0fdf4', col: '#059669', label: 'Z1 Front' }, { id: 'z2', bg: '#fffbeb', col: '#d97706', label: 'Z2 Rear' }] },
  a330s2ala: { label: 'Airbus A330-300 S2 ALA', seats: '290 seats · 2 cabins', zones: [{ id: 'z1', bg: '#eff6ff', col: '#1d4ed8', label: 'Z1 Biz' }, { id: 'z2', bg: '#f0fdf4', col: '#059669', label: 'Z2' }, { id: 'z3', bg: '#fffbeb', col: '#d97706', label: 'Z3' }, { id: 'z4', bg: '#f5f3ff', col: '#7c3aed', label: 'Z4' }] },
}
export const AIRCRAFT_KEYS = Object.keys(AIRCRAFT_CONFIG) as AircraftKey[]

export const CURR_SYMBOLS: Record<string, string> = { BDT: '৳', USD: '$', AED: 'AED ', MYR: 'RM ' }

export interface SeatInfo { label: string; icon: string; color: string; bg: string; chargeReason: string | null }

/** Seat type of a seat id, for the hover tooltip. */
export function getSeatTypeInfo(seatId: string): SeatInfo {
  const rowNum = parseInt(seatId)
  const col = seatId.replace(/[0-9]/g, '').toUpperCase()
  const isBizClass = rowNum <= 6 && ['A', 'C', 'D', 'F', 'H', 'K'].includes(col)
  const isFrontRows = !isBizClass && rowNum >= 7 && rowNum <= 10
  const isExitRow = [11, 12, 13, 19, 20, 35, 36].includes(rowNum)
  const isBulkhead = (rowNum === 7 || rowNum === 8) && !isBizClass
  const isWindow = ['A', 'F', 'K'].includes(col)
  const isAisle = ['C', 'D', 'G', 'H'].includes(col)
  if (isBizClass) return { label: 'Business Class Seat', icon: '✦', color: '#1d4ed8', bg: '#eff6ff', chargeReason: 'VIP cabin — wider seat, premium dining & dedicated crew' }
  if (isExitRow && isWindow) return { label: 'Exit Row Window Seat', icon: '🚪', color: '#c2410c', bg: '#ffedd5', chargeReason: 'Extra legroom (38" pitch) + scenic window view' }
  if (isExitRow && isAisle) return { label: 'Exit Row Aisle Seat', icon: '🚪', color: '#c2410c', bg: '#ffedd5', chargeReason: 'Extra legroom (38" pitch) + easy aisle access' }
  if (isExitRow) return { label: 'Extra Legroom Seat', icon: '🚪', color: '#c2410c', bg: '#ffedd5', chargeReason: 'Exit row — up to 38" seat pitch, ideal for tall passengers' }
  if (isBulkhead && isWindow) return { label: 'Bulkhead Window Seat', icon: '🪑', color: '#d97706', bg: '#fffbeb', chargeReason: 'Bulkhead extra legroom + window view' }
  if (isBulkhead) return { label: 'Bulkhead Seat', icon: '🪑', color: '#d97706', bg: '#fffbeb', chargeReason: 'No seat in front — extra legroom, ideal for families' }
  if (isFrontRows && isWindow) return { label: 'Front Window Seat', icon: '⬆', color: '#7c3aed', bg: '#f5f3ff', chargeReason: 'Front cabin — board first, quieter zone + window view' }
  if (isFrontRows && isAisle) return { label: 'Front Aisle Seat', icon: '⬆', color: '#7c3aed', bg: '#f5f3ff', chargeReason: 'Front cabin — board first, easy aisle access' }
  if (isFrontRows) return { label: 'Front Cabin Seat', icon: '⬆', color: '#7c3aed', bg: '#f5f3ff', chargeReason: 'Front cabin — board & deplane first, quieter zone' }
  if (isWindow) return { label: 'Window Seat', icon: '🪟', color: '#059669', bg: '#f0fdf4', chargeReason: 'Guaranteed window view + wall to lean against' }
  if (isAisle) return { label: 'Aisle Seat', icon: '↔', color: '#0369a1', bg: '#f0f9ff', chargeReason: 'Easy aisle access — no climbing over other passengers' }
  return { label: 'Standard Seat', icon: '○', color: '#64748b', bg: '#f1f5f9', chargeReason: null }
}

export function getTier(price: number) {
  if (price === 0) return { cls: 'tier_free', label: 'Free', labelBg: '#dcfce7', labelCol: '#166534' }
  if (price < 500) return { cls: 'tier_low', label: 'Low', labelBg: '#dbeafe', labelCol: '#1d4ed8' }
  if (price < 1500) return { cls: 'tier_mid', label: 'Mid', labelBg: '#fef9c3', labelCol: '#854d0e' }
  if (price < 3000) return { cls: 'tier_high', label: 'High', labelBg: '#ffedd5', labelCol: '#c2410c' }
  return { cls: 'tier_prem', label: 'Premium', labelBg: '#f5f3ff', labelCol: '#6d28d9' }
}

export function formatPriceLabel(price: number, currency: string) {
  const sym = CURR_SYMBOLS[currency] || ''
  if (price === 0) return '0'
  return price >= 1000 ? sym + (price / 1000).toFixed(price % 1000 === 0 ? 0 : 1) + 'k' : sym + price
}

export type RenderSeat = (id: string, biz: boolean, exit: boolean) => ReactNode

const arrowL = <svg width="10" height="10" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" strokeWidth="2" strokeLinecap="round" /></svg>
const arrowR = <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" strokeWidth="2" strokeLinecap="round" /></svg>
const dotL = <svg width="8" height="8" viewBox="0 0 10 10"><path d="M8 5H2M2 5L5 2M2 5L5 8" stroke="white" strokeWidth="2.5" strokeLinecap="round" /></svg>
const dotR = <svg width="8" height="8" viewBox="0 0 10 10"><path d="M2 5H8M8 5L5 2M8 5L5 8" stroke="white" strokeWidth="2.5" strokeLinecap="round" /></svg>
const DOT_STYLE = { position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: 16, height: 16, background: '#dc2626', borderRadius: '50%', border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 40 } as const

const TopExit = ({ top }: { top?: number }) => (
  <>
    <div className="exit_marker exit_top_l" style={top ? { top } : undefined}><div className="exit_btn">{arrowL}</div><span className="exit_label">EXIT</span></div>
    <div className="exit_marker exit_top_r" style={top ? { top } : undefined}><div className="exit_btn">{arrowR}</div><span className="exit_label">EXIT</span></div>
  </>
)
const RearExits = () => (
  <div style={{ position: 'relative', width: '100%', height: 40, marginTop: 8 }}>
    <div className="exit_marker exit_bot_l" style={{ top: 8 }}><span className="exit_label">EXIT</span><div className="exit_btn">{arrowL}</div></div>
    <div className="exit_marker exit_bot_r" style={{ top: 8 }}><span className="exit_label">EXIT</span><div className="exit_btn">{arrowR}</div></div>
  </div>
)
const Galleys = ({ groups }: { groups: string[][] }) => (
  <>{groups.map((g, i) => <div className="galley_group" key={i}>{g.map((t, j) => <div className="galley_item" key={j}>{t}</div>)}</div>)}</>
)
const Wings = ({ top, height }: { top: number; height: number }) => (
  <>
    <div className="wing_left" style={{ top, height }}><span className="wing_text" style={{ WebkitWritingMode: 'vertical-rl', writingMode: 'vertical-rl', transform: 'rotate(180deg)' } as React.CSSProperties}>WING</span></div>
    <div className="wing_right" style={{ top, height }}><span className="wing_text" style={{ WebkitWritingMode: 'vertical-rl', writingMode: 'vertical-rl' } as React.CSSProperties}>WING</span></div>
  </>
)
const starIcon = <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
const usersIcon = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
const userIcon = <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /></svg>

interface EcoZone { id: string; start: number; end: number; color: string; labelBg: string; bg: string }

function EcoRows({ zones, exitRows, skipRow, gapRows, cols, padRight, rowFont, seat, justify }: {
  zones: EcoZone[]; exitRows: Set<number>; skipRow?: number; gapRows?: Set<number>; cols: string[][]; padRight: number; rowFont?: number; seat: RenderSeat; justify?: boolean
}) {
  return (
    <>
      {zones.map((zone) => {
        const rows: ReactNode[] = []
        for (let r = zone.start; r <= zone.end; r++) {
          if (r === skipRow) continue
          const isExit = exitRows.has(r)
          const cls = isExit || gapRows?.has(r) ? 'exit_row' : 'eco_row'
          rows.push(
            <div key={r} className={`seat_row ${cls}`} style={{ position: 'relative', ...(justify ? { justifyContent: 'space-between', padding: '0 4px' } : {}) }}>
              {isExit && (
                <>
                  <div style={{ ...DOT_STYLE, left: -36 }}>{dotL}</div>
                  <div style={{ ...DOT_STYLE, right: -36 }}>{dotR}</div>
                </>
              )}
              {cols.map((group, gi) => (
                <span key={gi} style={{ display: 'contents' }}>
                  <div className="seat_group">{group.map((c) => seat(`${r}${c}`, false, isExit))}</div>
                  {gi < cols.length - 1 && (
                    <div className="row_num" style={rowFont ? { fontSize: rowFont } : undefined}>{r}</div>
                  )}
                </span>
              ))}
            </div>,
          )
        }
        return (
          <div className="zone_wrap" key={zone.id} style={{ paddingRight: padRight, marginBottom: 2 }}>
            <div className="zone_bg" style={{ background: zone.bg }} />
            <div className="zone_stripe" style={{ background: zone.color }} />
            <div className="zone_label" style={{ background: zone.labelBg }}>{`Z${zone.id}`}</div>
            {rows}
          </div>
        )
      })}
    </>
  )
}

const ZONE_COLORS: Record<string, [string, string, string]> = {
  '1': ['#34d399', '#059669', 'rgba(52,211,153,0.06)'],
  '2': ['#34d399', '#059669', 'rgba(52,211,153,0.06)'],
  '3': ['#fbbf24', '#d97706', 'rgba(251,191,36,0.06)'],
  '4': ['#a78bfa', '#7c3aed', 'rgba(167,139,250,0.06)'],
}
const zone = (id: string, start: number, end: number, colorId = id): EcoZone => ({ id, start, end, color: ZONE_COLORS[colorId][0], labelBg: ZONE_COLORS[colorId][1], bg: ZONE_COLORS[colorId][2] })

function B738({ seat }: { seat: RenderSeat }) {
  return (
    <div className="fuselage">
      <div className="cockpit_windows">
        <svg width="188" height="116" viewBox="0 0 125 77" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M63.6313 21.9184V0.918373L96.1313 21.9184L91.6313 36.9184L63.6313 21.9184Z" fill="#1E293B" />
          <path d="M93.6313 38.9184L98.6313 23.4184C104.231 29.0184 111.631 43.7517 114.631 50.4184H98.6313L93.6313 38.9184Z" fill="#334155" />
          <path d="M114.631 53.9184H101.631C103.298 58.7517 107.031 68.9184 108.631 70.9184C110.231 72.9184 113.298 75.085 114.631 75.9184H124.131C122.531 69.1184 117.131 58.4184 114.631 53.9184Z" fill="#475569" />
          <path d="M61.1313 21.9184V0.918373L28.6313 21.9184L33.1313 36.9184L61.1313 21.9184Z" fill="#1E293B" />
          <path d="M31.1313 38.9184L26.1313 23.4184C20.5313 29.0184 13.1313 43.7517 10.1313 50.4184H26.1313L31.1313 38.9184Z" fill="#334155" />
          <path d="M10.1313 53.9184H23.1313C21.4646 58.7517 17.7313 68.9184 16.1313 70.9184C14.5313 72.9184 11.4646 75.085 10.1313 75.9184H0.631302C2.2313 69.1184 7.6313 58.4184 10.1313 53.9184Z" fill="#475569" />
        </svg>
      </div>
      <TopExit />
      <div className="cabin_section">
        <div className="cabin_header biz">{starIcon} Business Class</div>
        <div className="zone_wrap" style={{ paddingRight: 24 }}>
          <div className="zone_stripe" style={{ background: '#60a5fa' }} />
          <div className="zone_label" style={{ background: '#2563eb' }}>Z1</div>
          {[1, 2].map((r) => (
            <div className="seat_row biz_row" key={r}>
              <div className="seat_group biz">{seat(`${r}A`, true, false)}{seat(`${r}C`, true, false)}</div>
              <div className="row_num">{r}</div>
              <div className="seat_group biz">{seat(`${r}D`, true, false)}{seat(`${r}F`, true, false)}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="galley_bar"><Galleys groups={[['GAL', 'LAV'], ['LAV']]} /></div>
      <div className="cabin_section" style={{ position: 'relative' }}>
        <div className="cabin_header">{usersIcon} Economy Class</div>
        <Wings top={180} height={340} />
        <EcoRows zones={[zone('2', 6, 16), zone('3', 17, 23), zone('4', 24, 31)]} exitRows={new Set([14, 15])} skipRow={13} gapRows={new Set([12, 14])} cols={[['A', 'B', 'C'], ['D', 'E', 'F']]} padRight={14} seat={seat} />
      </div>
      <RearExits />
      <div className="tail_section"><Galleys groups={[['LAV'], ['GAL'], ['LAV']]} /></div>
    </div>
  )
}

const turboCockpit = (
  <div className="cockpit_windows" style={{ top: 10 }}>
    <svg width="160" height="100" viewBox="0 0 100 62" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M50 3 L76 20 L72 32 L50 20Z" fill="#1E293B" />
      <path d="M73 33 L78 20C83 26 89 38 91 44H77Z" fill="#334155" />
      <path d="M91 47H79C80 51 82 55 84 56H93C92 52 91 49 91 47Z" fill="#475569" />
      <path d="M50 3 L24 20 L28 32 L50 20Z" fill="#1E293B" />
      <path d="M27 33 L22 20C17 26 11 38 9 44H23Z" fill="#334155" />
      <path d="M9 47H21C20 51 18 55 16 56H7C8 52 9 49 9 47Z" fill="#475569" />
    </svg>
  </div>
)

function Turboprop({ seat, seats, zones, exitRows, wing }: { seat: RenderSeat; seats: number; zones: EcoZone[]; exitRows: Set<number>; wing: { top: number; height: number } }) {
  return (
    <div className="fuselage" style={{ width: 240, minHeight: 700, paddingTop: 160, borderTopLeftRadius: '50% 300px', borderTopRightRadius: '50% 300px' }}>
      {turboCockpit}
      <TopExit top={190} />
      <div className="cabin_section" style={{ position: 'relative' }}>
        <div className="cabin_header" style={{ color: '#374151' }}>{userIcon} Economy Class ({seats} Seats)</div>
        <Wings {...wing} />
        <EcoRows zones={zones} exitRows={exitRows} skipRow={13} cols={[['A', 'B'], ['C', 'D']]} padRight={14} seat={seat} />
      </div>
      <div className="galley_bar"><Galleys groups={[['LAV'], ['GAL']]} /></div>
      <RearExits />
      <div className="tail_section"><Galleys groups={[['LAV'], ['GAL']]} /></div>
    </div>
  )
}

function A330({ seat }: { seat: RenderSeat }) {
  return (
    <div className="fuselage" style={{ width: 380, minHeight: 1400, paddingTop: 200, borderTopLeftRadius: '50% 400px', borderTopRightRadius: '50% 400px' }}>
      <div className="cockpit_windows" style={{ top: 12 }}>
        <svg width="240" height="120" viewBox="0 0 145 78" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M72.5 4V0L100 22 96 36 72.5 22Z" fill="#1E293B" />
          <path d="M97 37L102 22C108 28 116 43 119 50H103Z" fill="#334155" />
          <path d="M119 53H106C108 58 112 68 113 70 115 72 118 75 119 76H129C127 69 122 58 119 53Z" fill="#475569" />
          <path d="M72.5 4V0L45 22 49 36 72.5 22Z" fill="#1E293B" />
          <path d="M48 37L43 22C37 28 29 43 26 50H42Z" fill="#334155" />
          <path d="M26 53H39C37 58 33 68 32 70 30 72 27 75 26 76H16C18 69 23 58 26 53Z" fill="#475569" />
        </svg>
      </div>
      <TopExit top={260} />
      <div className="cabin_section">
        <div className="cabin_header biz">{starIcon} Business Class (S2 — 36 Seats)</div>
        <div className="zone_wrap" style={{ paddingRight: 24 }}>
          <div className="zone_stripe" style={{ background: '#60a5fa' }} />
          <div className="zone_label" style={{ background: '#2563eb' }}>Z1</div>
          {[1, 2, 3, 4, 5, 6].map((r) => (
            <div className="seat_row biz_row" key={r} style={{ justifyContent: 'space-between', padding: '0 4px' }}>
              <div className="seat_group biz">{seat(`${r}A`, true, false)}{seat(`${r}C`, true, false)}</div>
              <div className="row_num">{r}</div>
              <div className="seat_group biz">{seat(`${r}D`, true, false)}{seat(`${r}F`, true, false)}</div>
              <div className="row_num" style={{ visibility: 'hidden' }}>{r}</div>
              <div className="seat_group biz">{seat(`${r}H`, true, false)}{seat(`${r}K`, true, false)}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="galley_bar"><Galleys groups={[['GAL', 'LAV'], ['LAV', 'GAL']]} /></div>
      <div className="cabin_section" style={{ position: 'relative' }}>
        <div className="cabin_header">{usersIcon} Economy Class (ALA — 254 Seats)</div>
        <Wings top={200} height={380} />
        {[zone('2', 10, 21), zone('3', 22, 34), zone('4', 35, 47)].map((z) => {
          const rows: ReactNode[] = []
          for (let r = z.start; r <= z.end; r++) {
            const isExit = new Set([19, 20, 35, 36]).has(r)
            rows.push(
              <div key={r} className={`seat_row ${isExit ? 'exit_row' : 'eco_row'}`} style={{ position: 'relative', justifyContent: 'space-between', padding: '0 4px' }}>
                {isExit && (
                  <>
                    <div style={{ ...DOT_STYLE, left: -36 }}>{dotL}</div>
                    <div style={{ ...DOT_STYLE, right: -36 }}>{dotR}</div>
                  </>
                )}
                <div className="seat_group">{['A', 'B', 'C'].map((c) => seat(`${r}${c}`, false, isExit))}</div>
                <div className="row_num" style={{ fontSize: 9 }}>{r}</div>
                <div className="seat_group">{['D', 'E', 'F'].map((c) => seat(`${r}${c}`, false, isExit))}</div>
                <div className="row_num" style={{ visibility: 'hidden', fontSize: 9 }}>{r}</div>
                <div className="seat_group">{['G', 'H', 'K'].map((c) => seat(`${r}${c}`, false, isExit))}</div>
              </div>,
            )
          }
          return (
            <div className="zone_wrap" key={z.id} style={{ paddingRight: 24, marginBottom: 2 }}>
              <div className="zone_bg" style={{ background: z.bg }} />
              <div className="zone_stripe" style={{ background: z.color }} />
              <div className="zone_label" style={{ background: z.labelBg }}>{`Z${z.id}`}</div>
              {rows}
            </div>
          )
        })}
      </div>
      <RearExits />
      <div className="tail_section"><Galleys groups={[['LAV'], ['GAL'], ['LAV']]} /></div>
    </div>
  )
}

export function SeatMapLayout({ aircraft, seat }: { aircraft: AircraftKey; seat: RenderSeat }) {
  if (aircraft === 'dh8q') return <Turboprop seat={seat} seats={78} zones={[zone('1', 1, 10), zone('2', 11, 20)]} exitRows={new Set([12, 13])} wing={{ top: 100, height: 210 }} />
  if (aircraft === 'atr726') return <Turboprop seat={seat} seats={70} zones={[zone('1', 1, 9), zone('2', 10, 18)]} exitRows={new Set([9, 10])} wing={{ top: 120, height: 210 }} />
  if (aircraft === 'a330s2ala') return <A330 seat={seat} />
  return <B738 seat={seat} />
}
