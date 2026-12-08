/* eslint-disable @typescript-eslint/no-explicit-any */
/** The "Configure <Category>" modal forms of CreateNewFareClass.html (its #modalTemplates), bound to the rule's stored category config. */
import { Fragment, useId, useRef, useState, type ReactNode } from 'react'
import { DAYS, list, ordinal, PTC_LABEL, type Cfg, type PosOptions } from './categoryData'



/** Row input styles of the prototype templates. */
const S = {
  sm: { padding: '6px 8px', fontSize: 13 },
  xs: { padding: '5px 8px', fontSize: 12 },
  tlm: { width: 72, padding: '5px 7px', fontSize: 13 },
  tlmSel: { padding: '5px 7px', fontSize: 13, width: 85 },
  td: { padding: '7px 6px' },
  del: { background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4, borderRadius: 3, display: 'inline-flex', alignItems: 'center' },
  colHead: { fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' },
  sectionHead: { fontSize: 12, fontWeight: 700, color: '#1a5276', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8, paddingBottom: 6, borderBottom: '2px solid #e2e8f0' },
  box: { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '14px 18px' },
  boxTitle: { fontSize: 12, fontWeight: 700, color: '#1a5276', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 },
  lbl: { fontSize: 12, color: '#64748b', fontWeight: 600, display: 'block', marginBottom: 5 },
  chk: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, cursor: 'pointer' },
} as const

const num = (v: string) => (v === '' ? 0 : Number(v))
const csv = (v: unknown) => list(v).join(', ')
const fromCsv = (s: string) => s.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean)

interface FormProps {
  cfg: Cfg
  set: (patch: Cfg) => void
  onAddPassenger: () => void
  posOptions: PosOptions
  notifyError: (m: string) => void
}


function useRows(cfg: Cfg, set: (p: Cfg) => void, key: string) {
  const rows = list(cfg[key])
  return {
    rows,
    update: (i: number, patch: Cfg) => set({ [key]: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) }),
    add: (row: Cfg) => set({ [key]: [...rows, row] }),
    remove: (i: number) => set({ [key]: rows.filter((_, j) => j !== i) }),
  }
}

function Eligibility({ cfg, set, onAddPassenger }: FormProps) {
  const { rows, update, remove } = useRows(cfg, set, 'passengerTypes')
  const cell = { padding: 10, textAlign: 'center' } as const
  const inp = { padding: '4px 6px', border: '1px solid #e2e8f0', borderRadius: 4, fontSize: 12 } as const
  const pct = { ...inp, width: 70, textAlign: 'center' } as const
  const th = (t: string, left = false) => (
    <th style={{ padding: 10, textAlign: left ? 'left' : 'center', fontSize: 11, color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0' }}>{t}</th>
  )
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Passenger Types *</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <input type="radio" name="passengerConfig" id="basicPassenger" defaultChecked />
          <label htmlFor="basicPassenger" style={{ fontSize: 13 }}>
            Basic passenger
          </label>
        </div>
      </div>
      <div className="passenger_table" style={{ margin: '15px 0' }}>
        <div style={{ fontSize: 12, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginBottom: 10 }}>Passenger Types Configuration</div>
        <div style={{ background: '#f9fcf8', border: '1px solid #e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f1f5f9' }}>
                {th('PASSENGER TYPE', true)}
                {th('IDENTITY CODE')}
                {th('EFFECTIVE DATE')}
                {th('DISCONTINUE DATE')}
                {th('% OF BASE PRICE')}
                {th('% OF YQ/YR')}
                {th('ROUND TRIP COEF. (% 2*ONE-WAY)')}
                {th('REMOVE')}
              </tr>
            </thead>
            <tbody id="passengerTableBody">
              {rows.map((p, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #e2e8f0', background: p._new ? '#f0fdf4' : undefined }}>
                  <td style={{ padding: 10, fontSize: 13 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input type="checkbox" checked={p.selected !== false} onChange={(e) => update(i, { selected: e.target.checked })} style={{ width: 16, height: 16 }} />
                      <span>
                        {p.name || PTC_LABEL[p.ptc] || p.ptc}
                        {p._new && <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}> ({p.ptc})</span>}
                      </span>
                    </label>
                  </td>
                  <td style={cell}>
                    <input type="text" placeholder="e.g. ADT" value={p.ptc ?? ''} onChange={(e) => update(i, { ptc: e.target.value.toUpperCase() })} style={{ ...inp, width: 70, textAlign: 'center' }} />
                  </td>
                  <td style={cell}>
                    <input type="date" value={p.effectiveDate ?? ''} onChange={(e) => update(i, { effectiveDate: e.target.value || null })} style={inp} />
                  </td>
                  <td style={cell}>
                    <input type="date" value={p.discontinueDate ?? ''} onChange={(e) => update(i, { discontinueDate: e.target.value || null })} style={inp} />
                  </td>
                  <td style={cell}>
                    <input type="number" min={0} max={1000} value={p.basePercent ?? 100} onChange={(e) => update(i, { basePercent: num(e.target.value) })} style={pct} />
                  </td>
                  <td style={cell}>
                    <input type="number" min={0} max={1000} value={p.yqyrPercent ?? 100} onChange={(e) => update(i, { yqyrPercent: num(e.target.value) })} style={pct} />
                  </td>
                  <td style={cell}>
                    <input type="number" min={0} max={1000} value={p.roundTripCoef ?? 100} onChange={(e) => update(i, { roundTripCoef: num(e.target.value) })} style={pct} />
                  </td>
                  <td style={cell}>
                    <button
                      onClick={() => remove(i)}
                      style={{ background: 'transparent', border: '1px solid #fca5a5', color: '#ef4444', padding: '4px 8px', borderRadius: 3, fontSize: 11, cursor: 'pointer' }}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div style={{ marginTop: 20 }}>
        <button type="button" id="addPassengerTypeBtn" onClick={onAddPassenger}>
          <span className="mdi mdi-plus"></span> Add New Passenger Type
        </button>
      </div>
      <div style={{ marginTop: 20, padding: 12, background: '#f0f8ff', borderRadius: 4, borderLeft: '3px solid #1a5276' }}>
        <div style={{ fontSize: 11, color: '#1a5276', fontWeight: 600, marginBottom: 4 }}>Configuration Note</div>
        <div style={{ fontSize: 12, color: '#334155' }}>Configure passenger type eligibility and pricing percentages. Select &quot;Yes&quot; to include passenger type in fare calculations.</div>
      </div>
    </div>
  )
}

function DayTime({ cfg, set }: FormProps) {
  const days = list(cfg.days)
  const { rows, update, add, remove } = useRows(cfg, set, 'timeWindows')
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Day &amp; Time Restrictions</label>
      </div>
      <div className="form_group">
        <label className="modal_label">Days of Week</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 10 }}>
          {DAYS.map(([code, label]) => (
            <label key={code} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={days.includes(code)}
                onChange={(e) => set({ days: e.target.checked ? DAYS.map((d) => d[0]).filter((d) => d === code || days.includes(d)) : days.filter((d) => d !== code) })}
              />{' '}
              {label}
            </label>
          ))}
        </div>
      </div>
      <div className="form_group">
        <label className="modal_label">Time Restrictions</label>
        <div id="timeRowsContainer">
          {rows.map((w, i) => (
            <div className="time-row" key={i}>
              <div>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Earliest Time</div>
                <input type="time" className="modal_input" value={w.earliest ?? ''} onChange={(e) => update(i, { earliest: e.target.value })} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Latest Time</div>
                <input type="time" className="modal_input" value={w.latest ?? ''} onChange={(e) => update(i, { latest: e.target.value })} />
              </div>
              <button className="remove-time-btn" onClick={() => remove(i)}>
                <span className="mdi mdi-delete"></span>
              </button>
            </div>
          ))}
        </div>
        <button type="button" id="addTimeRow" className="add-stay-btn" onClick={() => add({ earliest: '00:00', latest: '23:59' })}>
          <span className="mdi mdi-plus"></span> Add Time Restriction
        </button>
      </div>
    </div>
  )
}

function Seasonality({ cfg, set }: FormProps) {
  const { rows, update, add, remove } = useRows(cfg, set, 'periods')
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Advance Seasonality Setup</label>
      </div>
      <div className="form_group">
        <label className="modal_label">Seasonal Periods</label>
        <div
          style={{ display: 'grid', gridTemplateColumns: '1fr 90px 1fr 90px 130px 1fr 36px', gap: 10, padding: '0 14px 6px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}
        >
          <div>Start Date</div>
          <div>Time</div>
          <div>End Date</div>
          <div>Time</div>
          <div>Season Type</div>
          <div>Comment</div>
          <div></div>
        </div>
        <div id="seasonalityRowsContainer">
          {rows.map((p, i) => (
            <div className="seasonality-row" key={i}>
              <input type="date" className="modal_input" value={p.startDate ?? ''} onChange={(e) => update(i, { startDate: e.target.value })} style={{ width: '100%' }} />
              <input type="time" className="modal_input" value={p.startTime ?? '00:00'} onChange={(e) => update(i, { startTime: e.target.value })} style={{ width: '100%' }} />
              <input type="date" className="modal_input" value={p.endDate ?? ''} onChange={(e) => update(i, { endDate: e.target.value })} style={{ width: '100%' }} />
              <input type="time" className="modal_input" value={p.endTime ?? '23:59'} onChange={(e) => update(i, { endTime: e.target.value })} style={{ width: '100%' }} />
              <select className="modal_select" value={p.seasonType ?? 'seasonal'} onChange={(e) => update(i, { seasonType: e.target.value })} style={{ width: '100%' }}>
                <option value="seasonal">Seasonal</option>
                <option value="year_round">Year Round</option>
                <option value="promotional">Promotional</option>
                <option value="holiday">Holiday</option>
              </select>
              <input type="text" className="modal_input" placeholder="e.g. Eid season..." value={p.comment ?? ''} onChange={(e) => update(i, { comment: e.target.value })} style={{ width: '100%' }} />
              <button className="remove-seasonality-btn" onClick={() => remove(i)} style={{ alignSelf: 'center', marginTop: 0 }}>
                <span className="mdi mdi-delete"></span>
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          id="addSeasonalityRow"
          className="add-seasonality-btn"
          onClick={() => add({ startDate: '2026-01-01', startTime: '00:00', endDate: '2026-06-30', endTime: '23:59', seasonType: 'seasonal', comment: '' })}
        >
          <span className="mdi mdi-plus"></span> Add Seasonal Period
        </button>
      </div>
    </div>
  )
}

function FlightApplication({ cfg, set }: FormProps) {
  const [text, setText] = useState(csv(cfg.flightNumbers))
  const ft = cfg.filterType === 'exclude' || cfg.filterType === 'excluded' ? 'excluded' : (cfg.filterType ?? 'eligible')
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Flight Application</label>
      </div>
      <div className="form_group">
        <label className="modal_label">Filter Type</label>
        <select className="modal_select" id="filterType" value={ft} onChange={(e) => set({ filterType: e.target.value === 'excluded' ? 'exclude' : e.target.value })}>
          <option value="eligible">Eligible Flights</option>
          <option value="excluded">Excluded Flights</option>
          <option value="all">All Flights</option>
        </select>
      </div>
      <div className="form_group">
        <label className="modal_label">Flight Numbers</label>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Enter flight numbers separated by commas</div>
        <textarea
          className="modal_textarea"
          rows={3}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            set({ flightNumbers: fromCsv(e.target.value) })
          }}
        />
        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
          Common BS flights: BS101 (DAC-CGP), BS111 (DAC-JSR), BS121 (DAC-RJH), BS131 (DAC-SPD), BS141 (DAC-CXB), BS201 (DAC-DXB), BS301 (DAC-MSQ)
        </div>
      </div>
    </div>
  )
}

const STAY_GRID = { display: 'grid', gridTemplateColumns: '120px 120px 90px 90px 1fr 44px', gap: 8 } as const

function StayBlock({ title, cfg, set, k, defaults }: { title: string; cfg: Cfg; set: (p: Cfg) => void; k: string; defaults: Cfg }) {
  const { rows, update, add, remove } = useRows(cfg, set, k)
  const dateStyle = { padding: '5px 8px', fontSize: 12, border: '1px solid #cbd5e1', borderRadius: 4 }
  return (
    <>
      <div style={{ ...S.sectionHead }}>{title}</div>
      <div style={{ ...STAY_GRID, padding: '6px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0' }}>
        <div>Eff. Date From</div>
        <div>Eff. Date To</div>
        <div>Duration</div>
        <div>Unit</div>
        <div>Note</div>
        <div></div>
      </div>
      <div id={k === 'minStay' ? 'minStayRowsContainer' : 'maxStayRowsContainer'}>
        {rows.map((r, i) => (
          <div className="stay-row" key={i} style={{ ...STAY_GRID, alignItems: 'center', padding: '8px 4px', borderBottom: '1px solid #f1f5f9' }}>
            <input type="date" className="stay-input" style={dateStyle} value={r.effectiveFrom ?? ''} onChange={(e) => update(i, { effectiveFrom: e.target.value || null })} />
            <input type="date" className="stay-input" style={dateStyle} value={r.effectiveTo ?? ''} onChange={(e) => update(i, { effectiveTo: e.target.value || null })} />
            <input type="number" className="stay-input" min={0} style={S.sm} value={r.duration ?? 0} onChange={(e) => update(i, { duration: num(e.target.value) })} />
            <select className="stay-select" style={{ ...S.sm, borderRadius: 4, border: '1px solid #cbd5e1' }} value={r.unit ?? 'Days'} onChange={(e) => update(i, { unit: e.target.value })}>
              <option>Days</option>
              <option>Months</option>
              <option>Years</option>
              <option>Hours</option>
            </select>
            <input type="text" className="stay-input" placeholder="Comment / Note" style={S.sm} value={r.note ?? ''} onChange={(e) => update(i, { note: e.target.value })} />
            <button className="remove-stay-btn" onClick={() => remove(i)}>
              <span className="mdi mdi-delete"></span>
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="add-stay-btn" style={{ marginTop: 8 }} onClick={() => add({ effectiveFrom: null, effectiveTo: null, note: '', ...defaults })}>
        <span className="mdi mdi-plus"></span> Add Row
      </button>
    </>
  )
}

function MinMaxStay({ cfg, set }: FormProps) {
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Min &amp; Max Stay</label>
      </div>
      <div style={{ marginBottom: 24 }}>
        <StayBlock title="Minimum Stay" cfg={cfg} set={set} k="minStay" defaults={{ duration: 6, unit: 'Days' }} />
      </div>
      <div>
        <StayBlock title="Maximum Stay" cfg={cfg} set={set} k="maxStay" defaults={{ duration: 12, unit: 'Months' }} />
      </div>
    </div>
  )
}

const CHARGE_GRID = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 100px 44px', gap: 10 } as const
const DESIGN_CCYS = ['USD', 'EUR', 'GBP', 'BDT']

function Stopover({ cfg, set }: FormProps) {
  const { rows, update, add, remove } = useRows(cfg, set, 'charges')
  const lim = { fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 6 } as const
  const ccys = (c: string) => (DESIGN_CCYS.includes(c) ? DESIGN_CCYS : [...DESIGN_CCYS, c])
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Stopover</label>
      </div>
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end', marginBottom: 20, padding: 16, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8 }}>
        <div style={{ flex: 1 }}>
          <div style={lim}>Minimum Stopovers</div>
          <input type="number" className="modal_input" min={0} style={{ width: '100%' }} value={cfg.minStopovers ?? 0} onChange={(e) => set({ minStopovers: num(e.target.value) })} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={lim}>Maximum Stopovers</div>
          <input type="number" className="modal_input" min={0} style={{ width: '100%' }} value={cfg.maxStopovers ?? 0} onChange={(e) => set({ maxStopovers: num(e.target.value) })} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={lim}>Permitted</div>
          <select className="modal_select" style={{ width: '100%' }} value={cfg.permitted === false ? 'no' : 'yes'} onChange={(e) => set({ permitted: e.target.value === 'yes' })}>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </div>
      </div>
      <div className="form_group">
        <label className="modal_label">Stopover Charges</label>
        <div style={{ overflowX: 'auto', marginTop: 10 }}>
          <div style={{ ...CHARGE_GRID, padding: '8px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0', minWidth: 400 }}>
            <div>Stopover #</div>
            <div>Charge Amount</div>
            <div>Currency</div>
            <div>Type</div>
            <div></div>
          </div>
          <div id="stopoverChargesModalContainer" style={{ minWidth: 400 }}>
            {rows.map((c, i) => (
              <div className="so-charge-row" key={i} style={{ ...CHARGE_GRID, alignItems: 'center', padding: '8px 4px', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: 13, color: '#334155' }}>{i === rows.length - 1 && i > 0 ? `${ordinal(i + 1)}+ Stopover` : `${ordinal(i + 1)} Stopover`}</div>
                <input type="number" className="modal_input" min={0} style={S.sm} value={c.amount ?? 0} onChange={(e) => update(i, { amount: num(e.target.value) })} />
                <select className="modal_select" style={S.sm} value={c.currency ?? 'BDT'} onChange={(e) => update(i, { currency: e.target.value })}>
                  {ccys(c.currency ?? 'BDT').map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <select className="modal_select" style={S.sm} value={c.type ?? 'Per Stopover'} onChange={(e) => update(i, { type: e.target.value })}>
                  <option>Per Stopover</option>
                  <option>Flat</option>
                  <option>Per Pax</option>
                </select>
                <button onClick={() => remove(i)} style={S.del}>
                  <span className="mdi mdi-delete" style={{ fontSize: 16 }}></span>
                </button>
              </div>
            ))}
          </div>
        </div>
        <button type="button" id="addStopoverChargeModalRow" className="add-stay-btn" style={{ marginTop: 10 }} onClick={() => add({ amount: 0, currency: 'BDT', type: 'Per Stopover' })}>
          <span className="mdi mdi-plus"></span> Add Charge Row
        </button>
      </div>
    </div>
  )
}

function Transfer({ cfg, set }: FormProps) {
  const [text, setText] = useState(csv(cfg.arrivalFlights))
  const box = (k: string, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
      <input type="checkbox" checked={!!cfg[k]} onChange={(e) => set({ [k]: e.target.checked })} />
      {label}
    </label>
  )
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Transfer</label>
      </div>
      <div className="form_group">
        <label className="modal_label">Transfer Types</label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
          {box('allowDirect', 'Direct Transfer')}
          {box('allowMultiLeg', 'Multi-leg Transfer')}
          {box('allowConnecting', 'Connecting Transfer')}
        </div>
      </div>
      <div className="form_group">
        <label className="modal_label">Transfer Limits</label>
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Maximum Transfers</div>
          <input type="number" className="modal_input" min={0} value={cfg.maxTransfers ?? 0} onChange={(e) => set({ maxTransfers: num(e.target.value) })} />
        </div>
      </div>
      <div className="form_group">
        <label className="modal_label">Define Arrival Flight</label>
        <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Enter flight numbers separated by commas</div>
        <textarea
          className="modal_textarea"
          placeholder="e.g., BS101, BS102, BS103"
          rows={2}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            set({ arrivalFlights: fromCsv(e.target.value) })
          }}
        />
      </div>
    </div>
  )
}

const COMB_GRID = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1.5fr 44px', gap: 8 } as const

function Combinations({ cfg, set }: FormProps) {
  const { rows, update, add, remove } = useRows(cfg, set, 'rows')
  const uid = useId()
  const inp = { padding: '6px 8px', fontSize: 12 }
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Combinations</label>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ ...COMB_GRID, padding: '8px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0', minWidth: 560 }}>
          <div>Loc</div>
          <div>Zone</div>
          <div>City</div>
          <div>Airport Code</div>
          <div>Domestic / International</div>
          <div></div>
        </div>
        <div id="combinationsModalRows" style={{ minWidth: 560 }}>
          {rows.map((r, i) => (
            <div className="comb-modal-row" key={i} style={{ ...COMB_GRID, alignItems: 'center', padding: '8px 4px', borderBottom: '1px solid #f1f5f9' }}>
              <input type="text" className="modal_input" placeholder="e.g. DAC" style={inp} value={r.loc ?? ''} onChange={(e) => update(i, { loc: e.target.value })} />
              <input type="text" className="modal_input" placeholder="e.g. Zone1" style={inp} value={r.zone ?? ''} onChange={(e) => update(i, { zone: e.target.value })} />
              <input type="text" className="modal_input" placeholder="e.g. Dhaka" style={inp} value={r.city ?? ''} onChange={(e) => update(i, { city: e.target.value })} />
              <input type="text" className="modal_input" placeholder="e.g. DAC" style={inp} value={r.airport ?? ''} onChange={(e) => update(i, { airport: e.target.value.toUpperCase() })} />
              <div style={{ display: 'flex', gap: 14, alignItems: 'center', fontSize: 12 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                  <input type="radio" name={`${uid}_${i}`} value="permitted" checked={r.permitted !== false} onChange={() => update(i, { permitted: true })} /> Permitted
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                  <input type="radio" name={`${uid}_${i}`} value="not_permitted" checked={r.permitted === false} onChange={() => update(i, { permitted: false })} /> Not Permitted
                </label>
              </div>
              <button onClick={() => remove(i)} style={S.del}>
                <span className="mdi mdi-delete" style={{ fontSize: 16 }}></span>
              </button>
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="add-stay-btn" style={{ marginTop: 10 }} id="addCombinationsModalRow" onClick={() => add({ loc: '', zone: '', city: '', airport: '', permitted: true })}>
        <span className="mdi mdi-plus"></span> Add Row
      </button>
    </div>
  )
}

const BO_GRID = { display: 'grid', gridTemplateColumns: '130px 75px 130px 75px 1fr 44px', gap: 8 } as const

function Blackouts({ cfg, set }: FormProps) {
  const { rows, update, add, remove } = useRows(cfg, set, 'periods')
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Blackouts</label>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ ...BO_GRID, padding: '8px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0', minWidth: 580 }}>
          <div>Start Date</div>
          <div>Start Time</div>
          <div>End Date</div>
          <div>End Time</div>
          <div>Comment</div>
          <div></div>
        </div>
        <div id="blackoutModalRows" style={{ minWidth: 580 }}>
          {rows.map((b, i) => (
            <div className="blackout-modal-row" key={i} style={{ ...BO_GRID, alignItems: 'center', padding: '10px 4px', borderBottom: '1px solid #f1f5f9' }}>
              <input type="date" className="modal_input" style={S.xs} value={b.startDate ?? ''} onChange={(e) => update(i, { startDate: e.target.value })} />
              <input type="time" className="modal_input" style={S.xs} value={b.startTime ?? '00:00'} onChange={(e) => update(i, { startTime: e.target.value })} />
              <input type="date" className="modal_input" style={S.xs} value={b.endDate ?? ''} onChange={(e) => update(i, { endDate: e.target.value })} />
              <input type="time" className="modal_input" style={S.xs} value={b.endTime ?? '23:59'} onChange={(e) => update(i, { endTime: e.target.value })} />
              <input type="text" className="modal_input" placeholder="Comment..." style={S.xs} value={b.comment ?? ''} onChange={(e) => update(i, { comment: e.target.value })} />
              <button onClick={() => remove(i)} style={S.del}>
                <span className="mdi mdi-delete" style={{ fontSize: 16 }}></span>
              </button>
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="add-stay-btn" style={{ marginTop: 10 }} id="addBlackoutModalRow" onClick={() => add({ startDate: '', startTime: '00:00', endDate: '', endTime: '23:59', comment: '' })}>
        <span className="mdi mdi-plus"></span> Add Row
      </button>
    </div>
  )
}

function TimeLimitManagement({ cfg, set }: FormProps) {
  const { rows, update, add } = useRows(cfg, set, 'rules')
  const th = (t: string) => <th style={{ padding: '9px 6px', textAlign: 'left', fontSize: 11, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{t}</th>
  const unit = (v: string, on: (v: string) => void) => (
    <select className="modal_select" style={S.tlmSel} value={v ?? 'Days'} onChange={(e) => on(e.target.value)}>
      <option>Days</option>
      <option>Hours</option>
      <option>Months</option>
    </select>
  )
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Time Limit Management</label>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Rules apply based on days before departure. Ticketing must be completed within the specified window.</div>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
          <thead>
            <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
              {th('FROM')}
              {th('UNIT')}
              {th('TO')}
              {th('UNIT')}
              {th('AFTER BOOKING')}
              {th('BEFORE FLIGHT')}
              {th('STATUS')}
              <th style={{ padding: '9px 6px', width: 44 }}></th>
            </tr>
          </thead>
          <tbody id="tlmModalRulesBody">
            {rows.map((r, i) => (
              <tr className="tlm-modal-row" key={i}>
                <td style={S.td}>
                  <input type="number" className="modal_input" min={0} style={S.tlm} value={r.from ?? ''} onChange={(e) => update(i, { from: e.target.value === '' ? '' : Number(e.target.value) })} />
                </td>
                <td style={S.td}>{unit(r.fromUnit, (v) => update(i, { fromUnit: v }))}</td>
                <td style={S.td}>
                  <input type="number" className="modal_input" min={0} style={S.tlm} value={r.to ?? ''} onChange={(e) => update(i, { to: e.target.value === '' ? '' : Number(e.target.value) })} />
                </td>
                <td style={S.td}>{unit(r.toUnit, (v) => update(i, { toUnit: v }))}</td>
                <td style={S.td}>
                  <input type="text" className="modal_input" placeholder="e.g. 24 Hours" style={{ width: 95, padding: '5px 7px', fontSize: 13 }} value={r.afterBooking ?? ''} onChange={(e) => update(i, { afterBooking: e.target.value })} />
                </td>
                <td style={S.td}>
                  <input type="text" className="modal_input" placeholder="e.g. 48 Hours" style={{ width: 95, padding: '5px 7px', fontSize: 13 }} value={r.beforeFlight ?? ''} onChange={(e) => update(i, { beforeFlight: e.target.value })} />
                </td>
                <td style={S.td}>
                  <select className="modal_select" style={{ padding: '5px 6px', fontSize: 12, width: 85 }} value={r.status ?? 'active'} onChange={(e) => update(i, { status: e.target.value })}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </td>
                <td style={S.td}>
                  <button onClick={() => set({ rules: rows.filter((_, j) => j !== i) })} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4 }}>
                    <span className="mdi mdi-delete" style={{ fontSize: 15 }}></span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
        <button type="button" id="addTLMModalRule" className="add-stay-btn" onClick={() => add({ from: '', fromUnit: 'Days', to: '', toUnit: 'Days', afterBooking: '', beforeFlight: '', status: 'active' })}>
          <span className="mdi mdi-plus"></span> Add Rule
        </button>
        <button
          type="button"
          id="clearTLMModalRules"
          onClick={() => {
            if (window.confirm('Clear all time limit rules?')) set({ rules: [] })
          }}
          style={{ background: 'transparent', border: '1px solid #cbd5e1', color: '#64748b', padding: '7px 14px', borderRadius: 5, cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <span className="mdi mdi-close-circle-outline"></span> Clear All
        </button>
      </div>
    </div>
  )
}

function SalesRestriction({ cfg, set }: FormProps) {
  const { rows, update, add, remove } = useRows(cfg, set, 'periods')
  const bh = cfg.bookingHours ?? {}
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Sales Restriction - Booking periods</label>
      </div>
      <div
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 100px 110px 110px 36px', gap: 10, padding: '0 14px 6px', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.4px' }}
      >
        <div>Start Date</div>
        <div>End Date</div>
        <div>Adv. Booking Days</div>
        <div>Booking Start Time</div>
        <div>Booking End Time</div>
        <div></div>
      </div>
      <div id="salesRestrictionRowsContainer">
        {rows.map((p, i) => (
          <div className="sales-restriction-row" key={i}>
            <div>
              <input type="date" className="modal_input" style={{ width: '100%' }} value={p.startDate ?? ''} onChange={(e) => update(i, { startDate: e.target.value })} />
            </div>
            <div>
              <input type="date" className="modal_input" style={{ width: '100%' }} value={p.endDate ?? ''} onChange={(e) => update(i, { endDate: e.target.value })} />
            </div>
            <div>
              <input type="number" className="modal_input" min={0} style={{ width: '100%' }} value={p.advanceBookingDays ?? 0} onChange={(e) => update(i, { advanceBookingDays: num(e.target.value) })} />
            </div>
            <div>
              <input type="time" className="modal_input" style={{ width: '100%' }} value={p.bookingStartTime ?? bh.start ?? '00:00'} onChange={(e) => update(i, { bookingStartTime: e.target.value })} />
            </div>
            <div>
              <input type="time" className="modal_input" style={{ width: '100%' }} value={p.bookingEndTime ?? bh.end ?? '23:59'} onChange={(e) => update(i, { bookingEndTime: e.target.value })} />
            </div>
            <button className="remove-sales-row-btn" onClick={() => remove(i)} style={{ alignSelf: 'center', marginTop: 0 }}>
              <span className="mdi mdi-delete"></span>
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        id="addSalesRestrictionRow"
        className="add-more-btn"
        onClick={() => add({ startDate: '2026-01-20', endDate: '2026-12-31', advanceBookingDays: 0, bookingStartTime: '00:00', bookingEndTime: '23:59' })}
      >
        <span className="mdi mdi-plus"></span> Add More
      </button>
    </div>
  )
}

const TR_GRID = { display: 'grid', gridTemplateColumns: '120px 120px 180px 110px 110px 44px', gap: 10 } as const

function TravelRestriction({ cfg, set }: FormProps) {
  const { rows, update, add, remove } = useRows(cfg, set, 'periods')
  const small = { fontSize: 11, color: '#64748b', marginBottom: 4 }
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Travel Restriction - Operation Periods</label>
      </div>
      <div style={{ overflowX: 'auto', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: 12, marginTop: 10 }}>
        <div style={{ ...TR_GRID, padding: '6px 4px', ...S.colHead, borderBottom: '2px solid #e2e8f0', minWidth: 700 }}>
          <div>Eff. Date From</div>
          <div>Eff. Date To</div>
          <div>Operating Days</div>
          <div>Time Frame</div>
          <div></div>
        </div>
        <div id="travelRestrictionModalRows" style={{ minWidth: 700 }}>
          {rows.map((p, i) => {
            const days = list(p.days)
            return (
              <div className="tr-modal-row" key={i} style={{ ...TR_GRID, alignItems: 'start', padding: '10px 4px', borderBottom: '1px solid #f1f5f9' }}>
                <div>
                  <div style={small}>From</div>
                  <input type="date" className="modal_input" style={S.xs} value={p.effectiveFrom ?? ''} onChange={(e) => update(i, { effectiveFrom: e.target.value })} />
                </div>
                <div>
                  <div style={small}>To</div>
                  <input type="date" className="modal_input" style={S.xs} value={p.effectiveTo ?? ''} onChange={(e) => update(i, { effectiveTo: e.target.value })} />
                </div>
                <div>
                  <div style={small}>Days</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {DAYS.map(([code, , short]) => (
                      <label key={code} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 11 }}>
                        <input
                          type="checkbox"
                          checked={days.includes(code)}
                          onChange={(e) => update(i, { days: e.target.checked ? DAYS.map((d) => d[0]).filter((d) => d === code || days.includes(d)) : days.filter((d) => d !== code) })}
                        />{' '}
                        {short}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={small}>Earliest Dep.</div>
                  <input type="time" className="modal_input" style={S.xs} value={p.earliestDeparture ?? '00:00'} onChange={(e) => update(i, { earliestDeparture: e.target.value })} />
                </div>
                <div>
                  <div style={small}>Latest Dep.</div>
                  <input type="time" className="modal_input" style={S.xs} value={p.latestDeparture ?? '23:59'} onChange={(e) => update(i, { latestDeparture: e.target.value })} />
                </div>
                <button onClick={() => remove(i)} style={{ ...S.del, marginTop: 18 }}>
                  <span className="mdi mdi-delete" style={{ fontSize: 16 }}></span>
                </button>
              </div>
            )
          })}
        </div>
      </div>
      <button
        type="button"
        id="addTravelRestrictionModalRow"
        className="add-stay-btn"
        style={{ marginTop: 10 }}
        onClick={() => add({ effectiveFrom: '2026-01-20', effectiveTo: '2026-12-31', days: DAYS.map((d) => d[0]), earliestDeparture: '00:00', latestDeparture: '23:59' })}
      >
        <span className="mdi mdi-plus"></span> Add Row
      </button>
    </div>
  )
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** One Point-of-Sales tag field (Country / City / Airport / Zone) with its search dropdown. */
function PosTagField({ id, label, options, values, onChange }: { id: string; label: string; options: string[]; values: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const codeOf = (o: string) => o.split(' - ')[0]
  const matches = options.filter((o) => !values.includes(codeOf(o)) && (!q || o.toLowerCase().includes(q.toLowerCase()))).slice(0, 8)
  const addTag = (o: string) => {
    if (!values.includes(codeOf(o))) onChange([...values, codeOf(o)])
    setQ('')
    setOpen(false)
  }
  const hl = (o: string): ReactNode => {
    if (!q) return o
    return o.split(new RegExp(`(${escapeRe(q)})`, 'gi')).map((part, i) => (part.toLowerCase() === q.toLowerCase() ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>))
  }
  return (
    <div className="pos-tag-field-m">
      <label style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block', marginBottom: 6 }}>{label}</label>
      <div className="pos-tag-box-m" id={`pos-m-${id}-box`} onClick={() => inputRef.current?.focus()}>
        <div className="pos-tags-m" id={`pos-m-${id}-tags`}>
          {values.map((v) => (
            <span className="pos-tag-m" key={v}>
              {v}
              <button className="pos-tag-remove-m" title="Remove" onClick={() => onChange(values.filter((x) => x !== v))}>
                ×
              </button>
            </span>
          ))}
        </div>
        <input
          ref={inputRef}
          type="text"
          className="pos-tag-input-m"
          id={`pos-m-${id}-input`}
          placeholder="Type to search..."
          autoComplete="off"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (matches[0]) addTag(matches[0])
            }
            if (e.key === 'Escape') setOpen(false)
            if (e.key === 'Backspace' && !q && values.length) onChange(values.slice(0, -1))
          }}
        />
      </div>
      {open && matches.length > 0 && (
        <div className="pos-dropdown-m" id={`pos-m-${id}-dropdown`} style={{ display: 'block' }}>
          {matches.map((o) => (
            <div
              className="pos-dropdown-item-m"
              key={o}
              data-val={o}
              onMouseDown={(e) => {
                e.preventDefault()
                addTag(o)
              }}
            >
              {hl(o)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function PointOfSales({ cfg, set, posOptions }: FormProps) {
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Point of Sales</label>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <label style={{ fontSize: 13, fontWeight: 600, color: '#334155', whiteSpace: 'nowrap' }}>Filter Type</label>
        <select className="modal_select" id="posFilterTypeModal" style={{ maxWidth: 200 }} value={cfg.filterType ?? 'eligible'} onChange={(e) => set({ filterType: e.target.value })}>
          <option value="eligible">Eligible</option>
          <option value="excluded">Excluded</option>
          <option value="all">All</option>
        </select>
      </div>
      <div style={{ ...S.sectionHead, marginBottom: 14 }}>Points of Sale</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 18 }}>
        <PosTagField id="country" label="Country Code" options={posOptions.country} values={list(cfg.countries)} onChange={(v) => set({ countries: v })} />
        <PosTagField id="city" label="City Code" options={posOptions.city} values={list(cfg.cities)} onChange={(v) => set({ cities: v })} />
        <PosTagField id="airport" label="Airport Code" options={posOptions.airport} values={list(cfg.airports)} onChange={(v) => set({ airports: v })} />
        <PosTagField id="zone" label="Zone" options={posOptions.zone} values={list(cfg.zones)} onChange={(v) => set({ zones: v })} />
      </div>
      <div style={{ ...S.sectionHead, marginBottom: 12 }}>Payment Restrictions</div>
      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155', cursor: 'pointer' }}>
          <input type="checkbox" style={{ width: 15, height: 15 }} checked={!!cfg.onlyCashCustomers} onChange={(e) => set({ onlyCashCustomers: e.target.checked })} /> Only for cash down customers
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155', cursor: 'pointer' }}>
          <input type="checkbox" style={{ width: 15, height: 15 }} checked={!!cfg.paymentWithECoupons} onChange={(e) => set({ paymentWithECoupons: e.target.checked })} /> Payment with e-coupons
        </label>
      </div>
    </div>
  )
}

function Tickets({ cfg, set }: FormProps) {
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Tickets</label>
      </div>
      <div className="form_group" style={{ maxWidth: 220 }}>
        <label className="modal_label">Max Tickets per PNR</label>
        <input type="number" className="modal_input" min={1} max={99} value={cfg.maxTicketsPerPnr ?? 9} onChange={(e) => set({ maxTicketsPerPnr: num(e.target.value) })} />
      </div>
    </div>
  )
}

function TicketEndorsement({ cfg, set }: FormProps) {
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Ticket Endorsement</label>
      </div>
      <div className="form_group">
        <label className="modal_label">Endorsement Text</label>
        <textarea className="modal_textarea" rows={3} value={cfg.endorsementText ?? ''} onChange={(e) => set({ endorsementText: e.target.value })} />
      </div>
      <div className="form_group" style={{ marginTop: 12 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#334155', cursor: 'pointer' }}>
          <input type="checkbox" style={{ width: 16, height: 16 }} checked={!!cfg.nonRefundable} onChange={(e) => set({ nonRefundable: e.target.checked })} />
          Non-Refundable
        </label>
      </div>
    </div>
  )
}

function AdditionalRules({ cfg, set }: FormProps) {
  const box = (k: string, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
      <input type="checkbox" checked={!!cfg[k]} onChange={(e) => set({ [k]: e.target.checked })} />
      {label}
    </label>
  )
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Additional Rules</label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <div>
          <div className="form_group">
            <label className="modal_label">Flight Types</label>
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {box('oneWayAllowed', 'One-way allowed')}
              {box('openJawAllowed', 'Open jaw allowed')}
              {box('allowMulticity', 'Allow multicity')}
            </div>
          </div>
          <div className="form_group">
            <label className="modal_label">Open Jaw Types</label>
            <div className="open-jaw-types">
              <label>
                <input type="radio" name="openJawType" checked={cfg.openJawType !== 'double'} onChange={() => set({ openJawType: 'single' })} /> Single Open Jaw
              </label>
              <label>
                <input type="radio" name="openJawType" checked={cfg.openJawType === 'double'} onChange={() => set({ openJawType: 'double' })} /> Double Open Jaw
              </label>
            </div>
          </div>
        </div>
        <div>
          <div className="form_group">
            <label className="modal_label">Other Rules</label>
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {box('sundayRule', 'Sunday rule')}
              {box('cancelReturnIfNoShow', 'Cancel return if no show')}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Ffp({ cfg, set }: FormProps) {
  const big = (k: string, color: string, border: string, size: number, step: number) => (
    <input
      type="number"
      className="modal_input"
      min={0}
      step={step}
      value={cfg[k] ?? ''}
      onChange={(e) => set({ [k]: num(e.target.value) })}
      style={{ width: '100%', textAlign: 'center', fontSize: size, fontWeight: 700, color, border: 'none', borderBottom: `2px solid ${border}`, borderRadius: 0, padding: '3px 0' }}
    />
  )
  const card = (title: string, k: string, color: string, border: string, tier: boolean) => (
    <div key={k} style={{ background: '#fff', border: `1px solid ${border}`, borderRadius: 6, padding: 12, textAlign: 'center' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: color === '#334155' || color === '#475569' ? '#64748b' : color, textTransform: 'uppercase', letterSpacing: tier ? '0.3px' : '0.4px', marginBottom: tier ? 4 : 6 }}>{title}</div>
      {big(k, color, border, tier ? 15 : 17, tier ? 0.05 : 0.1)}
      <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 3 }}>{tier ? '× multiplier' : '× base miles'}</div>
    </div>
  )
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">FFP (Frequent Flyer Program)</label>
      </div>
      <div style={{ ...S.box, marginBottom: 16 }}>
        <div style={{ ...S.boxTitle, marginBottom: 10 }}>
          <span className="mdi mdi-ticket-percent-outline" style={{ fontSize: 14 }}></span> Mileage Accrual
        </div>
        <div style={{ maxWidth: 240 }}>
          <label style={{ fontSize: 12, color: '#64748b', display: 'block', marginBottom: 5 }}>Mileage accrual rate (%)</label>
          <input type="number" className="modal_input" min={0} max={1000} style={{ width: '100%' }} value={cfg.mileageAccrualRatePct ?? 100} onChange={(e) => set({ mileageAccrualRatePct: num(e.target.value) })} />
        </div>
      </div>
      <div style={{ ...S.box, marginBottom: 16 }}>
        <div style={S.boxTitle}>
          <span className="mdi mdi-seat-recline-extra" style={{ fontSize: 14 }}></span> Class Multipliers
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
          {card('Economy', 'economyClassMultiplier', '#334155', '#e2e8f0', false)}
          {card('Business', 'businessClassMultiplier', '#2563eb', '#dbeafe', false)}
          {card('First Class', 'firstClassMultiplier', '#d97706', '#fef3c7', false)}
        </div>
      </div>
      <div style={S.box}>
        <div style={S.boxTitle}>
          <span className="mdi mdi-crown-outline" style={{ fontSize: 14 }}></span> Tier Multipliers
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
          {card('🥈 Silver', 'silverTierMultiplier', '#475569', '#e2e8f0', true)}
          {card('🥇 Gold', 'goldTierMultiplier', '#d97706', '#fef3c7', true)}
          {card('💎 Platinum', 'platinumTierMultiplier', '#2563eb', '#dbeafe', true)}
          {card('🔱 Titanium', 'titaniumTierMultiplier', '#7c3aed', '#ede9fe', true)}
        </div>
      </div>
    </div>
  )
}

function Interline({ cfg, set }: FormProps) {
  const { rows, update, add, remove } = useRows(cfg, set, 'partners')
  const sel = (k: string, opts: [string, string][], def: string) => (
    <select className="modal_select" style={{ width: '100%' }} value={cfg[k] ?? def} onChange={(e) => set({ [k]: e.target.value })}>
      {opts.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  )
  const box = (k: string, label: string) => (
    <label style={S.chk}>
      <input type="checkbox" style={{ width: 14, height: 14 }} checked={!!cfg[k]} onChange={(e) => set({ [k]: e.target.checked })} /> {label}
    </label>
  )
  const th = (t: string, w?: number) => <th style={{ padding: '8px 6px', textAlign: 'left', fontSize: 11, color: '#1d4ed8', fontWeight: 700, textTransform: 'uppercase', width: w }}>{t}</th>
  const pin = { padding: '5px 7px', fontSize: 13, width: '100%' }
  const psel = { padding: '5px 6px', fontSize: 12, width: '100%' }
  return (
    <div className="modal_form">
      <div className="form_group">
        <label className="modal_label">Interline</label>
      </div>
      <div style={{ ...S.box, marginBottom: 14 }}>
        <div style={S.boxTitle}>
          <span className="mdi mdi-cog-outline" style={{ fontSize: 14 }}></span> General Settings
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14, marginBottom: 12 }}>
          <div>
            <label style={S.lbl}>Interline Status</label>
            {sel('interlineStatus', [['permitted', 'Permitted'], ['not_permitted', 'Not Permitted'], ['restricted', 'Restricted']], 'permitted')}
          </div>
          <div>
            <label style={S.lbl}>Ticket Issuance</label>
            {sel('ticketIssuance', [['own_carrier', 'Own Carrier Only'], ['any_partner', 'Any Partner'], ['specified', 'Specified Partners']], 'own_carrier')}
          </div>
          <div>
            <label style={S.lbl}>Journey Type</label>
            {sel('journeyType', [['all', 'All (OW & RT)'], ['ow_only', 'One-Way Only'], ['rt_only', 'Round-Trip Only']], 'all')}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          {box('allowBsp', 'Allow BSP Settlement')}
          {box('allowArc', 'Allow ARC Settlement')}
          {box('allowSita', 'Allow SITA Settlement')}
          {box('requireIata', 'Require IATA Membership')}
        </div>
      </div>
      <div style={{ ...S.box, marginBottom: 14 }}>
        <div style={S.boxTitle}>
          <span className="mdi mdi-airplane-landing" style={{ fontSize: 14 }}></span> Partner Airlines
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
            <thead>
              <tr style={{ background: '#e8f0fe', borderBottom: '2px solid #c7d7fd' }}>
                {th('Code', 72)}
                {th('Airline Name')}
                {th('Agreement')}
                {th('Route(s)')}
                {th('Status')}
                {th('Fare Basis')}
                <th style={{ padding: '8px 6px', width: 40 }}></th>
              </tr>
            </thead>
            <tbody id="interlineModalPartnersBody">
              {rows.map((p, i) => (
                <tr key={i}>
                  <td style={S.td}>
                    <input type="text" className="modal_input" placeholder="XX" maxLength={3} style={{ width: 65, padding: '5px 7px', fontSize: 13 }} value={p.code ?? ''} onChange={(e) => update(i, { code: e.target.value.toUpperCase() })} />
                  </td>
                  <td style={S.td}>
                    <input type="text" className="modal_input" placeholder="Airline name" style={pin} value={p.name ?? ''} onChange={(e) => update(i, { name: e.target.value })} />
                  </td>
                  <td style={S.td}>
                    <select className="modal_select" style={psel} value={p.agreementType ?? 'bilateral'} onChange={(e) => update(i, { agreementType: e.target.value })}>
                      <option value="bilateral">Bilateral</option>
                      <option value="multilateral">Multilateral</option>
                      <option value="codeshare">Codeshare</option>
                      <option value="special_prorate">Special Prorate</option>
                    </select>
                  </td>
                  <td style={S.td}>
                    <input type="text" className="modal_input" placeholder="e.g. DAC-LHR" style={pin} value={p.routes ?? ''} onChange={(e) => update(i, { routes: e.target.value })} />
                  </td>
                  <td style={S.td}>
                    <select className="modal_select" style={psel} value={p.status ?? 'permitted'} onChange={(e) => update(i, { status: e.target.value })}>
                      <option value="permitted">Permitted</option>
                      <option value="not_permitted">Not Permitted</option>
                      <option value="restricted">Restricted</option>
                    </select>
                  </td>
                  <td style={S.td}>
                    <input type="text" className="modal_input" placeholder="e.g. YLOWBS" style={pin} value={p.fareBasis ?? ''} onChange={(e) => update(i, { fareBasis: e.target.value })} />
                  </td>
                  <td style={S.td}>
                    <button onClick={() => remove(i)} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4 }}>
                      <span className="mdi mdi-delete" style={{ fontSize: 15 }}></span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          className="add-stay-btn"
          style={{ marginTop: 10 }}
          id="addInterlineModalPartnerRow"
          onClick={() => add({ code: '', name: '', agreementType: 'bilateral', routes: '', status: 'permitted', fareBasis: '' })}
        >
          <span className="mdi mdi-plus"></span> Add Partner Airline
        </button>
      </div>
      <div style={{ ...S.box, marginBottom: 14 }}>
        <div style={S.boxTitle}>
          <span className="mdi mdi-percent-outline" style={{ fontSize: 14 }}></span> Prorate Rules
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14, marginBottom: 12 }}>
          <div>
            <label style={S.lbl}>Prorate Method</label>
            {sel('prorateMethod', [['mileage', 'Mileage Based'], ['arbitrary', 'Arbitrary Prorate'], ['equal_split', 'Equal Split'], ['ual', 'UAL Method']], 'arbitrary')}
          </div>
          <div>
            <label style={S.lbl}>Carrier Share (%)</label>
            <input type="number" className="modal_input" min={0} max={100} style={{ width: '100%' }} value={cfg.carrierShare ?? 50} onChange={(e) => set({ carrierShare: num(e.target.value) })} />
          </div>
          <div>
            <label style={S.lbl}>Currency for Prorate</label>
            {sel('prorateCurrency', [['USD', 'USD'], ['EUR', 'EUR'], ['GBP', 'GBP'], ['BDT', 'BDT'], ['NUC', 'NUC (IATA)']], 'USD')}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          {box('includeTaxesProrate', 'Include taxes in prorate')}
          {box('applyYqyr', 'Apply YQ/YR to partner sectors')}
          {box('usePublishedFares', 'Use published fares')}
        </div>
      </div>
      <div style={S.box}>
        <div style={S.boxTitle}>
          <span className="mdi mdi-ticket-outline" style={{ fontSize: 14 }}></span> Ticketing &amp; Endorsement
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 12 }}>
          <div>
            <label style={S.lbl}>Endorsement Box Text</label>
            <input type="text" className="modal_input" style={{ width: '100%' }} value={cfg.endorsementText ?? ''} onChange={(e) => set({ endorsementText: e.target.value })} />
          </div>
          <div>
            <label style={S.lbl}>Reissue Permitted By</label>
            {sel('reissuePermittedBy', [['any', 'Any Interline Partner'], ['issuing_carrier', 'Issuing Carrier Only'], ['none', 'Not Permitted']], 'issuing_carrier')}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          {box('allowRefundByPartner', 'Allow refund by partner')}
          {box('requireMco', 'Require MCO for upgrade')}
          {box('allowEticketInterline', 'Allow e-ticket interline')}
        </div>
      </div>
    </div>
  )
}

const FORMS: Record<string, (p: FormProps) => ReactNode> = {
  eligibility: Eligibility,
  day_time: DayTime,
  seasonality: Seasonality,
  flight_application: FlightApplication,
  min_max_stay: MinMaxStay,
  stopover: Stopover,
  transfer: Transfer,
  combinations: Combinations,
  blackouts: Blackouts,
  time_limit_management: TimeLimitManagement,
  sales_restriction: SalesRestriction,
  travel_restriction: TravelRestriction,
  point_of_sales: PointOfSales,
  tickets: Tickets,
  ticket_endorsement: TicketEndorsement,
  additional_rules: AdditionalRules,
  ffp: Ffp,
  interline: Interline,
}

/** The category form inside #ruleDetailsModal (rendered by the page, which owns the state). */
export function CategoryForm(props: FormProps & { id: string }) {
  const Form = FORMS[props.id]
  return Form ? <Form {...props} /> : null
}

