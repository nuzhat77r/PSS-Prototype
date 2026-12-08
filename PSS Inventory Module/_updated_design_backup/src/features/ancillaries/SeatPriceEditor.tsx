import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { airportsApi, ancillarySeatPricesApi, cityPairsApi } from '@/api/endpoints'
import type { AncillarySeatPrice, AncillarySeatPricePlan, CityPair } from '@/api/types'
import { AIRCRAFT_CONFIG, AIRCRAFT_KEYS, CURR_SYMBOLS, SeatMapLayout, formatPriceLabel, getSeatTypeInfo, getTier, type AircraftKey } from './seatLayouts'

type Prices = Record<string, AncillarySeatPrice>
type Notice = { id: number; msg: string; type: 'success' | 'info' | 'error' }
const NOTICE_STYLE = {
  success: ['#dcfce7', '#86efac', '#22543d', 'mdi-check-circle'],
  info: ['#dbeafe', '#93c5fd', '#1e3a8a', 'mdi-information'],
  error: ['#fee2e2', '#fca5a5', '#742a2a', 'mdi-alert-circle'],
} as const
const PASSENGER_TYPES = ['Adult', 'Child', 'Infant', 'Hajj Passenger', 'Maldivian Citizen']
const CURRENCIES = [['BDT', 'BDT – Bangladeshi Taka'], ['USD', 'USD – US Dollar'], ['AED', 'AED – UAE Dirham'], ['MYR', 'MYR – Malaysian Ringgit']]
const MDI_HREF = 'https://cdn.materialdesignicons.com/5.4.55/css/materialdesignicons.min.css'

const seatSort = (a: string, b: string) => parseInt(a) - parseInt(b) || a.localeCompare(b)
const fmtSaved = (iso: string | null) => {
  if (!iso) return 'Never'
  const d = new Date(iso)
  const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  return `${date}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

/** Seat Map, Seat Price Editor and City Pair Pricing, shown for the Seat Selection category. */
export function SeatPriceEditor() {
  const qc = useQueryClient()
  const plansQ = useQuery({ queryKey: ['ancillary-seat-prices'], queryFn: ancillarySeatPricesApi.list })
  const pairsQ = useQuery({ queryKey: ['city-pair', 'list', { pageSize: 1000 }], queryFn: () => cityPairsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const airportsQ = useQuery({ queryKey: ['operating-airports', 'list', { pageSize: 1000 }], queryFn: () => airportsApi.list({ pageSize: 1000 }), staleTime: 5 * 60_000 })

  const [aircraft, setAircraft] = useState<AircraftKey>('b738')
  const [view, setView] = useState<'horizontal' | 'vertical'>('horizontal')
  const [prices, setPrices] = useState<Partial<Record<AircraftKey, Prices>>>({})
  const [pairSel, setPairSel] = useState<Partial<Record<AircraftKey, number[]>>>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pax, setPax] = useState('')
  const [remarks, setRemarks] = useState('')
  const [priceIn, setPriceIn] = useState('')
  const [currency, setCurrency] = useState('BDT')
  const [pairSearch, setPairSearch] = useState('')
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const hydrated = useRef(false)

  // mdi icons (not bundled with the app)
  useEffect(() => {
    if (document.querySelector(`link[href="${MDI_HREF}"]`)) return
    const l = document.createElement('link')
    l.rel = 'stylesheet'
    l.href = MDI_HREF
    document.head.appendChild(l)
  }, [])

  const plans = plansQ.data
  const planOf = (k: AircraftKey): AncillarySeatPricePlan | undefined => plans?.find((p) => p.aircraftKey === k)

  useEffect(() => {
    if (!plans || hydrated.current) return
    hydrated.current = true
    setPrices(Object.fromEntries(plans.map((p) => [p.aircraftKey, structuredClone(p.seatPrices)])))
    setPairSel(Object.fromEntries(plans.filter((p) => p.savedAt).map((p) => [p.aircraftKey, p.cityPairIds])))
  }, [plans])

  const notify = (msg: string, type: Notice['type']) => {
    const id = Date.now()
    setNotice({ id, msg, type })
    setTimeout(() => setNotice((n) => (n?.id === id ? null : n)), 3500)
  }

  const cityOf = (code: string | null) => airportsQ.data?.items.find((a) => a.iataCode === code)?.city ?? code ?? ''
  const pairs = useMemo(
    () =>
      (pairsQ.data?.items ?? [])
        .filter((c: CityPair) => c.status === 'active')
        .map((c) => ({ id: c.id, route: [c.origin, c.connection, c.destination].filter(Boolean).join(' → '), name: [c.origin, c.connection, c.destination].filter(Boolean).map(cityOf).join(' – ') })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pairsQ.data, airportsQ.data],
  )
  const activePairIds = pairSel[aircraft] ?? pairs.map((p) => p.id)
  const lowerSearch = pairSearch.toLowerCase()
  const shownPairs = pairs.filter((p) => !lowerSearch || p.route.toLowerCase().includes(lowerSearch) || p.name.toLowerCase().includes(lowerSearch))

  const seatPrices: Prices = prices[aircraft] ?? {}
  const setSeatPrices = (next: Prices) => setPrices((s) => ({ ...s, [aircraft]: next }))
  const sym = CURR_SYMBOLS[currency] || '৳'

  const toggleSeat = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const clearSelection = () => setSelected(new Set())

  const applyPrice = () => {
    if (selected.size === 0) return notify('Please select seats first', 'info')
    const price = priceIn === '' ? 0 : parseFloat(priceIn)
    if (isNaN(price) || price < 0) return notify('Enter a valid price (0 or more)', 'error')
    const next = { ...seatPrices }
    selected.forEach((sid) => (next[sid] = { price, currency, passengerType: pax, remarks: remarks.trim() }))
    setSeatPrices(next)
    notify(`Price ${sym}${price.toLocaleString()} applied to ${selected.size} seat(s)`, 'success')
    clearSelection()
  }

  const groupKey = (d: AncillarySeatPrice) => `${d.price}|${d.currency}|${d.passengerType || ''}`
  const groups = useMemo(() => {
    const g: Record<string, { price: number; currency: string; passengerType: string; seats: string[] }> = {}
    Object.entries(seatPrices).forEach(([sid, d]) => {
      const k = groupKey(d)
      if (!g[k]) g[k] = { price: d.price, currency: d.currency, passengerType: d.passengerType || 'All', seats: [] }
      g[k].seats.push(sid)
    })
    return Object.entries(g).sort((a, b) => a[1].price - b[1].price)
  }, [seatPrices])

  const removeGroup = (key: string) => {
    const next: Prices = {}
    Object.entries(seatPrices).forEach(([sid, d]) => {
      if (groupKey(d) !== key) next[sid] = d
    })
    setSeatPrices(next)
  }
  const editGroup = (key: string) => {
    const sel = new Set(selected)
    let first: AncillarySeatPrice | undefined
    Object.entries(seatPrices).forEach(([sid, d]) => {
      if (groupKey(d) === key) {
        sel.add(sid)
        first ??= d
      }
    })
    if (!first) return
    setSelected(sel)
    setPriceIn(String(first.price))
    setCurrency(first.currency)
    if (first.passengerType) setPax(first.passengerType)
    setRemarks(first.remarks || '')
  }

  const save = useMutation({
    mutationFn: (action: 'draft' | 'publish') => ancillarySeatPricesApi.save(aircraft, { seatPrices, cityPairIds: activePairIds, action }),
    onSuccess: (plan, action) => {
      qc.setQueryData<AncillarySeatPricePlan[]>(['ancillary-seat-prices'], (old) => old?.map((p) => (p.aircraftKey === plan.aircraftKey ? plan : p)))
      qc.invalidateQueries({ queryKey: ['activity-logs', 'ancillary-seat-price'] })
      setPairSel((s) => ({ ...s, [aircraft]: plan.cityPairIds }))
      notify(action === 'publish' ? 'Seat Map is ready for pricing!' : 'Seat Map saved as draft', 'success')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })

  const discard = () => {
    const p = planOf(aircraft)
    setSeatPrices(structuredClone(p?.seatPrices ?? {}))
    setPairSel((s) => {
      const n = { ...s }
      if (p?.savedAt) n[aircraft] = p.cityPairIds
      else delete n[aircraft]
      return n
    })
    clearSelection()
    notify('Changes discarded', 'info')
  }

  const changeAircraft = (k: AircraftKey) => {
    setAircraft(k)
    setSelected(new Set())
    setTip(null)
  }

  const cfg = AIRCRAFT_CONFIG[aircraft]
  const total = Object.keys(seatPrices).length

  const seat = (id: string, biz: boolean, exit: boolean) => {
    const d = seatPrices[id]
    const tier = d ? getTier(d.price) : null
    return (
      <button
        key={id}
        className={`seatb ${biz ? 'biz' : 'eco'} ${tier ? tier.cls : ''} ${selected.has(id) ? 'selected' : ''} ${exit ? 'exit_r' : ''}`}
        data-seat={id}
        onClick={() => toggleSeat(id)}
        onMouseEnter={(e) => setTip({ id, x: e.clientX, y: e.clientY })}
        onMouseLeave={() => setTip(null)}
      >
        {d ? (
          <>
            <span className="seat_lbl small">{id}</span>
            <span className="seat_price_lbl">{formatPriceLabel(d.price, d.currency)}</span>
          </>
        ) : (
          <span className="seat_lbl">{id}</span>
        )}
      </button>
    )
  }

  const tipEl = () => {
    if (!tip) return null
    const d = seatPrices[tip.id]
    const info = getSeatTypeInfo(tip.id)
    const pw = 280, ph = 160
    let x = tip.x + 14
    let y = tip.y - 40
    if (x + pw > window.innerWidth - 8) x = tip.x - pw - 14
    if (y + ph > window.innerHeight - 8) y = window.innerHeight - ph - 8
    if (y < 8) y = 8
    return (
      <div className="seat_tooltip" style={{ display: 'block', left: x, top: y }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 9, paddingBottom: 9, borderBottom: '1px solid #e2e8f0' }}>
          <div className="seat_tooltip_id">{tip.id}</div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#1e293b', lineHeight: 1.2 }}>{tip.id} — {info.label}</div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 3, background: info.bg, color: info.color, borderRadius: 4, padding: '1px 7px', fontSize: 9.5, fontWeight: 700 }}>{info.icon}&nbsp;{info.label}</div>
          </div>
        </div>
        {d ? (
          <>
            <div style={{ fontWeight: 700, fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 5 }}>Pricing</div>
            <div style={{ fontSize: 11, color: d.price > 0 ? '#c2410c' : '#059669', marginBottom: 3, display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontSize: 8 }}>{d.price > 0 ? '●' : '○'}</span>
              <strong>{d.passengerType || 'All'}:</strong>&nbsp;{d.price > 0 ? (CURR_SYMBOLS[d.currency] || '') + d.price.toLocaleString() : <span style={{ fontWeight: 700 }}>FREE</span>}
            </div>
          </>
        ) : (
          <div style={{ fontSize: 10, color: '#94a3b8', fontStyle: 'italic' }}>No price assigned yet</div>
        )}
        {d?.remarks && (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: 700, fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>Remarks</div>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 5, background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 6, padding: '6px 8px' }}>
              <span style={{ color: '#ea580c', fontSize: 11, flexShrink: 0, marginTop: 1 }}>💬</span>
              <div style={{ fontSize: 10.5, color: '#7c2d12', fontWeight: 600, lineHeight: 1.5 }}>{d.remarks}</div>
            </div>
          </div>
        )}
      </div>
    )
  }

  const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 6 }
  const sortedSel = [...selected].sort(seatSort)

  return (
    <div id="seatMapArea">
      <div className="seat_layout">
        <div>
          <div className="aircraft_panel">
            <div className="aircraft_panel_header">
              <div className="aircraft_panel_title">
                <span className="mdi mdi-airplane" style={{ color: '#FF9800' }} /> <span id="aircraft_title_label">{cfg.label}</span> &nbsp;
                <span id="aircraft_seats_label" style={{ fontSize: 11, fontWeight: 500, color: '#94a3b8' }}>{cfg.seats}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="mdi mdi-airplane-settings" style={{ fontSize: 15, color: '#64748b' }} />
                  <label style={{ fontSize: 11, fontWeight: 700, color: '#64748b', whiteSpace: 'nowrap' }}>Aircraft Type:</label>
                  <select id="aircraft_type_dropdown" className="aircraft_type_sel" value={aircraft} onChange={(e) => changeAircraft(e.target.value as AircraftKey)}>
                    {AIRCRAFT_KEYS.map((k) => <option key={k} value={k}>{AIRCRAFT_CONFIG[k].label}</option>)}
                  </select>
                </div>
                <div className="seat_view_toggle">
                  <button className={`svt_btn${view === 'horizontal' ? ' svt_active' : ''}`} onClick={() => setView('horizontal')}><span className="mdi mdi-view-sequential" /> Horizontal</button>
                  <button className={`svt_btn${view === 'vertical' ? ' svt_active' : ''}`} onClick={() => setView('vertical')}><span className="mdi mdi-view-column" /> Vertical</button>
                </div>
                <div id="zone_badges" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: '#64748b' }}>Zone:</span>
                  {cfg.zones.map((z) => <span key={z.id} style={{ background: z.bg, color: z.col, borderRadius: 4, padding: '2px 8px', fontSize: 11, fontWeight: 700 }}>{z.label}</span>)}
                </div>
              </div>
            </div>
            <div className="seat_legend">
              <div className="legend_item"><div className="legend_dot" style={{ background: '#fff', border: '1.5px solid #d1d5db' }} /> Available</div>
              <div className="legend_item"><div className="legend_dot" style={{ background: '#f0fdf4', border: '1.5px solid #86efac' }} /> Free (৳0)</div>
              <div className="legend_item"><div className="legend_dot" style={{ background: '#eff6ff', border: '1.5px solid #93c5fd' }} /> Low</div>
              <div className="legend_item"><div className="legend_dot" style={{ background: '#fef9c3', border: '1.5px solid #fde047' }} /> Mid</div>
              <div className="legend_item"><div className="legend_dot" style={{ background: '#ffedd5', border: '1.5px solid #fdba74' }} /> High</div>
              <div className="legend_item"><div className="legend_dot" style={{ background: '#f5f3ff', border: '1.5px solid #c4b5fd' }} /> Premium</div>
              <div className="legend_item"><div className="legend_dot" style={{ background: '#1e3a5f', border: '1.5px solid #0f2b4b' }} /> Selected</div>
            </div>
            <div className={`seat_map_wrap ${view === 'horizontal' ? 'horizontal_view' : 'vertical_view'}`} id="seat_map_wrap">
              <div className={`seat_map_inner${view === 'horizontal' ? ' horiz_mode' : ''}${view === 'horizontal' && aircraft === 'a330s2ala' ? ' scale-normal' : ''}`} id="seat_map_inner">
                <SeatMapLayout aircraft={aircraft} seat={seat} />
              </div>
            </div>
            <div className="seat_horiz_placeholder" id="seat_horiz_placeholder" style={{ display: 'none' }} />
          </div>

          <div className="city_pair_panel">
            <div className="city_pair_header">
              <div className="city_pair_title"><span className="mdi mdi-routes" style={{ color: '#FF9800' }} /> City Pairs &mdash; Pricing Applicability</div>
              <span className="cp_select_all" onClick={() => setPairSel((s) => ({ ...s, [aircraft]: activePairIds.length ? [] : pairs.map((p) => p.id) }))}>Select / Deselect All</span>
            </div>
            <div className="city_pair_body">
              <div className="city_pair_search_wrap">
                <span className="mdi mdi-magnify city_pair_search_icon" />
                <input type="text" className="city_pair_search" id="city_pair_search" placeholder="Search city pairs..." value={pairSearch} onChange={(e) => setPairSearch(e.target.value)} />
              </div>
              <div className="city_pair_grid" id="city_pair_grid">
                {shownPairs.map((p) => (
                  <div key={p.id} className={`city_pair_item${activePairIds.includes(p.id) ? ' active' : ''}`} onClick={() => setPairSel((s) => ({ ...s, [aircraft]: activePairIds.includes(p.id) ? activePairIds.filter((x) => x !== p.id) : [...activePairIds, p.id] }))}>
                    <div className="city_pair_check"><span className="mdi mdi-check city_pair_check_icon" /></div>
                    <div>
                      <div className="city_pair_route">{p.route}</div>
                      <div className="city_pair_name">{p.name}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="seat_config_panel">
            <div className="seat_config_header">
              <div className="seat_config_title"><span className="mdi mdi-cursor-default-click-outline" style={{ color: '#FF9800' }} /> Seat Price Editor</div>
              <div className="seat_sel_info" id="seat_sel_info">
                {selected.size === 0 ? 'Click seats on the map to assign pricing' : `${selected.size} seat${selected.size > 1 ? 's' : ''} selected`}
              </div>
            </div>
            <div className="seat_config_body">
              <div style={label}>Selected Seats</div>
              <div className="selected_seats_wrap" id="selected_seats_wrap">
                {sortedSel.length === 0 ? <span className="no_seat_hint">No seats selected</span> : sortedSel.map((sid) => (
                  <span className="seat_chip" key={sid}>{sid}<button className="seat_chip_del" onClick={() => toggleSeat(sid)}>&#x2715;</button></span>
                ))}
              </div>

              <div style={{ ...label, marginTop: 14 }}>Passenger Type</div>
              <select className="seat_f_select" id="seat_passenger_type" style={{ marginBottom: 14 }} value={pax} onChange={(e) => setPax(e.target.value)}>
                <option value="">Select Passenger Type</option>
                {PASSENGER_TYPES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>

              <div style={{ ...label, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="mdi mdi-message-text-outline" style={{ fontSize: 13, color: '#FF9800' }} /> Seat Remarks
              </div>
              <textarea
                id="seat_remarks"
                rows={3}
                maxLength={200}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Front cabin seat — board first, quieter zone, ideal for business travellers…"
                style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 12, fontFamily: 'inherit', color: '#1e293b', background: '#fff', resize: 'vertical', lineHeight: 1.5, marginBottom: 4 }}
                onFocus={(e) => { e.currentTarget.style.borderColor = '#FF9800'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(255,152,0,0.1)' }}
                onBlur={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.boxShadow = 'none' }}
              />
              <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 4 }}><span className="mdi mdi-information-outline" style={{ fontSize: 11 }} /> This remark will appear in the seat hover tooltip as the extra charge reason.</div>

              <div style={{ ...label, marginBottom: 8, marginTop: 4 }}>Set Price</div>
              <div style={{ position: 'relative', marginBottom: 14 }}>
                <span className="price_pfx_big">{sym}</span>
                <input type="number" className="price_input_big" id="seat_price_input" placeholder="0" min={0} step={50} value={priceIn} onChange={(e) => setPriceIn(e.target.value)} />
              </div>

              <div style={label}>Currency</div>
              <select className="seat_f_select" id="seat_currency" style={{ marginBottom: 14 }} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>

              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <button className="apply_btn" id="apply_price_btn" onClick={applyPrice} style={{ flex: 1, marginTop: 0 }}><span className="mdi mdi-check-circle-outline" /> Apply Price</button>
                <button className="clear_sel_btn" onClick={clearSelection}>Clear</button>
              </div>

              <div className="seat_summary_section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={label}>Seat Price Summary</div>
                  <span style={{ fontSize: 11, color: '#64748b' }} id="priced_count">{total} seat{total !== 1 ? 's' : ''} priced</span>
                </div>
                <div className="seat_summary_wrap">
                  <table className="seat_price_summary">
                    <thead><tr><th>Seats</th><th>Price</th><th>Tier</th><th>Type</th><th>Action</th></tr></thead>
                    <tbody id="seat_summary_tbody">
                      {groups.length === 0 ? (
                        <tr><td colSpan={5} style={{ textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', padding: 16 }}>No pricing set yet</td></tr>
                      ) : groups.map(([key, g]) => {
                        const tier = getTier(g.price)
                        const s = [...g.seats].sort(seatSort)
                        return (
                          <tr key={key}>
                            <td style={{ fontSize: 11 }}>{s.slice(0, 6).join(', ') + (s.length > 6 ? ` +${s.length - 6}` : '')} <span style={{ color: '#94a3b8' }}>({g.seats.length})</span></td>
                            <td style={{ fontWeight: 700, color: '#1a5276' }}>{(CURR_SYMBOLS[g.currency] || '') + g.price.toLocaleString()}</td>
                            <td><span className="tier_badge" style={{ background: tier.labelBg, color: tier.labelCol }}>{tier.label}</span></td>
                            <td style={{ fontSize: 11, color: '#1a5276', fontWeight: 500 }}>{g.passengerType}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <button className="edit_seat_btn" onClick={() => editGroup(key)} title="Re-select these seats"><span className="mdi mdi-pencil-outline" /></button>
                              <button className="del_seat_btn" onClick={() => removeGroup(key)} title="Remove pricing"><span className="mdi mdi-delete-outline" /></button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="seat_config_footer">
              <div style={{ fontSize: 12, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}><span className="mdi mdi-clock-outline" /> Last saved: {fmtSaved(planOf(aircraft)?.savedAt ?? null)}</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="seat_btn_discard" onClick={discard}><span className="mdi mdi-close" /> Discard</button>
                <button className="seat_btn_save" onClick={() => save.mutate('draft')} disabled={save.isPending}><span className="mdi mdi-content-save-outline" /> Save Draft</button>
                <button className="seat_btn_publish" onClick={() => save.mutate('publish')} disabled={save.isPending}><span className="mdi mdi-publish" /> Save &amp; Publish</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      {tipEl()}
      {notice && (
        <div className="seat-notify" style={{ background: NOTICE_STYLE[notice.type][0], border: `1px solid ${NOTICE_STYLE[notice.type][1]}`, color: NOTICE_STYLE[notice.type][2] }}>
          <span className={`mdi ${NOTICE_STYLE[notice.type][3]}`} />{notice.msg}
        </div>
      )}
    </div>
  )
}
