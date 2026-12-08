import { useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { DatedFlight } from '@/api/types'
import { dayLabel, routeText, useDatedFlight } from '../hooks'
import { saveSeatState, useManifest, useSeatState, type Manifest, type ReleaseRule, type SeatRules, type SeatState } from './api'
import { BHINT, BTYPES, CHARS, CPRIO, kindName, LIGHT, MODES, REASONS, RESTR, buildLayout, normSeat, parseList, reasonText, seatChars, seededRandom, type BuiltLayout } from './seatLayout'
import { COCKPIT, TAIL_CONE, TP_ENGINE, tailplane } from './seatSvg'
import './passengers.css'

interface SeatPax { id: string; title: string; name: string; cls: string; coupon: string; pnr: string; type: 'ADT' | 'CHD'; assist: boolean }
interface Work { assign: Record<string, string | null>; blocked: string[]; reasons: Record<string, string>; auto: ReleaseRule[]; rules: SeatRules }
interface Diff { ic: string; k: string; v: string; x?: string }
interface Toast { id: number; title: string; msg: string; out?: boolean }
interface Act { k: string; t: string; x: string; at: string }

const clone = <T,>(c: T): T => JSON.parse(JSON.stringify(c))
const emptyRule = (): ReleaseRule => ({ id: 'R0', active: false, reason: '', zones: '', rows: '', letters: '', lfOn: false, lf: '', timeOn: false, tmode: 'hours', hours: '' })
const noop = () => undefined
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
/** "Mon 09DEC25", the flight's day as the Flight List shows it. */
const dayCode = (iso: string) => dayLabel(iso).split(' ')[0] + ' ' + iso.slice(8, 10) + MONTHS[+iso.slice(5, 7) - 1] + iso.slice(2, 4)

export function SeatMapPage() {
  const { id } = useParams()
  const flightId = id ? decodeURIComponent(id) : undefined
  const [params] = useSearchParams()
  const leg = Math.max(0, Number(params.get('leg')) || 0)
  const flight = useDatedFlight(flightId)
  const manifest = useManifest(flightId)
  const state = useSeatState(flightId, leg)
  const err = flight.error ?? manifest.error ?? state.error
  if (flight.isLoading || manifest.isLoading || state.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading seat map…</div>
  if (err || !flight.data || !manifest.data || !state.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{err?.message ?? 'Flight not found'} <Link to="/flights/list">Back to Flight Lists</Link></div>
  return <SeatMap key={flight.data.id + ':' + leg} flight={flight.data} manifest={manifest.data} initial={state.data} leg={leg} />
}

function SeatMap({ flight, manifest, initial, leg }: { flight: DatedFlight; manifest: Manifest; initial: SeatState; leg: number }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [, tick] = useReducer((x: number) => x + 1, 0)
  const refresh = () => tick()
  const [modal, setModal] = useState<Diff[] | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [saving, setSaving] = useState(false)
  const planeRef = useRef<HTMLDivElement>(null)

  // ----- layout and passengers (fixed for this visit) -----
  const [fx] = useState(() => {
    const built: BuiltLayout = buildLayout(flight.aircraftType, flight.capacity)
    const { ids, seats } = built
    const pax: SeatPax[] = manifest.rows
      .filter((r) => r.legIndex === leg && !r.cancelled && r.kind !== 'Infant')
      .map((r) => ({ id: String(r.passengerId), title: r.title, name: r.name, cls: r.rbd, coupon: r.ticket || '-', pnr: r.pnr, type: r.kind === 'Adult' ? 'ADT' : 'CHD', assist: r.ssr === 'WCHR' }))
    const rules: SeatRules = { ...(initial.rules || { minor: true, assist: true, chars: [] }) }
    const violates0 = (p: SeatPax, sid: string) => {
      const s = seats[sid]
      if (!s || s.kind !== 'xit') return ''
      return (rules.minor && p.type !== 'ADT') || (rules.assist && p.assist) ? 'x' : ''
    }
    let assign: Record<string, string | null> = Object.fromEntries(pax.map((p) => [p.id, null]))
    let blocked: string[] = initial.blocked
    let reasons: Record<string, string> = initial.reasons
    if (initial.saved) {
      assign = { ...assign, ...initial.assign }
    } else {
      // Starting allocation, shown (and saved) the first time the flight's seat map is opened: ~82% of passengers seated at random, two seats blocked for crew.
      const rnd = seededRandom(flight.id + ':' + leg)
      const order = ids.slice()
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
      const usedN = Math.min(ids.length - 4, pax.length)
      const seated = Math.round(usedN * 0.82)
      const free = order.slice()
      pax.forEach((p, i) => {
        if (i >= seated) return
        const k = free.findIndex((sid) => !violates0(p, sid))
        if (k >= 0) assign[p.id] = free.splice(k, 1)[0]
      })
      blocked = free.slice(0, 2)
      reasons = Object.fromEntries(blocked.map((sid) => [sid, 'C']))
    }
    const committed: Work = { assign, blocked, reasons, auto: initial.auto && initial.auto.length ? initial.auto : [emptyRule()], rules }
    const st = {
      hl: new Set<string>(), mode: 'alloc', sel: null as string | null, pickSeat: '', swapA: '', swapB: '', swapFocus: 'A', search: '',
      zoom: /Airbus|A330/i.test(flight.aircraftType) ? 0.9 : /Boeing|737/i.test(flight.aircraftType) ? 0.8 : /ATR/i.test(flight.aircraftType) ? 0.8 : 1,
      rl: { q: '', open: { chars: true, restr: false } as Record<string, boolean> }, ropen: {} as Record<string, boolean>, rdd: { id: null as string | null, q: '' },
      blk: { action: 'block', type: 'seat', val: '', reason: '', open: false, q: '' },
    }
    const work = clone(committed)
    work.auto.forEach((r) => { st.ropen[r.id] = true }) // rule forms start open
    return { built, pax, committed, work, st, actLog: [] as Act[], seatSeq: {} as Record<string, number>, seqN: { n: 0 }, needsSave: !initial.saved }
  })
  const { built, pax, committed, st, actLog, seatSeq, seqN } = fx
  let { work } = fx
  const { lay, letters, perRow, rows, seats, ids } = built
  const turbo = /ATR|Dash|DHC/i.test(flight.aircraftType || '') ? ' tp' : ''
  const lastExit = Math.max(...lay.exits)
  const paxById = Object.fromEntries(pax.map((p) => [p.id, p]))
  const setWork = (w: Work) => { fx.work = w; work = w }

  // ----- helpers -----
  const lbl = (sid: string) => (seats[sid] ? seats[sid].row + seats[sid].col : sid)
  const seatOwner = (w: Work, sid: string) => pax.find((p) => w.assign[p.id] === sid)
  const stateOf = (sid: string) => (work.blocked.includes(sid) ? 'blk' : seatOwner(work, sid) ? 'occ' : 'free')
  const changed = (sid: string) => work.blocked.includes(sid) !== committed.blocked.includes(sid) || (seatOwner(work, sid) || { id: '' }).id !== (seatOwner(committed, sid) || { id: '' }).id
  const dirty = () => JSON.stringify(work) !== JSON.stringify(committed)
  const rank = (p: SeatPax) => (!work.assign[p.id] ? 1 : work.assign[p.id] !== committed.assign[p.id] ? 0 : 2) // 0 pending (newest first), 1 no seat, 2 confirmed
  const violates = (p: SeatPax, sid: string) => {
    const s = seats[sid]
    if (!s || s.kind !== 'xit') return ''
    if (work.rules.minor && p.type !== 'ADT') return p.name + ' is a child - exit row seats are for adults only'
    if (work.rules.assist && p.assist) return p.name + ' needs assistance (WCHR) - not allowed in an exit row'
    return ''
  }
  const paxTxt = (p: SeatPax) => p.title + ' ' + p.name + ' · PNR ' + p.pnr
  const sChars = (sid: string) => seatChars(lay, seats[sid], lastExit)
  const seatColor = (sid: string) => {
    const on = work.rules.chars
    const c = CPRIO.find((k) => on.includes(k) && sChars(sid).includes(k))
    return c ? { c: CHARS.find((x) => x[0] === c)![2], light: LIGHT.has(c) } : null
  }

  const logAct = (k: string, t: string, x: string) => {
    const d = new Date(), p2 = (n: number) => String(n).padStart(2, '0')
    actLog.unshift({ k, t, x, at: p2(d.getHours()) + ':' + p2(d.getMinutes()) })
    refresh()
  }
  const nextToast = useRef(1)
  // Notification cards: only "action not allowed" warnings are shown; confirmations are silent.
  const toast = (msg: string, bad?: boolean, title?: string) => {
    if (!bad) return
    const tid = nextToast.current++
    setToasts((l) => [...l, { id: tid, title: title || 'Action not allowed', msg }].slice(-3))
    setTimeout(() => setToasts((l) => l.map((x) => (x.id === tid ? { ...x, out: true } : x))), 4200)
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== tid)), 4450)
  }
  const killToast = (tid: number) => { setToasts((l) => l.map((x) => (x.id === tid ? { ...x, out: true } : x))); setTimeout(() => setToasts((l) => l.filter((x) => x.id !== tid)), 250) }

  // The starting allocation is saved once, silently, so the Passenger List shows the same seats.
  useEffect(() => {
    if (fx.needsSave) {
      fx.needsSave = false
      saveSeatState(flight.id, leg, { assign: committed.assign, blocked: committed.blocked, reasons: committed.reasons, auto: committed.auto, rules: committed.rules, changes: 0 })
        .then(() => qc.invalidateQueries({ queryKey: ['flight-passengers'] })).catch(() => undefined)
    }
  }, [])
  useEffect(() => { const t = document.title; document.title = 'Seat Map ' + flight.flightNumber + ' | US-Bangla Inventory'; return () => { document.title = t } }, [flight.flightNumber])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setModal(null) }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  // wings, engines and tailplanes follow the exit rows / the fuselage length
  useLayoutEffect(() => {
    const plane = planeRef.current
    if (!plane) return
    const q = (sel: string) => plane.querySelector<HTMLElement>(sel)
    const ex = q('.sm-row.exit'), fuse = q('.sm-fuse')
    const top = ex ? ex.offsetTop - 30 : 200
    ;[q('#smWingL'), q('#smWingR')].forEach((e) => { if (e) e.style.top = top + 'px' })
    ;[q('#smEngL'), q('#smEngR')].forEach((e) => { if (e) e.style.top = top + 84 + 'px' })
    ;[q('#smEng2L'), q('#smEng2R')].forEach((e) => { if (e) e.style.top = top + 118 + 'px' })
    if (fuse) [q('#smStabL'), q('#smStabR')].forEach((e) => { if (e) e.style.top = fuse.offsetHeight - 150 + 'px' })
  })

  // ----- swap -----
  const swapCheck = () => {
    const a = normSeat(st.swapA), b = normSeat(st.swapB)
    if (!a) return { ok: false, msg: '' }
    if (!seats[a]) return { ok: false, msg: 'Seat ' + st.swapA.toUpperCase() + ' does not exist on this aircraft' }
    if (stateOf(a) === 'blk') return { ok: false, msg: 'Seat ' + lbl(a) + ' is blocked' }
    const pa = seatOwner(work, a)
    if (!pa) return { ok: false, msg: 'Source seat ' + lbl(a) + ' has no passenger' }
    if (!b) return { ok: false, msg: pa.title + ' ' + pa.name + ' is in ' + lbl(a) + ' - enter the destination seat' }
    if (!seats[b]) return { ok: false, msg: 'Seat ' + st.swapB.toUpperCase() + ' does not exist on this aircraft' }
    if (a === b) return { ok: false, msg: 'Source and destination are the same seat' }
    if (stateOf(b) === 'blk') return { ok: false, msg: 'Destination seat ' + lbl(b) + ' is blocked' }
    const pb = seatOwner(work, b), v = violates(pa, b) || (pb ? violates(pb, a) : '')
    if (v) return { ok: false, msg: v }
    return { ok: true, msg: pb ? 'Ready: swap ' + pa.name + ' (' + lbl(a) + ') with ' + pb.name + ' (' + lbl(b) + ')' : 'Ready: move ' + pa.name + ' from ' + lbl(a) + ' to free seat ' + lbl(b) }
  }

  // ----- block / release -----
  function blkTarget() {
    const b = st.blk, toks = b.val.split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean)
    if (!toks.length) return { ids: [] as string[], err: '' }
    const out = new Set<string>(), bad: string[] = []
    toks.forEach((t) => {
      if (b.type === 'seat') { const sid = normSeat(t); if (seats[sid]) out.add(sid); else bad.push(t) }
      else if (b.type === 'row') {
        const m = /^(\d{1,2})(?:-(\d{1,2}))?$/.exec(t)
        if (!m) { bad.push(t); return }
        const a = +m[1], z = +(m[2] || m[1])
        let hit = false
        ids.forEach((sid) => { if (seats[sid].row >= Math.min(a, z) && seats[sid].row <= Math.max(a, z)) { out.add(sid); hit = true } })
        if (!hit) bad.push(t)
      } else if (b.type === 'zone') {
        const k = ({ PREF: 'pref', PREFERRED: 'pref', EXIT: 'xit', XIT: 'xit', STD: 'std', STANDARD: 'std', ALL: 'all' } as Record<string, string>)[t]
        if (!k) { bad.push(t); return }
        ids.forEach((sid) => { if (k === 'all' || seats[sid].kind === k) out.add(sid) })
      } else {
        if (!letters.includes(t)) { bad.push(t); return }
        ids.forEach((sid) => { if (seats[sid].col === t) out.add(sid) })
      }
    })
    return { ids: [...out], err: bad.length ? 'Not valid: ' + bad.join(', ') : '' }
  }
  function blkEval(): { ok: boolean; msg: string; pv: string[]; free?: string[]; blk?: string[] } {
    const b = st.blk, t = blkTarget()
    if (t.err) return { ok: false, msg: t.err, pv: t.ids }
    if (!t.ids.length) return { ok: false, msg: 'Type a ' + BTYPES.find((x) => x[0] === b.type)![1].toLowerCase() + ' or click it on the plane.', pv: [] }
    if (b.action === 'block') {
      const free = t.ids.filter((sid) => stateOf(sid) === 'free'), occ = t.ids.filter((sid) => stateOf(sid) === 'occ').length, already = t.ids.filter((sid) => stateOf(sid) === 'blk').length
      const note = (occ ? ' ' + occ + ' allocated seat(s) will be skipped.' : '') + (already ? ' ' + already + ' already blocked.' : '')
      if (!free.length) return { ok: false, msg: 'No free seat to block in this selection.' + note, pv: t.ids }
      if (!b.reason) return { ok: false, msg: free.length + ' seat(s) selected - choose a blocking reason.' + note, pv: t.ids }
      return { ok: true, msg: 'Ready: block ' + free.length + ' seat(s) - ' + reasonText(b.reason) + '.' + note, pv: t.ids, free }
    }
    const blk = t.ids.filter((sid) => work.blocked.includes(sid))
    if (!blk.length) return { ok: false, msg: 'None of the selected seats is blocked.', pv: t.ids }
    return { ok: true, msg: 'Ready: release ' + blk.length + ' blocked seat(s).', pv: t.ids, blk }
  }

  // ----- automatic releasing rules -----
  const lg = manifest.legs.find((l) => l.index === leg) ?? manifest.legs[0]
  const depMs = new Date(+lg.flightDate.slice(0, 4), +lg.flightDate.slice(5, 7) - 1, +lg.flightDate.slice(8, 10), +lg.departureTime.slice(0, 2) || 8, +lg.departureTime.slice(3, 5) || 0).getTime()
  const ruleMatches = (r: ReleaseRule) => {
    const z = parseList(r.zones, 'zone'), rw = parseList(r.rows, 'row'), l = parseList(r.letters, 'letter')
    return work.blocked.filter((sid) => { const x = seats[sid]; return (!r.reason || work.reasons[sid] === r.reason) && (!z.set || z.set.has(x.kind)) && (!rw.set || rw.set.has(x.row)) && (!l.set || l.set.has(x.col)) })
  }
  const ruleCond = (r: ReleaseRule) => {
    const items: { t: string; ok: boolean }[] = [], lfNow = Math.round(pax.filter((p) => work.assign[p.id]).length / ids.length * 100)
    if (r.lfOn) { const need = +r.lf; items.push({ t: 'Load factor ' + lfNow + '% / ' + (need || '?') + '%', ok: need > 0 && lfNow >= need }) }
    if (r.timeOn) {
      const h = r.tmode === 'checkin' ? 24 : +r.hours
      items.push({ t: r.tmode === 'checkin' ? 'Check-in opens 24 h before departure' : (h || '?') + ' h before departure', ok: h > 0 && Date.now() >= depMs - h * 3600e3 })
    }
    return { items, ok: items.length > 0 && items.every((i) => i.ok) }
  }
  const ruleStatus = (r: ReleaseRule): ReactNode => {
    const m = ruleMatches(r), c = ruleCond(r)
    return (
      <>
        <span className="m"><i className="fa-solid fa-unlock" /> {m.length} blocked seat{m.length === 1 ? '' : 's'} match</span>
        {c.items.length ? c.items.map((i, n) => <span key={n} className={i.ok ? 'y' : 'n'}><i className={'fa-solid ' + (i.ok ? 'fa-circle-check' : 'fa-clock')} /> {i.t}</span>) : <span className="n"><i className="fa-solid fa-circle-info" /> No release condition selected</span>}
      </>
    )
  }
  const ruleById = (rid: string | undefined) => work.auto.find((r) => r.id === rid)
  function runRules() {
    let n = 0
    work.auto.forEach((r, i) => {
      if (!r.active || !ruleCond(r).ok) return
      const m = ruleMatches(r)
      if (m.length) logAct('rule', 'Rule [' + (i + 1) + '] released ' + m.length + ' seat' + (m.length > 1 ? 's' : ''), m.map(lbl).join(', '))
      m.forEach((sid) => { work.blocked = work.blocked.filter((x) => x !== sid); delete work.reasons[sid]; n++ })
    })
    if (n) refresh()
    else toast('No active rule has its release condition met with matching blocked seats.', true, 'Nothing to release')
  }

  function handleRuleClick(e: React.MouseEvent): boolean {
    const t = e.target as HTMLElement
    if (st.rdd.id && !t.closest('.sm-rddw')) { st.rdd = { id: null, q: '' }; refresh() }
    const del = t.closest<HTMLElement>('.sm-rdel')
    if (del) { logAct('rule', 'Automatic releasing rule deleted', 'Rule [' + (work.auto.findIndex((r) => r.id === del.dataset.rid) + 1) + ']'); work.auto = work.auto.filter((r) => r.id !== del.dataset.rid); refresh(); return true }
    const tg = t.closest<HTMLElement>('.sm-rtg, .sm-rh')
    if (tg) { st.ropen[tg.dataset.rid!] = !st.ropen[tg.dataset.rid!]; refresh(); return true }
    if (t.closest('#smNewRule')) {
      const rid = 'R' + Date.now().toString(36) + Math.floor(Math.random() * 99)
      work.auto.push({ ...emptyRule(), id: rid })
      st.ropen[rid] = true; logAct('rule', 'New automatic releasing rule added', 'Rule [' + work.auto.length + ']'); return true
    }
    const ddb = t.closest<HTMLElement>('.sm-rddb')
    if (ddb) { const rid = ddb.dataset.rid!; st.rdd = st.rdd.id === rid ? { id: null, q: '' } : { id: rid, q: '' }; refresh(); return true }
    const opt = t.closest<HTMLElement>('.sm-rddp .o')
    if (opt) { if (opt.classList.contains('none')) return true; const r = ruleById(opt.dataset.rid); if (r) r.reason = opt.dataset.r || ''; st.rdd = { id: null, q: '' }; refresh(); return true }
    if (t.closest('#smRunRules')) { runRules(); return true }
    return false
  }
  function handleRuleChange(e: React.ChangeEvent): boolean {
    const t = e.target as HTMLInputElement
    const f = t.dataset && t.dataset.rf
    const r = f ? ruleById(t.dataset.rid) : undefined
    if (!r || !f) return false
    if (t.type === 'checkbox') {
      ;(r as unknown as Record<string, unknown>)[f] = t.checked
      const nm = 'Rule [' + (work.auto.indexOf(r) + 1) + ']'
      const fx2: Record<string, [string, string]> = { active: ['', r.active ? 'activated' : 'deactivated'], lfOn: ['Load factor condition ', r.lfOn ? 'enabled' : 'disabled'], timeOn: ['Departure time condition ', r.timeOn ? 'enabled' : 'disabled'] }
      const x = fx2[f]
      if (x) logAct('rule', (x[0] || 'Rule ') + x[1], nm)
    } else if (t.type === 'radio') (r as unknown as Record<string, unknown>)[f] = t.value
    else return false
    refresh()
    return true
  }
  function handleRuleInput(e: React.FormEvent): boolean {
    const t = e.target as HTMLInputElement
    if (t.id === 'smRddQ') { st.rdd.q = t.value; refresh(); return true }
    const f = t.dataset && t.dataset.rf
    const r = f ? ruleById(t.dataset.rid) : undefined
    if (!r || !f || t.type === 'checkbox' || t.type === 'radio') return false
    let v = t.value
    if (f === 'lf' || f === 'hours') { v = v.replace(/\D/g, '').slice(0, 3); if (f === 'lf' && +v > 100) v = '100' } else v = v.toUpperCase()
    ;(r as unknown as Record<string, unknown>)[f] = v
    refresh()
    return true
  }

  // ----- characteristics / restrictions -----
  function handleRlClick(e: React.MouseEvent): boolean {
    const t = e.target as HTMLElement
    if (!t.closest('.sm-rl')) return false
    if (t.closest('#smRlAll')) {
      const all = work.rules.chars.length === CHARS.length && RESTR.every((x) => work.rules[x[0] as 'minor' | 'assist'])
      work.rules.chars = all ? [] : CHARS.map((x) => x[0])
      RESTR.forEach((x) => { work.rules[x[0] as 'minor' | 'assist'] = !all })
      logAct('cfg', all ? 'All characteristics and restrictions cleared' : 'All characteristics and restrictions enabled', 'Rules and restrictions'); return true
    }
    if (t.closest('#smRlClear')) { st.rl.q = ''; refresh(); return true }
    const gck = t.closest<HTMLElement>('[data-gck]')
    if (gck) {
      if (gck.dataset.gck === 'chars') { const off = work.rules.chars.length === CHARS.length; work.rules.chars = off ? [] : CHARS.map((x) => x[0]); logAct('cfg', 'Seat characteristics ' + (off ? 'cleared' : 'all shown'), 'Rules and restrictions') }
      else { const all = RESTR.every((x) => work.rules[x[0] as 'minor' | 'assist']); RESTR.forEach((x) => { work.rules[x[0] as 'minor' | 'assist'] = !all }); logAct('cfg', 'Seat restrictions ' + (all ? 'all disabled' : 'all enabled'), 'Rules and restrictions') }
      return true
    }
    const gh = t.closest<HTMLElement>('.sm-gh2')
    if (gh) { st.rl.open[gh.dataset.g!] = !st.rl.open[gh.dataset.g!]; refresh(); return true }
    const ri = t.closest<HTMLElement>('.sm-ri')
    if (ri) {
      if (ri.dataset.c) { const c = ri.dataset.c, a = work.rules.chars, was = a.includes(c); work.rules.chars = was ? a.filter((x) => x !== c) : a.concat(c); logAct('cfg', 'Characteristic ' + (was ? 'hidden' : 'highlighted'), CHARS.find((x) => x[0] === c)![1]) }
      else { const k = ri.dataset.r as 'minor' | 'assist'; work.rules[k] = !work.rules[k]; logAct('cfg', 'Restriction ' + (work.rules[k] ? 'enabled' : 'disabled'), RESTR.find((x) => x[0] === k)![1]) }
      return true
    }
    return true
  }

  // ----- allocation -----
  function allocate(pid: string, sid: string, keepSel?: boolean) {
    const p = paxById[pid], v = violates(p, sid)
    if (v) { toast(v, true); return }
    const prev = work.assign[p.id]
    if (prev === sid) return
    if (prev) logAct('mov', 'Seat ' + lbl(prev) + ' → ' + lbl(sid), paxTxt(p))
    else logAct('add', 'Seat ' + lbl(sid) + ' allocated', paxTxt(p))
    work.assign[p.id] = sid; seatSeq[p.id] = ++seqN.n; st.sel = keepSel ? p.id : null; st.pickSeat = ''
    refresh()
  }

  const sideClick = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement
    if (handleRuleClick(e)) return
    if (handleRlClick(e)) return
    if (t.closest('#smDdBtn')) { st.blk.open = !st.blk.open; st.blk.q = ''; refresh(); return }
    const opt = t.closest<HTMLElement>('.sm-ddp .o')
    if (opt) { if (opt.classList.contains('none')) return; st.blk.reason = opt.dataset.r || ''; st.blk.open = false; refresh(); return }
    if (t.closest('#smBGo')) {
      const ev = blkEval()
      if (!ev.ok) return
      const lst = (a: string[]) => a.map(lbl).join(', ')
      if (st.blk.action === 'block') {
        logAct('blk', ev.free!.length + ' seat' + (ev.free!.length > 1 ? 's' : '') + ' blocked', lst(ev.free!) + ' · ' + reasonText(st.blk.reason))
        ev.free!.forEach((sid) => { work.blocked.push(sid); work.reasons[sid] = st.blk.reason })
      } else {
        logAct('rel', ev.blk!.length + ' seat' + (ev.blk!.length > 1 ? 's' : '') + ' released', lst(ev.blk!))
        work.blocked = work.blocked.filter((sid) => !ev.blk!.includes(sid)); ev.blk!.forEach((sid) => delete work.reasons[sid])
      }
      st.blk.val = ''; refresh(); return
    }
    const un = t.closest<HTMLElement>('.sm-unseat')
    if (un) { const up = paxById[un.dataset.un!]; logAct('rem', 'Seat ' + lbl(work.assign[up.id]!) + ' removed', paxTxt(up)); if (st.sel === up.id) st.sel = null; work.assign[up.id] = null; refresh(); return }
    if (st.blk.open && !t.closest('.sm-dd')) { st.blk.open = false; refresh() }
    const m = t.closest<HTMLElement>('.sm-mode'), p = t.closest<HTMLElement>('.sm-p')
    if (m) { st.mode = m.dataset.m!; st.pickSeat = ''; st.swapA = ''; st.swapB = ''; st.swapFocus = 'A'; refresh(); return }
    if (p) { if (st.pickSeat) { allocate(p.dataset.p!, st.pickSeat, true); return } st.sel = st.sel === p.dataset.p ? null : p.dataset.p!; refresh(); return }
    if (t.closest('#smClear')) { st.search = ''; refresh(); setTimeout(() => document.getElementById('smSearch')?.focus(), 0); return }
    if (t.closest('#smValidate')) {
      const c = swapCheck()
      if (!c.ok) return
      const a = normSeat(st.swapA), b = normSeat(st.swapB), pa = seatOwner(work, a)!, pb = seatOwner(work, b)
      logAct('mov', 'Seat ' + lbl(a) + ' → ' + lbl(b), paxTxt(pa)); if (pb) logAct('mov', 'Seat ' + lbl(b) + ' → ' + lbl(a), paxTxt(pb))
      work.assign[pa.id] = b; if (pb) work.assign[pb.id] = a
      st.swapA = ''; st.swapB = ''; st.swapFocus = 'A'; refresh()
    }
  }
  const sideInput = (e: React.FormEvent) => {
    const t = e.target as HTMLInputElement
    if (handleRuleInput(e)) return
    if (t.id === 'smRlQ') { st.rl.q = t.value; refresh(); return }
    if (t.id === 'smSearch') { st.search = t.value; refresh() }
    if (t.id === 'smBVal') { st.blk.val = t.value; refresh() }
    if (t.id === 'smDdQ') { st.blk.q = t.value; refresh() }
    if (t.id === 'smSrc' || t.id === 'smDst') {
      const v = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3)
      if (t.id === 'smSrc') st.swapA = v; else st.swapB = v
      refresh()
    }
  }
  const sideChange = (e: React.ChangeEvent) => {
    const t = e.target as HTMLInputElement
    if (t.type !== 'checkbox' && t.type !== 'radio') return
    if (handleRuleChange(e)) return
    if (t.name === 'smBA') { st.blk.action = t.value; st.blk.open = false; refresh(); return }
    if (t.name === 'smBT') { st.blk.type = t.value; st.blk.val = ''; refresh(); return }
    refresh()
  }
  const planeClick = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement
    const rowBtn = t.closest<HTMLElement>('.sm-aisle.rowbtn')
    if (rowBtn) { st.blk.type = 'row'; st.blk.val = rowBtn.dataset.row!; refresh(); return }
    const b = t.closest<HTMLElement>('.sm-seat')
    if (!b || !b.dataset.id) return
    const sid = b.dataset.id, state = stateOf(sid), owner = seatOwner(work, sid)
    if (st.mode === 'alloc') {
      if (owner && state === 'occ') { st.sel = owner.id; st.pickSeat = ''; refresh(); return }
      if (state === 'blk') { toast('Seat ' + lbl(sid) + ' is blocked - release it first', true); return }
      if (st.sel) { allocate(st.sel, sid, true); return }
      if (st.pickSeat === sid) { st.pickSeat = ''; refresh(); return }
      // no passenger chosen: give the seat to the first passenger without a seat (as listed)
      const term = st.search.trim().toLowerCase()
      const waiting = pax.filter((p) => !work.assign[p.id] && (!term || (p.name + ' ' + p.pnr + ' ' + p.coupon).toLowerCase().includes(term)))
      const first = waiting.find((p) => !violates(p, sid))
      if (first) { allocate(first.id, sid); return }
      if (waiting.length) { toast(violates(waiting[0], sid), true); return }
      st.pickSeat = sid; refresh()
    } else if (st.mode === 'swap') {
      if (st.swapFocus === 'A' || (st.swapA && st.swapB)) { st.swapA = lbl(sid); st.swapB = ''; st.swapFocus = 'B' }
      else { st.swapB = lbl(sid); st.swapFocus = 'A' }
      refresh()
    } else if (st.mode === 'block') {
      const sd = seats[sid], bk = st.blk
      if (bk.type === 'seat') { const toks = bk.val.split(/[,\s]+/).filter(Boolean), l = lbl(sid), i = toks.indexOf(l); if (i > -1) toks.splice(i, 1); else toks.push(l); bk.val = toks.join(', ') }
      else if (bk.type === 'row') bk.val = String(sd.row)
      else if (bk.type === 'zone') bk.val = { std: 'STANDARD', pref: 'PREFERRED', xit: 'EXIT' }[sd.kind]
      else bk.val = sd.col
      refresh()
    }
  }
  const legendClick = (e: React.MouseEvent) => {
    const l = (e.target as HTMLElement).closest<HTMLElement>('[data-hl]')
    if (!l) return
    const k = l.dataset.hl!
    if (st.hl.has(k)) st.hl.delete(k); else st.hl.add(k)
    refresh()
  }
  const cancel = () => {
    actLog.length = 0; setWork(clone(committed)); st.blk.val = ''; st.blk.open = false; st.sel = null; st.pickSeat = ''; st.swapA = ''; st.swapB = ''; st.swapFocus = 'A'; refresh()
  }

  function diffs(): Diff[] {
    const out: Diff[] = []
    pax.forEach((p) => {
      const f = committed.assign[p.id], t = work.assign[p.id]
      if (f === t) return
      out.push({ ic: 'fa-chair', k: p.title + ' ' + p.name, v: (f ? lbl(f) : 'No seat') + ' → ' + (t ? lbl(t) : 'No seat'), x: 'PNR ' + p.pnr })
    })
    const bAdd = work.blocked.filter((x) => !committed.blocked.includes(x)), bRem = committed.blocked.filter((x) => !work.blocked.includes(x))
    if (bAdd.length) out.push({ ic: 'fa-ban', k: 'Seats blocked', v: bAdd.map((sid) => lbl(sid) + ' (' + (work.reasons[sid] || '-') + ')').join(', ') })
    if (bRem.length) out.push({ ic: 'fa-unlock', k: 'Seats released', v: bRem.map(lbl).join(', ') })
    if (JSON.stringify(work.auto) !== JSON.stringify(committed.auto)) out.push({ ic: 'fa-clock', k: 'Automatic releasing rules', v: work.auto.length + ' rule' + (work.auto.length === 1 ? '' : 's') + ' (' + work.auto.filter((r) => r.active).length + ' active)' })
    if (JSON.stringify(work.rules) !== JSON.stringify(committed.rules)) out.push({ ic: 'fa-gear', k: 'Rules and restrictions', v: 'Updated' })
    return out
  }
  const confirmSave = (list: Diff[]) => {
    setModal(null)
    setSaving(true)
    const snap = clone(work)
    saveSeatState(flight.id, leg, { assign: snap.assign, blocked: snap.blocked, reasons: snap.reasons, auto: snap.auto, rules: snap.rules, changes: list.length })
      .then(() => {
        Object.assign(committed, clone(snap)); st.sel = null; st.pickSeat = ''; st.swapA = ''; st.swapB = ''
        qc.invalidateQueries({ queryKey: ['flight-passengers'] })
        qc.invalidateQueries({ queryKey: ['activity-logs'] })
        refresh()
      })
      .catch((e: Error & { body?: { errors?: Record<string, string> } }) => toast(Object.values(e.body?.errors ?? {}).join('. ') || e.message, true, 'Could not save the seat map'))
      .finally(() => setSaving(false))
  }
  const setZoom = (z: number) => { st.zoom = Math.min(1.3, Math.max(0.5, Math.round(z * 10) / 10)); refresh() }

  // ===================== render =====================
  const isDirty = dirty()
  const occ = pax.filter((p) => work.assign[p.id]).length, blkN = work.blocked.length, unseated = pax.length - occ
  const stats: [string, number][] = [['Total seats', ids.length], ['Allocated', occ], ['Available', ids.length - occ - blkN], ['Blocked', blkN], ['To allocate', unseated]]
  const selSeat = st.sel ? work.assign[st.sel] : null
  const pv = new Set(st.mode === 'block' ? blkEval().pv : [])
  const dot = (cls: string) => <i className={'sm-seat ' + cls} style={{ width: 16, height: 16, borderRadius: 4, cursor: 'default' }} />
  const legend = (k: string, cls: string, text: string) => <span data-hl={k} className={st.hl.has(k) ? 'on' : undefined}>{dot(cls)}{text}</span>

  const seatBtn = (sid: string) => {
    const s = seats[sid]
    const state = stateOf(sid), o = seatOwner(work, sid)
    let cls = state === 'free' ? (s.kind === 'std' ? '' : s.kind) : state
    if (sid === selSeat || sid === st.pickSeat || (st.mode === 'swap' && (sid === normSeat(st.swapA) || sid === normSeat(st.swapB)))) cls = 'sel'
    else if (state === 'occ' && changed(sid)) cls = 'sel pend' // allocated but not confirmed yet: stays in "selected" look until Confirm
    let hlc = '', hk = ''
    if (st.hl.size) {
      hk = (st.hl.has('sel') && /^sel/.test(cls)) ? 'sel' : (st.hl.has('avail') && state === 'free' && s.kind === 'std') ? 'avail' : (st.hl.has('pref') && state === 'free' && s.kind === 'pref') ? 'pref' : (st.hl.has('xit') && state === 'free' && s.kind === 'xit') ? 'xit'
        : (st.hl.has('occ') && state === 'occ') ? 'occ' : (st.hl.has('blk') && state === 'blk') ? 'blk' : (st.hl.has('chg') && changed(sid)) ? 'chg' : ''
      hlc = hk ? ' hl' : ' dim'
    }
    const tip = lbl(sid) + ' · ' + s.pos + ' · ' + kindName(s.kind) + (o ? ' · ' + o.title + ' ' + o.name + ' · Class ' + o.cls + ' · PNR ' + o.pnr : state === 'blk' ? ' · Blocked · ' + reasonText(work.reasons[sid]) : ' · Available')
    const sc = (state === 'free' || state === 'occ') && cls !== 'sel' ? seatColor(sid) : null
    const style = sc ? { background: sc.c, borderColor: sc.c, color: sc.light ? '#1f2937' : '#fff', ...(state === 'occ' ? { opacity: 0.85, fontWeight: 800 } : {}) } : undefined
    const ctip = work.rules.chars.length ? ' · ' + sChars(sid).filter((k) => work.rules.chars.includes(k)).join('/') : ''
    return <button key={sid} className={'sm-seat ' + cls + hlc + (changed(sid) ? ' chg' : '') + (pv.has(sid) ? ' pv' : '')} style={style} data-hk={hk || undefined} data-id={sid} title={tip + ctip}>{s.row + s.col}</button>
  }

  const plane = (
    <div className={'sm-plane' + (perRow >= 8 ? ' wide' : '')} id="smPlane" ref={planeRef} style={{ zoom: st.zoom }} onClick={planeClick}>
      <div className="sm-wing l" id="smWingL" /><div className="sm-wing r" id="smWingR" />
      <div className={'sm-engine l' + turbo} id="smEngL" dangerouslySetInnerHTML={turbo ? { __html: TP_ENGINE } : undefined} />
      <div className={'sm-engine r' + turbo} id="smEngR" dangerouslySetInnerHTML={turbo ? { __html: TP_ENGINE } : undefined} />
      {perRow >= 8 && <><div className="sm-engine l e2" id="smEng2L" /><div className="sm-engine r e2" id="smEng2R" /></>}
      <div className="sm-stab l" id="smStabL" /><div className="sm-stab r" id="smStabR" />
      <div className="sm-fuse">
        <div className="sm-nose"><div className="sm-cockpit" dangerouslySetInnerHTML={{ __html: COCKPIT }} /></div>
        <div className="sm-door l" style={{ top: 176 }}><b>L1</b></div><div className="sm-door r" style={{ top: 176 }}><b>R1</b></div>
        <div className="sm-zone"><i className="fa-solid fa-mug-hot" /> Front galley</div>
        <div className="sm-row sm-cols nowin">
          {lay.groups.map((g, i) => <Group key={i} first={i === 0}><div className="sm-group">{[...g].map((c) => <div key={c} className="sm-c">{c}</div>)}</div></Group>)}
        </div>
        {Array.from({ length: rows }, (_, k) => k + 1).map((r) => {
          const isX = lay.exits.includes(r)
          return (
            <Group key={r} bare>
              <div className={'sm-row' + (isX ? ' exit nowin' : '')}>
                {isX && <><span className="sm-exit-tag l">EXIT</span><span className="sm-exit-tag r">EXIT</span></>}
                {lay.groups.map((g, i) => (
                  <Group key={i} first={i === 0} aisle={<div className={'sm-aisle' + (st.mode === 'block' ? ' rowbtn' : '')} data-row={r} title={st.mode === 'block' ? 'Block / release row ' + r : undefined}>{r}</div>}>
                    <div className="sm-group">{[...g].map((c) => (seats[c + r] ? seatBtn(c + r) : <div key={c} style={{ width: 32 }} />))}</div>
                  </Group>
                ))}
              </div>
              {lay.blank && lay.blank.includes(r) && r < rows && <div className="sm-row nowin" style={{ height: 20 }} />}
            </Group>
          )
        })}
        <div className="sm-zone" style={{ marginTop: 12 }}><i className="fa-solid fa-restroom" /> Rear lavatories</div>
        <div className="sm-door l" style={{ bottom: 256 }}><b>L2</b></div><div className="sm-door r" style={{ bottom: 256 }}><b>R2</b></div>
        <div className="sm-tail" dangerouslySetInnerHTML={{ __html: tailplane('l') + tailplane('r') + TAIL_CONE }} />
      </div>
    </div>
  )

  // ----- side panels -----
  const ruleCard = (r: ReleaseRule, i: number) => {
    const open = !!st.ropen[r.id]
    const z = parseList(r.zones, 'zone'), rw = parseList(r.rows, 'row'), l = parseList(r.letters, 'letter')
    const ck = (f: string, on: boolean) => <label className="sm-ck"><input type="checkbox" data-rf={f} data-rid={r.id} checked={on} onChange={noop} /><span /></label>
    const head = (
      <div className="sm-rh" data-rid={r.id}>
        <b className="n">[{i + 1}]</b><span className="t">New automatic releasing rule</span><span className={'st' + (r.active ? ' on' : '')}>{r.active ? 'Active' : 'Inactive'}</span>
        <button className="sm-rdel" data-rid={r.id} title="Delete rule"><i className="fa-solid fa-trash-can" /></button>
        <button className="sm-rtg" data-rid={r.id} title={open ? 'Collapse' : 'Expand'}><i className={'fa-solid fa-chevron-' + (open ? 'up' : 'down')} /></button>
      </div>
    )
    if (!open) return <div className="sm-rcard" key={r.id}>{head}</div>
    const tin = (f: 'zones' | 'rows' | 'letters', ph: string, bad: string) => <input data-rf={f} data-rid={r.id} className={bad ? 'bad' : ''} autoComplete="off" placeholder={ph} value={r[f]} onChange={noop} />
    const rd = (val: string, on: boolean) => <label className="sm-rd2"><input type="radio" name={'tm' + r.id} data-rf="tmode" data-rid={r.id} value={val} checked={on} onChange={noop} disabled={!r.timeOn} /><span /></label>
    const q = st.rdd.q.trim().toLowerCase(), opts = REASONS.filter((x) => !q || (x[0] + ' ' + x[1]).toLowerCase().includes(q))
    return (
      <div className="sm-rcard" key={r.id}>
        {head}
        <div className="sm-rb">
          <div className="r1">
            <div className="f"><label>Active</label>{ck('active', r.active)}</div>
            <div className="f grow"><label>Seat blocking reason</label>
              <div className="sm-rddw">
                <button type="button" className="sm-rddb" data-rid={r.id}><span>{r.reason ? reasonText(r.reason) : 'Blocking reason'}</span><i className="fa-solid fa-caret-down" /></button>
                {st.rdd.id === r.id && (
                  <div className="sm-rddp">
                    <input id="smRddQ" autoComplete="off" value={st.rdd.q} onChange={noop} autoFocus />
                    <div className="lst">
                      <div className={'o hd' + (r.reason ? '' : ' on')} data-rid={r.id} data-r="">Blocking reason</div>
                      {opts.map((x) => <div key={x[0]} className={'o' + (r.reason === x[0] ? ' on' : '')} data-rid={r.id} data-r={x[0]}>{x[0]} - {x[1]}</div>)}
                      {!opts.length && <div className="o none">No match</div>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="r2">
            <div className="f"><label>Zones</label>{tin('zones', 'PREF, EXIT, STD', z.err)}</div>
            <div className="f"><label>Rows</label>{tin('rows', '1-3,6,...', rw.err)}</div>
            <div className="f"><label>Seat letters</label>{tin('letters', 'A,B-D,...', l.err)}</div>
          </div>
          <div className="cond"><b>Release condition:</b>
            <div className="line">{ck('lfOn', r.lfOn)}<span>At load factor:</span><input className="num" data-rf="lf" data-rid={r.id} value={r.lf} onChange={noop} disabled={!r.lfOn} /><em>%</em></div>
            <div className="line">{ck('timeOn', r.timeOn)}<span>Before flight departure:</span>{rd('hours', r.tmode !== 'checkin')}<input className="num" data-rf="hours" data-rid={r.id} value={r.hours} onChange={noop} disabled={!(r.timeOn && r.tmode !== 'checkin')} /><em>hours</em>{rd('checkin', r.tmode === 'checkin')}<span>Start check-in time</span></div>
          </div>
          <div className="sm-rs" id={'smRS-' + r.id}>{ruleStatus(r)}</div>
        </div>
      </div>
    )
  }

  const rlPanel = () => {
    const q = st.rl.q.trim().toLowerCase(), on = work.rules.chars
    const chars = CHARS.filter((x) => !q || (x[0] + ' ' + x[1]).toLowerCase().includes(q)), restr = RESTR.filter((x) => !q || x[1].toLowerCase().includes(q))
    const cOn = CHARS.filter((x) => on.includes(x[0])).length, rOn = RESTR.filter((x) => work.rules[x[0] as 'minor' | 'assist']).length
    const allOn = cOn === CHARS.length && rOn === RESTR.length
    const group = (key: string, title: string, all: number, count: number, items: ReactNode[], empty: boolean) => (
      <div className="sm-grp">
        <div className="sm-gh2" data-g={key}>
          <i className={'fa-solid fa-chevron-' + (st.rl.open[key] ? 'down' : 'right') + ' cv'} />
          <span className="gck" data-gck={key}><span className={'sm-gc' + (count === all && all > 0 ? ' on' : count > 0 ? ' part' : '')} /></span>
          <span className="gt">{title}</span><span className={'cnt' + (count ? '' : ' zero')} title={count + ' of ' + all + ' selected'}>{count}</span>
        </div>
        {st.rl.open[key] && (
          <div className="sm-gb">
            <div className="sm-rlsearch"><i className="fa-solid fa-magnifying-glass" /><input id="smRlQ" autoComplete="off" value={st.rl.q} onChange={noop} /><button id="smRlClear">Clear</button></div>
            {empty ? <div className="sm-hint">No match.</div> : items}
          </div>
        )}
      </div>
    )
    return (
      <div className="sm-rl">
        <div className="allrow"><button className={'sm-allbtn' + (allOn ? '' : ' fill')} id="smRlAll"><i className="fa-solid fa-check-double" /> All</button><i className="fa-solid fa-circle-info sm-info" title="Tick a seat characteristic to colour the matching seats on the plane. Restrictions are enforced when you allocate or swap." /></div>
        {group('chars', 'Seat Characteristics', CHARS.length, cOn, chars.map((x) => <div key={x[0]} className="sm-ri" data-c={x[0]}><span className="sm-ck"><i className={'b' + (on.includes(x[0]) ? ' on' : '')} /></span><span className="sw" style={{ background: x[2] }} /><span className="lb">{x[0]} - {x[1]}</span></div>), !chars.length)}
        {group('restr', 'Seat Restrictions', RESTR.length, rOn, restr.map((x) => <div key={x[0]} className="sm-ri" data-r={x[0]}><span className="sm-ck"><i className={'b' + (work.rules[x[0] as 'minor' | 'assist'] ? ' on' : '')} /></span><span className="sw none" /><span className="lb">{x[1]}</span></div>), !restr.length)}
      </div>
    )
  }

  const panel = (m: string): ReactNode => {
    if (m === 'alloc') {
      const term = st.search.trim().toLowerCase()
      const list = pax.filter((p) => !term || (p.name + ' ' + p.pnr + ' ' + p.coupon + ' ' + (work.assign[p.id] ? lbl(work.assign[p.id]!) : '')).toLowerCase().includes(term))
        .sort((a, b) => rank(a) - rank(b) || (seatSeq[b.id] || 0) - (seatSeq[a.id] || 0)) // unconfirmed + no-seat on top, confirmed seats below
      return (
        <>
          <div className="sm-search"><i className="fa-solid fa-magnifying-glass" /><input type="text" id="smSearch" placeholder="Search name, PNR, coupon or seat" value={st.search} onChange={noop} /><button id="smClear">Clear</button></div>
          <div className="sm-paxlist">
            {list.length ? list.map((p) => {
              const a = work.assign[p.id]
              return (
                <div key={p.id} className={'sm-p' + (st.sel === p.id ? ' on' : '')} data-p={p.id}>
                  <div className="nm">
                    <span className="av"><i className="fa-solid fa-user" /></span><span className="pn">{p.title + ' ' + p.name}</span>
                    {p.type !== 'ADT' && <span className="tg">CHD</span>}{p.assist && <span className="tg">WCHR</span>}
                    <span className={'st' + (a ? (a !== committed.assign[p.id] ? ' pend' : ' has') : ' free')} title={a ? (a !== committed.assign[p.id] ? 'Seat selected - press Confirm to save' : 'Seat confirmed') : 'No seat allocated'}>
                      {a ? <>{lbl(a)} <i className="fa-solid fa-xmark sm-unseat" data-un={p.id} title="Remove this seat" /></> : 'No seat'}
                    </span>
                  </div>
                  <div className="mt"><div><small>Class</small><b>{p.cls}</b></div><div><small>Coupon</small><b>{p.coupon}</b></div><div><small>PNR</small><b>{p.pnr}</b></div></div>
                </div>
              )
            }) : <div className="sm-hint">No passengers match.</div>}
          </div>
          <div className="sm-hint" style={{ paddingBottom: 0 }}>Select a passenger and a free seat (in any order), then press Confirm.</div>
        </>
      )
    }
    if (m === 'swap') {
      const c = swapCheck()
      return (
        <div className="sm-swap">
          <div className="sm-srow"><label htmlFor="smSrc">Source</label><input id="smSrc" maxLength={3} autoComplete="off" placeholder="e.g. 12A" value={st.swapA} onChange={noop} className={st.swapFocus === 'A' ? 'act' : ''} /></div>
          <div className="sm-srow"><label htmlFor="smDst">Destination</label><input id="smDst" maxLength={3} autoComplete="off" placeholder="e.g. 12B" value={st.swapB} onChange={noop} className={st.swapFocus === 'B' ? 'act' : ''} /></div>
          <div className="msg" id="smSwapMsg">{c.msg || 'Type the seats, or click them on the plane.'}</div>
          <button className={'sm-validate' + (c.ok ? ' ok' : '')} id="smValidate" disabled={!c.ok}>Validate</button>
        </div>
      )
    }
    if (m === 'block') {
      const b = st.blk, ev = blkEval()
      const rad = (nm: string, v: string, t: string, on: boolean) => <label className="sm-rd" key={v}><input type="radio" name={nm} value={v} checked={on} onChange={noop} /><span />{t}</label>
      const q = b.q.trim().toLowerCase(), opts = REASONS.filter((r) => !q || (r[0] + ' ' + r[1]).toLowerCase().includes(q))
      return (
        <>
          <div className="sm-blk">
            <div className="c1">{rad('smBA', 'block', 'Block', b.action === 'block')}{rad('smBA', 'release', 'Release', b.action === 'release')}</div>
            <div className="c2">{BTYPES.map((t) => rad('smBT', t[0], t[1], b.type === t[0]))}</div>
            <div className="c3">
              <input id="smBVal" autoComplete="off" placeholder={BHINT[b.type]} value={b.val} onChange={noop} />
              {b.action === 'block' ? (
                <div className="sm-dd">
                  <button type="button" className="sm-ddb" id="smDdBtn"><span>{b.reason ? reasonText(b.reason) : 'Blocking reason'}</span><i className="fa-solid fa-caret-down" /></button>
                  {b.open && (
                    <div className="sm-ddp">
                      <input id="smDdQ" autoComplete="off" value={b.q} onChange={noop} autoFocus />
                      <div className="lst">
                        <div className={'o hd' + (b.reason ? '' : ' on')} data-r="">Blocking reason</div>
                        {opts.map((r) => <div key={r[0]} className={'o' + (b.reason === r[0] ? ' on' : '')} data-r={r[0]}>{r[0]} - {r[1]}</div>)}
                        {!opts.length && <div className="o none">No match</div>}
                      </div>
                    </div>
                  )}
                </div>
              ) : <div className="sm-ddnote">Releasing blocked seats - no reason needed.</div>}
              <button className={'sm-validate' + (ev.ok ? ' ok' : '')} id="smBGo" disabled={!ev.ok}>Validate</button>
            </div>
          </div>
          <div className="sm-bmsg" id="smBMsg">{ev.msg}</div>
          <div className="sm-bsum"><span className="sm-pill">Blocked: {work.blocked.length}</span></div>
        </>
      )
    }
    if (m === 'auto') {
      return (
        <div className="sm-rules">
          {work.auto.length ? work.auto.map(ruleCard) : <div className="sm-hint" style={{ textAlign: 'center' }}>No automatic releasing rule yet. Add one to release blocked seats automatically.</div>}
          <div className="sm-rfoot"><button className="sm-newrule" id="smNewRule"><i className="fa-solid fa-plus" /> New rule</button>{work.auto.some((r) => r.active) && <button className="sm-runrules" id="smRunRules"><i className="fa-solid fa-play" /> Release matching seats now</button>}</div>
        </div>
      )
    }
    return rlPanel()
  }

  const first = manifest.legs[0], lastLeg = manifest.legs[manifest.legs.length - 1]
  const timeText = first.departureTime + ' → ' + lastLeg.arrivalTime + ' LT'
  const list = modal ?? []

  return (
    <div id="smView" style={{ display: 'flex' }}>
      <div className="sm-head">
        <div className="sm-ico"><i className="fa-solid fa-plane" style={{ transform: 'rotate(45deg)' }} /></div>
        <div className="sm-title">Seat Map · {flight.flightNumber}/E<small>{routeText(flight)} · {dayCode(flight.date)} · {timeText} · {flight.aircraftType} ({flight.aircraftRegistration})</small></div>
        <div className="sm-stats">{stats.map((x) => <div key={x[0]} className="sm-stat"><b>{x[1]}</b><span>{x[0]}</span></div>)}</div>
        <button className="sm-close" onClick={() => navigate('/flights/list')}><i className="fa-solid fa-xmark" /> Close</button>
      </div>
      <div className="sm-body">
        <div className="sm-card sm-mapcard">
          <div className="sm-toolbar">
            <div className="sm-legend" style={{ marginLeft: 0 }} onClick={legendClick}>
              {legend('avail', '', 'Available')}{legend('pref', 'pref', 'Preferred')}{legend('xit', 'xit', 'Exit row')}{legend('sel', 'sel', 'Selected')}{legend('occ', 'occ', 'Allocated')}{legend('blk', 'blk', 'Blocked')}
              <span data-hl="chg" className={st.hl.has('chg') ? 'on' : undefined}><span style={{ color: '#1558f6' }}>&#9679;</span> Unconfirmed change</span>
            </div>
            <div className="sm-zoom"><button title="Zoom out" onClick={() => setZoom(st.zoom - 0.1)}><i className="fa-solid fa-minus" /></button><span>{Math.round(st.zoom * 100)}%</span><button title="Zoom in" onClick={() => setZoom(st.zoom + 0.1)}><i className="fa-solid fa-plus" /></button></div>
          </div>
          <div className="sm-scroll">{plane}</div>
          <div className={'sm-log' + (actLog.length ? ' show' : '')}>
            {actLog.length > 0 && (
              <>
                <div className="lh"><i className="fa-solid fa-list-check" style={{ color: '#1558f6' }} /><b>Activity</b><span className="n">{actLog.length}</span><button title="Close" onClick={() => { actLog.length = 0; refresh() }}><i className="fa-solid fa-xmark" /></button></div>
                <div className="lb">
                  {actLog.map((a, i) => (
                    <div key={i} className={'li ' + a.k}>
                      <span className="ic"><i className={'fa-solid ' + ({ add: 'fa-chair', rem: 'fa-xmark', mov: 'fa-arrows-left-right', blk: 'fa-ban', rel: 'fa-lock-open', rule: 'fa-clock', cfg: 'fa-gear' } as Record<string, string>)[a.k]} /></span>
                      <div className="tx"><b>{a.t}</b><span>{a.x}</span></div><time>{a.at}</time>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
        <div className="sm-card sm-side">
          <div className="sm-scrollside" id="smSide" onClick={sideClick} onInput={sideInput} onChange={sideChange} onFocus={(e) => { const id = (e.target as HTMLElement).id; if (id === 'smSrc') st.swapFocus = 'A'; if (id === 'smDst') st.swapFocus = 'B' }}>
            {MODES.map((m) => (
              <div key={m[0]}>
                <div className={'sm-mode' + (st.mode === m[0] ? ' on' : '')} data-m={m[0]}><span className="rd" /><i className={'fa-solid ' + m[1]} /> {m[2]}</div>
                {st.mode === m[0] && <div className="sm-panel">{panel(m[0])}</div>}
              </div>
            ))}
          </div>
          <div className="sm-chg" style={{ display: isDirty ? '' : 'none' }}>Unconfirmed changes - press Confirm to save</div>
          <div className="sm-actions">
            <button className="sm-cancel" disabled={!isDirty && !st.sel && !st.pickSeat && !st.swapA && !st.swapB} onClick={cancel}><i className="fa-solid fa-xmark" /> Cancel selection</button>
            <button className="sm-confirm" disabled={!isDirty || saving} onClick={() => { if (isDirty) setModal(diffs()) }}><i className="fa-solid fa-check" /> Confirm</button>
          </div>
        </div>
      </div>
      <div className={'sm-modal' + (modal ? ' show' : '')} style={{ display: modal ? '' : 'none' }} onClick={(e) => { if ((e.target as HTMLElement).classList.contains('sm-modal')) setModal(null) }}>
        {modal && (
          <div className="box">
            <div className="hd"><i className="fa-solid fa-circle-question" /> Confirm seat changes</div>
            <div className="info"><span><b>{flight.flightNumber}/E</b></span><span>{routeText(flight)}</span><span>{dayCode(flight.date)}</span><span>{flight.aircraftType}</span></div>
            <div className="lst">{list.map((c, i) => <div key={i} className="it"><i className={'fa-solid ' + c.ic} /><div><b>{c.k}</b>{c.x && <small>{c.x}</small>}</div><span>{c.v}</span></div>)}</div>
            <div className="ask">{list.length} change{list.length > 1 ? 's' : ''} will be saved for this flight. Do you want to continue?</div>
            <div className="ft"><button className="no" onClick={() => setModal(null)}>Cancel</button><button className="yes" onClick={(e) => { e.stopPropagation(); confirmSave(list) }}><i className="fa-solid fa-check" /> Confirm</button></div>
          </div>
        )}
      </div>
      <div className="sm-toasts">
        {toasts.map((t) => (
          <div key={t.id} className={'sm-t err' + (t.out ? ' out' : '')}>
            <div className="ic"><i className="fa-solid fa-triangle-exclamation" /></div><div className="tx"><b>{t.title}</b><span>{t.msg}</span></div>
            <button className="x" title="Close" onClick={() => killToast(t.id)}><i className="fa-solid fa-xmark" /></button><i className="bar" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** The cabin rows put an aisle cell (row number) between seat groups: `aisle` is shown before every group but the first. */
function Group({ children, first, aisle, bare }: { children: ReactNode; first?: boolean; aisle?: ReactNode; bare?: boolean }) {
  if (bare) return <>{children}</>
  return <>{!first && (aisle ?? <div className="sm-aisle" />)}{children}</>
}
