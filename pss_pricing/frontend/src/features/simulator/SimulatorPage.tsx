import { useMemo, useState } from 'react'
import { ApiError } from '@/api/client'
import { useAirportOptions, useReference, useRbdOptions } from '@/api/inventory'
import { useCurrencyOptions } from '@/api/options'
import { useQuote, useShop } from '@/api/ops'
import { posCurrencies } from '@/api/resources'
import type { PassengerIn, QuoteRequest, SegmentIn, ShopRequest } from '@/api/schema'
import { CheckGroup, Check, Field, Select } from '@/components/forms'
import { PageHeader } from '@/components/PageHeader'
import { SearchableSelect } from '@/components/SearchableSelect'
import { todayIso } from '@/utils/format'
import { EngineError } from './EngineError'
import { QuoteResult } from './QuoteResult'
import { ShopResult } from './ShopResult'

type Trip = 'OW' | 'RT' | 'MC'
interface Seg {
  origin: string
  destination: string
  departureDate: string
  departureTime: string
  flightNumber: string
  rbd: string
}

const CHANNEL_OPTIONS = [
  { value: 'WEB', label: 'WEB (front office / IBE)' },
  { value: 'BO', label: 'BO (back office)' },
  { value: 'AGENCY', label: 'AGENCY (extranet)' },
  { value: 'GDS', label: 'GDS (no fallback)' },
]

const newSeg = (p: Partial<Seg> = {}): Seg => ({ origin: 'DAC', destination: 'CGP', departureDate: todayIso(30), departureTime: '08:00', flightNumber: '', rbd: 'K', ...p })

/**
 * Pricing simulator: calls POST /quote (one itinerary as booked) or POST /shop (lowest fare per RBD,
 * as the Sales search does) and shows the fare calculation, breakdowns, taxes, penalties, fallback and trace.
 */
export function SimulatorPage() {
  const airports = useAirportOptions()
  const rbds = useRbdOptions()
  const { data: ref } = useReference()
  const currencies = useCurrencyOptions()
  const { data: pos } = posCurrencies.useAll()
  const quote = useQuote()
  const shop = useShop()

  const [mode, setMode] = useState<'quote' | 'shop'>('quote')
  const [trip, setTrip] = useState<Trip>('OW')
  const [segs, setSegs] = useState<Seg[]>([newSeg()])
  const [returnDate, setReturnDate] = useState(todayIso(37))
  const [pax, setPax] = useState({ ADT: 1, CHD: 0, INF: 0 })
  const [infantWithSeat, setInfantWithSeat] = useState(false)
  const [channel, setChannel] = useState('WEB')
  const [posCountry, setPosCountry] = useState('BD')
  const [currency, setCurrency] = useState('')
  const [tourCode, setTourCode] = useState('')
  const [promoCode, setPromoCode] = useState('')
  const [saleAt, setSaleAt] = useState('')
  const [allowFallback, setAllowFallback] = useState(true)
  const [includeTrace, setIncludeTrace] = useState(true)
  const [shopRbds, setShopRbds] = useState<string[]>([])

  const activeRbds = useMemo(() => rbds.filter((r) => !r.disabled).map((r) => r.value), [rbds])
  const shopRbdList = shopRbds.length ? shopRbds : activeRbds
  const posOptions = (pos?.items ?? []).map((p) => ({ value: p.country, label: `${p.country} (${p.currencies.join(', ')})` }))
  const posRow = pos?.items.find((p) => p.country === posCountry)

  const setSeg = (i: number, p: Partial<Seg>) => setSegs((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)))

  /** Segments in travel order: OW = first row, RT = first row + its mirror on the return date, MC = all rows. */
  const itinerary = (): Seg[] => {
    if (trip === 'OW') return [segs[0]]
    if (trip === 'RT') return [segs[0], { ...segs[0], origin: segs[0].destination, destination: segs[0].origin, departureDate: returnDate, flightNumber: '' }]
    return segs
  }

  const toSegment = (s: Seg, withRbd: boolean): SegmentIn =>
    ({
      type: 'AIR',
      origin: s.origin,
      destination: s.destination,
      departureDate: s.departureDate,
      departureTime: s.departureTime || null,
      flightNumber: s.flightNumber.trim() || null,
      rbd: withRbd ? s.rbd : null,
    }) as SegmentIn

  const common = {
    channel,
    pos: posCountry,
    currency: currency || null,
    tourCode: tourCode.trim() || null,
    promoCode: promoCode.trim() || null,
    agencyId: null,
    saleAt: saleAt ? new Date(saleAt).toISOString() : null,
    allowFallback,
  }

  const run = () => {
    if (mode === 'quote') {
      const passengers: PassengerIn[] = []
      let n = 1
      for (const t of ['ADT', 'CHD', 'INF'] as const) for (let i = 0; i < pax[t]; i++) passengers.push({ id: `P${n++}`, type: t, dob: null, infantWithSeat: t === 'INF' && infantWithSeat })
      const body: QuoteRequest = { ...common, requestId: `UI-${Date.now()}`, segments: itinerary().map((s) => toSegment(s, true)), passengers, ticketingCountry: null, bookingAt: null, includeTrace }
      shop.reset()
      quote.mutate(body)
    } else {
      const its = itinerary()
      // A round trip is shopped as two journeys (outbound / inbound), as the Sales search does.
      const journeys = (trip === 'RT' ? [[its[0]], [its[1]]] : [its]).map((js, i) => ({ journeyId: `J${i + 1} ${js.map((s) => `${s.origin}-${s.destination}`).join(' ')}`, segments: js.map((s) => toSegment(s, false)), rbds: shopRbdList }))
      const body: ShopRequest = { ...common, journeys, passengers: pax }
      quote.reset()
      shop.mutate(body)
    }
  }

  const busy = quote.isPending || shop.isPending
  const error = mode === 'quote' ? quote.error : shop.error
  const swap = (i: number) => setSeg(i, { origin: segs[i].destination, destination: segs[i].origin })
  const cityPairHint = (o: string, d: string) => ref?.cityPairs.find((c) => (c.origin === o && c.destination === d) || (c.origin === d && c.destination === o))

  return (
    <>
      <PageHeader
        icon="fa-solid fa-calculator"
        title="Pricing Simulator"
        subtitle="Price an itinerary exactly as Sales does: /quote on PNR creation, /shop on search. Results show the engine's fare calculation, taxes, penalties, fallback and trace."
      />

      <section className="panel panel-body mb-3">
        <div className="tabs-app">
          <button type="button" className={mode === 'quote' ? 'active' : ''} onClick={() => setMode('quote')}>
            <i className="fa-solid fa-file-invoice-dollar me-1" /> Quote (POST /quote)
          </button>
          <button type="button" className={mode === 'shop' ? 'active' : ''} onClick={() => setMode('shop')}>
            <i className="fa-solid fa-magnifying-glass-dollar me-1" /> Shop (POST /shop)
          </button>
        </div>

        <div className="d-flex gap-3 mb-3 flex-wrap">
          {(['OW', 'RT', 'MC'] as Trip[]).map((t) => (
            <label key={t} className="check-pill">
              <input type="radio" name="trip" checked={trip === t} onChange={() => setTrip(t)} />
              {t === 'OW' ? 'One way' : t === 'RT' ? 'Round trip' : 'Multi-city / open jaw'}
            </label>
          ))}
        </div>

        {(trip === 'MC' ? segs : segs.slice(0, 1)).map((s, i) => {
          const cp = cityPairHint(s.origin, s.destination)
          return (
            <div key={i} className="seg-row">
              <Field label={i === 0 ? 'From' : `From (${i + 1})`}>
                <SearchableSelect options={airports} value={s.origin} onChange={(v) => setSeg(i, { origin: v })} />
              </Field>
              <Field label="To">
                <SearchableSelect options={airports} value={s.destination} onChange={(v) => setSeg(i, { destination: v })} />
              </Field>
              <Field label="Departure date">
                <input type="date" className="input-app" value={s.departureDate} onChange={(e) => setSeg(i, { departureDate: e.target.value })} />
              </Field>
              <Field label="Time">
                <input type="time" className="input-app" value={s.departureTime} onChange={(e) => setSeg(i, { departureTime: e.target.value })} />
              </Field>
              <Field label="Flight no.">
                <input className="input-app" value={s.flightNumber} placeholder="BS141" onChange={(e) => setSeg(i, { flightNumber: e.target.value.toUpperCase() })} />
              </Field>
              <Field label="RBD">
                {mode === 'quote' ? (
                  <select className="input-app" value={s.rbd} onChange={(e) => setSeg(i, { rbd: e.target.value })}>
                    {rbds.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.value}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input className="input-app" disabled value="all" />
                )}
              </Field>
              <div className="small text-muted pb-2">{cp ? `${cp.market}, ${Math.round(cp.distanceKm)} km` : 'no city pair'}</div>
              <div className="d-flex gap-1 pb-1">
                <button type="button" className="action-btn" title="Swap" onClick={() => swap(i)}>
                  <i className="fa-solid fa-right-left" />
                </button>
                {trip === 'MC' && segs.length > 1 && (
                  <button type="button" className="action-btn action-btn-delete" title="Remove" onClick={() => setSegs((x) => x.filter((_, j) => j !== i))}>
                    <i className="fa-solid fa-trash" />
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {trip === 'RT' && (
          <div className="seg-row">
            <Field label="Return">
              <input className="input-app" disabled value={`${segs[0].destination} → ${segs[0].origin}`} />
            </Field>
            <div />
            <Field label="Return date">
              <input type="date" className="input-app" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
            </Field>
            <div className="small text-muted pb-2" style={{ gridColumn: 'span 3' }}>
              Same RBD and time as the outbound
            </div>
          </div>
        )}
        {trip === 'MC' && (
          <button type="button" className="btn-app btn-app-outline btn-sm-app mb-3" onClick={() => setSegs((x) => [...x, newSeg({ origin: x[x.length - 1].destination, destination: x[0].origin, departureDate: todayIso(37) })])}>
            <i className="fa-solid fa-plus" /> Add segment
          </button>
        )}

        <div className="field-grid three mt-2">
          <Field label="Passengers">
            <div className="d-flex gap-2">
              {(['ADT', 'CHD', 'INF'] as const).map((t) => (
                <label key={t} className="d-flex align-items-center gap-1 small">
                  {t}
                  <input type="number" min={0} max={9} className="input-app" style={{ width: 64 }} value={pax[t]} onChange={(e) => setPax((p) => ({ ...p, [t]: Math.max(0, Number(e.target.value)) }))} />
                </label>
              ))}
            </div>
            {mode === 'quote' && pax.INF > 0 && <Check checked={infantWithSeat} onChange={setInfantWithSeat} label="Infant with seat" />}
          </Field>
          <Field label="Channel">
            <Select value={channel} onChange={setChannel} options={CHANNEL_OPTIONS} />
          </Field>
          <Field label="Point of sale" hint={posRow ? `Allowed: ${posRow.currencies.join(', ')}; default ${posRow.defaultCurrency}` : undefined}>
            <Select value={posCountry} onChange={setPosCountry} options={posOptions.length ? posOptions : [{ value: 'BD', label: 'BD' }]} />
          </Field>
          <Field label="Payment currency" hint="Empty = the POS default">
            <Select value={currency} onChange={setCurrency} options={currencies.map((c) => ({ value: c.value, label: `${c.value} - ${c.hint}` }))} placeholder="(POS default)" />
          </Field>
          <Field label="Tour code">
            <input className="input-app" value={tourCode} onChange={(e) => setTourCode(e.target.value.toUpperCase())} placeholder="e.g. USB10" />
          </Field>
          <Field label="Promo code">
            <input className="input-app" value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="e.g. WEB10" />
          </Field>
          <Field label="Sale at (local time)" hint="Empty = now; drives advance purchase, sale windows and rates">
            <input type="datetime-local" className="input-app" value={saleAt} onChange={(e) => setSaleAt(e.target.value)} />
          </Field>
          <div className="pt-4">
            <Check checked={allowFallback} onChange={setAllowFallback} label="Allow DUMMY_V1 fallback" hint="When no fare is filed (never on GDS)" />
            {mode === 'quote' && <Check checked={includeTrace} onChange={setIncludeTrace} label="Include trace" />}
          </div>
        </div>
        {mode === 'shop' && (
          <Field label="RBDs to price" hint="None ticked = every active Inventory RBD">
            <CheckGroup value={shopRbds} onChange={setShopRbds} options={activeRbds} />
          </Field>
        )}

        <div className="d-flex gap-2 align-items-center">
          <button type="button" className="btn-app btn-app-primary" onClick={run} disabled={busy}>
            {busy ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-play" />} {mode === 'quote' ? 'Price itinerary' : 'Shop fares'}
          </button>
          {ref?.source === 'snapshot' && <span className="small text-muted">Inventory is down: airports and RBDs come from the bundled snapshot (the engine does the same).</span>}
        </div>
      </section>

      {error && <EngineError error={error instanceof ApiError ? error : new ApiError(0, { message: error.message })} />}
      {mode === 'quote' && quote.data && <QuoteResult q={quote.data} />}
      {mode === 'shop' && shop.data && <ShopResult r={shop.data} pax={pax} />}
    </>
  )
}
