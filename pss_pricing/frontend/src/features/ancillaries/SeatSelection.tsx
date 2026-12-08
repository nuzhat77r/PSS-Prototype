import { useMemo, useState } from 'react'
import { ApiError } from '@/api/client'
import { useAircraftTypes, useSeatMaps, type InvSeatMap } from '@/api/inventory'
import { seatMapPrices, type CurrencyRef, type PaxTypeRef, type SeatMapPrice } from './api'
import { CURR_SYMBOLS, getTier } from './meta'
import type { CityPairOpt } from './model'
import { SeatMapView } from './SeatMapView'
import { totalRows, type SeatPriceData } from './seatmap'

export type SeatNotify = (msg: string, type: 'success' | 'info' | 'error') => void

interface Draft {
  seats: Record<string, SeatPriceData>
  /** null = every city pair (nothing chosen yet / stored as "all routes") */
  cityPairs: string[] | null
}

const fromRecord = (r: SeatMapPrice | undefined): Draft => ({
  seats: Object.fromEntries((r?.seats ?? []).map((s) => [s.seat, { price: s.price, currency: s.currency, passengerType: s.paxType || '' }])),
  cityPairs: r && r.cityPairs.length ? r.cityPairs : null,
})

const seatSort = (a: string, b: string) => {
  const na = parseInt(a, 10)
  const nb = parseInt(b, 10)
  return na !== nb ? na - nb : a.localeCompare(b)
}

function fmtSaved(iso: string | undefined) {
  if (!iso) return 'Not saved yet'
  const d = new Date(iso)
  const m = d.toLocaleString('en-GB', { month: 'short' })
  return `${String(d.getDate()).padStart(2, '0')} ${m} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

interface Props {
  cityPairs: CityPairOpt[]
  paxTypes: PaxTypeRef[]
  currencies: CurrencyRef[]
  notify: SeatNotify
}

/** Ancillaries.html › Seat Selection: seat map (from Inventory) + Seat Price Editor + City Pairs (prices stored in Pricing). */
export function SeatSelection({ cityPairs, paxTypes, currencies, notify }: Props) {
  const { data: maps, isLoading, error } = useSeatMaps()
  const { data: types } = useAircraftTypes()
  const { data: records } = seatMapPrices.useAll()
  const save = seatMapPrices.useSave()
  const [mapId, setMapId] = useState<number | null>(null)
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [view, setView] = useState<'horizontal' | 'vertical'>('horizontal')
  const [paxType, setPaxType] = useState('')
  const [priceIn, setPriceIn] = useState('')
  const [currency, setCurrency] = useState('BDT')
  const [cpSearch, setCpSearch] = useState('')
  const [tip, setTip] = useState<{ seat: string; x: number; y: number } | null>(null)

  const sortedMaps = useMemo(() => [...(maps ?? [])].sort((a, b) => a.id - b.id), [maps])
  const map: InvSeatMap | undefined = sortedMaps.find((m) => m.id === mapId) ?? sortedMaps[0]
  const record = records?.items.find((r) => r.seatMapId === map?.id)
  const draft: Draft = (map && drafts[map.id]) || fromRecord(record)
  const seatPrices = draft.seats
  const activeCps = draft.cityPairs ?? cityPairs.map((c) => c.id)

  const setDraft = (fn: (d: Draft) => Draft) => map && setDrafts((all) => ({ ...all, [map.id]: fn((all[map.id] as Draft | undefined) ?? fromRecord(record)) }))
  const sym = CURR_SYMBOLS[currency] || '৳'
  const paxName = (code: string) => (code ? (paxTypes.find((p) => p.code === code)?.designation ?? code) : 'All')

  if (isLoading) return <div style={{ padding: 30, color: '#64748b' }}>Loading seat maps from Inventory…</div>
  if (error || !map)
    return (
      <div className="empty-state">
        <i className="fa-regular fa-folder-open" />
        <h3>No seat maps available</h3>
        <p>{error ? `Inventory did not answer: ${(error as Error).message}` : 'Inventory has no seat maps yet.'}</p>
      </div>
    )

  const cabins = map.decks.flatMap((d) => d.cabins)
  const seatCount = map.sellableSeats ?? cabins.reduce((s, c) => s + c.rows * c.columns.length, 0)
  const cabinCount = new Set(cabins.map((c) => c.cabinCode)).size
  const typeName = types?.find((t) => t.code === map.aircraftCode)?.description ?? map.name
  const zones = map.decks.flatMap((d) => d.zones ?? [])
  const big = totalRows(map) > 35

  const toggleSeat = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  function onAircraftChange(id: number) {
    setMapId(id)
    setSelected(new Set())
  }

  function applyPrice() {
    if (selected.size === 0) return notify('Please select seats first', 'info')
    const price = priceIn === '' ? 0 : parseFloat(priceIn)
    if (isNaN(price) || price < 0) return notify('Enter a valid price (0 or more)', 'error')
    setDraft((d) => ({ ...d, seats: { ...d.seats, ...Object.fromEntries([...selected].map((s) => [s, { price, currency, passengerType: paxType }])) } }))
    notify(`Price ${sym}${price.toLocaleString()} applied to ${selected.size} seat(s)`, 'success')
    setSelected(new Set())
  }

  const groupKey = (d: SeatPriceData) => `${d.price}|${d.currency}|${d.passengerType || ''}`
  const groups: Record<string, { price: number; currency: string; passengerType: string; seats: string[] }> = {}
  for (const [sid, d] of Object.entries(seatPrices)) {
    const k = groupKey(d)
    if (!groups[k]) groups[k] = { price: d.price, currency: d.currency, passengerType: d.passengerType || '', seats: [] }
    groups[k].seats.push(sid)
  }
  const total = Object.keys(seatPrices).length

  function removeSeatGroup(key: string) {
    setDraft((d) => ({ ...d, seats: Object.fromEntries(Object.entries(d.seats).filter(([, v]) => groupKey(v) !== key)) }))
  }
  function editGroup(key: string) {
    const g = groups[key]
    setSelected((s) => new Set([...s, ...g.seats]))
    setPriceIn(String(g.price))
    setCurrency(g.currency)
    if (g.passengerType) setPaxType(g.passengerType)
  }

  function toggleCp(id: string) {
    setDraft((d) => {
      const cur = d.cityPairs ?? cityPairs.map((c) => c.id)
      return { ...d, cityPairs: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }
    })
  }
  function toggleAllCityPairs() {
    const anyActive = activeCps.length > 0
    setDraft((d) => ({ ...d, cityPairs: anyActive ? [] : cityPairs.map((c) => c.id) }))
  }

  function discard() {
    setDrafts((all) => {
      const n = { ...all }
      delete n[map!.id]
      return n
    })
    setSelected(new Set())
    notify('Changes discarded', 'info')
  }

  async function persist(status: 'ACTIVE' | 'INACTIVE') {
    if (draft.cityPairs !== null && draft.cityPairs.length === 0) return notify('Select at least one city pair', 'error')
    const all = draft.cityPairs === null || cityPairs.every((c) => draft.cityPairs!.includes(c.id))
    try {
      await save.mutateAsync({
        id: record?.id ?? null,
        input: {
          seatMapId: map!.id,
          seatMapName: map!.name,
          aircraftCode: map!.aircraftCode,
          seats: Object.entries(seatPrices)
            .sort(([a], [b]) => seatSort(a, b))
            .map(([seat, d]) => ({ seat, price: d.price, currency: d.currency, paxType: d.passengerType })),
          cityPairs: all ? [] : draft.cityPairs!,
          status,
        },
      })
      setDrafts((a) => {
        const n = { ...a }
        delete n[map!.id]
        return n
      })
      notify(status === 'ACTIVE' ? 'Seat Map is ready for pricing!' : 'Seat Map saved as draft', 'success')
    } catch (e) {
      const errs = e instanceof ApiError ? e.body?.errors : null
      notify(errs ? Object.values(errs)[0] : (e as Error).message, 'error')
    }
  }

  const tipData = tip ? seatPrices[tip.seat] : undefined
  const lower = cpSearch.toLowerCase()

  return (
    <div className="seat_layout">
      <div>
        {/* SEAT MAP */}
        <div className="aircraft_panel">
          <div className="aircraft_panel_header">
            <div className="aircraft_panel_title">
              <span className="mdi mdi-airplane" style={{ color: '#FF9800' }} /> <span id="aircraft_title_label">{typeName}</span> &nbsp;
              <span id="aircraft_seats_label" style={{ fontSize: 11, fontWeight: 500, color: '#94a3b8' }}>
                {seatCount} seats &middot; {cabinCount} cabin{cabinCount !== 1 ? 's' : ''}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="mdi mdi-airplane-settings" style={{ fontSize: 15, color: '#64748b' }} />
                <label style={{ fontSize: 11, fontWeight: 700, color: '#64748b', whiteSpace: 'nowrap' }}>Aircraft Type:</label>
                <select id="aircraft_type_dropdown" className="aircraft_type_sel" value={map.id} onChange={(e) => onAircraftChange(Number(e.target.value))}>
                  {sortedMaps.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="seat_view_toggle">
                <button className={`svt_btn${view === 'horizontal' ? ' svt_active' : ''}`} id="svt_horizontal" onClick={() => setView('horizontal')}>
                  <span className="mdi mdi-view-sequential" /> Horizontal
                </button>
                <button className={`svt_btn${view === 'vertical' ? ' svt_active' : ''}`} id="svt_vertical" onClick={() => setView('vertical')}>
                  <span className="mdi mdi-view-column" /> Vertical
                </button>
              </div>
              <div id="zone_badges" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: '#64748b' }}>Zone:</span>
                {zones.map((z, i) => (
                  <span key={z.id + i} title={z.name} style={{ background: `${z.color}1a`, color: z.color, borderRadius: 4, padding: '2px 8px', fontSize: 11, fontWeight: 700 }}>
                    Z{i + 1}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="seat_legend">
            <div className="legend_item">
              <div className="legend_dot" style={{ background: '#fff', border: '1.5px solid #d1d5db' }} /> Available
            </div>
            <div className="legend_item">
              <div className="legend_dot" style={{ background: '#f0fdf4', border: '1.5px solid #86efac' }} /> Free (&#2547;0)
            </div>
            <div className="legend_item">
              <div className="legend_dot" style={{ background: '#eff6ff', border: '1.5px solid #93c5fd' }} /> Low
            </div>
            <div className="legend_item">
              <div className="legend_dot" style={{ background: '#fef9c3', border: '1.5px solid #fde047' }} /> Mid
            </div>
            <div className="legend_item">
              <div className="legend_dot" style={{ background: '#ffedd5', border: '1.5px solid #fdba74' }} /> High
            </div>
            <div className="legend_item">
              <div className="legend_dot" style={{ background: '#f5f3ff', border: '1.5px solid #c4b5fd' }} /> Premium
            </div>
            <div className="legend_item">
              <div className="legend_dot" style={{ background: '#1e3a5f', border: '1.5px solid #0f2b4b' }} /> Selected
            </div>
          </div>
          <div className={`seat_map_wrap ${view === 'vertical' ? 'vertical_view' : 'horizontal_view'}`} id="seat_map_wrap">
            <div className={`seat_map_inner${view === 'horizontal' ? ' horiz_mode' : ''}${view === 'horizontal' && big ? ' scale-normal' : ''}`} id="seat_map_inner">
              <SeatMapView
                map={map}
                seatPrices={seatPrices}
                selected={selected}
                onToggle={toggleSeat}
                onHover={(seat, e) => setTip(seat && e ? { seat, x: e.clientX, y: e.clientY } : null)}
              />
            </div>
          </div>
          <div className="seat_horiz_placeholder" id="seat_horiz_placeholder" style={{ display: 'none' }} />
        </div>

        {/* CITY PAIR - PRICING APPLICABILITY */}
        <div className="city_pair_panel">
          <div className="city_pair_header">
            <div className="city_pair_title">
              <span className="mdi mdi-routes" style={{ color: '#FF9800' }} /> City Pairs &mdash; Pricing Applicability
            </div>
            <span className="cp_select_all" onClick={toggleAllCityPairs}>
              Select / Deselect All
            </span>
          </div>
          <div className="city_pair_body">
            <div className="city_pair_search_wrap">
              <span className="mdi mdi-magnify city_pair_search_icon" />
              <input type="text" className="city_pair_search" id="city_pair_search" placeholder="Search city pairs..." value={cpSearch} onChange={(e) => setCpSearch(e.target.value)} />
            </div>
            <div className="city_pair_grid" id="city_pair_grid">
              {cityPairs
                .filter((cp) => !lower || cp.route.toLowerCase().includes(lower) || cp.name.toLowerCase().includes(lower))
                .map((cp) => (
                  <div key={cp.id} className={`city_pair_item${activeCps.includes(cp.id) ? ' active' : ''}`} onClick={() => toggleCp(cp.id)}>
                    <div className="city_pair_check">
                      <span className="mdi mdi-check city_pair_check_icon" />
                    </div>
                    <div>
                      <div className="city_pair_route">{cp.route}</div>
                      <div className="city_pair_name">{cp.name}</div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* SEAT PRICE EDITOR */}
      <div>
        <div className="seat_config_panel">
          <div className="seat_config_header">
            <div className="seat_config_title">
              <span className="mdi mdi-cursor-default-click-outline" style={{ color: '#FF9800' }} /> Seat Price Editor
            </div>
            <div className="seat_sel_info" id="seat_sel_info">
              {selected.size === 0 ? 'Select seats on the map to assign pricing' : `${selected.size} seat${selected.size > 1 ? 's' : ''} selected`}
            </div>
          </div>
          <div className="seat_config_body">
            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 }}>Selected Seats</div>
            <div className="selected_seats_wrap" id="selected_seats_wrap">
              {selected.size === 0 ? (
                <span className="no_seat_hint">No seats selected</span>
              ) : (
                [...selected].sort(seatSort).map((sid) => (
                  <span key={sid} className="seat_chip">
                    {sid}
                    <button className="seat_chip_del" onClick={() => toggleSeat(sid)}>
                      &#x2715;
                    </button>
                  </span>
                ))
              )}
            </div>

            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6, marginTop: 14 }}>Passenger Type</div>
            <select className="seat_f_select" id="seat_passenger_type" style={{ marginBottom: 14 }} value={paxType} onChange={(e) => setPaxType(e.target.value)}>
              <option value="">Select Passenger Type</option>
              {paxTypes
                .filter((p) => p.status === 'ACTIVE' || p.code === paxType)
                .map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.designation || p.code}
                  </option>
                ))}
            </select>

            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginTop: 14 }}>Set Price</div>
            <div style={{ position: 'relative', marginBottom: 14 }}>
              <span className="price_pfx_big">{sym}</span>
              <input type="number" className="price_input_big" id="seat_price_input" placeholder="0" min={0} step={50} value={priceIn} onChange={(e) => setPriceIn(e.target.value)} />
            </div>

            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 }}>Currency</div>
            <select className="seat_f_select" id="seat_currency" style={{ marginBottom: 14 }} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {currencies
                .filter((c) => c.status === 'ACTIVE' || c.code === currency)
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} &ndash; {c.name}
                  </option>
                ))}
            </select>

            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button className="apply_btn" id="apply_price_btn" onClick={applyPrice} style={{ flex: 1, marginTop: 0 }}>
                <span className="mdi mdi-check-circle-outline" /> Apply Price
              </button>
              <button className="clear_sel_btn" onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </div>

            <div className="seat_summary_section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.6 }}>Seat Price Summary</div>
                <span style={{ fontSize: 11, color: '#64748b' }} id="priced_count">
                  {total} seat{total !== 1 ? 's' : ''} priced
                </span>
              </div>
              <div className="seat_summary_wrap">
                <table className="seat_price_summary">
                  <thead>
                    <tr>
                      <th>Seats</th>
                      <th>Price</th>
                      <th>Tier</th>
                      <th>Type</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody id="seat_summary_tbody">
                    {total === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', padding: 16 }}>
                          No pricing set yet
                        </td>
                      </tr>
                    ) : (
                      Object.entries(groups)
                        .sort((a, b) => a[1].price - b[1].price)
                        .map(([key, g]) => {
                          const tier = getTier(g.price)
                          const sorted = [...g.seats].sort(seatSort)
                          return (
                            <tr key={key}>
                              <td style={{ fontSize: 11 }}>
                                {sorted.slice(0, 6).join(', ') + (sorted.length > 6 ? ` +${sorted.length - 6}` : '')} <span style={{ color: '#94a3b8' }}>({g.seats.length})</span>
                              </td>
                              <td style={{ fontWeight: 700, color: '#1a5276' }}>
                                {CURR_SYMBOLS[g.currency] || ''}
                                {g.price.toLocaleString()}
                              </td>
                              <td>
                                <span className="tier_badge" style={{ background: tier.labelBg, color: tier.labelCol }}>
                                  {tier.label}
                                </span>
                              </td>
                              <td style={{ fontSize: 11, color: '#1a5276', fontWeight: 500 }}>{paxName(g.passengerType)}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <button className="edit_seat_btn" onClick={() => editGroup(key)} title="Re-select these seats">
                                  <span className="mdi mdi-pencil-outline" />
                                </button>
                                <button className="del_seat_btn" onClick={() => removeSeatGroup(key)} title="Remove pricing">
                                  <span className="mdi mdi-delete-outline" />
                                </button>
                              </td>
                            </tr>
                          )
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <div className="seat_config_footer">
            <div style={{ fontSize: 12, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="mdi mdi-clock-outline" /> Last saved: {fmtSaved(record?.updatedAt)}
              {record && (record.status === 'ACTIVE' ? ' · Published' : ' · Draft')}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="seat_btn_discard" onClick={discard}>
                <span className="mdi mdi-close" /> Discard
              </button>
              <button className="seat_btn_save" disabled={save.isPending} onClick={() => persist('INACTIVE')}>
                <span className="mdi mdi-content-save-outline" /> Save Draft
              </button>
              <button className="seat_btn_publish" disabled={save.isPending} onClick={() => persist('ACTIVE')}>
                <span className="mdi mdi-publish" /> Save &amp; Publish
              </button>
            </div>
          </div>
        </div>
      </div>

      {tip && (
        <div className="seat_tooltip" style={{ display: 'block', left: tip.x + 14 + 180 > window.innerWidth - 8 ? tip.x - 194 : tip.x + 14, top: Math.min(tip.y - 30, window.innerHeight - 68) }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div className="seat_tooltip_id">{tip.seat}</div>
            <div>
              {tipData ? (
                <>
                  <div style={{ fontWeight: 800, fontSize: 12, color: '#1e293b', marginBottom: 6 }}>Prices:</div>
                  <div style={{ fontSize: 11, color: '#1a5276', marginBottom: 4 }}>
                    <strong>{paxName(tipData.passengerType)}:</strong> {CURR_SYMBOLS[tipData.currency] || ''}
                    {tipData.price.toLocaleString()}
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 10, color: '#94a3b8' }}>Click to select</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
