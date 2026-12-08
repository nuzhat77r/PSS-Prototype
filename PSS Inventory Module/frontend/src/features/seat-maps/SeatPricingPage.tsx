import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useBlocker, useParams } from 'react-router-dom'
import { ancillariesApi, ancillaryCategoriesApi, cityPairsApi, seatPricingApi } from '@/api/endpoints'
import type { PassengerTypeCode, SeatKey, SeatPricingPlan } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { RoutePicker } from '@/components/RoutePicker'
import { useToast } from '@/components/Toast'
import { CURRENCIES, PASSENGER_TYPES } from '@/utils/ancillary'
import { fieldErrors } from '@/utils/apiErrors'
import { deckSeatKeys, describeSeats, numberRows } from '@/utils/seatMap'
import { bandOf, clearSeats, effectivePrices, formatMoney, planIssues, priceBands, priceSeats, seatListText, setZonePrice, validatePlan } from '@/utils/seatPricing'
import { cabinSeats, rectangle, rowSeats } from './editorOps'
import { seatMapHooks, useCabins } from './hooks'
import { SeatMapGrid } from './SeatMapGrid'
import '../flight-schedules/flight-schedules.css'
import './seat-maps.css'

type Pax = PassengerTypeCode | ''
type Tab = 'seats' | 'zones' | 'rules' | 'settings'
const ENTITY = 'seat-pricing'
const paxLabel = (p: Pax) => (p ? PASSENGER_TYPES.find((x) => x.value === p)!.label : 'All passengers')

export function SeatPricingPage() {
  const id = Number(useParams().id)
  const map = seatMapHooks.useItem(id)
  const qc = useQueryClient()
  const toast = useToast()
  const cabins = useCabins()
  const pricing = useQuery({ queryKey: [ENTITY, id], queryFn: () => seatPricingApi.get(id) })
  const pairs = useQuery({ queryKey: ['city-pair', 'list', { pageSize: 1000 }], queryFn: () => cityPairsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const cats = useQuery({ queryKey: ['ancillary-category', 'list', { pageSize: 100 }], queryFn: () => ancillaryCategoriesApi.list({ pageSize: 100 }), staleTime: 60_000 })
  const seatCatIds = useMemo(() => new Set((cats.data?.items ?? []).filter((c) => c.kind === 'seat').map((c) => c.id)), [cats.data])
  const products = useQuery({ queryKey: ['ancillary', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => ancillariesApi.list({ status: 'active', pageSize: 1000 }), staleTime: 60_000 })
  const seatProducts = useMemo(() => (products.data?.items ?? []).filter((p) => seatCatIds.has(p.categoryId)), [products.data, seatCatIds])

  const [draft, setDraft] = useState<SeatPricingPlan | null>(null)
  const [saved, setSaved] = useState('')
  const [loadedAt, setLoadedAt] = useState<string | null | undefined>(undefined)
  const [deckIndex, setDeckIndex] = useState(0)
  const [pax, setPax] = useState<Pax>('')
  const [tab, setTab] = useState<Tab>('seats')
  const [selected, setSelected] = useState<Set<SeatKey>>(new Set())
  const [anchor, setAnchor] = useState<SeatKey | null>(null)
  const [form, setForm] = useState({ price: '', ancillaryId: '', remarks: '' })
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const [confirmPublish, setConfirmPublish] = useState(false)
  const [showLogs, setShowLogs] = useState(false)

  if (pricing.data && loadedAt === undefined) {
    setDraft(structuredClone(pricing.data.draft))
    setSaved(JSON.stringify(pricing.data.draft))
    setLoadedAt(pricing.data.updatedAt)
  }
  const dirty = !!draft && JSON.stringify(draft) !== saved
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const onSaved = (p: NonNullable<typeof pricing.data>) => {
    qc.setQueryData([ENTITY, id], p)
    qc.invalidateQueries({ queryKey: ['activity-logs'] })
    qc.invalidateQueries({ queryKey: [ENTITY, 'summaries'] })
    setDraft(structuredClone(p.draft))
    setSaved(JSON.stringify(p.draft))
  }
  const save = useMutation({
    mutationFn: (plan: SeatPricingPlan) => seatPricingApi.saveDraft(id, plan),
    onSuccess: (p) => {
      onSaved(p)
      toast.success('Draft saved. Publish to make these prices live.')
    },
    onError: (e) => {
      const fe = fieldErrors(e)
      if (fe) setServerErrors(fe)
      else toast.error(e.message)
    },
  })
  const publish = useMutation({
    mutationFn: async () => {
      if (dirty) onSaved(await seatPricingApi.saveDraft(id, draft!))
      return seatPricingApi.publish(id)
    },
    onSuccess: (p) => {
      onSaved(p)
      setConfirmPublish(false)
      toast.success(`Version ${p.published?.version} published: these prices are now live`)
    },
    onError: (e) => {
      setConfirmPublish(false)
      toast.error(e.message)
    },
  })

  const m = map.data
  const ctx = useMemo(
    () => ({ currencies: new Set(CURRENCIES.map((c) => c.value)), cityPairIds: new Set((pairs.data?.items ?? []).filter((c) => c.status === 'active').map((c) => c.id)), seatProductIds: new Set(seatProducts.map((p) => p.id)) }),
    [pairs.data, seatProducts],
  )
  const ready = !!(m && draft && pairs.data && products.data && cats.data)
  const liveErrors = useMemo(() => (ready ? validatePlan(m!, draft!, ctx) : {}), [ready, m, draft, ctx])
  const errors = [...new Set(Object.values({ ...liveErrors, ...serverErrors }))]
  const issues = useMemo(() => (m && draft ? planIssues(m, draft) : []), [m, draft])

  if (map.error || pricing.error) return <div className="alert alert-danger">{(map.error ?? pricing.error)!.message} <Link to="/aircraft/seat-maps/layouts">Back to seat maps</Link></div>
  if (!m || !draft || !pricing.data) return <div className="text-muted p-3"><i className="fa-solid fa-spinner fa-spin" /> Loading…</div>

  const deck = m.decks[deckIndex] ?? m.decks[0]
  const prices = effectivePrices(m, draft, deckIndex, pax)
  const bands = priceBands([...prices.values()].map((v) => v.price))
  const paint = new Map<SeatKey, { bg: string; fg: string }>()
  const note = new Map<SeatKey, string>()
  for (const [k, v] of prices) {
    note.set(k, `${formatMoney(v.price, draft.currency)}${v.rule.remarks ? ` (${v.rule.remarks})` : ''}`)
    const b = bandOf(bands, v.price)
    if (b && deck.seatStates[k] !== 'blocked') paint.set(k, b)
  }
  const sellable = [...deckSeatKeys(deck)].filter((k) => !deck.seatStates[k])
  const pricedCount = sellable.filter((k) => (prices.get(k)?.price ?? 0) > 0).length
  const numbers = new Map(numberRows(deck, m.hasRow13).map((r) => [`${r.cabinId}:${r.rowIndex}`, r.number]))
  const sel = [...selected]
  const pub = pricing.data.published
  const productName = (pid: number | null) => (pid === null ? '—' : seatProducts.find((p) => p.id === pid)?.name ?? `#${pid}`)

  const setPlan = (p: SeatPricingPlan) => {
    setDraft(p)
    setServerErrors({})
  }
  const select = (keys: SeatKey[], additive: boolean) => setSelected((s) => (additive ? new Set([...s, ...keys]) : new Set(keys)))
  const onSeatClick = (key: SeatKey, e: MouseEvent) => {
    if (e.shiftKey && anchor) select(rectangle(deck, anchor, key), true)
    else if (e.ctrlKey || e.metaKey) setSelected((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n })
    else select([key], false)
    setAnchor(key)
    setTab('seats')
  }
  const priceNum = form.price.trim() === '' ? NaN : Number(form.price)
  const priceOk = Number.isFinite(priceNum) && priceNum >= 0 && Math.round(priceNum * 100) === priceNum * 100
  const applySeats = () => {
    const keys = sel.filter((k) => !deck.seatStates[k])
    if (!keys.length) return toast.error('Pick seats that exist and aren’t blocked')
    setPlan(priceSeats(draft, deckIndex, keys, { price: priceNum, passengerType: pax, ancillaryId: form.ancillaryId ? Number(form.ancillaryId) : null, remarks: form.remarks }))
    toast.success(`${keys.length} seat${keys.length === 1 ? '' : 's'} priced at ${formatMoney(priceNum, draft.currency)} for ${paxLabel(pax).toLowerCase()}`)
  }
  const removeIssues = () => {
    // Drop seats that no longer exist, and rules for deleted zones or decks.
    const rules = draft.rules
      .filter((r) => m.decks[r.deck] && (r.target.kind === 'SEATS' || m.decks[r.deck].zones.some((z) => z.id === (r.target as { zoneId: string }).zoneId)))
      .map((r) => {
        if (r.target.kind !== 'SEATS') return r
        const d = m.decks[r.deck]
        const valid = new Set(deckSeatKeys(d))
        return { ...r, target: { kind: 'SEATS' as const, seats: r.target.seats.filter((k) => valid.has(k) && d.seatStates[k] !== 'removed' && d.seatStates[k] !== 'lav') } }
      })
      .filter((r) => r.target.kind !== 'SEATS' || r.target.seats.length)
    setPlan({ ...draft, rules })
  }

  const status = !pub ? { cls: 'none', text: 'Never published' } : pricing.data.unpublishedChanges || dirty ? { cls: 'stale', text: `Version ${pub.version} is live; this draft has changes` } : { cls: 'ok', text: `Version ${pub.version} is live` }

  return (
    <>
      <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
        <Link className="small" to="/aircraft/seat-maps/layouts"><i className="fa-solid fa-arrow-left" /> Seat maps</Link>
        <h1 className="h5 mb-0 ms-2">Seat Pricing</h1>
        <span className="text-muted">· {m.name}</span>
        <Link className="small ms-2" to={`/aircraft/seat-maps/${m.id}`}><i className="fa-solid fa-pencil" /> Edit layout</Link>
      </div>

      <div className="panel panel-body mb-3">
        <div className="sme-top mb-0">
          <div>
            <div className={`sp-status ${status.cls}`}><i className={`fa-solid ${status.cls === 'ok' ? 'fa-circle-check' : status.cls === 'stale' ? 'fa-triangle-exclamation' : 'fa-circle-info'}`} /> {status.text}</div>
            <div className="small text-muted mt-1">
              {m.registrations.length ? `Tails: ${m.registrations.join(', ')}` : 'No tails fly this layout yet'} · {draft.cityPairIds.length ? `${draft.cityPairIds.length} routes` : 'All routes'} · {draft.currency}
              {pub && ` · published ${new Date(pub.publishedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} by ${pub.publishedBy}`}
            </div>
          </div>
          <div className="d-flex align-items-center gap-2 ms-auto flex-wrap">
            {dirty && <span className="sme-dirty"><i className="fa-solid fa-circle" style={{ fontSize: 7 }} /> Unsaved</span>}
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> History</button>
            <button className="btn-app btn-app-outline" disabled={!dirty} onClick={() => { setDraft(JSON.parse(saved)); setServerErrors({}) }}>Discard</button>
            <button className="btn-app btn-app-outline" disabled={!dirty || errors.length > 0 || save.isPending} onClick={() => save.mutate(draft)}>{save.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save draft</button>
            <button className="btn-app btn-app-primary" disabled={errors.length > 0 || issues.length > 0 || !draft.rules.length || (!dirty && !pricing.data.unpublishedChanges) || publish.isPending} onClick={() => setConfirmPublish(true)}><i className="fa-solid fa-bullhorn" /> Publish</button>
          </div>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="sme-errors" role="alert">
          <strong><i className="fa-solid fa-triangle-exclamation" /> The seat map changed since these prices were set:</strong>
          <ul>{issues.map((x) => <li key={x}>{x}</li>)}</ul>
          <button className="btn-app btn-app-outline mt-2" onClick={removeIssues}>Remove the missing seats and zones</button>
        </div>
      )}
      {errors.length > 0 && (
        <div className="sme-errors" role="alert">
          <strong><i className="fa-solid fa-circle-exclamation" /> Fix before saving:</strong>
          <ul>{errors.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}

      <div className="sme-body">
        <aside className="panel sme-side">
          <div className="tl-tabs px-2 pt-2" role="tablist" aria-label="Pricing sections">
            {([['seats', 'Price seats'], ['zones', 'Zones'], ['rules', `Rules (${draft.rules.length})`], ['settings', 'Settings']] as [Tab, string][]).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={`tl-tab${tab === k ? ' active' : ''}`} onClick={() => setTab(k)}>{label}</button>
            ))}
          </div>
          <div className="sme-side-body">
            {tab === 'seats' && (
              <>
                <p className="small text-muted">Prices apply to <strong>{paxLabel(pax).toLowerCase()}</strong> (change it above the seat map). A seat price overrides its zone’s price.</p>
                <div className="field">
                  <label htmlFor="sp-price">Price for the {sel.length} selected seat{sel.length === 1 ? '' : 's'} ({draft.currency})</label>
                  <input id="sp-price" type="number" min={0} step="0.01" className={`input-app${form.price && !priceOk ? ' is-invalid' : ''}`} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                  {form.price && !priceOk && <div className="field-error">0 or more, at most 2 decimals</div>}
                </div>
                <div className="field">
                  <label htmlFor="sp-product">Seat product</label>
                  <select id="sp-product" className="input-app" value={form.ancillaryId} onChange={(e) => setForm({ ...form, ancillaryId: e.target.value })}>
                    <option value="">Seat choice (no product)</option>
                    {seatProducts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sp-remarks">Remarks</label>
                  <input id="sp-remarks" className="input-app" maxLength={120} placeholder="Shown to the passenger, e.g. Extra legroom" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
                </div>
                <button className="btn-app btn-app-primary w-100 mb-2" disabled={!sel.length || !priceOk} onClick={applySeats}><i className="fa-solid fa-tag" /> Apply price</button>
                <button className="btn-app btn-app-outline w-100" disabled={!sel.length} onClick={() => setPlan(clearSeats(draft, deckIndex, sel, pax))}><i className="fa-solid fa-eraser" /> Clear seat price</button>
                <p className="small text-muted mt-3 mb-0">Click, Shift-click or click a row number to select seats. Children and infants can’t be sold exit-row seats.</p>
              </>
            )}
            {tab === 'zones' && (
              deck.zones.length ? (
                <ul className="sme-list">
                  {deck.zones.map((z) => {
                    const rule = draft.rules.find((r) => r.deck === deckIndex && r.target.kind === 'ZONE' && r.target.zoneId === z.id && r.passengerType === pax)
                    return <ZonePriceRow key={`${z.id}-${pax}-${rule?.price ?? ''}`} name={z.name} color={z.color} seats={describeSeats(z.seats, numbers)} price={rule?.price ?? null} currency={draft.currency} onSet={(price) => setPlan(setZonePrice(draft, deckIndex, z.id, { price, passengerType: pax, ancillaryId: rule?.ancillaryId ?? null, remarks: rule?.remarks ?? z.name }))} onSelect={() => select(z.seats, false)} />
                  })}
                </ul>
              ) : (
                <p className="small text-muted mb-0">This deck has no zones. Create zones in the <Link to={`/aircraft/seat-maps/${m.id}`}>seat map editor</Link> to price groups of seats at once.</p>
              )
            )}
            {tab === 'rules' && (
              draft.rules.length ? (
                <ul className="sme-list">
                  {draft.rules.map((r) => {
                    const zone = r.target.kind === 'ZONE' ? m.decks[r.deck]?.zones.find((z) => z.id === (r.target as { zoneId: string }).zoneId) : undefined
                    return (
                      <li key={r.id}>
                        <div className="grow">
                          <strong>{formatMoney(r.price, draft.currency)}</strong> · {paxLabel(r.passengerType)}
                          <small>{r.target.kind === 'ZONE' ? `Zone ${zone?.name ?? '(deleted)'}` : seatListText(m, r.deck, r.target.seats)}{m.decks.length > 1 ? ` · ${r.deck ? 'upper' : 'main'} deck` : ''}</small>
                          <small>{productName(r.ancillaryId)}{r.remarks ? ` · ${r.remarks}` : ''}</small>
                        </div>
                        <button className="action-btn" aria-label="Select its seats" title="Select its seats" onClick={() => { setDeckIndex(r.deck); setPax(r.passengerType); select(r.target.kind === 'SEATS' ? r.target.seats : zone?.seats ?? [], false) }}><i className="fa-solid fa-object-group" /></button>
                        <button className="action-btn text-danger" aria-label={`Delete ${formatMoney(r.price, draft.currency)} rule`} onClick={() => setPlan({ ...draft, rules: draft.rules.filter((x) => x.id !== r.id) })}><i className="fa-solid fa-trash" /></button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="small text-muted mb-0">No prices yet: every seat is free to choose.</p>
              )
            )}
            {tab === 'settings' && (
              <>
                <div className="field">
                  <label htmlFor="sp-currency">Currency</label>
                  <select id="sp-currency" className="input-app" value={draft.currency} onChange={(e) => setPlan({ ...draft, currency: e.target.value })}>
                    {CURRENCIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                  <div className="field-hint">One currency for the whole plan</div>
                </div>
                <RoutePicker id="sp-routes" pairs={(pairs.data?.items ?? []).filter((c) => c.status === 'active')} value={draft.cityPairIds} onChange={(ids) => setPlan({ ...draft, cityPairIds: ids })} />
              </>
            )}
          </div>
        </aside>

        <section className="panel" aria-label="Seat prices">
          <div className="sme-stats align-items-center">
            <label htmlFor="sp-pax" className="small mb-0">Prices for</label>
            <select id="sp-pax" className="input-app" style={{ width: 'auto' }} value={pax} onChange={(e) => setPax(e.target.value as Pax)}>
              <option value="">All passengers</option>
              {PASSENGER_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            {m.decks.length > 1 && (
              <select aria-label="Deck" className="input-app" style={{ width: 'auto' }} value={deckIndex} onChange={(e) => { setDeckIndex(Number(e.target.value)); setSelected(new Set()) }}>
                {m.decks.map((_, i) => <option key={i} value={i}>{i === 0 ? 'Main deck' : 'Upper deck'}</option>)}
              </select>
            )}
            <span className="sme-stat ms-auto"><strong>{pricedCount}</strong>of {sellable.length} seats charged</span>
          </div>
          <div className="sme-toolbar">
            <div className="sm-legend" aria-label="Price bands">
              <span><span className="sm-seat" /> Free</span>
              {bands.map((b) => (
                <span key={`${b.min}-${b.max}`}><span className="swatch" style={{ background: b.bg }} /> {b.min === b.max ? formatMoney(b.min, draft.currency) : `${formatMoney(Math.ceil(b.min), draft.currency)}–${formatMoney(Math.floor(b.max), draft.currency)}`}</span>
              ))}
              <span><span className="sm-seat blocked" /> Blocked (not sold)</span>
              {sel.length > 0 && <span className="ms-3 fw-semibold text-primary">{sel.length} selected <button className="btn btn-link btn-sm p-0" onClick={() => setSelected(new Set())}>clear</button></span>}
            </div>
          </div>
          <div className="sme-canvas">
            <SeatMapGrid deck={deck} hasRow13={m.hasRow13} cabinNames={cabins.names} selected={selected} paint={paint} note={note} onSeatClick={onSeatClick} onRowClick={(c, r, e) => select(rowSeats(deck, c, r), e.ctrlKey || e.metaKey || e.shiftKey)} onCabinClick={(c, e) => select(cabinSeats(deck, c), e.ctrlKey || e.metaKey || e.shiftKey)} />
          </div>
        </section>
      </div>

      <ConfirmModal show={confirmPublish} title="Publish Seat Prices" confirmLabel="Publish" busy={publish.isPending} onCancel={() => setConfirmPublish(false)} onConfirm={() => publish.mutate()}>
        <p className="mb-0">Make these {draft.rules.length} price rules live for {m.registrations.length ? m.registrations.join(', ') : 'this layout'} on {draft.cityPairIds.length ? `${draft.cityPairIds.length} routes` : 'all routes'}? {pub ? `They replace version ${pub.version}.` : ''}{dirty ? ' Unsaved changes are saved first.' : ''}</p>
      </ConfirmModal>
      <ConfirmModal show={blocker.state === 'blocked'} title="Unsaved Changes" confirmLabel="Leave without saving" variant="danger" onCancel={() => blocker.reset?.()} onConfirm={() => blocker.proceed?.()}>
        <p className="mb-0">You have unsaved price changes. Leave and lose them?</p>
      </ConfirmModal>
      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title={`Seat Pricing · ${m.name}`} entityType={ENTITY} entityId={m.id} />
    </>
  )
}

function ZonePriceRow({ name, color, seats, price, currency, onSet, onSelect }: { name: string; color: string; seats: string; price: number | null; currency: string; onSet: (price: number | null) => void; onSelect: () => void }) {
  const [v, setV] = useState(price === null ? '' : String(price))
  const n = Number(v)
  const ok = v.trim() !== '' && Number.isFinite(n) && n >= 0 && Math.round(n * 100) === n * 100
  const changed = (v.trim() === '' ? null : n) !== price
  return (
    <li>
      <span style={{ width: 14, height: 14, borderRadius: 4, background: color, flex: 'none' }} />
      <div className="grow">
        <strong>{name}</strong>
        <small>{seats}{price !== null ? ` · ${formatMoney(price, currency)}` : ' · no zone price'}</small>
      </div>
      <input aria-label={`${name} price`} type="number" min={0} step="0.01" className={`input-app${v && !ok ? ' is-invalid' : ''}`} style={{ width: 90 }} placeholder="—" value={v} onChange={(e) => setV(e.target.value)} />
      <button className="action-btn action-btn-edit" aria-label={`Set ${name} price`} title={v.trim() === '' ? 'Remove the zone price' : 'Set the zone price'} disabled={!changed || (v.trim() !== '' && !ok)} onClick={() => onSet(v.trim() === '' ? null : n)}><i className="fa-solid fa-check" /></button>
      <button className="action-btn" aria-label={`Select ${name} seats`} title="Select its seats" onClick={onSelect}><i className="fa-solid fa-object-group" /></button>
    </li>
  )
}
